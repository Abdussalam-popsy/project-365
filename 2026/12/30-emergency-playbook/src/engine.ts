// Reads a plan and works out what would happen. It is a plain function:
// the same plan, situation and decisions always give the same result.
import { ADDRESS, blankStep, type Plan, type Step, type Trade } from "./plans";

export type Situation = {
  landlord: "replies" | "silent";
  contractor: "first" | "second" | "none";
  price: "usual" | "high";
  time: "day" | "night";
  limit: number; // what Aloft may spend without asking this landlord
};

export type Person = "Tomos" | "Landlord" | "Contractor";
export type Event = {
  at: number; // minutes since midnight
  step: string | null;
  // A message belongs to one person's phone. A note is for the manager.
  chat?: Person;
  from?: Person | "Aloft" | "Leah";
  text: string;
  tone?: "good" | "stop" | "you";
};

export type Choice = "temporary" | "repair" | "wait" | "outside" | "skip" | "mine";
export type Option = { choice: Choice; title: string; detail: string };
export type Reason = "noPlan" | "noReply" | "nobody" | "price" | "asked" | "nothingBooked";
export type Stop = { reason: Reason; step: string | null; title: string; detail: string; options: Option[] };
export type Result = { events: Event[]; stop: Stop | null; outcome: "repair" | "safe" | "yours" | "stopped"; trade: Trade };

export const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const day = (m: number) => (m >= 1440 ? "tomorrow " : "") + clock(m);
const hours = (n: number) => `${n} hour${n === 1 ? "" : "s"}`;
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

class Stopped extends Error {
  constructor(public stop: Stop) { super(stop.title); }
}

