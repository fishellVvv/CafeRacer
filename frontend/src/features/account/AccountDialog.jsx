import { useLayoutEffect, useRef } from "react";
import dialogStyles from "../../app/App/PublicLayout/InformationDialog/InformationDialog.module.css";
import authDialog from "../auth/AuthDialog/AuthDialog.module.css";
import authForm from "../auth/AuthForm.module.css";
import heading from "../../styles/sectionHeading.module.css";
import styles from "./AccountDialog.module.css";

export default function AccountDialog({ title, titleId, opener, fallbackFocus, pending, onClose, children }) {
  const dialog = useRef(null);
  useLayoutEffect(() => {
    const element = dialog.current, trigger = opener.current, fallback = fallbackFocus?.current;
    element.showModal();
    element.querySelector("input")?.focus();
    return () => {
      if (element.open) element.close();
      const target = trigger?.isConnected ? trigger : fallback;
      if (target?.isConnected) target.focus({ preventScroll: true });
    };
  }, [opener, fallbackFocus]);

  return <dialog ref={dialog} className={`${dialogStyles.dialog} ${authDialog.dialog}`} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); if (!pending) onClose(); }}>
    <button type="button" className={authDialog.close} aria-label="Cerrar ventana" disabled={pending} onClick={onClose}>×</button>
    <div className={authDialog.content}>
      <header className={authForm.heading}>
        <p className={heading.linedEyebrow}>Área personal</p>
        <h2 id={titleId} className={styles.title}>{title}</h2>
      </header>
      {children}
    </div>
  </dialog>;
}
