import { useEffect, useId, useRef, useState } from "react";
import styles from "./SingleSelect.module.css";

export default function SingleSelect({ label, options, value, onChange, className }) {
  const [open, setOpen] = useState(false), [active, setActive] = useState(0), [navigated, setNavigated] = useState(false);
  const root = useRef(null), list = useRef(null), listId = useId();
  const selected = Math.max(0, options.findIndex(option => option.value === value));
  useEffect(() => {
    if (!open) return undefined;
    function outside(event) { if (!root.current?.contains(event.target)) setOpen(false); }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  useEffect(() => { if (open) list.current?.children[active]?.scrollIntoView?.({ block: "nearest" }); }, [open, active]);
  function choose(index) { if (options[index]) onChange(options[index].value); setOpen(false); }
  function onKeyDown(event) {
    if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      if (!open) { setActive(selected); setNavigated(false); setOpen(true); return; }
      setNavigated(true);
      setActive(index => event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : Math.max(0, Math.min(options.length - 1, index + (event.key === "ArrowDown" ? 1 : -1))));
    } else if (event.key === "Escape" && open) { event.preventDefault(); setOpen(false); }
    else if (event.key === "Tab") setOpen(false);
    else if ((event.key === "Enter" || event.key === " ") && open) { event.preventDefault(); choose(active); }
  }
  return <div className={`${styles.root} ${className ?? ""}`} ref={root}>
    <button type="button" className={styles.trigger} role="combobox" aria-label={label} aria-expanded={open} aria-controls={open ? listId : undefined}
      aria-activedescendant={open ? `${listId}-${active}` : undefined} aria-haspopup="listbox" onKeyDown={onKeyDown}
      onClick={() => { if (!open) { setActive(selected); setNavigated(false); } setOpen(!open); }}>
      <span>{options[selected]?.label}</span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
    </button>
    {open && <div id={listId} ref={list} className={styles.list} role="listbox" aria-label={label}>
      {options.map((option, index) => <div id={`${listId}-${index}`} key={option.value} className={styles.option} role="option"
        aria-selected={option.value === value} data-active={navigated && index === active || undefined}
        onMouseMove={() => { setNavigated(true); setActive(index); }} onClick={() => choose(index)}>{option.label}</div>)}
    </div>}
  </div>;
}
