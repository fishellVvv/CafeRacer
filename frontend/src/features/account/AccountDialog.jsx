import { useLayoutEffect, useRef } from "react";
import dialogStyles from "../../app/App/PublicLayout/InformationDialog/InformationDialog.module.css";
import authDialog from "../auth/AuthDialog/AuthDialog.module.css";
import authForm from "../auth/AuthForm.module.css";
import heading from "../../styles/sectionHeading.module.css";
import styles from "./AccountDialog.module.css";

export default function AccountDialog({ title, titleId, opener, initialFocus, fallbackFocus, pending, onClose, children, eyebrow = "Área personal", wide = false }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const element = dialog.current, trigger = opener.current, fallback = fallbackFocus?.current;
    element.showModal();
    const first = initialFocus?.current ?? element.querySelector('input:not([type="file"])');
    first?.focus();
    return () => {
      if (element.open) element.close();
      const target = trigger?.isConnected ? trigger : fallback;
      if (target?.isConnected) target.focus({ preventScroll: true });
    };
  }, [opener, initialFocus, fallbackFocus]);

  return <dialog ref={dialog} className={`${dialogStyles.dialog} ${authDialog.dialog} ${wide === "large" ? styles.extraWide : wide ? styles.wide : ""}`} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); if (!pending) onClose(); }}>
    <button type="button" className={authDialog.close} aria-label="Cerrar ventana" disabled={pending} onClick={onClose}>×</button>
    <div className={authDialog.content}>
      <header className={authForm.heading}>
        <p className={heading.linedEyebrow}>{eyebrow}</p>
        <h2 id={titleId} className={styles.title}>{title}</h2>
      </header>
      {children}
    </div>
  </dialog>;
}
