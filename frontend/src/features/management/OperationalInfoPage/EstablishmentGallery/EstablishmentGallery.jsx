import GalleryNavigationWarning from "../../../../components/ManagedImageGallery/GalleryNavigationWarning.jsx";
import { useCallback, useEffect, useRef, useState } from "react";
import { useBlocker } from "react-router";
import ManagedImageGallery from "../../../../components/ManagedImageGallery/ManagedImageGallery.jsx";
import shared from "../../../workspace.module.css";
import workbench from "../../workbench.module.css";

export default function EstablishmentGallery({ actor, establishmentId, disabled, onLockChange, onAccessError }) {
  const [locked, setLocked] = useState(false), stay = useRef(null), blocker = useBlocker(locked);
  const lock = useCallback(value => { setLocked(value); onLockChange(value); }, [onLockChange]);
  useEffect(() => { if (blocker.state === "blocked") stay.current?.focus(); }, [blocker.state]);
  useEffect(() => {
    if (!locked) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn); return () => window.removeEventListener("beforeunload", warn);
  }, [locked]);
  return <>
    {blocker.state === "blocked" && <GalleryNavigationWarning><section role="alertdialog" aria-modal="true" aria-label="Operación de imágenes pendiente" className={shared.confirmation}>
      <p>Consulta o completa la operación de imágenes antes de salir.</p><button ref={stay} type="button" className={shared.secondary} onClick={() => blocker.reset()}>Continuar aquí</button>
    </section></GalleryNavigationWarning>}
    <section className={workbench.panel} aria-labelledby="establishment-gallery-title">
      <h2 className={workbench.subtitle} id="establishment-gallery-title">Imágenes del establecimiento</h2>
      <ManagedImageGallery appearance={workbench} actor={actor} resourceType="establishment" resourceId={establishmentId} disabled={disabled}
        directEditor directEditorButton onLockChange={lock} onAccessError={onAccessError} />
    </section>
  </>;
}