export function run(plan: Plan, now: Situation, decisions: Choice[] = []): Result {
  const events: Event[] = [];
  const trade: Trade = plan.steps.find((s) => s.kind === "quote")?.trade ?? (plan.id === "fire" ? "electrician" : "plumber");
  const temporaryPrice = now.price === "high" ? Math.round((plan.temporaryCost * 1.7) / 10) * 10 : plan.temporaryCost;
  const repairPrice = now.price === "high" ? Math.round((plan.repairCost * 1.3) / 10) * 10 : plan.repairCost;
  let at = now.time === "night" ? 2 * 60 + 10 : 9 * 60 + 10;
  let price: { repair: number; temporary: number } | null = null;
  let approved = false, repair = false, safe = false, yours = false, used = 0;
  let step: string | null = null;

  const note = (text: string, tone?: Event["tone"]) => events.push({ at, step, text, tone });
  const say = (chat: Person, from: Event["from"], text: string) => events.push({ at, step, chat, from, text });

  const bookTemporary = (sender: "Aloft" | "Leah" = "Aloft") => {
    price ??= { repair: repairPrice, temporary: temporaryPrice };
    safe = true;
    say("Contractor", sender, `Please go ahead with ${plan.temporary} at ${ADDRESS}, £${price.temporary}. If the price changes, stop and tell me first.`);
    if (!approved) say("Landlord", sender, `I've booked ${plan.temporary} for £${price.temporary} to stop things getting worse. I still need your approval for the full repair.`);
    say("Tomos", sender, `I've booked ${plan.temporary}. It'll be with you by ${day(at + 120)}.`);
    note(`Booked ${plan.temporary} for £${price.temporary}`, "good");
  };
  const bookRepair = (sender: "Aloft" | "Leah" = "Aloft") => {
    price ??= { repair: repairPrice, temporary: temporaryPrice };
    repair = true;
    say("Contractor", sender, `The £${price.repair} repair at ${ADDRESS} is approved. Please do it tomorrow at 10:00.`);
    say("Tomos", sender, `The full repair is booked for tomorrow at 10:00.`);
    note(`Booked the repair for £${price.repair}, tomorrow at 10:00`, "good");
  };

  // Stop for the manager. If they've already decided, carry on with that.
  const askLeah = (reason: Reason, title: string, detail: string, choices: Choice[]) => {
    const cost = price ?? { repair: repairPrice, temporary: temporaryPrice };
    const over = (n: number) => (n > now.limit ? `£${n - now.limit} over the landlord's £${now.limit} limit, so it's on your authority.` : `Inside the landlord's £${now.limit} limit.`);
    const all: Record<Choice, Omit<Option, "choice">> = {
      temporary: { title: `Book ${plan.temporary}, £${cost.temporary}`, detail: over(cost.temporary) },
      repair: { title: `Approve the full repair, £${cost.repair}`, detail: over(cost.repair) },
      wait: { title: "Give the landlord 4 more hours", detail: "Nothing is spent, but the problem carries on." },
      outside: { title: `Try a ${trade} who isn't on your list`, detail: "They usually charge about £60 more." },
      skip: { title: "Carry on without the temporary fix", detail: "The plan moves to its next step." },
      mine: { title: "I'll handle it myself", detail: "Aloft stops and leaves the job with you." },
    };
    const picked = decisions[used++];
    if (!picked) {
      note(title, "stop");
      throw new Stopped({ reason, step, title, detail, options: choices.map((c) => ({ choice: c, ...all[c] })) });
    }
    note(title, "stop");
    at += 6;
    note(`You chose: ${all[picked].title}`, "you");
    if (picked === "temporary") bookTemporary("Leah");
    if (picked === "repair") { approved = true; bookRepair("Leah"); }
    if (picked === "mine") { yours = true; say("Tomos", "Leah", "Hi Tomos, it's Leah. I'm looking after this myself and I'll call you in a few minutes."); }
    if (picked === "outside") { at += 40; price = { repair: cost.repair + 60, temporary: cost.temporary + 60 }; say("Contractor", "Contractor", `I'm free. £${price.repair} to fix it, or £${price.temporary} for ${plan.temporary}.`); note(`Found a ${trade}: £${price.repair}, or £${price.temporary} for now`); }
    if (picked === "wait") {
      at += 150; say("Tomos", "Tomos", "Any news? It's getting worse.");
      at += 90; say("Landlord", "Landlord", "Sorry, just landed. Yes, go ahead."); approved = true;
      note("The landlord approved, 4 hours later");
    }
  };

  const take = (s: Step) => {
    if (s.kind === "safety") {
      at += 1; say("Tomos", "Aloft", s.text || "");
      at += 3; say("Tomos", "Tomos", plan.level === "danger" ? "OK, we're outside now." : "OK, thanks.");
      note("Tomos has read it and replied");
    } else if (s.kind === "quote") {
      const tries = s.tries ?? 1;
      const free = now.contractor === "first" ? 1 : now.contractor === "second" ? 2 : 99;
      for (let n = 1; n <= tries; n++) {
        at += 1; say("Contractor", "Aloft", `${n > 1 ? `To the ${["", "", "second", "third"][n]} ${s.trade}: ` : ""}A tenant at ${ADDRESS} says “${plan.message}”. Are you free, and what would it cost?`);
        at += 20;
        if (n === free) {
          price = { repair: repairPrice, temporary: temporaryPrice };
          say("Contractor", "Contractor", `Yes. £${price.repair} to fix it properly, or £${price.temporary} for ${plan.temporary}.`);
          note(`£${price.repair} to repair, or £${price.temporary} for ${plan.temporary}`);
          return;
        }
        say("Contractor", "Contractor", "Sorry, I'm fully booked.");
      }
      askLeah("nobody", `No ${s.trade} is free`, `Aloft rang ${tries === 1 ? "the only one this plan allows" : `all ${tries} this plan allows`} and got a no.`, ["outside", "mine"]);
    } else if (s.kind === "landlord") {
      if (approved) return note("Already approved");
      if (price && price.repair <= now.limit) { approved = true; return note(`£${price.repair} is inside the £${now.limit} limit, so there was no need to ask`); }
      say("Landlord", "Aloft", `A tenant at ${ADDRESS} says “${plan.message}”. ${price ? `The repair is £${price.repair}, over your £${now.limit} limit. ` : ""}Can I go ahead? Reply YES to approve.`);
      if (now.landlord === "replies") { at += 55; say("Landlord", "Landlord", "Yes, go ahead."); approved = true; return note("The landlord approved"); }
      at += (s.wait ?? 4) * 60; say("Landlord", "Aloft", "I tried to call you just now. Please reply as soon as you can.");
      if (s.otherwise === "next") return note(`No reply after ${hours(s.wait ?? 4)}, so the plan carried on`);
      askLeah("noReply", `The landlord hasn't replied in ${hours(s.wait ?? 4)}`, `Aloft messaged and called. ${price ? `The £${price.repair} repair is over the £${now.limit} limit, so it can't approve it.` : "It can't approve the repair without them."}`, safe ? ["repair", "wait", "mine"] : ["temporary", "repair", "wait", "mine"]);
    } else if (s.kind === "temporary") {
      if (safe || repair) return note("Not needed, help is already booked");
      if (s.only === "noApproval" && approved) return note("Not needed, the repair is approved");
      const cap = Math.min(s.cap ?? now.limit, now.limit);
      const cost = price?.temporary ?? temporaryPrice;
      if (!price) return askLeah("price", "There's no price for a temporary fix", "This plan never asked a contractor for one.", ["temporary", "skip", "mine"]);
      if (cost > cap) return askLeah("price", `The temporary fix costs £${cost}`, `This plan can spend up to £${cap} on one.`, ["temporary", "skip", "mine"]);
      bookTemporary();
    } else if (s.kind === "repair") {
      if (repair) return note("Already booked");
      if (!approved && price && price.repair <= now.limit) { approved = true; }
      if (approved) return void bookRepair();
      if (safe) return note("Waiting for the landlord. It's safe until then");
      askLeah("nothingBooked", "The repair isn't approved", "Nobody has said yes to the cost, so nothing is booked.", ["temporary", "repair", "mine"]);
    } else if (s.kind === "tell") {
      note("Sent you a notification. No reply needed");
    } else {
      askLeah("asked", `${plan.name} needs your decision`, "This plan always stops here for you.", safe || repair ? ["mine"] : ["temporary", "repair", "mine"]);
    }
  };

  say("Tomos", "Tomos", plan.message);
  try {
    if (!plan.on || !plan.steps.length) askLeah("noPlan", `There's no plan for “${plan.name}”`, "Aloft doesn't know what it's allowed to do, so it passed this straight to you.", ["mine"]);
    let held = plan.night === "same" || now.time === "day";
    for (const s of plan.steps) {
      if (yours) break;
      step = s.id;
      if (!held && s.kind !== "safety") {
        held = true;
        say("Tomos", "Aloft", "I'll get this moving at 07:00.");
        at = 7 * 60;
      }
      take(s);
    }
    step = null;
    if (!repair && !safe && !yours) askLeah("nothingBooked", "The plan ended with nothing booked", "Tomos still has the problem and there are no steps left.", ["temporary", "repair", "mine"]);
  } catch (e) {
    if (!(e instanceof Stopped)) throw e;
    return { events, stop: e.stop, outcome: "stopped", trade };
  }
  return { events, stop: null, outcome: yours ? "yours" : repair ? "repair" : "safe", trade };
}

/* Every mix of landlord, contractor and price: 12 situations. */
export const CONTRACTORS = ["first", "second", "none"] as const;
export const COLUMNS = [
  { landlord: "replies", price: "usual" }, { landlord: "replies", price: "high" },
  { landlord: "silent", price: "usual" }, { landlord: "silent", price: "high" },
] as const;
export const everySituation = (now: Situation) => CONTRACTORS.map((contractor) => COLUMNS.map((c) => ({ ...now, ...c, contractor })));
export const handledAlone = (plan: Plan, now: Situation) => everySituation(now).flat().filter((s) => !run(plan, s).stop).length;

/* After a stop: one change to the plan that could avoid it next time. */
export function improve(plan: Plan, stop: Stop, now: Situation): { plan: Plan; text: string } | null {
  const steps = [...plan.steps];
  const i = steps.findIndex((s) => s.id === stop.step);
  if (stop.reason === "noReply") {
    steps[i] = { ...steps[i], otherwise: "next" };
    const has = steps.some((s) => s.kind === "temporary");
    if (!has) steps.splice(i + 1, 0, blankStep("temporary"));
    return { plan: { ...plan, steps }, text: has ? "If the landlord doesn't reply, carry on with the plan. The repair still waits for them." : "If the landlord doesn't reply, book a temporary fix up to £250. The repair still waits for them." };
  }
  if (stop.reason === "nobody" && (steps[i].tries ?? 1) < 3) {
    steps[i] = { ...steps[i], tries: 3 };
    return { plan: { ...plan, steps }, text: `Ring up to 3 ${steps[i].trade}s before stopping.` };
  }
  if (stop.reason === "price" && (steps[i].cap ?? 0) < now.limit) {
    steps[i] = { ...steps[i], cap: 250 };
    return { plan: { ...plan, steps }, text: "Let this plan spend up to £250 on a temporary fix." };
  }
  if (stop.reason === "nothingBooked") {
    const missing = (["quote", "landlord", "repair"] as const).filter((k) => !steps.some((s) => s.kind === k));
    if (!missing.length) return null;
    return { plan: { ...plan, steps: [...steps, ...missing.map((k) => blankStep(k))] }, text: "Add the missing steps: get a price, ask the landlord and book the repair." };
  }
  return null;
}

export const personName = (p: Person, trade: Trade) => (p === "Contractor" ? capital(trade) : p);
