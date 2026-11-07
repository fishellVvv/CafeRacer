import { useState } from "react";
import { Link, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { getEstablishment } from "./establishments.js";
import EstablishmentDetail from "./EstablishmentDetail.jsx";
import { DetailFailure, DetailLoading } from "./EstablishmentDetailState.jsx";
import styles from "./EstablishmentDetailPage.module.css";

export default function EstablishmentDetailPage() {
  const { establecimientoId } = useParams();
  // Remount local retry state as well as the query observer on a resource change.
  return <DetailQuery key={establecimientoId} id={establecimientoId} />;
}

function DetailQuery({ id }) {
  const [retrying, setRetrying] = useState(false);
  const { data, error, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["establishments", "detail", id],
    queryFn: ({ signal }) => getEstablishment(id, { signal }),
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false, refetchInterval: false,
  });
  const terminal = isError && (error.status === 400 || error.status === 404);
  // A confirmed public withdrawal must hide cached data, unlike a technical failure.
  const visibleData = terminal ? undefined : data;
  async function retry() {
    setRetrying(true);
    try { await refetch(); } finally { setRetrying(false); }
  }
  const failure = (isError || retrying) && <DetailFailure status={error?.status}
    hasPreviousData={Boolean(visibleData)} retrying={isFetching} onRetry={retry} />;

  return <>
    <title>{visibleData ? `${visibleData.tradeName} · CafeRacer` : "Establecimiento · CafeRacer"}</title>
    <div className={styles.navigation}>
      <Link className={styles.backLink} to="/establecimientos">← Volver a establecimientos</Link>
      <p role="status" className={styles.status}>
        {isPending && !retrying ? "Cargando establecimiento…"
          : isFetching ? (retrying ? "Reintentando…" : "Actualizando establecimiento…")
            : visibleData && !isError ? <span className={styles.announcement}>
              Ficha de {visibleData.tradeName}
            </span> : ""}
      </p>
    </div>
    <div aria-busy={isFetching}>
      {visibleData ? <EstablishmentDetail establishment={visibleData} feedback={failure} />
        : failure || (isPending && <DetailLoading />)}
    </div>
  </>;
}
