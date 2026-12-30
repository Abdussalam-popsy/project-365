// The words and numbers of the demo. Everyone here is fictional.

export type Kind = "safety" | "quote" | "landlord" | "temporary" | "repair" | "tell" | "ask";
export type Trade = "roofer" | "plumber" | "gas engineer" | "heating engineer" | "electrician" | "locksmith";

export type Step = {
  id: string;
  kind: Kind;
  text?: string; // safety: what the tenant is told
  trade?: Trade; // quote: who to ring
  tries?: number; // quote: how many to ring before giving up
  wait?: number; // landlord: hours to wait
  otherwise?: "ask" | "next"; // landlord: what to do if there's no reply
  cap?: number; // temporary: most it may cost
  only?: "always" | "noApproval"; // temporary: when to book it
};

export type Level = "danger" | "urgent" | "later";

export type Plan = {
  id: string;
  name: string;
  message: string; // what the tenant writes
  level: Level;
  night: "same" | "morning";
  on: boolean;
  steps: Step[];
  repairCost: number;
  temporaryCost: number;
  temporary: string; // what the temporary fix is
};

export const LEVELS: Record<Level, string> = { danger: "Danger to life", urgent: "Urgent", later: "Can wait" };
export const TRADES: Trade[] = ["roofer", "plumber", "gas engineer", "heating engineer", "electrician", "locksmith"];
export const ADDRESS = "Flat 2, 48 Uxbridge Road";

let made = 0;
export const newId = () => `s${++made}`;

export const blankStep = (kind: Kind, trade: Trade = "plumber"): Step => ({
  id: newId(), kind,
  ...(kind === "safety" && { text: "Are you safe? Please keep away from the problem while I get help." }),
  ...(kind === "quote" && { trade, tries: 1 }),
  ...(kind === "landlord" && { wait: 4, otherwise: "ask" as const }),
  ...(kind === "temporary" && { cap: 250, only: "noApproval" as const }),
});

const WATER = "Please keep away from the water, and don't touch any lights or sockets near it. Put a bucket under it if that's safe.";

export const basics = (plan: Plan): Step[] => [
  { ...blankStep("safety"), text: plan.id === "water" ? WATER : blankStep("safety").text },
  blankStep("quote", plan.id === "water" ? "roofer" : "plumber"),
  blankStep("landlord"),
  blankStep("repair"),
];

export const START: Plan[] = [
  {
    id: "water", name: "Water coming in", message: "Water is coming through my bedroom ceiling", level: "urgent", night: "same", on: false,
    repairCost: 420, temporaryCost: 180, temporary: "a temporary cover on the roof", steps: [],
  },
  {
    id: "fire", name: "Fire or smoke", message: "There's smoke coming from the kitchen", level: "danger", night: "same", on: true,
    repairCost: 900, temporaryCost: 140, temporary: "an electrician to make the flat safe",
    steps: [
      { ...blankStep("safety"), text: "Get everyone out now and call 999. Close doors behind you if you can. Don't go back in for anything." },
      blankStep("ask"),
    ],
  },
  {
    id: "gas", name: "Smell of gas", message: "I can smell gas in the hallway", level: "danger", night: "same", on: true,
    repairCost: 140, temporaryCost: 90, temporary: "a gas engineer to make it safe",
    steps: [
      { ...blankStep("safety"), text: "Don't touch any switches or use a flame. Open the windows, get everyone outside, then call the National Gas Emergency Service on 0800 111 999." },
      blankStep("tell"), blankStep("quote", "gas engineer"), blankStep("repair"),
    ],
  },
  {
    id: "heating", name: "No heating or hot water", message: "The boiler's stopped and it's freezing", level: "urgent", night: "same", on: true,
    repairCost: 310, temporaryCost: 60, temporary: "two electric heaters",
    steps: [
      { ...blankStep("safety"), text: "Sorry, that's miserable. Is anyone at home very young, elderly or unwell? I'm finding an engineer now." },
      { ...blankStep("quote", "heating engineer"), tries: 2 },
      { ...blankStep("temporary"), cap: 100, only: "always" },
      { ...blankStep("landlord"), wait: 8 },
      blankStep("repair"),
    ],
  },
  {
    id: "tap", name: "Dripping tap", message: "The kitchen tap won't stop dripping", level: "later", night: "morning", on: true,
    repairCost: 85, temporaryCost: 40, temporary: "a plumber to turn it off",
    steps: [
      { ...blankStep("safety"), text: "Thanks for telling me. It's not urgent, so I'll find you a plumber in working hours." },
      { ...blankStep("quote", "plumber"), tries: 3 }, blankStep("landlord"), blankStep("repair"),
    ],
  },
];

export const newPlan = (): Plan => ({
  id: `p${++made}`, name: "", message: "", level: "urgent", night: "same", on: false, steps: [],
  repairCost: 320, temporaryCost: 120, temporary: "a temporary fix",
});
