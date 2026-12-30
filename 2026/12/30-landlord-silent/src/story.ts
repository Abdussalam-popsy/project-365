// Every fact, price and message in the demo lives here.
// Times are minutes from midnight on 31 December; yesterday is negative.

export const DAY = 24 * 60;
export const NOW = 12 * 60;
export const REPORTED = 7 * 60 - DAY;
export const LANDLORD_FIRST_ASKED = 10 * 60 + 35 - DAY;

export const LIMIT = 250;
export const REPAIR = 420;
export const COVER = 180;
export const COVER_REVISED = 310;

export type Choice = "cover" | "repair" | "chase";
export type Who = "Tomos" | "AI teammate" | "Pat" | "Victoria" | "You";
export type Person = "Tomos" | "Victoria" | "Pat";

export type Entry = {
  id: string;
  at: number;
  who: Who;
  text: string;
  detail?: string;
  photo?: "small" | "large";
};

export type Draft = { to: Person; role: string; body: string };

export function clock(at: number) {
  const m = ((at % DAY) + DAY) % DAY;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export const HISTORY: Entry[] = [
  { id: "report", at: REPORTED, who: "Tomos", text: "“Stain on the bedroom ceiling and it's dripping at the edge.”", photo: "small" },
  { id: "quote", at: 10 * 60 + 30 - DAY, who: "Pat", text: "“Looks like a slipped tile. £420 to repair, or £180 to cover it for now.”" },
  { id: "whatsapp", at: LANDLORD_FIRST_ASKED, who: "AI teammate", text: "Messaged Victoria on WhatsApp for approval.", detail: "Delivered, not read" },
  { id: "call", at: 9 * 60 + 10, who: "AI teammate", text: "Called Victoria and left a voicemail.", detail: "No answer" },
  { id: "photo", at: 11 * 60 + 40, who: "Tomos", text: "“It's about twice the size now.”", photo: "large" },
  { id: "forecast", at: 11 * 60 + 45, who: "AI teammate", text: "Checked the forecast for W12.", detail: "Heavy rain from 17:00" },
  { id: "stopped", at: NOW, who: "AI teammate", text: "Stopped and asked you.", detail: "£420 is over Victoria's £250 limit" },
];

export type Reason = { text: string; source: string };

const REASONS: Reason[] = [
  { text: "The stain has doubled since yesterday", source: "photo" },
  { text: "Heavy rain is due from 17:00", source: "forecast" },
  { text: "Victoria hasn't answered a message or a call", source: "call" },
  { text: "Pat can cover it for £180, inside her limit", source: "quote" },
];

// Once Victoria has replied, "she isn't answering" is no longer a reason.
export const reasonsFor = (approved: boolean) => REASONS.filter((r) => !approved || r.source !== "call");

export type Option = {
  id: Choice;
  title: string;
  outcome: string;
  downside: string;
  spent: number; // committed if you confirm
  pending: number; // may still follow
  authority: string;
  needsReason: boolean;
};

export function options(approved: boolean): Option[] {
  if (approved) {
    return [
      {
        id: "cover", title: "Cover it today and book the full repair",
        outcome: "Pat covers the roof at 15:00 and repairs it on Monday 4 January.",
        downside: "Costs £600 in total, £180 more than the repair alone.",
        spent: COVER + REPAIR, pending: 0,
        authority: "Repair approved by Victoria. Cover is within her £250 limit.", needsReason: false,
      },
      {
        id: "repair", title: "Book the full repair only",
        outcome: "Pat repairs the roof on Monday 4 January.",
        downside: "Rain can keep getting in for four more days.",
        spent: REPAIR, pending: 0,
        authority: "Approved by Victoria.", needsReason: false,
      },
    ];
  }
  return [
    {
      id: "cover", title: "Cover it today",
      outcome: "Pat fits a temporary cover at 15:00. The repair still waits for Victoria.",
      downside: "£180 now, up to £600 in total if she approves the repair.",
      spent: COVER, pending: REPAIR,
      authority: "Within Victoria's £250 limit.", needsReason: false,
    },
    {
      id: "repair", title: "Approve the full repair yourself",
      outcome: "Pat repairs the roof on Monday 4 January, his first free day.",
      downside: "£170 over her limit, and rain can get in until Monday.",
      spent: REPAIR, pending: 0,
      authority: "Your agency's emergency authority, above Victoria's limit.", needsReason: true,
    },
    {
      id: "chase", title: "Keep chasing Victoria",
      outcome: "I call her again at 14:00 and come back to you.",
      downside: "Nothing is spent, but the leak carries on into tonight's rain.",
      spent: 0, pending: REPAIR,
      authority: "No spending to authorise.", needsReason: false,
    },
  ];
}

const SAFETY = "If water gets near a light or a socket, keep away from it and call us straight away.";

export function draftsFor(choice: Choice, approved: boolean): Draft[] {
  const tomos = (body: string): Draft => ({ to: "Tomos", role: "Tenant, by email", body });
  const victoria = (body: string): Draft => ({ to: "Victoria", role: "Landlord, by WhatsApp", body });
  const pat = (body: string): Draft => ({ to: "Pat", role: "Roofer, by WhatsApp", body });

  if (choice === "cover") {
    return [
      tomos(`Hi Tomos, Pat the roofer is coming at 15:00 today to put a temporary cover on the roof. He works from outside, so you don't need to be in. ${approved ? "He'll be back on Monday 4 January to repair it." : "We're arranging the full repair separately."} ${SAFETY}`),
      victoria(approved
        ? "Hi Victoria, thanks for approving the £420 repair. Pat will do it on Monday 4 January. Heavy rain is due tonight, so he's also covering the roof today for £180, within your £250 limit. That makes £600 in total."
        : "Hi Victoria, water is coming into the Uxbridge Road flat and we haven't been able to reach you. Pat is covering the roof at 15:00 today for £180, within your £250 limit. The full repair is another £420, so £600 in total. Reply YES to approve it, or call me."),
      pat(`Hi Pat, please go ahead with the temporary cover at Uxbridge Road at 15:00 today, £180 in total. ${approved ? "The £420 repair is approved too, for Monday 4 January." : "Please don't start the full repair yet."} If the price changes, stop and message me first.`),
    ];
  }
  if (choice === "repair") {
    return [
      tomos(`Hi Tomos, Pat the roofer will repair the roof on Monday 4 January. More rain is due tonight, so please move anything valuable away from the leak. ${SAFETY}`),
      victoria(approved
        ? "Hi Victoria, thanks for approving the £420 repair. Pat will do it on Monday 4 January."
        : "Hi Victoria, water is coming into the Uxbridge Road flat and we haven't been able to reach you. We've approved the £420 repair as an emergency, which is £170 over your limit. Pat will do it on Monday 4 January. Please call me if you want to talk it through."),
      pat("Hi Pat, please go ahead with the full repair at Uxbridge Road on Monday 4 January, £420 in total. If the price changes, stop and message me first."),
    ];
  }
  return [
    tomos(`Hi Tomos, we're still waiting for the landlord to approve the roof repair. We'll update you after 14:00 today. More rain is due tonight, so please move anything valuable away from the leak. ${SAFETY}`),
    victoria("Hi Victoria, water is coming into the Uxbridge Road flat and it's getting worse. The repair is £420, over your £250 limit, so we need your approval. Reply YES to approve it. I'll call you again at 14:00."),
  ];
}
