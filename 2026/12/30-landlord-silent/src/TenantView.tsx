import { useEffect, useRef } from "react";
import CeilingPhoto from "./CeilingPhoto";
import type { Action, State } from "./state";
import { CHAT, NARRATION, TENANT_STEPS, clock, type Bubble } from "./story";

export default function TenantView({ state, dispatch, heading }: {
  state: State; dispatch: (a: Action) => void; heading: React.RefObject<HTMLHeadingElement | null>;
}) {
  const chat = useRef<HTMLOListElement>(null);
  const decided = state.stage === "done";
  const waiting = state.step === TENANT_STEPS && !decided;
  const next = CHAT[state.step]?.[0];
  const bubbles: Bubble[] = [...CHAT.slice(0, state.step).flat(), ...state.toTomos];
  const [title, body] = decided ? NARRATION.decided : NARRATION.steps[state.step];

  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [bubbles.length]);

  return (
    <div className="tenant">
      <main>
        <p className="where">Tomos, the tenant</p>
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        <p className="lead">{body}</p>
        {waiting && <button className="primary" onClick={() => dispatch({ type: "view", view: "manager" })}>See what the manager sees</button>}
        {decided && <button className="primary" onClick={() => dispatch({ type: "view", view: "manager" })}>Back to the manager</button>}
      </main>
      <div className="stage">
        <section className="phone" aria-label="Tomos's phone">
          <header><strong>Harlow Lettings</strong><span>Aloft, AI assistant</span></header>
          <ol ref={chat} tabIndex={0} aria-live="polite" aria-label="Messages">
            {bubbles.length === 0 && <li className="empty">No messages yet</li>}
            {bubbles.map((b, i) => (
              <li key={i} className={b.from === "Tomos" ? "mine" : ""}>
                {(i === 0 || bubbles[i - 1].at < 0 !== b.at < 0) && <h3>{b.at < 0 ? "Yesterday" : "Today"}</h3>}
                <div>
                  {b.from !== "Tomos" && <strong>{b.from === "Leah" ? "Leah, property manager" : "Aloft"}</strong>}
                  {b.photo && <CeilingPhoto size={b.photo} />}
                  {b.text && <p>{b.text}</p>}
                  <time>{clock(b.at)}</time>
                </div>
              </li>
            ))}
          </ol>
          <div className="composer">
            {next
              ? <><p>{next.photo && <CeilingPhoto size={next.photo} />}{next.text}</p>
                  <button className="primary" onClick={() => dispatch({ type: "tenantSends" })}>Send</button></>
              : <p className="idle">Message</p>}
          </div>
        </section>
      </div>
    </div>
  );
}
