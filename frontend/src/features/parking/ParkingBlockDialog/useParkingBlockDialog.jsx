import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { sessionKey } from "../../auth/session.js";
import { dashboardKey } from "../../management/EstablishmentDashboardPage/dashboard.js";
import AccountDialog from "../../account/AccountDialog.jsx";
import { parkingKey } from "../parking.js";
import BlockDetails from "../ParkingManagementPage/ManagementPanel/BlockDetails/BlockDetails.jsx";
import BlockForm from "../ParkingManagementPage/ManagementPanel/BlockForm/BlockForm.jsx";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";
import CancellationGuard from "./CancellationGuard.jsx";

export default function useParkingBlockDialog({ actor, establishmentId, onAccessError, initialSelection = null }) {
  const client = useQueryClient(), navigate = useNavigate(), notify = useNotification(), opener = useRef(null);
  const [selection, setSelection] = useState(initialSelection), [locked, setLocked] = useState(false), [cancelLocked, setCancelLocked] = useState(false), [feedback, setFeedback] = useState(null);
  function open(value, event) { opener.current = event.currentTarget; setFeedback(null); setSelection(value); }
  function close() {
    if (locked || cancelLocked) return;
    setSelection(null);
    void client.invalidateQueries({ queryKey: dashboardKey(actor.id, establishmentId) });
  }
  async function saved(block, source) {
    await client.invalidateQueries({ queryKey: parkingKey(actor.id) });
    if (client.getQueryData(sessionKey) !== source) return;
    notify?.({ type: "success", message: "Bloque guardado." });
    setSelection(null);
    void client.invalidateQueries({ queryKey: dashboardKey(actor.id, establishmentId) });
    if (block.establishmentId !== establishmentId) navigate(`/gestion/establecimientos/${block.establishmentId}/aparcamiento`, { replace: true });
  }
  async function inspect() {
    await client.invalidateQueries({ queryKey: parkingKey(actor.id) });
    setSelection(null); setFeedback("Consulta el listado y el detalle antes de decidir una nueva operación. El envío anterior no se repetirá automáticamente.");
  }
  const dialog = <>
    {selection && <AccountDialog title={selection === "new" ? "Crear bloque de aparcamiento" : `Bloque de aparcamiento ${selection.padStart(3, "0")}`} titleId="parking-dialog-title" eyebrow="Gestión de establecimientos" opener={opener} pending={locked || cancelLocked} onClose={close}>
      <CancellationGuard locked={cancelLocked} />
      {selection === "new" ? <BlockForm key="new" actor={actor} establishmentId={establishmentId} onAccessError={onAccessError} onSaved={saved} onInspect={inspect} onLockChange={setLocked} />
        : <BlockDetails key={selection} actor={actor} establishmentId={establishmentId} blockId={selection} onAccessError={onAccessError} onSaved={saved} onInspect={inspect} onLockChange={setLocked} onCancelLockChange={setCancelLocked} cancelLocked={cancelLocked} saveLocked={locked} />}
    </AccountDialog>}
  </>;
  return { open, dialog, feedback, locked: locked || cancelLocked };
}
