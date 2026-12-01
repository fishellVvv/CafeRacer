import { useQueryClient } from "@tanstack/react-query";
import ManagedImageGallery from "../../../components/ManagedImageGallery/ManagedImageGallery.jsx";
import { detailOptions } from "../../management/managedRoutes.js";

function permissions(actor, establishmentId, route) {
  const admin = actor.administrativeRole === "general_administrator";
  const responsible = actor.administrativeRole === "establishment_manager" && actor.managedEstablishmentId === establishmentId &&
    route.responsibleEstablishmentId === establishmentId;
  return { canRead: admin || responsible || route.publicationStatus === "published", canEdit: establishmentId === null ? admin : responsible };
}

export default function ManagedRouteGallery({ actor, route, establishmentId, disabled, onLockChange, onAccessError, appearance, modalEditor = false, directEditor = false, directViewer = false }) {
  const client = useQueryClient();
  async function verifyAccess(signal) {
    const options = detailOptions(actor.id, establishmentId, route.id);
    const persisted = await client.fetchQuery({ ...options,
      queryFn: ({ signal: querySignal }) => options.queryFn({ signal: AbortSignal.any([signal, querySignal]) }) });
    signal.throwIfAborted();
    return permissions(actor, establishmentId, persisted);
  }
  return <ManagedImageGallery appearance={appearance} key={route.id} actor={actor} resourceType="route" resourceId={route.id}
    {...permissions(actor, establishmentId, route)} disabled={disabled} verifyAccess={verifyAccess} modalEditor={modalEditor} directEditor={directEditor} directViewer={directViewer}
    onLockChange={onLockChange} onAccessError={onAccessError} />;
}
