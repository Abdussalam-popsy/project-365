import {
  type Bubble, type Choice, type Draft, type Entry, COVER_REVISED, HISTORY, LIMIT, NOW, REPAIR, TENANT_STEPS, draftsFor, options, reasonsFor,
} from "./story";

export type Rule = { hours: number; cap: number };
export type RuleStatus = "offered" | "on" | "off" | "declined";

export type State = {
  view: "tenant" | "manager";
  step: number; // how many of Tomos's messages have been sent
  toTomos: Bubble[]; // what he receives once the manager has decided
  stage: "decide" | "check" | "done";
  now: number;
  approved: false | "before" | "after"; // when the landlord replied, relative to your decision
  interrupted: boolean; // her reply arrived while you were checking messages
  choice: Choice;
  drafts: Draft[];
  log: Entry[];
  rule: Rule;
  ruleStatus: RuleStatus;
  price: "agreed" | "raised" | "accepted" | "held"; // the roofer's price for the cover
};

export type Action =
  | { type: "view"; view: State["view"] }
  | { type: "tenantSends" }
  | { type: "choose"; choice: Choice }
  | { type: "check" }
  | { type: "back" }
  | { type: "edit"; index: number; body: string }
  | { type: "send"; reason: string }
  | { type: "landlordApproves" }
  | { type: "priceRises" }
  | { type: "answerPrice"; accept: boolean; reason: string }
  | { type: "setRule"; rule: Partial<Rule> }
  | { type: "ruleStatus"; status: RuleStatus }
  | { type: "restart" };

export const START: State = {
  view: "tenant", step: 0, toTomos: [],
  stage: "decide", now: NOW, approved: false, interrupted: false, choice: "cover", drafts: [],
  log: HISTORY, rule: { hours: 4, cap: LIMIT }, ruleStatus: "offered", price: "agreed",
};

// Returns a copy of the state with the clock moved on and new entries on the record.
function record(state: State, at: number, entries: Omit<Entry, "id" | "at">[]): State {
  const now = Math.max(at, state.now + 1);
  const added = entries.map((e, i) => ({ ...e, id: `new-${state.log.length + i}`, at: now }));
  return { ...state, now, log: [...state.log, ...added] };
}

const called = (to: Draft["to"]) => (to === "Tomos" ? to : `the ${to.toLowerCase()}`);

const names = (list: string[]) =>
  list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "view":
      // Opening the manager's view part-way through skips to the point where Aloft asks for help.
      return { ...state, view: action.view, step: action.view === "manager" ? TENANT_STEPS : state.step };

    case "tenantSends":
      return { ...state, step: Math.min(state.step + 1, TENANT_STEPS) };

    case "choose":
      return state.stage === "decide" ? { ...state, choice: action.choice } : state;

    case "check":
      return { ...state, stage: "check", interrupted: false, drafts: draftsFor(state.choice, !!state.approved) };

    case "back":
      return { ...state, stage: "decide" };

    case "edit":
      return { ...state, drafts: state.drafts.map((d, i) => (i === action.index ? { ...d, body: action.body } : d)) };

    case "send": {
      if (state.stage !== "check") return state;
      const option = options(!!state.approved).find((o) => o.id === state.choice)!;
      const reason = action.reason.trim();
      if (option.needsReason && !reason) return state;
      const original = draftsFor(state.choice, !!state.approved);
      const edited = state.drafts.filter((d, i) => d.body !== original[i].body).map((d) => called(d.to));
      const body = state.drafts.find((d) => d.to === "Tomos")!.body;
      return record({ ...state, stage: "done", toTomos: [{ from: "Leah", at: Math.max(NOW + 2, state.now + 1), text: body }] }, NOW + 2, [
        {
          who: "You", text: `Chose “${option.title}”.`,
          detail: `${option.authority}${reason ? ` Your reason: ${reason}` : ""}`,
        },
        { who: "Aloft", text: "Saved what you were shown.", detail: `${reasonsFor(!!state.approved).map((r) => r.text).join(". ")}.` },
        {
          who: "Aloft", text: `Messaged ${names(state.drafts.map((d) => called(d.to)))}.`,
          detail: edited.length ? `You edited the message to ${names(edited)}` : "Sent as you approved them",
        },
      ]);
    }

    case "landlordApproves": {
      if (state.approved) return state;
      const reply = { who: "Landlord" as const, text: "“Sorry, just landed. Yes, go ahead with the repair.”", detail: `Approved £${REPAIR}` };
      if (state.stage !== "done") {
        // Nothing has been sent, so go back and choose again with the new facts.
        return record(
          { ...state, stage: "decide", approved: "before", interrupted: state.stage === "check", choice: "cover", drafts: [] },
          state.now + 1, [reply],
        );
      }
      const booked: Bubble = { from: "Aloft", at: Math.max(12 * 60 + 40, state.now + 1), text: "Your landlord has approved the full repair. The roofer will do it on Monday 4 January." };
      return record({ ...state, approved: "after", toTomos: state.choice === "repair" ? state.toTomos : [...state.toTomos, booked] }, 12 * 60 + 40, [
        reply,
        state.choice === "repair"
          ? { who: "Aloft", text: "Added the landlord's approval to your decision." }
          : { who: "Aloft", text: "Booked the roofer for the repair and told Tomos.", detail: "Monday 4 January, £420" },
      ]);
    }

    case "priceRises": {
      if (!canRaisePrice(state)) return state;
      return record({ ...state, price: "raised" }, 15 * 60 + 10, [
        { who: "Roofer", text: `“Two tiles have gone, not one. It'll be £${COVER_REVISED} to cover.”` },
        { who: "Aloft", text: "Asked the roofer to hold, and stopped to ask you.", detail: `£${COVER_REVISED} is over the £${LIMIT} limit` },
      ]);
    }

    case "answerPrice": {
      if (state.price !== "raised" || (action.accept && !action.reason.trim())) return state;
      const partial: Bubble = { from: "Aloft", at: state.now + 2, text: "The roofer can only cover the worst part of the roof today, so a little water may still get in. Please keep the area clear and tell me if it gets worse." };
      return record({ ...state, price: action.accept ? "accepted" : "held", toTomos: action.accept ? state.toTomos : [...state.toTomos, partial] }, state.now + 2, action.accept
        ? [
            { who: "You", text: `Approved £${COVER_REVISED} for the cover.`, detail: `£${COVER_REVISED - LIMIT} over the limit. Your reason: ${action.reason.trim()}` },
            { who: "Aloft", text: "Told the roofer to go ahead, and told the landlord.", detail: `Total could now reach £${COVER_REVISED + REPAIR}` },
          ]
        : [
            { who: "You", text: "Kept the roofer to £180." },
            { who: "Aloft", text: "Asked the roofer to cover the worst part, and warned Tomos." },
          ]);
    }

    case "setRule":
      return { ...state, rule: { ...state.rule, ...action.rule } };

    case "ruleStatus": {
      const next = { ...state, ruleStatus: action.status };
      if (action.status === "on") {
        const what = state.choice === "chase" ? `ask you after ${state.rule.hours} hours` : `cover up to £${state.rule.cap} after ${state.rule.hours} hours`;
        return record(next, state.now + 1, [{ who: "You", text: `Turned on a rule: ${what}.` }]);
      }
      if (action.status === "off") return record(next, state.now + 1, [{ who: "You", text: "Turned the rule off." }]);
      return next;
    }

    case "restart":
      return START;
  }
}

export const canRaisePrice = (s: State) => s.stage === "done" && s.choice === "cover" && s.price === "agreed";
