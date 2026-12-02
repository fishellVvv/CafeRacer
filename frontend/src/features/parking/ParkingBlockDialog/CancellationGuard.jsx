import { useEffect } from "react";
import { useBlocker } from "react-router";
import shared from "../../workspace.module.css";
import workbench from "../../management/workbench.module.css";

export default function CancellationGuard({ locked }) {
  const blocker = useBlocker(locked);
  useEffect(() => {
    if (!locked) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [locked]);
  return blocker.state === "blocked" && <section role="dialog" aria-label="Operación pendiente" className={shared.confirmation}>
    <p>Comprueba el resultado de la operación antes de abandonar esta pantalla.</p>
    <button type="button" className={workbench.secondary} onClick={() => blocker.reset()}>Continuar aquí</button>
  </section>;
}
