import { useEffect, useRef, type ReactNode } from "react";
import type { Props } from "./App";
import { CONTRACTORS, everySituation, run, type Situation } from "./engine";
import { LEVELS, TRADES, type Kind, type Level, type Plan, type Step } from "./plans";
import { isPlaying, planOf, resultOf } from "./state";

const NAMES: Record<Kind, string> = {
  safety: "Keep the tenant safe", quote: "Find a contractor", landlord: "Ask the landlord", temporary: "Book a temporary fix",
  repair: "Book the full repair", tell: "Let me know", ask: "Stop and ask me",
};

function warnings(p: Plan) {
  const at = (k: Kind) => p.steps.findIndex((s) => s.kind === k);
  const list: string[] = [];
  if (!p.steps.length) return list;
  if (at("safety") !== 0) list.push(p.level === "danger" ? "Lives could be at risk. Make the safety message the first step." : "Most plans should start by checking the tenant is safe.");
  if (p.level === "danger" && at("landlord") >= 0) list.push("This plan can wait hours for a landlord while people may be in danger.");
  if (p.level === "danger" && p.night === "morning") list.push("This is a danger to life, but at night the plan waits until 07:00.");
  for (const k of ["landlord", "temporary"] as const) if (at(k) >= 0 && (at("quote") < 0 || at("quote") > at(k))) list.push(`“${NAMES[k]}” needs a price, so find a contractor first.`);
  return list;
}

