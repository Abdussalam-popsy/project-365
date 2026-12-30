import { useEffect, useReducer, useRef, useState } from "react";
import CeilingPhoto from "./CeilingPhoto";
import TenantView from "./TenantView";
import logo from "./aloft-logo.svg";
import { START, canRaisePrice, reducer, type Action, type State } from "./state";
import {
  COVER, COVER_REVISED, DAY, LANDLORD_FIRST_ASKED, LIMIT, NOW, REPAIR, REPORTED, clock, options, reasonsFor, type Option,
} from "./story";

type Props = { state: State; dispatch: (a: Action) => void };

export default function App() {
  const [state, dispatch] = useReducer(reducer, START);
  const [source, setSource] = useState<string | null>(null);
  const [run, setRun] = useState(0); // changes on restart, which clears any typed reasons
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // Move keyboard and screen-reader focus to the new heading when the step changes.
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    heading.current?.focus();
    window.scrollTo({ top: 0 });
  }, [state.view, state.stage, state.approved, state.price, run]);

  const showSource = (id: string) => {
    setSource(id);
    document.getElementById(`entry-${id}`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <div className={`page ${state.view}`}>
      <Story state={state} dispatch={dispatch} />
      {state.view === "tenant" ? <TenantView key={run} state={state} dispatch={dispatch} heading={heading} /> : <>
      <main key={run}>
        <p className="where">
          You are Leah, the property manager <span>{clock(state.now)}, Thursday 31 December</span>
        </p>
        <Headline state={state} heading={heading} />
        <Money state={state} />
        {state.stage === "decide" && <Decide state={state} dispatch={dispatch} showSource={showSource} source={source} />}
        {state.stage === "check" && <Check state={state} dispatch={dispatch} />}
        {state.stage === "done" && state.price === "raised" && <PriceRise dispatch={dispatch} />}
        {state.stage === "done" && state.price !== "raised" && (
          <p className="actions see"><button onClick={() => dispatch({ type: "view", view: "tenant" })}>See what Tomos sees</button></p>
        )}
        {state.stage === "done" && state.price !== "raised" && <RuleStep state={state} dispatch={dispatch} />}
      </main>
      <Record state={state} source={state.stage === "decide" ? source : null} />
      </>}
      <footer>
        <p>Concept by Abdussalam Popoola, not an official Aloft product. Scripted, with fictional people.</p>
        <div>
          <span>Demo controls</span>
          <button disabled={!!state.approved || state.view === "tenant"} onClick={() => dispatch({ type: "landlordApproves" })}>Landlord approves</button>
          <button disabled={!canRaisePrice(state) || state.view === "tenant"} onClick={() => dispatch({ type: "priceRises" })}>Roofer raises the price</button>
          <button onClick={() => { dispatch({ type: "restart" }); setSource(null); setRun(run + 1); }}>Restart</button>
        </div>
      </footer>
    </div>
  );
}

// Where we are in the story, and the way between the two views.
function Story({ state, dispatch }: Props) {
  const done = state.stage === "done";
  const at = state.view === "manager" ? 1 : done ? 2 : 0;
  const parts = [
    { label: "Tomos reports a leak", view: "tenant" as const, open: !done },
    { label: "Leah decides", view: "manager" as const, open: true },
    { label: "Tomos hears back", view: "tenant" as const, open: done },
  ];
  return (
    <nav aria-label="Story">
      <img src={logo} alt="Aloft" width="106" height="36" />
      <span className="concept">Concept</span>
      {parts.map((p, i) => (
        <button key={p.label} disabled={!p.open} aria-current={i === at ? "step" : undefined} onClick={() => dispatch({ type: "view", view: p.view })}>{p.label}</button>
      ))}
    </nav>
  );
}

function headline(s: State): [string, string] {
  if (s.stage === "check") return ["Check the messages before they go", "Nothing is sent or booked until you confirm."];
  if (s.stage === "decide") {
    if (s.approved) {
      return [
        "The landlord has approved the repair",
        `${s.interrupted ? "The reply came in before anything was sent. " : ""}The roofer can't do it until Monday, so tonight's rain still needs a decision.`,
      ];
    }
    return [
      "Water is coming in and the landlord isn't answering",
      `Tomos reported it ${(NOW - REPORTED) / 60} hours ago. The £${REPAIR} repair is over the landlord's £${LIMIT} limit, so Aloft can't approve it.`,
    ];
  }
  if (s.price === "raised") return [`The roofer now wants £${COVER_REVISED}, not £${COVER}`, `They're on the roof and Aloft has asked them to hold. £${COVER_REVISED} is over the £${LIMIT} limit, so this needs you again.`];
  const repair = s.approved ? "The full repair is booked for Monday 4 January." : "The landlord still needs to approve the repair. Aloft will call again at 14:00.";
  if (s.choice === "chase") return s.approved
    ? ["The landlord approved, and the repair is booked", "The repair happens on Monday 4 January. Rain can still get in until then."]
    : ["Aloft will call the landlord again at 14:00", "The roof is still open, so you'll hear back whether or not they answer."];
  if (s.choice === "repair") return ["The full repair is booked for Monday", s.approved === "after" ? "The landlord has now approved it too." : "Tomos, the landlord and the roofer have all been told."];
  if (s.price === "accepted") return [`The roof is being covered for £${COVER_REVISED}`, s.approved ? repair : "The landlord knows the new price. They still need to approve the repair."];
  if (s.price === "held") return ["The roofer is covering the worst part for £180", `Some water may still get in. ${s.approved ? repair : "The landlord still needs to approve the repair."}`];
  return ["The roof gets covered at 15:00", repair];
}

