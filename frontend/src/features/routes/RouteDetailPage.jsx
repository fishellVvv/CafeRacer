import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import detail from "../establishments/EstablishmentDetailPage/DetailQuery/EstablishmentDetail/EstablishmentDetail.module.css";
import back from "../establishments/EstablishmentDetailPage/DetailQuery/DetailQuery.module.css";
import { getRoute } from "./routes.js";
import { PhotoDetailIntro, RouteSections } from "./RouteSections.jsx";

export default function RouteDetailPage() {
  const { rutaId } = useParams();
  const { data, error, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["routes", "detail", rutaId], queryFn: ({ signal }) => getRoute(rutaId, { signal }),
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  const terminal = isError && (error.status === 400 || error.status === 404);
  const visible = terminal ? undefined : data;
  return <>
    <title>{visible ? `${visible.name} · CafeRacer` : "Ruta · CafeRacer"}</title>
    {!visible && <div className={detail.container}><Link className={back.backLink} to="/rutas">Volver a rutas</Link></div>}
    <p role="status" className={detail.container}>{isPending ? "Cargando ruta…" : isFetching ? "Actualizando ruta…" : ""}</p>
    <div aria-busy={isFetching}>
      {isError && <div className={detail.feedback}><QueryFailure heading={visible ? "h2" : "h1"}
        title={error.status === 404 ? "Ruta no disponible" : error.status === 400 ? "Dirección de ruta no válida" : "No se ha podido cargar la ruta"}
        onRetry={terminal ? undefined : refetch} retrying={isFetching}>
        {terminal ? "Comprueba el enlace o vuelve al catálogo." : visible
          ? "No se ha podido actualizar. La información anterior puede haber cambiado."
          : "Inténtalo de nuevo para consultar la ruta."}
      </QueryFailure></div>}
      {visible && <><PhotoDetailIntro resourceType="route" resourceId={visible.id} name={visible.name} introduction={visible.shortDescription} description={visible.fullDescription} eyebrow={visible.geographicArea} backTo="/rutas" backLabel="Volver a rutas" sectionEyebrow="Descubre la ruta" sectionTitle="El recorrido" /><RouteSections route={visible} /></>}
    </div>
  </>;
}