export function PlanEditor({ state, dispatch }: Props) {
  const plan = planOf(state);
  const edit = (patch: Partial<Plan>) => dispatch({ type: "editPlan", patch });
  const job = state.jobs.find((j) => j.plan === plan); // only show results for this exact version
  const latest = job === state.jobs[0] ? job : undefined;
  const seen = latest ? resultOf(latest).events.slice(0, latest.shown) : [];
  const running = latest && isPlaying(latest) ? seen[seen.length - 1]?.step : null;
  const list = useRef<HTMLOListElement>(null);

  // Keep the step that's running in view, unless the phone is stacked below it.
  useEffect(() => {
    if (running && innerWidth > 800) list.current?.querySelector(".running")?.scrollIntoView({ block: "center" });
  }, [running]);

  return (
    <>
      <button className="back" onClick={() => dispatch({ type: "go", page: "playbook" })}>All plans</button>
      <header className="split">
        <h1>{plan.name || "New plan"}</h1>
        <div className="tools">
          <button className="plain" disabled={!state.past.length} onClick={() => dispatch({ type: "undo" })}>Undo</button>
          <label className="switch"><input type="checkbox" role="switch" checked={plan.on} disabled={!plan.steps.length} onChange={(e) => edit({ on: e.target.checked })} />{plan.on ? "On" : "Off"}</label>
        </div>
      </header>

      <section className="when">
        <label>What's happened<input id="plan-name" value={plan.name} placeholder="Locked out" onChange={(e) => edit({ name: e.target.value })} /></label>
        <label>What a tenant might say<input id="plan-message" value={plan.message} placeholder="I've lost my keys and can't get in" onChange={(e) => edit({ message: e.target.value })} /></label>
        <label>How serious<select id="plan-level" value={plan.level} onChange={(e) => edit({ level: e.target.value as Level })}>{Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>At night, 22:00 to 07:00<select id="plan-night" value={plan.night} onChange={(e) => edit({ night: e.target.value as Plan["night"] })}><option value="same">Do the same</option><option value="morning">Reply, then wait until 07:00</option></select></label>
      </section>

      <h2>What Aloft does</h2>
      {warnings(plan).map((w) => <p className="warning" key={w}>{w}</p>)}

      {plan.steps.length === 0 ? (
        <div className="empty">
          <p>There are no steps yet, so Aloft passes every report straight to you.</p>
          <button className="primary" onClick={() => dispatch({ type: "useBasics" })}>Start with the usual steps</button>
          <p>Or add your own below.</p>
        </div>
      ) : (
        <ol className="steps" ref={list}>
          {plan.steps.map((s, i) => {
            const result = seen.filter((e) => e.step === s.id && !e.chat);
            const last = result[result.length - 1];
            const stopped = last?.tone === "stop";
            return (
              <li key={s.id} className={running === s.id ? "running" : stopped ? "stopped" : last ? "done" : ""}>
                <div className="body">
                  <h3>{NAMES[s.kind]}</h3>
                  <Sentence step={s} edit={(patch) => dispatch({ type: "editStep", id: s.id, patch })} />
                  {last ? <p className="result">{last.text}</p> : running === s.id && <p className="result">Working on it</p>}
                </div>
                <div className="move">
                  <button aria-label={`Move ${NAMES[s.kind]} up`} disabled={i === 0} onClick={() => dispatch({ type: "moveStep", id: s.id, by: -1 })}><Arrow /></button>
                  <button aria-label={`Move ${NAMES[s.kind]} down`} disabled={i === plan.steps.length - 1} onClick={() => dispatch({ type: "moveStep", id: s.id, by: 1 })}><Arrow down /></button>
                  <button className="remove" aria-label={`Remove ${NAMES[s.kind]}`} onClick={() => dispatch({ type: "removeStep", id: s.id })}>Remove</button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <div className="add" role="group" aria-label="Add a step">
        <span>Add a step</span>
        {(Object.keys(NAMES) as Kind[]).map((k) => <button key={k} onClick={() => dispatch({ type: "addStep", kind: k })}>{NAMES[k]}</button>)}
      </div>

      {plan.steps.length > 0 && <Grid plan={plan} now={state.situation} play={(situation) => dispatch({ type: "send", situation, planId: plan.id })} />}
    </>
  );
}

const Arrow = ({ down }: { down?: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={down ? "M8 3v10M4 9l4 4 4-4" : "M8 13V3M4 7l4-4 4 4"} /></svg>
);

/* Each step reads as a sentence, and the parts you can change are menus inside it. */
function Sentence({ step: s, edit }: { step: Step; edit: (patch: Partial<Step>) => void }) {
  const menu = (label: string, value: string | number, options: [string | number, string][], set: (v: string) => void): ReactNode => (
    <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
  );
  switch (s.kind) {
    case "safety": return <textarea aria-label="Message to the tenant" rows={2} value={s.text} onChange={(e) => edit({ text: e.target.value })} />;
    case "quote": return <p>Ring {menu("How many to ring", s.tries!, [[1, "one"], [2, "up to two"], [3, "up to three"]], (v) => edit({ tries: +v }))} {menu("Trade", s.trade!, TRADES.map((t) => [t, s.tries! > 1 ? `${t}s` : t]), (v) => edit({ trade: v as Step["trade"] }))} and ask for a price.</p>;
    case "landlord": return <p>If it costs more than their limit, message and wait {menu("Hours to wait", s.wait!, [[1, "1 hour"], [2, "2 hours"], [4, "4 hours"], [8, "8 hours"]], (v) => edit({ wait: +v }))}. If they don't reply, {menu("If they don't reply", s.otherwise!, [["ask", "stop and ask me"], ["next", "go to the next step"]], (v) => edit({ otherwise: v as Step["otherwise"] }))}.</p>;
    case "temporary": return <p>Spend up to {menu("Most to spend", s.cap!, [100, 150, 200, 250].map((n) => [n, `£${n}`]), (v) => edit({ cap: +v }))} to stop it getting worse, {menu("When to book it", s.only!, [["noApproval", "only if the repair isn't approved"], ["always", "every time"]], (v) => edit({ only: v as Step["only"] }))}. Never more than the landlord's limit.</p>;
    case "repair": return <p>Once the cost is approved, or if it's inside the landlord's limit.</p>;
    case "tell": return <p>Send me a notification and carry on.</p>;
    case "ask": return <p>Wait for my decision, whatever happens.</p>;
  }
}

/* The plan, tried against every situation at once. */
function Grid({ plan, now, play }: { plan: Plan; now: Situation; play: (s: Situation) => void }) {
  const rows = everySituation(now);
  const words = { repair: "Repair booked", safe: "Made safe", stopped: "Asks you", yours: "Asks you" };
  const labels = ["First contractor is free", "Only the second is free", "Nobody is free"];
  const alone = rows.flat().filter((s) => !run(plan, s).stop).length;
  return (
    <section className="grid">
      <h2>{alone === 0 ? "This plan always comes to you" : `Aloft finishes this without you in ${alone} of 12 situations`}</h2>
      <p>Pick any square to watch it happen{now.time === "night" ? " at night" : ""}. Asking you isn't a failure, as long as it's for the right reason.</p>
      <div className="scroll">
        <table>
          <thead>
            <tr><td /><th colSpan={2} scope="colgroup">Landlord replies</th><th colSpan={2} scope="colgroup">Landlord doesn't reply</th></tr>
            <tr><td />{["Usual price", "High price", "Usual price", "High price"].map((t, i) => <th key={i} scope="col">{t}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={CONTRACTORS[r]}>
                <th scope="row">{labels[r]}</th>
                {row.map((s, c) => {
                  const { outcome, stop } = run(plan, s);
                  const on = s.landlord === now.landlord && s.price === now.price && s.contractor === now.contractor;
                  return <td key={c}><button className={outcome} aria-pressed={on} title={stop?.title} onClick={() => play(s)}>{words[outcome]}</button></td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
