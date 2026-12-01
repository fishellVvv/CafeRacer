import { useQueryClient } from "@tanstack/react-query";
import ManagedImageGallery from "../../../components/ManagedImageGallery/ManagedImageGallery.jsx";
import { eventDetailOptions } from "../managedEvents.js";
import { rideDetailOptions } from "../managedRides.js";
import workbench from "../workbench.module.css";

export default function ManagedActivityGallery({ actor, activity, establishmentId, unavailable, disabled, onLockChange, onAccessError, directEditor = false }) {
  const client = useQueryClient();
  const allowed = actor.administrativeRole === "general_administrator" ||
    (actor.administrativeRole === "establishment_manager" && actor.managedEstablishmentId === activity.establishmentId);
  async function verifyAccess(signal) {
    const options = (activity.type === "event" ? eventDetailOptions : rideDetailOptions)(actor.id, establishmentId, activity.id);
    try {
      await client.fetchQuery({ ...options, queryFn: ({ signal: querySignal }) => options.queryFn({ signal: AbortSignal.any([signal, querySignal]) }) });
      signal.throwIfAborted(); return { canRead: allowed, canEdit: allowed };
    } catch (error) {
      if (error.status === 404) return { canRead: false, canEdit: false };
      throw error;
    }
  }
  return <ManagedImageGallery appearance={workbench} modalEditor directEditor={directEditor} key={activity.id} actor={actor} resourceType={activity.type} resourceId={activity.id}
    canRead={allowed && !unavailable} canEdit={allowed && !unavailable} disabled={disabled} verifyAccess={verifyAccess}
    onLockChange={onLockChange} onAccessError={onAccessError} />;
}
