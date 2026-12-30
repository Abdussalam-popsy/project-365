import { useEffect, useReducer, useRef, type Dispatch } from "react";
import logo from "./aloft-logo.svg";
import { handledAlone } from "./engine";
import { Jobs, JobPage, Needs } from "./Jobs";
import { PlanEditor } from "./PlanEditor";
import { Phones } from "./Phones";
import { LEVELS, type Plan } from "./plans";
import { initial, isPlaying, needsYou, reducer, resultOf, type Action, type Page, type State } from "./state";

export type Props = { state: State; dispatch: Dispatch<Action> };

export default function App() {
  const [state, dispatch] = useReducer(reducer, initial);
  const live = state.jobs[0];
  const playing = !!live && isPlaying(live);
  const waiting = state.jobs.filter(needsYou);
  const main = useRef<HTMLElement>(null);

  // Show one thing at a time, so the steps can be followed.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => dispatch({ type: "tick" }), 900);
    return () => clearTimeout(timer);
  }, [playing, live?.shown, live?.id]);

  useEffect(() => { main.current?.scrollTo(0, 0); }, [state.page, state.planId, state.jobId]);

  const alert = waiting.find((j) => j === live && !(state.page === "job" && state.jobId === j.id));
  const links: [Page, string][] = [["needs", "Needs you"], ["jobs", "Jobs"], ["playbook", "Emergency playbook"], ["properties", "Properties"], ["contacts", "Contacts"]];
  const current = state.page === "plan" ? "playbook" : state.page === "job" ? "jobs" : state.page;

  return (
    <div className="app">
      <nav aria-label="Back office">
        <div className="brand"><img src={logo} alt="Aloft" width="106" height="36" /><span className="concept">Concept</span></div>
        {links.map(([page, label]) => (
          <button key={page} aria-current={current === page ? "page" : undefined} onClick={() => dispatch({ type: "go", page })}>
            {label}{page === "needs" && waiting.length > 0 && <b aria-label={`${waiting.length} waiting`}>{waiting.length}</b>}
          </button>
        ))}
        <div className="about">
          <p>Signed in as Leah, property manager</p>
          <p>Concept by Abdussalam Popoola, not an official Aloft product. People and prices are fictional.</p>
          <button onClick={() => dispatch({ type: "restart" })}>Restart demo</button>
        </div>
      </nav>

      <main ref={main}>
        <div role="status">
          {alert && (
            <div className="alert">
              <p><strong>Tomos's job needs you.</strong> {resultOf(alert).stop!.title}.</p>
              <button onClick={() => dispatch({ type: "openJob", id: alert.id })}>Decide</button>
            </div>
          )}
        </div>
        {state.page === "playbook" && <Playbook state={state} dispatch={dispatch} />}
        {state.page === "plan" && <PlanEditor state={state} dispatch={dispatch} />}
        {state.page === "needs" && <Needs state={state} dispatch={dispatch} />}
        {state.page === "jobs" && <Jobs state={state} dispatch={dispatch} />}
        {state.page === "job" && <JobPage state={state} dispatch={dispatch} />}
        {state.page === "properties" && <Properties state={state} dispatch={dispatch} />}
        {state.page === "contacts" && <Contacts />}
      </main>

      <Phones state={state} dispatch={dispatch} playing={playing} />
    </div>
  );
}

const nameOf = (p: Plan) => p.name || "Untitled plan";

function Playbook({ state, dispatch }: Props) {
  return (
    <>
      <header className="split">
        <div>
          <h1>Emergency playbook</h1>
          <p>Decide now what Aloft should do when something goes wrong, so nobody has to work it out at 2am.</p>
        </div>
        <button className="primary" onClick={() => dispatch({ type: "createPlan" })}>New plan</button>
      </header>
      <ul className="plans">
        {state.plans.map((p) => {
          const alone = handledAlone(p, state.situation);
          return (
            <li key={p.id} className={p.on ? "" : "off"}>
              <button onClick={() => dispatch({ type: "openPlan", id: p.id })}>
                <span className="title"><strong>{nameOf(p)}</strong><em className={p.level}>{LEVELS[p.level]}</em></span>
                <span className="says">{p.message ? `“${p.message}”` : "No message yet"}</span>
                {p.steps.length === 0 ? <span className="state">No plan yet, so every report comes to you</span>
                  : !p.on ? <span className="state">Turned off, so every report comes to you</span>
                  : <span className="state">{p.steps.length} steps. {alone === 0 ? "Always asks you" : `Finishes without you in ${alone} of 12 situations`}</span>}
                <span className="go">{p.steps.length ? "Open" : "Write this plan"}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Properties({ state, dispatch }: Props) {
  const rows = [["9 Perryn Road", "Priory Homes", "£400"], ["Flat 5, 112 Horn Lane", "J. Whitlock", "£150"], ["31 Creffield Road", "Priory Homes", "£400"]];
  return (
    <>
      <header><h1>Properties</h1><p>Each landlord sets how much Aloft can spend without asking them.</p></header>
      <div className="scroll">
        <table>
          <thead><tr><th>Address</th><th>Landlord</th><th>Can spend without asking</th></tr></thead>
          <tbody>
            <tr>
              <td><strong>Flat 2, 48 Uxbridge Road</strong><br />Tomos lives here</td><td>Private landlord</td>
              <td>
                <select aria-label="Spending limit for Flat 2" value={state.situation.limit} onChange={(e) => dispatch({ type: "situation", patch: { limit: +e.target.value } })}>
                  {[0, 100, 250, 500].map((n) => <option key={n} value={n}>£{n}</option>)}
                </select>
              </td>
            </tr>
            {rows.map((r) => <tr key={r[0]}>{r.map((c) => <td key={c}>{c}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
      <p className="hint">Change the limit for Flat 2 and the plans behave differently next time you run one.</p>
    </>
  );
}

function Contacts() {
  const rows = [["Roofers", "3", "Mon to Sat, 07:00 to 19:00"], ["Plumbers", "4", "Any time"], ["Heating engineers", "3", "Any time"], ["Gas engineers", "3", "Any time"], ["Electricians", "3", "Mon to Sat, 08:00 to 20:00"], ["Locksmiths", "3", "Any time"]];
  return (
    <>
      <header><h1>Contacts</h1><p>The contractors Aloft can ring, in the order it rings them.</p></header>
      <div className="scroll">
        <table>
          <thead><tr><th>Trade</th><th>On your list</th><th>Usually answer</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </>
  );
}
