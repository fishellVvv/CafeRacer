import { changeEventState, saveEvent } from "./managedEvents.js";
import { changeRideState, saveRide } from "./managedRides.js";

export async function coordinatedActivitySave({ activity, changes, published, cancelled, token, signal }) {
  const ride = activity.type === "ride", save = ride ? saveRide : saveEvent, transition = ride ? changeRideState : changeEventState;
  let current = activity;
  const completed = []; let operation = "datos";
  try {
    if (Object.keys(changes).length) {
      current = await save(current.establishmentId, current.id, changes, token, signal);
      completed.push("datos");
    }
    if (published !== (current.publicationStatus === "published")) {
      operation = published ? "publicación" : "retirada";
      current = await transition(current.establishmentId, current, published ? "publish" : "withdraw", token, signal);
      completed.push(published ? "publicación" : "retirada");
    }
    if (cancelled && !current.cancelled) {
      operation = "cancelación";
      current = await transition(current.establishmentId, current, "cancel", token, signal);
      completed.push("cancelación");
    }
    return current;
  } catch (error) {
    error.completedOperations = completed;
    error.failedOperation = operation;
    throw error;
  }
}
