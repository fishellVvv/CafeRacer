import { useEffect, useRef } from "react";
import { useNavigate } from "react-router";
import heading from "../../../styles/sectionHeading.module.css";
import dialogStyles from "../../../app/App/PublicLayout/InformationDialog/InformationDialog.module.css";
import formStyles from "../AuthForm.module.css";
import styles from "./AuthDialog.module.css";

export default function AuthDialog({ opener, onClose, pending, title, titleId, closeLabel, children }) {
  const navigate = useNavigate();
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => { if (element.open) element.close(); if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, [opener]);

  const dismiss = onClose ?? (() => navigate("/", { replace: true }));
  const close = <button type="button" className={styles.close} aria-label={closeLabel} disabled={pending} onClick={dismiss}>×</button>;
  const content = <><header className={formStyles.heading}>
    <p className={heading.linedEyebrow}>Acceso personal</p>
    <h1 id={titleId} className={formStyles.title}>{title}</h1>
  </header>{children}</>;
  return <dialog ref={dialog} className={`${dialogStyles.dialog} ${styles.dialog}`} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); if (!pending) dismiss(); }}>
    {close}<div className={styles.content}>{content}</div>
  </dialog>;
}

