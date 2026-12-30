import type { Props } from "./App";
import { clock, day, run } from "./engine";
import { ADDRESS } from "./plans";
import { improvement, isPlaying, needsYou, resultOf, type Job } from "./state";

const status = (j: Job) => {
  if (isPlaying(j)) return "Aloft is working on it";
  const { stop, outcome } = resultOf(j);
  if (stop) return stop.title;
  return outcome === "repair" ? "Repair booked" : outcome === "safe" ? "Made safe, repair waiting for the landlord" : "You're handling it";
};

export function Needs({ state, dispatch }: Props) {
  const waiting = state.jobs.filter(needsYou);
  return (
    <>
      <header><h1>Needs you</h1><p>Jobs where Aloft has gone as far as its plan allows.</p></header>
      {waiting.length === 0 && <div className="empty"><p>Nothing is waiting for you. Send a message as Tomos to set something off.</p></div>}
      <ul className="plans">
        {waiting.map((j) => (
          <li key={j.id}><button onClick={() => dispatch({ type: "openJob", id: j.id })}>
            <span className="title"><strong>{resultOf(j).stop!.title}</strong></span>
            <span className="says">{j.plan.name}, {ADDRESS}</span>
            <span className="state">{resultOf(j).stop!.detail}</span>
            <span className="go">Decide</span>
          </button></li>
        ))}
      </ul>
    </>
  );
}

export function Jobs({ state, dispatch }: Props) {
  const others = [["Boiler service", "9 Perryn Road", "Engineer booked for tomorrow, 11:00"], ["Broken extractor fan", "31 Creffield Road", "Waiting for a price"], ["Blocked sink", "Flat 5, 112 Horn Lane", "Fixed yesterday"]];
  return (
    <>
      <header><h1>Jobs</h1><p>Everything Aloft is looking after.</p></header>
      <div className="scroll">
        <table>
          <thead><tr><th>Problem</th><th>Address</th><th>Where it's up to</th></tr></thead>
          <tbody>
            {state.jobs.map((j) => <tr key={j.id}><td><button className="link" onClick={() => dispatch({ type: "openJob", id: j.id })}>{j.plan.name}</button></td><td>{ADDRESS}</td><td className={needsYou(j) ? "stuck" : ""}>{status(j)}</td></tr>)}
            {others.map((r) => <tr key={r[0]}>{r.map((c) => <td key={c}>{c}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function JobPage({ state, dispatch }: Props) {
  const job = state.jobs.find((j) => j.id === state.jobId);
  if (!job) return null;
  const result = resultOf(job), playing = isPlaying(job);
  const seen = result.events.slice(0, job.shown);
  const stop = playing ? null : result.stop;
  const log = seen.filter((e) => !e.chat || (e.chat === "Tomos" && e.from === "Tomos" && e.step === null));

  return (
    <>
      <button className="back" onClick={() => dispatch({ type: "go", page: "jobs" })}>All jobs</button>
      <header><h1>{stop ? stop.title : status(job)}</h1><p>{stop ? stop.detail : `${job.plan.name} at ${ADDRESS}`}</p></header>

      {stop && (
        <section className="decide" aria-label="Your decision">
          {stop.options.map((o) => (
            <div key={o.choice}>
              <p><strong>{o.title}</strong><br />{o.detail}</p>
              <button onClick={() => dispatch({ type: "decide", id: job.id, choice: o.choice })} aria-label={`Choose: ${o.title}`}>Choose</button>
            </div>
          ))}
        </section>
      )}

      {!playing && !stop && job.decisions.length > 0 && <Learn {...{ job, state, dispatch }} />}

      <h2>What's happened so far</h2>
      <ol className="log">
        {log.map((e, i) => <li key={i} className={e.tone}><time>{clock(e.at)}</time><p>{e.chat ? `Tomos: “${e.text}”` : e.text}</p></li>)}
      </ol>
      <button className="plain" onClick={() => dispatch({ type: "openPlan", id: job.plan.id })}>Open the plan</button>
    </>
  );
}

/* Once the job is settled: would a different plan have needed you at all? */
function Learn({ job, state, dispatch }: Props & { job: Job }) {
  if (state.improved.includes(job.id)) return null;
  const first = run(job.plan, job.situation).stop!;
  if (first.reason === "noPlan") {
    return <section className="learn"><h2>Write a plan for next time</h2><p>Aloft will know what it's allowed to do before the next one comes in.</p><button className="primary" onClick={() => dispatch({ type: "openPlan", id: job.plan.id })}>{job.plan.steps.length ? "Open this plan" : "Write this plan"}</button></section>;
  }
  const better = improvement(job);
  const unchanged = state.plans.includes(job.plan);
  if (!better || !unchanged) return better ? null : <section className="learn"><h2>Nothing to change in the plan</h2><p>{first.reason === "asked" ? "You set this one to always ask you." : first.reason === "price" ? "The cost was above the landlord's limit, so it should stay your decision." : "Aloft tried everything the plan can offer. This one needed a person."}</p></section>;
  const next = run(better.plan, job.situation);
  const booked = next.events.find((e) => e.tone === "good");
  return (
    <section className="learn">
      <h2>Should Aloft handle this next time?</h2>
      <p>{better.text}</p>
      <p>{next.stop ? `It would still have asked you here: ${next.stop.title.toLowerCase()}.` : `With this change, today's job would have finished without you${booked ? `, with help booked at ${day(booked.at)}` : ""}.`}</p>
      <button className="primary" onClick={() => dispatch({ type: "improve", id: job.id })}>Change the plan</button>
    </section>
  );
}
