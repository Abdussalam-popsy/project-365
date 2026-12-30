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
export type Who = "Tomos" | "Aloft" | "Roofer" | "Landlord" | "You";
export type Person = "Tomos" | "Landlord" | "Roofer";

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
  { id: "report", at: REPORTED, who: "Tomos", text: "“Water is coming through my bedroom ceiling.”", photo: "small" },
  { id: "quote", at: 10 * 60 + 30 - DAY, who: "Roofer", text: "“Looks like a slipped tile. £420 to repair, or £180 to cover it for now.”" },
  { id: "whatsapp", at: LANDLORD_FIRST_ASKED, who: "Aloft", text: "Messaged the landlord on WhatsApp for approval.", detail: "Delivered, not read" },
  { id: "call", at: 9 * 60 + 10, who: "Aloft", text: "Called the landlord and left a voicemail.", detail: "No answer" },
  { id: "photo", at: 11 * 60 + 40, who: "Tomos", text: "“It's about twice the size now.”", photo: "large" },
  { id: "forecast", at: 11 * 60 + 45, who: "Aloft", text: "Checked the forecast for W12.", detail: "Heavy rain from 17:00" },
  { id: "stopped", at: NOW, who: "Aloft", text: "Stopped and asked you.", detail: "£420 is over the landlord's £250 limit" },
];

// ── The tenant's side ──
export type Bubble = { from: "Tomos" | "Aloft" | "Leah"; at: number; text?: string; photo?: "small" | "large" };

const yesterday = (h: number, m: number) => h * 60 + m - DAY;

// Each step starts with what Tomos sends, then what he gets back.
export const CHAT: Bubble[][] = [
  [
    { from: "Tomos", at: REPORTED, text: "Water is coming through my bedroom ceiling" },
    { from: "Aloft", at: REPORTED, text: "Sorry to hear that, Tomos. I'm Aloft, the AI assistant for Harlow Lettings. Is the water near any lights or sockets?" },
  ],
  [
    { from: "Tomos", at: yesterday(7, 1), text: "No, it's over by the window" },
    { from: "Aloft", at: yesterday(7, 1), text: "Good. If that changes, keep away from them and call us straight away. Can you send me a photo of the ceiling?" },
  ],
  [
    { from: "Tomos", at: yesterday(7, 3), photo: "small" },
    { from: "Aloft", at: yesterday(7, 3), text: "Thanks. You're on the top floor, so it could be the roof. I'm asking a roofer now." },
    { from: "Aloft", at: yesterday(10, 36), text: "I've heard back from the roofer, who thinks a tile has slipped. The repair needs your landlord's approval, so I've asked for it." },
  ],
  [
    { from: "Tomos", at: 11 * 60 + 40, text: "It's about twice the size now", photo: "large" },
    { from: "Aloft", at: NOW, text: "I'm sorry, that's getting worse. I'm still waiting for approval, so I've asked Leah, your property manager, to decide now." },
  ],
];
export const TENANT_STEPS = CHAT.length;

export const NARRATION: { steps: [string, string][]; decided: [string, string] } = {
  steps: [
    ["Tomos has a leak, so he messages his letting agent", "Harlow Lettings uses Aloft, an AI teammate that answers repairs day and night. Press Send to see what happens."],
    ["Aloft answers straight away and checks he's safe", "Water near electrics can't wait, so that question comes before anything else."],
    ["Then it asks for a photo", "The roofer needs one to judge the problem and give a price."],
    ["The roofer has a price, but Aloft can't approve it", "The repair costs £420. Aloft can only spend up to the landlord's £250 limit, so it asks the landlord and waits."],
    ["A day later the leak is worse and the landlord is silent", "Aloft has done all it's allowed to do. Now a person has to decide."],
  ],
  decided: ["Tomos hears back as soon as Leah decides", "He gets the message she checked, in the same chat."],
};

export type Reason = { text: string; source: string };

const REASONS: Reason[] = [
  { text: "The stain has doubled since yesterday", source: "photo" },
  { text: "Heavy rain is due from 17:00", source: "forecast" },
  { text: "The landlord hasn't answered a message or a call", source: "call" },
  { text: "The roofer can cover it for £180, inside the limit", source: "quote" },
];

