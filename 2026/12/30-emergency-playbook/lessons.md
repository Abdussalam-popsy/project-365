# Lessons: emergency playbook

## The big idea

A plan is **data**, not code. "Ring up to two roofers" is stored as `{ kind: "quote", trade: "roofer", tries: 2 }`. One function, `run`, reads that data and works out what happens. So the manager can change a menu and the behaviour changes, with nobody writing new code.

| File | Its job |
|---|---|
| `src/plans.ts` | The shape of a plan, and the starting ones |
| `src/engine.ts` | Reads a plan and works out what happens |
| `src/state.ts` | Everything that can change, and how |
| `src/App.tsx` | The menu, the plan list, Properties and Contacts |
| `src/PlanEditor.tsx` | Editing steps, and the 12-situation grid |
| `src/Phones.tsx` | The "Try it" panel and the three phones |
| `src/Jobs.tsx` | Decisions, history and the suggested change |

<details>
<summary>@file: src/engine.ts (start here)</summary>

[Open the file](./src/engine.ts).

**`run(plan, now, decisions)` is a pure function.** Pure means the same inputs always give the same answer, and it changes nothing outside itself. It returns a list of events, plus a `stop` if it needs the manager.

**Trace one value.** Water comes in, and the landlord is silent.

1. `quote` sets `price` to `{ repair: 420, temporary: 180 }` and moves `at` on 21 minutes.
2. `landlord` sees 420 is more than the limit of 250, so it messages them. `at` moves on 4 hours.
3. `otherwise` is `"ask"`, so `askLeah` runs. `decisions` is empty, so it throws `Stopped`.
4. `run` catches that and returns `stop`.

**What happens when she decides?** The whole plan runs again from the start with `decisions = ["temporary"]`. This time step 3 finds an answer and carries on. Replaying from the start is simpler than pausing halfway, because there is no half-finished state to store.

**Why throw?** The stop can happen deep inside a step. Throwing jumps straight out of the loop. We only catch our own `Stopped`; a real bug is thrown again so it isn't hidden.

**`everySituation`** builds every mix: 3 contractor answers × 4 landlord and price pairs = 12. Because `run` is pure and fast, the grid just calls it 12 times.

**`improve`** returns a changed copy of the plan. The screen then runs that copy against the same situation, so "this would have finished without you" is worked out, not assumed.

</details>

<details>
<summary>@file: src/state.ts</summary>

[Open the file](./src/state.ts).

**A job keeps its own copy of the plan.** If you edit the plan later, the job's history doesn't change.

**Results are never stored.** `resultOf(job)` works them out from the plan, situation and decisions. Only `shown`, the number of events revealed so far, is saved.

**Undo** works because every change makes a new plan and leaves the old one alone. `past` keeps the old ones, and Undo puts the last one back.

**`plan === job.plan`** asks "is this the very same object?". Any edit makes a new object, so old results disappear from the editor as soon as the plan changes.

</details>

<details>
<summary>@file: src/PlanEditor.tsx</summary>

[Open the file](./src/PlanEditor.tsx).

**`Sentence`** draws each step as a sentence with menus inside it. `menu()` is a small helper that builds one menu, so every step doesn't repeat the same code.

**`warnings`** looks at the order of the steps. `findIndex` gives a step's position, or `-1` if it's missing. A danger-to-life plan that doesn't start with safety gets a warning.

</details>

<details>
<summary>@file: src/App.tsx, src/Phones.tsx and src/Jobs.tsx</summary>

**The timer in `App`** adds 1 to `shown` every 0.9 seconds until there is nothing left. The `return () => clearTimeout(timer)` line cancels the old timer, so two can't run at once.

**In `Phones`,** `state.tab ?? last speaker` means "use the tab you picked, or follow whoever spoke last". `??` only moves on when the left side is empty.

**In `Jobs`,** `Learn` appears once a job is settled. It offers a change only if the plan hasn't been edited since.

</details>

<details>
<summary>@file: src/index.css</summary>

**The layout is one grid with three columns:** menu, page, phones. Below 1180px the menu moves to the top. Below 800px everything stacks.

**The step numbers** come from a CSS counter, so they renumber themselves when a step moves.

</details>

## Try this yourself

In "Water coming in", change "Ring one roofer" to "up to two". Before you look: how many more squares turn green?

**Answer:** the middle row now matches the top row, because the second roofer gets rung. With the usual steps that takes it from 2 to 4 of 12.

## What this doesn't do

It doesn't send real messages or read free text. Contractor replies and prices are made up, and the 12 situations are the ones I chose, not every way a job can go wrong.