function Headline({ state, heading }: { state: State; heading: React.RefObject<HTMLHeadingElement | null> }) {
  const [title, sub] = headline(state);
  return (
    <header>
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      <p>{sub}</p>
    </header>
  );
}

// What is committed and what may follow, for the current state.
function totals(s: State) {
  const option = options(s.approved === "before").find((o) => o.id === s.choice)!;
  let { spent, pending } = option;
  if (s.approved === "after") { spent += pending; pending = 0; }
  if (s.price === "raised" || s.price === "accepted") spent += COVER_REVISED - COVER;
  return { spent, pending };
}

function Money({ state }: { state: State }) {
  const { spent, pending } = totals(state);
  const pct = (n: number) => `${(n / 750) * 100}%`;
  return (
    <section className="money" aria-label="Cost against the landlord's limit">
      <p>
        <strong>£{spent}</strong> {state.stage === "done" && state.price !== "raised" ? "committed" : "if you go ahead"}
        {pending > 0 && <>, <strong>£{spent + pending}</strong> if the repair is approved too</>}
      </p>
      <div className="bar" aria-hidden="true">
        <i className="spent" style={{ width: pct(spent) }} />
        <i className="pending" style={{ left: pct(spent), width: pct(pending) }} />
        <b style={{ left: pct(LIMIT) }}><span>The landlord's £{LIMIT} limit</span></b>
      </div>
    </section>
  );
}

