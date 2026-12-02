import { useEffect, useRef, useState } from "react";
import { useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { creditsKey, operationLabels, promotionalBalanceOptions, promotionalCreditsKey, promotionalMovementsOptions } from "../../../credits.js";
import { sessionKey } from "../../../auth/session.js";
import { useNotification } from "../../../../app/NotificationProvider/useNotification.js";
import AccountDialog from "../../../account/AccountDialog.jsx";
import ActivityPagination from "../../ActivityPagination.jsx";
import summary from "../../../account/AccountSummaryPage/AccountSummaryPage.module.css";
import TransferForm from "./TransferForm/TransferForm.jsx";
import styles from "../PromotionalCreditsPage.module.css";

const numbers = new Intl.NumberFormat("es-ES");
const dates = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
export default function PromotionalCreditsPanel({ actor, establishmentId, onAccessError }) {
  const notify = useNotification();
  const client = useQueryClient(), [page, setPage] = useState(1), opener = useRef(null);
  const authorized = actor.administrativeRole === "establishment_manager" && actor.managedEstablishmentId === establishmentId;
  const transferKey = [...promotionalCreditsKey(actor.id, establishmentId), "transfer"];
  const latest = useMutationState({ filters: { mutationKey: transferKey, exact: true }, select: entry => ({ status: entry.state.status, uncertain: entry.state.error?.uncertain }) }).at(-1);
  const unresolved = latest?.status === "pending" || Boolean(latest?.uncertain);
  const [open, setOpen] = useState(unresolved);
  const balance = useQuery(promotionalBalanceOptions(actor.id, establishmentId));
  const movements = useQuery(promotionalMovementsOptions(actor.id, establishmentId, page));
  const session = client.getQueryData(sessionKey);
  const accessStatus = [balance.error?.status, movements.error?.status].find(status => [401, 403].includes(status));
  useEffect(() => { if (accessStatus) void onAccessError(accessStatus, session); }, [accessStatus, session, onAccessError]);
  function confirmed(result) {
    setOpen(false);
    notify?.({ type: "success", message: "Transferencia confirmada." });
    setPage(1);
    const root = promotionalCreditsKey(actor.id, establishmentId);
    void client.invalidateQueries({ queryKey: [...root, "balance"], exact: true });
    void client.invalidateQueries({ queryKey: [...root, "movements"] });
    if (result.recipientId === actor.id) void client.invalidateQueries({ queryKey: creditsKey(actor.id) });
  }
  if (accessStatus) return <p role="status">Actualizando el acceso…</p>;
  return <div className={styles.workspace}>
    <div className={styles.balanceHeader}>
      <section className={summary.summaryCard} aria-labelledby="promotional-balance">
        <h2 className={summary.cardLabel} id="promotional-balance">Saldo promocional disponible</h2>
        {balance.isPending || balance.isFetching ? <p role="status">Cargando el saldo promocional…</p>
          : balance.isError ? <><p role="alert" className={styles.error}>No se ha podido consultar el saldo promocional.</p>
            <button type="button" className={styles.secondary} onClick={() => balance.refetch()}>Reintentar saldo</button></>
            : <p className={summary.cardValue}>{numbers.format(balance.data.balance)} <span className={summary.cardDetail}>créditos</span></p>}
      </section>
      {authorized && <button ref={opener} type="button" className={styles.button} onClick={() => setOpen(true)}>Transferir créditos</button>}
    </div>
    {!authorized && <p>Consulta administrativa. Las transferencias corresponden exclusivamente al gestor asignado al establecimiento.</p>}
    {authorized && (open || unresolved) && <AccountDialog eyebrow="Gestión de establecimientos" title="Transferir créditos" titleId="transfer-title" opener={opener} pending={unresolved} onClose={() => setOpen(false)}>
      <TransferForm actor={actor} establishmentId={establishmentId} ready={balance.isSuccess && !balance.isFetching} balance={balance.data?.balance}
        onAccessError={onAccessError} onConfirmed={confirmed} />
    </AccountDialog>}
    <section className={styles.history} aria-labelledby="promotional-movements" aria-busy={movements.isFetching}>
      <h2 className={styles.subtitle} id="promotional-movements">Historial promocional</h2>
      {movements.isPending || movements.isFetching ? <p role="status">Cargando el historial promocional…</p>
        : movements.isError ? <><p role="alert" className={styles.error}>No se ha podido consultar el historial promocional.</p>
          <button type="button" className={styles.secondary} onClick={() => movements.refetch()}>Reintentar historial</button></>
          : !movements.data.items.length ? <p>No hay movimientos en esta página.</p>
            : <ul className={styles.movements} aria-label="Movimientos promocionales">
              {movements.data.items.map(item => <li key={item.id} className={styles.movement}>
                <span>{item.concept}</span><time dateTime={item.occurredAt}>{dates.format(new Date(item.occurredAt)).replace(",", "")}</time>
                <span className={styles.operation}>{operationLabels[item.operationType]} · {item.direction === "credit" ? "Abono" : "Cargo"}</span>
                <span className={item.direction === "credit" ? styles.credit : styles.debit}>{item.direction === "credit" ? "+" : "−"}{numbers.format(item.amount)} créditos</span>
              </li>)}
            </ul>}
      <ActivityPagination page={page} onChange={setPage} query={movements} label="Paginación del historial promocional" />
    </section>
  </div>;
}
