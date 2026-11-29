import { useEffect } from "react";
import styles from "./PageLoading.module.css";

const message = "Cargando página…";

export default function PageLoading({ overBackground = false }) {
  useEffect(() => {
    if (!overBackground) return;
    const main = document.getElementById("contenido");
    if (!main) return;
    // The background is inert while an authentication dialog loads; announce outside it.
    const visual = document.createElement("p");
    visual.dataset.pageLoading = "";
    visual.className = styles.message;
    visual.setAttribute("aria-hidden", "true");
    visual.textContent = message;
    main.appendChild(visual);
    return () => visual.remove();
  }, [overBackground]);

  if (overBackground) return <p role="status" className={styles.announcement}>{message}</p>;
  return <p role="status" data-page-loading className={styles.message}>{message}</p>;
}