function Decide({ state, dispatch, showSource, source }: Props & { showSource: (id: string) => void; source: string | null }) {
  const list = options(!!state.approved);
  const reasons = reasonsFor(!!state.approved);
  return (
    <form onSubmit={(e) => { e.preventDefault(); dispatch({ type: "check" }); }}>
      <fieldset className="options">
        <legend>What should happen next?</legend>
        {list.map((o, i) => (
          <div key={o.id} className={o.id === state.choice ? "option chosen" : "option"}>
            <label>
              <input type="radio" name="choice" checked={o.id === state.choice} onChange={() => dispatch({ type: "choose", choice: o.id })} />
              <span>
                <strong>{o.title}{i === 0 && <em>Aloft suggests this</em>}</strong>
                <span>{o.outcome}</span>
                <span className="downside">{o.downside}</span>
              </span>
            </label>
            {i === 0 && (
              <ul aria-label="Why Aloft suggests this">
                {reasons.map((r) => (
                  <li key={r.source}>
                    <button type="button" aria-pressed={source === r.source} onClick={() => showSource(r.source)}>{r.text}</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </fieldset>
      <button className="primary">Check the messages</button>
    </form>
  );
}

const SEND_LABEL = (o: Option, count: number) =>
  o.id === "chase" ? `Send ${count} messages` : `Send ${count} messages and book the roofer`;

function Check({ state, dispatch }: Props) {
  const [reason, setReason] = useState("");
  const option = options(!!state.approved).find((o) => o.id === state.choice)!;
  const blank = state.drafts.some((d) => !d.body.trim());
  const blocked = (option.needsReason && !reason.trim()) || blank;
  return (
    <form onSubmit={(e) => { e.preventDefault(); dispatch({ type: "send", reason }); }}>
      <div className="drafts">
        {state.drafts.map((d, i) => (
          <div key={d.to}>
            <label htmlFor={`draft-${d.to}`}><strong>{d.to}</strong><span>{d.role}</span></label>
            <textarea id={`draft-${d.to}`} value={d.body} onChange={(e) => dispatch({ type: "edit", index: i, body: e.target.value })} />
          </div>
        ))}
      </div>
      <p className="authority"><strong>On whose authority:</strong> {option.authority}</p>
      {option.needsReason && (
        <div className="reason">
          <label htmlFor="reason">Why are you going over the landlord's limit? This goes on the record.</label>
          <input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} autoComplete="off" />
        </div>
      )}
      <div className="actions">
        <button className="primary" disabled={blocked}>{SEND_LABEL(option, state.drafts.length)}</button>
        <button type="button" onClick={() => dispatch({ type: "back" })}>Back</button>
        {blocked && <span>{blank ? "A message is empty." : "Add a reason to continue."}</span>}
      </div>
    </form>
  );
}

function PriceRise({ dispatch }: { dispatch: Props["dispatch"] }) {
  const [reason, setReason] = useState("");
  return (
    <form className="price" onSubmit={(e) => { e.preventDefault(); dispatch({ type: "answerPrice", accept: true, reason }); }}>
      <div className="reason">
        <label htmlFor="price-reason">To approve £{COVER_REVISED}, say why you're going £{COVER_REVISED - LIMIT} over. This goes on the record.</label>
        <input id="price-reason" value={reason} onChange={(e) => setReason(e.target.value)} autoComplete="off" />
      </div>
      <div className="actions">
        <button className="primary" disabled={!reason.trim()}>Approve £{COVER_REVISED}</button>
        <button type="button" onClick={() => dispatch({ type: "answerPrice", accept: false, reason: "" })}>Keep it to £{COVER}</button>
      </div>
      <p>Keeping to £{COVER} means the roofer covers only the worst part, so some water may still get in.</p>
    </form>
  );
}

function RuleStep({ state, dispatch }: Props) {
  const { rule, ruleStatus, choice } = state;
  if (choice === "repair") {
    return (
      <section className="rule">
        <h2>Aloft won't offer a rule for this one</h2>
        <p>Booking a full repair without waiting for the landlord should stay a person's decision each time.</p>
      </section>
    );
  }
  if (ruleStatus === "declined") {
    return (
      <section className="rule">
        <h2>Aloft will ask you every time</h2>
        <p>No rule was saved.</p>
        <div className="actions"><button onClick={() => dispatch({ type: "ruleStatus", status: "offered" })}>Set a rule after all</button></div>
      </section>
    );
  }
  const chase = choice === "chase";
  const locked = ruleStatus === "on";
  const actAt = LANDLORD_FIRST_ASKED + rule.hours * 60;
  const tooDear = rule.cap < COVER;
  const when = `${clock(actAt)} yesterday`;
  return (
    <section className="rule">
      <h2>{locked ? "Your rule is on" : ruleStatus === "off" ? "Your rule is off" : "Should Aloft handle this the same way next time?"}</h2>
      <p className="sentence">
        If water is coming in and the landlord hasn't replied for{" "}
        <span className="keep"><select aria-label="Hours to wait" disabled={locked} value={rule.hours} onChange={(e) => dispatch({ type: "setRule", rule: { hours: +e.target.value } })}>
          {[2, 4, 8, 12].map((h) => <option key={h} value={h}>{h} hours</option>)}
        </select>,</span>
        {chase ? " stop chasing and ask me." : <>
          {" "}book a temporary cover up to{" "}
          <select aria-label="Most it can spend" disabled={locked} value={rule.cap} onChange={(e) => dispatch({ type: "setRule", rule: { cap: +e.target.value } })}>
            {[150, 200, 250].map((c) => <option key={c} value={c}>£{c}</option>)}
          </select>{" "}
          and tell me.</>}
      </p>
      <p className="effect">
        <strong>On this job:</strong>{" "}
        {chase ? `Aloft would have come to you at ${when}, ${duration(NOW - actAt)} sooner.`
          : tooDear ? `The roofer's £${COVER} cover is over £${rule.cap}, so Aloft would still have asked you.`
          : `Aloft would have booked the cover at ${when}, ${duration(NOW - actAt)} sooner.`}
      </p>
      {!chase && <p>Works once per job, never goes above the landlord's own limit, and always tells them the full likely cost.</p>}
      <div className="actions">
        {locked
          ? <button onClick={() => dispatch({ type: "ruleStatus", status: "off" })}>Turn it off</button>
          : <>
              <button className="primary" onClick={() => dispatch({ type: "ruleStatus", status: "on" })}>Turn this rule on</button>
              {ruleStatus === "offered" && <button onClick={() => dispatch({ type: "ruleStatus", status: "declined" })}>Ask me every time</button>}
            </>}
        {locked && <span>Set by you at {clock(state.log.filter((e) => e.text.startsWith("Turned on")).slice(-1)[0].at)}</span>}
      </div>
    </section>
  );
}

function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} hours ${m} minutes` : `${h} hours`;
}

function Record({ state, source }: { state: State; source: string | null }) {
  const box = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (box.current) box.current.scrollTop = state.log.length === START.log.length ? 0 : box.current.scrollHeight;
  }, [state.log.length]);
  const days = [
    { name: "Yesterday", list: state.log.filter((e) => e.at < 0) },
    { name: "Today", list: state.log.filter((e) => e.at >= 0 && e.at < DAY) },
  ];
  return (
    <aside aria-label="Record">
      <h2>What's happened so far</h2>
      <ol ref={box} tabIndex={0} aria-live="polite">
        {days.map((d) => (
          <li key={d.name}>
            <h3>{d.name}</h3>
            <ol>
              {d.list.map((e) => (
                <li key={e.id} id={`entry-${e.id}`} className={[e.id === source && "lit", e.id.startsWith("new") && "new"].filter(Boolean).join(" ")}>
                  <time>{clock(e.at)}</time>
                  <div>
                    <strong>{e.who}</strong>
                    <p>{e.text}</p>
                    {e.detail && <p className="detail">{e.detail}</p>}
                  </div>
                  {e.photo && <CeilingPhoto size={e.photo} />}
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ol>
    </aside>
  );
}
