import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import EstablishmentCard from "./EstablishmentCard/EstablishmentCard.jsx";
import EstablishmentsEmpty from "./EstablishmentsEmpty/EstablishmentsEmpty.jsx";
import EstablishmentsError from "./EstablishmentsError/EstablishmentsError.jsx";
import EstablishmentsLoading from "./EstablishmentsLoading/EstablishmentsLoading.jsx";
import ProximitySearch from "./ProximitySearch/ProximitySearch.jsx";
import { getEstablishments } from "../establishments.js";
import styles from "./EstablishmentsPage.module.css";

export default function EstablishmentsPage() {
  const [retrying, setRetrying] = useState(false);
  const { data, dataUpdatedAt, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["establishments", "list"],
    queryFn: getEstablishments,
    staleTime: 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: false,
  });
  const proximityReady = Boolean(data) && !isError && !isFetching && !retrying;

  async function retry() {
    setRetrying(true);
    try { await refetch(); } finally { setRetrying(false); }
  }

  return (
    <>
      <title>Establecimientos · CafeRacer</title>
      <div className={styles.introduction}>
        <div className={styles.container}>
          <h1 className={styles.pageTitle}>Nuestros establecimientos</h1>
          <p className={styles.lead}>Puntos de encuentro para disfrutar del café y la cultura motera.</p>
          {/* Discard derived results and pending callbacks when the public catalogue changes. */}
          <ProximitySearch key={`${dataUpdatedAt}:${proximityReady}`} ready={proximityReady} establishments={data?.items ?? []} />
        </div>
      </div>
      <section className={`${styles.container} ${styles.results}`} aria-labelledby="listado-titulo">
        <p className={styles.eyebrow}>Nuestros locales</p>
        <div className={styles.sectionHeading}>
          <h2 className={styles.sectionTitle} id="listado-titulo">Dónde nos encontramos</h2>
          {data && !isError && <p className={styles.count}>
            {data.items.length} {data.items.length === 1 ? "establecimiento" : "establecimientos"}
          </p>}
        </div>
        <p className={styles.updateStatus} role="status">
          {isPending && !retrying ? "Cargando establecimientos…"
            : isFetching ? (retrying ? "Reintentando…" : "Actualizando establecimientos…")
              : data && !isError ? <span className={styles.announcement}>
                {data.items.length} {data.items.length === 1 ? "establecimiento disponible" : "establecimientos disponibles"}
              </span> : ""}
        </p>
        <div aria-busy={isFetching} className={styles.resultContent}>
          {(isError || retrying) && <EstablishmentsError onRetry={retry} retrying={isFetching}
            hasPreviousData={Boolean(data)} />}
          {isPending && !retrying && <EstablishmentsLoading />}
          {data?.items.length > 0 && (
            <ul className={styles.list} aria-label="Establecimientos">
              {data.items.map((establishment, index) => <EstablishmentCard key={establishment.id}
                establishment={establishment} position={index + 1} />)}
            </ul>
          )}
          {data?.items.length === 0 && !isError && !retrying && <EstablishmentsEmpty />}
        </div>
      </section>
    </>
  );
}