// Once the landlord has replied, "not answering" is no longer a reason.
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
        outcome: "The roofer fits a cover at 15:00 and does the repair on Monday 4 January.",
        downside: "Costs £600 in total, £180 more than the repair alone.",
        spent: COVER + REPAIR, pending: 0,
        authority: "Repair approved by the landlord. Cover is within the £250 limit.", needsReason: false,
      },
      {
        id: "repair", title: "Book the full repair only",
        outcome: "The roofer does the repair on Monday 4 January.",
        downside: "Rain can keep getting in for four more days.",
        spent: REPAIR, pending: 0,
        authority: "Approved by the landlord.", needsReason: false,
      },
    ];
  }
  return [
    {
      id: "cover", title: "Cover it today",
      outcome: "The roofer fits a temporary cover at 15:00. The repair still waits for the landlord.",
      downside: "£180 now, up to £600 in total if the landlord approves the repair.",
      spent: COVER, pending: REPAIR,
      authority: "Within the landlord's £250 limit.", needsReason: false,
    },
    {
      id: "repair", title: "Approve the full repair yourself",
      outcome: "The roofer repairs it on Monday 4 January, the first free day.",
      downside: "£170 over the landlord's limit, and rain can get in until Monday.",
      spent: REPAIR, pending: 0,
      authority: "Your agency's emergency authority, above the landlord's limit.", needsReason: true,
    },
    {
      id: "chase", title: "Keep chasing the landlord",
      outcome: "Aloft calls again at 14:00 and comes back to you.",
      downside: "Nothing is spent, but the leak carries on into tonight's rain.",
      spent: 0, pending: REPAIR,
      authority: "No spending to authorise.", needsReason: false,
    },
  ];
}

const SAFETY = "If water gets near a light or a socket, keep away from it and call us straight away.";

export function draftsFor(choice: Choice, approved: boolean): Draft[] {
  const tomos = (body: string): Draft => ({ to: "Tomos", role: "Tenant, by WhatsApp", body });
  const landlord = (body: string): Draft => ({ to: "Landlord", role: "By WhatsApp", body });
  const roofer = (body: string): Draft => ({ to: "Roofer", role: "By WhatsApp", body });

  if (choice === "cover") {
    return [
      tomos(`Hi Tomos, a roofer is coming at 15:00 today to put a temporary cover on the roof. They work from outside, so you don't need to be in. ${approved ? "They'll be back on Monday 4 January to repair it." : "We're arranging the full repair separately."} ${SAFETY}`),
      landlord(approved
        ? "Hi, thanks for approving the £420 repair. The roofer will do it on Monday 4 January. Heavy rain is due tonight, so they're also covering the roof today for £180, within your £250 limit. That makes £600 in total."
        : "Hi, water is coming into the Uxbridge Road flat and we haven't been able to reach you. The roofer is fitting a cover at 15:00 today for £180, within your £250 limit. The full repair is another £420, so £600 in total. Reply YES to approve it, or call me."),
      roofer(`Hi, please go ahead with the temporary cover at Uxbridge Road at 15:00 today, £180 in total. ${approved ? "The £420 repair is approved too, for Monday 4 January." : "Please don't start the full repair yet."} If the price changes, stop and message me first.`),
    ];
  }
  if (choice === "repair") {
    return [
      tomos(`Hi Tomos, a roofer will repair the roof on Monday 4 January. More rain is due tonight, so please move anything valuable away from the leak. ${SAFETY}`),
      landlord(approved
        ? "Hi, thanks for approving the £420 repair. The roofer will do it on Monday 4 January."
        : "Hi, water is coming into the Uxbridge Road flat and we haven't been able to reach you. We've approved the £420 repair as an emergency, which is £170 over your limit. The roofer will do it on Monday 4 January. Please call me if you want to talk it through."),
      roofer("Hi, please go ahead with the full repair at Uxbridge Road on Monday 4 January, £420 in total. If the price changes, stop and message me first."),
    ];
  }
  return [
    tomos(`Hi Tomos, we're still waiting for the landlord to approve the roof repair. We'll update you after 14:00 today. More rain is due tonight, so please move anything valuable away from the leak. ${SAFETY}`),
    landlord("Hi, water is coming into the Uxbridge Road flat and it's getting worse. The repair is £420, over your £250 limit, so we need your approval. Reply YES to approve it. I'll call you again at 14:00."),
  ];
}
