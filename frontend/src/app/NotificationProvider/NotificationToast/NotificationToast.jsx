import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./NotificationToast.module.css";

const visibleMs = 4000;
const transitionMs = 200;
const icons = { success: "m3 8 3 3 7-7", info: "M8 7v5m0-9v1", error: "M8 3v6m0 3v1" };
const supportsPopover = typeof HTMLElement !== "undefined" && typeof HTMLElement.prototype.showPopover === "function";

export default function NotificationToast({ notification, onDismiss, container = null }) {
  const viewport = useRef(null);
  const { id, message, type } = notification ?? {};
  const [closingId, setClosingId] = useState(null);
  const [focusedId, setFocusedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const closing = closingId === id;
  const paused = focusedId === id || hoveredId === id;
  const isError = type === "error";
  const visible = Boolean(notification);

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element?.isConnected || !element.showPopover || !visible) return;
    element.showPopover();
    return () => { if (element.isConnected && element.matches(":popover-open")) element.hidePopover(); };
  }, [visible, container]);

  useEffect(() => {
    if (!id) return;
    if (closing) {
      const timer = window.setTimeout(() => onDismiss(id), transitionMs);
      return () => window.clearTimeout(timer);
    }
    if (isError || paused) return;
    const timer = window.setTimeout(() => setClosingId(id), visibleMs);
    return () => window.clearTimeout(timer);
  }, [closing, id, isError, onDismiss, paused]);

  const content = <div ref={viewport} popover={supportsPopover ? "manual" : undefined} className={notification ? `${styles.viewport} ${styles.toast} ${styles[type]}` : styles.viewport}
    data-closing={closing || undefined}
    style={{ "--toast-transition": `${transitionMs}ms` }}>
    {notification && <svg className={styles.icon} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[type]} /></svg>}
    <div className={styles.message}>
      <p aria-live="polite" aria-atomic="true" role={notification && !isError ? "status" : undefined}>
        {notification && !isError && <span key={id}>{message}</span>}
      </p>
      <p aria-live="assertive" aria-atomic="true" role={isError ? "alert" : undefined}>
        {isError && <span key={id}>{message}</span>}
      </p>
    </div>
    {notification && <button key={id} className={styles.close} type="button" aria-label="Cerrar notificación"
      tabIndex={closing ? -1 : undefined} onClick={() => setClosingId(id)}
      onFocus={() => setFocusedId(id)} onBlur={() => setFocusedId(null)}
      onPointerEnter={() => setHoveredId(id)} onPointerLeave={() => setHoveredId(null)}>
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
        <path d="m4 4 8 8m0-8-8 8" />
      </svg>
    </button>}
  </div>;
  return container?.isConnected && container.open ? createPortal(content, container) : content;
}
