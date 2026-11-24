import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { nearestEstablishment } from "./proximity.js";
import styles from "./ProximitySearch.module.css";

const messages = {
  1: "No has autorizado el acceso a tu ubicación. Puedes seguir consultando el listado manualmente.",
  2: "No se ha podido obtener una ubicación utilizable. Puedes seguir consultando el listado manualmente.",
  3: "Se ha agotado el tiempo para obtener tu ubicación. Puedes intentarlo de nuevo o consultar el listado manualmente.",
};
function approximateDistance(kilometres) {
  if (kilometres < 0.1) return "menos de 100 m";
  if (kilometres < 1) return `${Math.round(kilometres * 1000)} m`;
  return `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(kilometres)} km`;
}

export default function ProximitySearch({ establishments, ready }) {
  const [state, setState] = useState({ kind: "idle" });
  const request = useRef(null);
  // getCurrentPosition cannot be cancelled. Discard callbacks after unmount or
  // catalogue replacement; no personal coordinates enter state or query caches.
  useEffect(() => () => { request.current = null; }, []);
  function locate() {
    if (!ready || request.current) return;
    if (!establishments.length) {
      setState({ kind: "empty" }); return;
    }
    if (typeof navigator.geolocation?.getCurrentPosition !== "function") {
      setState({ kind: "error", message: "La geolocalización no está disponible en este navegador. Puedes consultar el listado manualmente." }); return;
    }
    const operation = {}; request.current = operation; setState({ kind: "pending" });
    function fail(code) {
      if (request.current !== operation) return;
      request.current = null;
      setState({ kind: "error", message: messages[code] ?? messages[2] });
    }
    try {
      navigator.geolocation.getCurrentPosition(position => {
        if (request.current !== operation) return;
        try {
          const nearest = nearestEstablishment(position?.coords, establishments);
          request.current = null;
          setState(nearest ? { kind: "found", nearest } : { kind: "empty" });
        } catch { fail(2); }
      }, error => fail(error?.code), { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 });
    } catch { fail(2); }
  }

  const nearest = state.kind === "found" ? state.nearest : null;
  const distance = nearest ? `Distancia aproximada: ${approximateDistance(nearest.distanceKm)}.` : "";
  const empty = state.kind === "empty";

  return <section className={styles.panel} aria-labelledby="proximity-title">
    <div className={styles.prompt}>
      <div>
        <h2 id="proximity-title" className={styles.title}>Encuentra el más cercano</h2>
        <p className={styles.description}>Usa tu ubicación una vez para comparar distancias. No se envía al servidor ni se guarda.</p>
      </div>
      <button className={styles.button} type="button" onClick={locate} disabled={!ready || state.kind === "pending"}>
        {state.kind === "pending" ? "Buscando tu ubicación…" : "Buscar cerca de mí"}
      </button>
    </div>
    {!ready && <p className={styles.note}>Para buscar por proximidad, carga o vuelve a consultar el listado.</p>}
    <p role="status" className={empty ? styles.note : styles.announcement}>
      {state.kind === "pending" ? "Buscando tu ubicación…"
        : empty ? "No hay establecimientos activos disponibles para buscar por proximidad."
          : nearest ? `Establecimiento más cercano: ${nearest.establishment.tradeName}. ${distance}` : ""}
    </p>
    {state.kind === "error" && <p role="alert" className={styles.error}>{state.message}</p>}
    {nearest && <div className={styles.result}>
      <div className={styles.resultDetails}>
        <h3 className={styles.resultTitle}>{nearest.establishment.tradeName}</h3>
        <p>{distance}</p>
      </div>
      <Link
        className={styles.link}
        to={`/establecimientos/${nearest.establishment.id}`}
        aria-label={`Ver establecimiento: ${nearest.establishment.tradeName}`}
      >
        Ver establecimiento
      </Link>
    </div>}
  </section>;
}
