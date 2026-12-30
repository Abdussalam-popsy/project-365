import { improve, run, type Choice, type Person, type Situation } from "./engine";
import { basics, blankStep, newPlan, START, type Kind, type Plan, type Step } from "./plans";

export type Page = "playbook" | "plan" | "needs" | "job" | "jobs" | "properties" | "contacts";

// A job keeps its own copy of the plan, so editing the plan later
// doesn't rewrite what already happened.
export type Job = { id: number; plan: Plan; situation: Situation; decisions: Choice[]; shown: number };

export type State = {
  page: Page;
  planId: string;
  jobId: number;
  plans: Plan[];
  jobs: Job[]; // newest first
  situation: Situation;
  picked: string; // the plan whose message Tomos is about to send
  tab: Person | null; // null follows whoever spoke last
  past: Plan[]; // earlier versions, for Undo
  improved: number[]; // jobs whose suggested change was used
};

export const initial: State = {
  page: "playbook", planId: "water", jobId: 0, plans: START, jobs: [],
  situation: { landlord: "silent", contractor: "first", price: "usual", time: "day", limit: 250 },
  picked: "water", tab: null, past: [], improved: [],
};

export type Action =
  | { type: "go"; page: Page }
  | { type: "openPlan"; id: string }
  | { type: "openJob"; id: number }
  | { type: "createPlan" }
  | { type: "editPlan"; patch: Partial<Plan> }
  | { type: "useBasics" }
  | { type: "addStep"; kind: Kind }
  | { type: "editStep"; id: string; patch: Partial<Step> }
  | { type: "moveStep"; id: string; by: -1 | 1 }
  | { type: "removeStep"; id: string }
  | { type: "undo" }
  | { type: "situation"; patch: Partial<Situation> }
  | { type: "pick"; id: string }
  | { type: "tab"; tab: Person }
  | { type: "send"; situation?: Situation; planId?: string }
  | { type: "tick" }
  | { type: "skip" }
  | { type: "decide"; id: number; choice: Choice }
  | { type: "improve"; id: number }
  | { type: "restart" };

export const planOf = (s: State) => s.plans.find((p) => p.id === s.planId)!;
export const resultOf = (j: Job) => run(j.plan, j.situation, j.decisions);
export const isPlaying = (j: Job) => j.shown < resultOf(j).events.length;
export const needsYou = (j: Job) => !isPlaying(j) && !!resultOf(j).stop;

const changePlan = (s: State, next: Plan): State => {
  const before = s.plans.find((p) => p.id === next.id)!;
  return { ...s, past: [...s.past, before], plans: s.plans.map((p) => (p.id === next.id ? next : p)) };
};
const changeSteps = (s: State, f: (steps: Step[]) => Step[]) => {
  const p = planOf(s), steps = f(p.steps);
  return changePlan(s, { ...p, steps, on: steps.length > 0 && (p.on || p.steps.length === 0) });
};
const finish = (j: Job): Job => ({ ...j, shown: resultOf(j).events.length });

export function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "go": return { ...s, page: a.page };
    case "openPlan": return { ...s, page: "plan", planId: a.id, picked: a.id };
    case "openJob": return { ...s, page: "job", jobId: a.id };
    case "createPlan": {
      const p = newPlan();
      return { ...s, page: "plan", planId: p.id, plans: [...s.plans, p], picked: p.id };
    }
    case "editPlan": return changePlan(s, { ...planOf(s), ...a.patch });
    case "useBasics": return changeSteps(s, () => basics(planOf(s)));
    case "addStep": return changeSteps(s, (l) => [...l, blankStep(a.kind, l.find((x) => x.kind === "quote")?.trade)]);
    case "editStep": return changeSteps(s, (l) => l.map((x) => (x.id === a.id ? { ...x, ...a.patch } : x)));
    case "moveStep": return changeSteps(s, (l) => {
      const i = l.findIndex((x) => x.id === a.id), next = [...l];
      if (!next[i + a.by]) return l;
      [next[i], next[i + a.by]] = [next[i + a.by], next[i]];
      return next;
    });
    case "removeStep": return changeSteps(s, (l) => l.filter((x) => x.id !== a.id));
    case "undo": {
      const last = s.past[s.past.length - 1];
      return last ? { ...s, past: s.past.slice(0, -1), planId: last.id, plans: s.plans.map((p) => (p.id === last.id ? last : p)) } : s;
    }
    case "situation": return { ...s, situation: { ...s.situation, ...a.patch } };
    case "pick": return { ...s, picked: a.id };
    case "tab": return { ...s, tab: a.tab };
    case "send": {
      const situation = a.situation ?? s.situation, id = a.planId ?? s.picked;
      const plan = s.plans.find((p) => p.id === id)!;
      const job: Job = { id: s.jobs.length + 1, plan, situation, decisions: [], shown: 1 };
      return { ...s, situation, picked: id, tab: null, jobs: [job, ...s.jobs.map(finish)] };
    }
    case "tick": return { ...s, jobs: s.jobs.map((j, i) => (i === 0 && isPlaying(j) ? { ...j, shown: j.shown + 1 } : j)) };
    case "skip": return { ...s, jobs: s.jobs.map(finish) };
    case "decide": {
      const jobs = s.jobs.map((j) => {
        if (j.id !== a.id) return j;
        const next = { ...j, decisions: [...j.decisions, a.choice] };
        return j === s.jobs[0] ? next : finish(next);
      });
      return { ...s, tab: null, jobs };
    }
    case "improve": {
      const job = s.jobs.find((j) => j.id === a.id)!;
      const better = improvement(job);
      if (!better) return s;
      return { ...changePlan(s, better.plan), page: "plan", planId: job.plan.id, picked: job.plan.id, improved: [...s.improved, job.id] };
    }
    case "restart": return initial;
  }
}

// The change that would have avoided this job's first stop.
export const improvement = (job: Job) => {
  const { stop } = run(job.plan, job.situation);
  return stop && improve(job.plan, stop, job.situation);
};
