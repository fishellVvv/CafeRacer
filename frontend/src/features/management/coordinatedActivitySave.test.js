import { beforeEach, expect, it, vi } from "vitest";
import { coordinatedActivitySave } from "./coordinatedActivitySave.js";
import { changeEventState, saveEvent } from "./managedEvents.js";
import { changeRideState, saveRide } from "./managedRides.js";

vi.mock("./managedEvents.js", () => ({ saveEvent: vi.fn(), changeEventState: vi.fn() }));
vi.mock("./managedRides.js", () => ({ saveRide: vi.fn(), changeRideState: vi.fn() }));

const activity = { type: "event", id: "2", establishmentId: "7", publicationStatus: "unpublished", cancelled: false };
beforeEach(() => { vi.resetAllMocks(); });
it("guarda datos, publica y cancela en último lugar", async () => {
  const order = [];
  saveEvent.mockImplementation(async () => { order.push("datos"); return { ...activity, establishmentId: "8" }; });
  changeEventState.mockImplementation(async (id, item, action) => { order.push(`${action}:${id}`); return { ...item, publicationStatus: action === "publish" ? "published" : item.publicationStatus, cancelled: action === "cancel" }; });
  await coordinatedActivitySave({ activity, changes: { title: "Nuevo", establishmentId: "8" }, published: true, cancelled: true, token: "csrf" });
  expect(order).toEqual(["datos", "publish:8", "cancel:8"]);
});
it("detiene las operaciones siguientes y comunica lo completado", async () => {
  saveEvent.mockResolvedValue(activity);
  changeEventState.mockRejectedValue(Object.assign(new Error("conflicto"), { status: 409 }));
  await expect(coordinatedActivitySave({ activity, changes: { title: "Nuevo" }, published: true, cancelled: true, token: "csrf" }))
    .rejects.toMatchObject({ completedOperations: ["datos"], failedOperation: "publicación", status: 409 });
  expect(changeEventState).toHaveBeenCalledTimes(1);
});
it("no ejecuta operaciones sin cambios", async () => {
  await expect(coordinatedActivitySave({ activity, changes: {}, published: false, cancelled: false })).resolves.toBe(activity);
  expect(saveEvent).not.toHaveBeenCalled(); expect(changeEventState).not.toHaveBeenCalled();
});
it("retira y cancela una salida sin enviar un PATCH innecesario", async () => {
  const ride = { ...activity, type: "ride", publicationStatus: "published" }, order = [];
  changeRideState.mockImplementation(async (_id, item, action) => { order.push(action); return { ...item, publicationStatus: action === "withdraw" ? "withdrawn" : item.publicationStatus, cancelled: action === "cancel" }; });
  await coordinatedActivitySave({ activity: ride, changes: {}, published: false, cancelled: true });
  expect(order).toEqual(["withdraw", "cancel"]); expect(saveRide).not.toHaveBeenCalled();
});
