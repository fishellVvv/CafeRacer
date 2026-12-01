import { useLayoutEffect, useRef, useState } from "react";
import shared from "../../workspace.module.css";
import workbench from "../workbench.module.css";
import styles from "./OpeningHoursEditor.module.css";
import { formatOpeningHours, parseOpeningHours, validOpeningHours } from "./openingHours.js";

const days = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

export default function OpeningHoursEditor({ initialValue, onChange, children }) {
  const [blocks, setBlocks] = useState(() => parseOpeningHours(initialValue));
  const nextId = useRef(blocks.length);
  const firstRow = useRef(null);
  const [singleRow, setSingleRow] = useState(false);
  const firstStructuredId = blocks.find(block => !block.raw)?.id;
  useLayoutEffect(() => {
    const row = firstRow.current;
    if (!row || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const controls = [...row.children].filter(element => element.tagName !== "LEGEND");
      const bottoms = controls.map(element => element.getBoundingClientRect().bottom);
      const days = row.querySelectorAll('[aria-pressed]');
      const dayTops = [...days].map(element => element.getBoundingClientRect().top);
      setSingleRow(bottoms.every(bottom => Math.abs(bottom - bottoms[0]) < 1) && dayTops.every(top => Math.abs(top - dayTops[0]) < 1));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(row); observer.observe(row.parentElement);
    measure();
    return () => observer.disconnect();
  }, [firstStructuredId]);
  function update(next) {
    setBlocks(next);
    const valid = validOpeningHours(next);
    onChange(valid ? formatOpeningHours(next) : null, valid);
  }
  function change(id, data) {
    update(blocks.map(block => block.id === id ? { ...block, ...data, original: undefined } : block));
  }
  return <div className={`${styles.editor} ${singleRow ? styles.singleRow : ""}`} role="group" aria-label="Horarios">
    {!blocks.some(block => !block.raw) && <span className={styles.label}>Horarios</span>}
    {blocks.map((block, index) => block.raw ? <div className={styles.original} key={block.id}>
      <p>Horario original no interpretable: <span>{block.original}</span></p>
      <button type="button" className={workbench.secondary} onClick={() => update(blocks.filter(item => item.id !== block.id))}>Eliminar texto original {index + 1}</button>
    </div> : <fieldset ref={block.id === firstStructuredId ? firstRow : undefined} className={`${styles.block} ${block.id !== firstStructuredId ? styles.later : ""}`} key={block.id}>
      <legend className={styles.srOnly}>Horario {index + 1}</legend>
      <div className={shared.field}><label className={styles.fieldLabel} htmlFor={`hours-start-${block.id}`}>Apertura</label><input id={`hours-start-${block.id}`} type="time" value={block.start} onChange={event => change(block.id, { start: event.target.value })} /></div>
      <div className={shared.field}><label className={styles.fieldLabel} htmlFor={`hours-end-${block.id}`}>Cierre</label><input id={`hours-end-${block.id}`} type="time" value={block.end} onChange={event => change(block.id, { end: event.target.value })} /></div>
      <div className={styles.dayField}>
      <span className={`${styles.label} ${styles.fieldLabel}`}>Horarios</span>
      <div className={styles.days} role="group" aria-label={`Días del horario ${index + 1}`}>
        {days.map((day, dayIndex) => <button key={day} type="button" className={`${workbench.secondary} ${styles.day}`} aria-label={day} aria-pressed={block.days.includes(dayIndex)}
          onClick={() => change(block.id, { days: block.days.includes(dayIndex) ? block.days.filter(item => item !== dayIndex) : [...block.days, dayIndex] })}>{["L", "M", "X", "J", "V", "S", "D"][dayIndex]}</button>)}
      </div>
      </div>
      <label className={styles.eve}><input type="checkbox" checked={block.eve} onChange={event => change(block.id, { eve: event.target.checked })} /> Vísperas de festivo</label>
      <button type="button" className={`${workbench.secondary} ${styles.delete}`} aria-label={`Eliminar horario ${index + 1}`} onClick={() => update(blocks.filter(item => item.id !== block.id))}>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 4h4m-8 3 1 13h10l1-13M10 11v5m4-5v5" /></svg>
      </button>
    </fieldset>)}
    <div className={styles.actions}>
      <button type="button" className={workbench.secondary} onClick={() => update([...blocks, { id: nextId.current++, days: [], eve: false, start: "", end: "" }])}>Añadir horario</button>
      {children}
    </div>
  </div>;
}
