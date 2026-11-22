import { useId, useRef } from "react";
import actionStyles from "../../../../styles/actionStates.module.css";
import styles from "./InformationDialog.module.css";

export default function InformationDialog({ title, triggerClassName, children }) {
  const dialog = useRef(null);
  const content = useRef(null);
  const titleId = useId();

  function openDialog(event) {
    // The browser restores the previous focus on close, including after pointer activation.
    event.currentTarget.focus({ preventScroll: true });
    dialog.current.showModal();
    content.current.scrollTop = 0;
  }

  return <>
    <button type="button" className={triggerClassName} aria-haspopup="dialog" onClick={openDialog}>
      {title}
    </button>
    <dialog ref={dialog} aria-labelledby={titleId} className={styles.dialog}>
      <div className={styles.header}>
        <h2 id={titleId} className={styles.title}>{title}</h2>
        <button type="button" className={`${styles.close} ${actionStyles.secondary}`} onClick={() => dialog.current.close()}>
          Cerrar
        </button>
      </div>
      <div ref={content} className={styles.content} role="region" aria-label={`Contenido de ${title}`} tabIndex={0}>
        {children}
      </div>
    </dialog>
  </>;
}
