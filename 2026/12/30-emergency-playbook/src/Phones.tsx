import { useEffect, useRef } from "react";
import type { Props } from "./App";
import { clock, personName, type Person, type Situation } from "./engine";
import { resultOf } from "./state";

const PEOPLE: Person[] = ["Tomos", "Landlord", "Contractor"];

/* Sets off an emergency and shows what each person sees on their own phone. */
export function Phones({ state, dispatch, playing }: Props & { playing: boolean }) {
  const { situation: now, jobs } = state;
  const job = jobs[0];
  const result = job && resultOf(job);
  const chat = result ? result.events.slice(0, job.shown).filter((e) => e.chat) : [];
  const person = state.tab ?? chat[chat.length - 1]?.chat ?? "Tomos";
  const bubbles = chat.filter((e) => e.chat === person);
  const trade = result?.trade ?? "plumber";
  const list = useRef<HTMLOListElement>(null);
  const plan = state.plans.find((p) => p.id === state.picked)!;
  const set = (patch: Partial<Situation>) => dispatch({ type: "situation", patch });

  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [bubbles.length, person]);

  return (
    <aside aria-label="Try it">
      <h2>Try it</h2>
      <div className="whatif">
        <label>Landlord<select id="w-landlord" value={now.landlord} onChange={(e) => set({ landlord: e.target.value as Situation["landlord"] })}><option value="replies">Replies in an hour</option><option value="silent">Doesn't reply</option></select></label>
        <label>Contractor<select id="w-contractor" value={now.contractor} onChange={(e) => set({ contractor: e.target.value as Situation["contractor"] })}><option value="first">First is free</option><option value="second">Second is free</option><option value="none">Nobody is free</option></select></label>
        <label>Price<select id="w-price" value={now.price} onChange={(e) => set({ price: e.target.value as Situation["price"] })}><option value="usual">Usual</option><option value="high">Higher than usual</option></select></label>
        <label>Time<select id="w-time" value={now.time} onChange={(e) => set({ time: e.target.value as Situation["time"] })}><option value="day">09:10</option><option value="night">02:10, at night</option></select></label>
      </div>

      <div className="tabs" role="group" aria-label="Whose phone">
        {PEOPLE.map((p) => {
          const n = chat.filter((e) => e.chat === p).length;
          return <button key={p} aria-pressed={p === person} onClick={() => dispatch({ type: "tab", tab: p })}>{personName(p, trade)}{n > 0 && <span> {n}</span>}</button>;
        })}
      </div>

      <div className="phone">
        <header><strong>Harlow Lettings</strong><span>{personName(person, trade)}'s phone</span></header>
        <ol ref={list} tabIndex={0} aria-label={`Messages on the ${personName(person, trade)}'s phone`}>
          {bubbles.map((b, i) => (
            <li key={i} className={b.from === person ? "mine" : ""}>
              <div>{b.from !== person && <strong>{b.from === "Leah" ? "Leah, property manager" : "Aloft"}</strong>}<p>{b.text}</p><time>{clock(b.at)}</time></div>
            </li>
          ))}
          {!bubbles.length && <li className="none">No messages yet</li>}
        </ol>
        {playing ? (
          <div className="composer"><p>{clock(result!.events[job.shown - 1].at)}</p><button className="plain" onClick={() => dispatch({ type: "skip" })}>Skip to the end</button></div>
        ) : (
          <div className="composer">
            <select id="w-message" aria-label="What Tomos reports" value={plan.id} onChange={(e) => dispatch({ type: "pick", id: e.target.value })}>
              {state.plans.map((p) => <option key={p.id} value={p.id}>{p.message || p.name || "New plan, no message yet"}</option>)}
            </select>
            <button className="primary" disabled={!plan.message} onClick={() => dispatch({ type: "send" })}>Send</button>
          </div>
        )}
      </div>
    </aside>
  );
}
