import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import PhotoHero from "../../../components/PhotoHero/PhotoHero.jsx";
import EstablishmentCard from "./EstablishmentCard/EstablishmentCard.jsx";
import EstablishmentsEmpty from "./EstablishmentsEmpty/EstablishmentsEmpty.jsx";
import EstablishmentsError from "./EstablishmentsError/EstablishmentsError.jsx";
import EstablishmentsLoading from "./EstablishmentsLoading/EstablishmentsLoading.jsx";
import ProximitySearch from "./ProximitySearch/ProximitySearch.jsx";
import { getEstablishments } from "../establishments.js";
import heading from "../../../styles/sectionHeading.module.css";
import styles from "./EstablishmentsPage.module.css";

const image = {
  small: "/images/establishments/hero-1600.webp",
  medium: "/images/establishments/hero-2560.webp",
  large: "/images/establishments/hero-3840.webp",
  position: "90% 65%",
};

export default function EstablishmentsPage() {
  const [retrying, setRetrying] = useState(false);
  const { data, dataUpdatedAt, isPending, isError, isFetching, refetch } =
    useQuery({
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
    try {
      await refetch();
    } finally {
      setRetrying(false);
    }
  }

  return (
    <>
      <title>Establecimientos · CafeRacer</title>
      <PhotoHero
        image={image}
        titleId="establecimientos-titulo"
        title={
          <>
            Nuestros{" "}
            <span>
              estableci
              <wbr />
              mientos
            </span>
          </>
        }
        introduction="Mucho más que café y motos. Espacios para compartir nuestra pasión por la cultura motera."
      />
      <div className={styles.proximity}>
        <div className={styles.container}>
          <ProximitySearch
            key={`${dataUpdatedAt}:${proximityReady}`}
            ready={proximityReady}
            establishments={data?.items ?? []}
          />
        </div>
      </div>
      <section
        className={`${styles.container} ${styles.results}`}
        aria-labelledby="listado-titulo"
      >
        <div className={heading.sectionHeader}>
          <p className={heading.linedEyebrow}>Nuestros locales</p>
          <h2 className={heading.sectionTitle} id="listado-titulo">
            Dónde nos encontramos
          </h2>
        </div>
        <p className={styles.updateStatus} role="status">
          {isPending && !retrying ? (
            "Cargando establecimientos…"
          ) : isFetching ? (
            retrying ? (
              "Reintentando…"
            ) : (
              "Actualizando establecimientos…"
            )
          ) : data && !isError ? (
            <span className={styles.announcement}>
              {data.items.length}{" "}
              {data.items.length === 1
                ? "establecimiento disponible"
                : "establecimientos disponibles"}
            </span>
          ) : (
            ""
          )}
        </p>
        <div aria-busy={isFetching} className={styles.resultContent}>
          {(isError || retrying) && (
            <EstablishmentsError
              onRetry={retry}
              retrying={isFetching}
              hasPreviousData={Boolean(data)}
            />
          )}
          {isPending && !retrying && <EstablishmentsLoading />}
          {data?.items.length > 0 && (
            <ul className={styles.list} aria-label="Establecimientos">
              {data.items.map((establishment) => (
                <EstablishmentCard
                  key={establishment.id}
                  establishment={establishment}
                />
              ))}
            </ul>
          )}
          {data?.items.length === 0 && !isError && !retrying && (
            <EstablishmentsEmpty />
          )}
        </div>
      </section>
    </>
  );
}
