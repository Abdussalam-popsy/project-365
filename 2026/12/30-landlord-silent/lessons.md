# Lessons from this experiment

## The idea in plain English

Two people share one story. The tenant's phone and the manager's screen are two *views* of the same state, so a message Leah edits is the message Tomos gets. The manager's view moves through three steps: **decide → check → done**. Nothing talks to a server. Clicking a button sends an *action* to one function, which returns the next *state*, and React redraws the screen from it.

| File | Job |
| --- | --- |
| `src/story.ts` | The facts: prices, times, choices and messages |
| `src/state.ts` | The rules: what each click is allowed to change |
| `src/App.tsx` | The story steps and the manager's view |
| `src/TenantView.tsx` | The tenant's phone |
| `src/CeilingPhoto.tsx` | The drawn stain |
| `src/index.css` | The look |

<details>
<summary>@file: src/story.ts — explained</summary>

[Open the file](./src/story.ts).

**Times are plain numbers.** They count minutes from midnight on 31 December. `NOW = 12 * 60` is 720, or 12:00. Yesterday is negative: `REPORTED = 7 * 60 - DAY` is `420 - 1440 = -1020`. So "how long ago" is a subtraction: `720 - (-1020) = 1740` minutes, and `1740 / 60 = 29` hours.

**`clock(at)`** turns a number back into `"07:00"`. In JavaScript `-1020 % 1440` stays negative, so the code adds a day and takes the remainder again: `(-1020 + 1440) % 1440 = 420`, which is 07:00.

**`type Choice = "cover" | "repair" | "chase"`** is a union: only those three strings are allowed. A typo such as `"covr"` fails the build.

**`options(approved)`** is a function because the choices change once the landlord replies. `spent` is money committed if you confirm; `pending` may still follow.

</details>

<details>
<summary>@file: src/state.ts — explained</summary>

[Open the file](./src/state.ts).

A **reducer** takes the current state and an action, and returns the next state: `(state, action) => state`.

`{ ...state, stage: "check" }` copies every field, then replaces `stage`. The original is never changed, which is how React knows something is new.

**Guards** sit at the top of risky cases. `if (option.needsReason && !reason) return state;` means going over the limit without a reason does nothing, even if the button were somehow clicked. The disabled button is a hint; this line is the rule.

**`record()`** adds entries and moves the clock. `Math.max(at, state.now + 1)` stops time running backwards if the demo buttons are pressed in an unusual order.

**Trace one value.** Press "Roofer raises the price":

1. `App.tsx` dispatches `{ type: "priceRises" }`.
2. The reducer sets `price: "raised"` and adds two entries at 15:10.
3. `totals()` in `App.tsx` adds `310 - 180 = 130`, so `180` becomes `310`.
4. The bar draws `310 / 750 = 41%` wide, past the limit line at `250 / 750 = 33%`.

</details>

<details>
<summary>@file: src/App.tsx — explained</summary>

[Open the file](./src/App.tsx).

**`useReducer(reducer, START)`** returns the current state and `dispatch`, the function that sends actions.

**`{state.stage === "check" && <Check … />}`** draws `<Check>` only when the left side is true.

**`key={o.id}`** gives each list item a stable identity so React can match old and new items. On `<main key={run}>` it does a different job: Restart changes `run`, so React rebuilds that area and clears anything typed.

**`heading.current?.focus()`** moves keyboard and screen-reader users to the new heading after each step. `?.` means "only if it exists".

**`+e.target.value`** turns the select's text `"4"` into the number `4`. Without the `+`, later sums could join text instead of adding.

</details>

<details>
<summary>@file: src/TenantView.tsx — explained</summary>

[Open the file](./src/TenantView.tsx).

**`CHAT` is a list of lists.** Each inner list is one step: what Tomos sends, then the replies. `CHAT[state.step]?.[0]` is the next thing he can send. At step 0 that is "Water is coming through my bedroom ceiling". After the last step nothing is left, `?.` gives `undefined`, and the Send button disappears.

**`[...CHAT.slice(0, state.step).flat(), ...state.toTomos]`** builds the visible chat. `slice(0, 2)` takes steps 0 and 1, `flat()` joins them into one list, and `toTomos` adds anything sent after Leah decides.

**Trace one value.** Leah edits Tomos's message. The `edit` action updates `drafts`, `send` copies that text into `toTomos`, and this file draws it as a bubble. The text lives in one place, so the two views can't disagree.

**The day label** appears when one bubble's time is negative (yesterday) and the next isn't: `bubbles[i - 1].at < 0 !== b.at < 0`.

</details>

<details>
<summary>@file: src/CeilingPhoto.tsx — explained</summary>

[Open the file](./src/CeilingPhoto.tsx).

Both photos are the same SVG. Only `scale` changes: `0.62` or `1.25`, so the second stain is about twice as wide. `feTurbulence` makes noise and `feDisplacementMap` pushes the ellipse edges around with it, so they look like water rather than geometry. `useId()` gives each copy its own filter name, because ids must be unique on a page.

</details>

<details>
<summary>@file: src/index.css — explained</summary>

[Open the file](./src/index.css).

**`grid-template: minmax(0, 1fr) auto / minmax(0, 1fr) 440px`** reads as rows, then columns. The left column takes what is left after the 440px record. `minmax(0, …)` lets it shrink instead of being pushed wide by long text.

**The striped bar** is a `repeating-linear-gradient`: 2px of blue, then white until 7px, repeated at an angle. Solid means committed and striped means it might follow.

**The colours** at the top (`--deep`, `--teal`, `--mint`) follow aloft.so. Each is named once in `:root` and used by name, so a rebrand means changing a few lines.

**`@media (max-height: 880px)`** tightens spacing on shorter shared screens, so the main button stays in view.

</details>

<details>
<summary>Try one small change</summary>

In `src/story.ts`, change `LIMIT` from `250` to `150`. **Predict:** where does the red line move, and what does the rule step say?

**Answer:** the line moves from 33% to 20% (`150 / 750`), so the £180 cover is now over the limit. The rule starts with a £150 cap and says it would still have asked you. But the sentence "Within the landlord's £250 limit" doesn't change, because it is written as text. That is a real weakness: a fact typed twice can disagree with itself.

Change it back to `250`.

</details>

## Run and check

```bash
npm install
npm run dev
```

```bash
npm run build
```

`build` checks the types first, then makes `dist/`. In the browser, send Tomos's four messages first. Then try each of the three choices, press "Landlord approves" before and after sending, and confirm that going over the limit asks for a reason.
