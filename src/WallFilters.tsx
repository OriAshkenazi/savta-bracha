import { Menu, MessageSquarePlus, Play, SlidersHorizontal, X } from "lucide-react";
import { ageRangeLabel, emptyFilters, hasFilters, type WallFilters as Filters } from "./memoryMetadata";
import type { MemoryCatalog } from "./memoryPhoto";
import { initialMemorial } from "./memorial";
import { useEffect, useRef, useState, type CSSProperties } from "react";

export function WallFilters({ value, change, years, share, play, canPlay, allowSharing = true, catalog: { people, places } }: { value: Filters; change: (filters: Filters) => void; years: number[]; share: () => void; play: () => void; canPlay: boolean; allowSharing?: boolean; catalog: MemoryCatalog }) {
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDetailsElement>(null);
  const menuToggle = useRef<HTMLElement>(null);
  const closeMenu = () => { if (menu.current) menu.current.open = false; menuToggle.current?.focus(); };
  useEffect(() => {
    const outside = (event: PointerEvent) => { if (menu.current && !menu.current.contains(event.target as Node)) menu.current.open = false; };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape" && menu.current?.open) { event.preventDefault(); closeMenu(); } };
    document.addEventListener("pointerdown", outside); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, []);
  const active = hasFilters(value);
  const set = (patch: Partial<Filters>) => change({ ...value, ...patch });
  const minimum = years[0] || Number(initialMemorial.birth.slice(0, 4)) || 2000;
  const maximum = Math.max(minimum, Number(initialMemorial.death.slice(0, 4)) || years.at(-1) || minimum);
  const start = value.from ? Number(value.from.slice(0, 4)) : minimum;
  const end = value.to ? Number(value.to.slice(0, 4)) : maximum;
  const span = maximum - minimum || 1;
  const age = ageRangeLabel(`${start}-01-01`, `${end}-12-31`, initialMemorial.birth, initialMemorial.death);
  function setYears(from: number, to: number) {
    set({ year: "", from: from === minimum && to === maximum ? "" : `${from}-01-01`, to: from === minimum && to === maximum ? "" : `${to}-12-31` });
  }
  const toggle = (selected: string[], id: string) => selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id];
  return <>
    <details className="wall-menu" ref={menu}>
      <summary ref={menuToggle} aria-label="תפריט הלוח" title="תפריט"><Menu size={24} strokeWidth={1.5} aria-hidden="true" />{active && <span className="filter-active-dot" aria-hidden="true" />}</summary>
      <nav aria-label="פעולות בלוח">
        {allowSharing && <button onClick={() => { closeMenu(); share(); }}><MessageSquarePlus size={19} strokeWidth={1.5} aria-hidden="true" />שיתוף זיכרון</button>}
        <button onClick={() => { closeMenu(); play(); }} disabled={!canPlay} title={canPlay ? "הפעלת מצגת מהתמונות שנבחרו" : "יש לבחור לפחות שתי תמונות למצגת"}><Play size={19} strokeWidth={1.5} aria-hidden="true" />הפעלת מצגת</button>
        <button aria-expanded={open} aria-controls="wall-filter-panel" onClick={() => { closeMenu(); setOpen(value => !value); }}><SlidersHorizontal size={19} strokeWidth={1.5} aria-hidden="true" />סינון הלוח</button>
      </nav>
    </details>
    {open && <div className="wall-filter-panel" id="wall-filter-panel">
      <div className="wall-kind-filters" role="group" aria-label="סוג תוכן">
        {([['all', 'הכול'], ['photo', 'תמונות'], ['video', 'סרטונים'], ['note', 'זיכרונות כתובים']] as const).map(([kind, label]) => <button key={kind} aria-pressed={value.kind === kind} onClick={() => set({ kind })}>{label}</button>)}
        <button className="wall-close-filters" onClick={() => { setOpen(false); menuToggle.current?.focus(); }} aria-label="סגירת הסינון"><X size={18} aria-hidden="true" /></button>
      </div>
      <fieldset className="wall-year-filter">
        <legend>שנים</legend>
        <div className="wall-year-readout"><output><bdi dir="ltr">{start === end ? start : `${start}–${end}`}</bdi>{age && <span> · {age}</span>}</output><button onClick={() => set({ year: "", from: "", to: "" })} disabled={!value.from && !value.to && !value.year}>כל השנים</button></div>
        <div className="wall-year-slider" dir="ltr" style={{ "--year-start": `${(start - minimum) / span * 100}%`, "--year-end": `${(end - minimum) / span * 100}%` } as CSSProperties}>
          <div className="wall-year-track" aria-hidden="true" />
          <input className={start === maximum ? "year-lower at-end" : "year-lower"} type="range" min={minimum} max={maximum} step={1} value={start} aria-label="משנת" aria-valuetext={String(start)} onInput={event => setYears(Math.min(Number(event.currentTarget.value), end), end)} onChange={event => setYears(Math.min(Number(event.target.value), end), end)} />
          <input className="year-upper" type="range" min={minimum} max={maximum} step={1} value={end} aria-label="עד שנת" aria-valuetext={String(end)} onInput={event => setYears(start, Math.max(Number(event.currentTarget.value), start))} onChange={event => setYears(start, Math.max(Number(event.target.value), start))} />
        </div>
        <div className="wall-year-endpoints" dir="ltr" aria-hidden="true"><span>{minimum}</span><span>{maximum}</span></div>
      </fieldset>
      <div className="wall-checkbox-groups">
        <fieldset><legend>אנשים</legend><div className="wall-checkbox-list">
          {Object.values(people).sort((a, b) => a.name.localeCompare(b.name, "he-IL")).map(person => <label key={person.id}><input type="checkbox" checked={value.people.includes(person.id)} onChange={() => set({ people: toggle(value.people, person.id) })} /><bdi>{person.relationship ? `${person.relationship} ` : ""}{person.name}</bdi></label>)}
        </div></fieldset>
        <fieldset><legend>מקומות</legend><div className="wall-checkbox-list">
          {[...Object.values(places).sort((a, b) => a.label.localeCompare(b.label, "he-IL")), { id: "unknown", label: "המקום לא ידוע" }].map(place => <label key={place.id}><input type="checkbox" checked={value.places.includes(place.id)} onChange={() => set({ places: toggle(value.places, place.id) })} /><bdi>{place.label}</bdi></label>)}
        </div></fieldset>
      </div>
      {active && <div className="wall-filter-foot"><button onClick={() => change({ ...emptyFilters })}>ניקוי הסינון</button></div>}
    </div>}
  </>;
}
