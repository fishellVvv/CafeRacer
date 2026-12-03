import ActivityPagination from "../../../../management/ActivityPagination.jsx";
import workbench from "../../../../management/workbench.module.css";
import summary from "../../../../account/AccountSummaryPage/AccountSummaryPage.module.css";
import admin from "../../../adminWorkbench.module.css";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminBalanceOptions, adminMovementsOptions, adminCreditsKey, creditsKey, promotionalCreditsKey, operationLabels } from "../../../../credits.js";
import { sessionKey } from "../../../../auth/session.js";
import AdjustmentForm from "./AdjustmentForm/AdjustmentForm.jsx";
import styles from "../../../../workspace.module.css";
import local from "../../AdminCreditsPage.module.css";

const numbers = new Intl.NumberFormat("es-ES"), dates = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
export default function AccountCreditsPanel({ actor, target, onAccessError, onLockChange }) {
  const client = useQueryClient(), [page, setPage] = useState(1), source = client.getQueryData(sessionKey);
  const balance = useQuery(adminBalanceOptions(actor.id, target)), movements = useQuery(adminMovementsOptions(actor.id, target, page));
  const status = [balance.error?.status, movements.error?.status].find(value => [401, 403].includes(value));
  useEffect(() => { if (status) void onAccessError(status, source); }, [status, source, onAccessError]);
  function confirmed() {
    setPage(1);
    const root = adminCreditsKey(actor.id, target);
    void client.invalidateQueries({ queryKey: [...root, "balance"], exact: true });
    void client.invalidateQueries({ queryKey: [...root, "movements"] });
    if (target.kind === "establishment") void client.invalidateQueries({ queryKey: promotionalCreditsKey(actor.id, target.id) });
    else if (target.id === actor.id) void client.invalidateQueries({ queryKey: creditsKey(actor.id) });
  }
  async function inspect() {
    const results = await Promise.all([balance.refetch(), movements.refetch()]);
    return results.every(result => result.isSuccess);
  }
  if (status) return <p role="status">Actualizando el acceso…</p>;
  return <div className={local.stack}>
    <section className={summary.summaryCard + " " + admin.content} aria-labelledby="selected-credit-account">
      <h2 id="selected-credit-account" className={summary.cardLabel}>{target.label}</h2>
      <p>{target.kind === "user" ? "Cuenta personal" : "Cuenta promocional"} · ID {target.id} · {target.active ? "Titular activo" : "Titular inactivo"}</p>
      <h3>Saldo disponible</h3>
      {balance.isPending || balance.isFetching ? <p role="status">Cargando el saldo…</p>
        : balance.isError ? <p role="alert" className={styles.error}>No se ha podido consultar el saldo de esta cuenta.</p>
          : <p className={summary.cardValue}>{numbers.format(balance.data.balance)} <span className={summary.cardDetail}>créditos</span></p>}
      <button type="button" className={styles.secondary} disabled={balance.isFetching || movements.isFetching} onClick={inspect}>Actualizar saldo e historial</button>
    <AdjustmentForm actor={actor} target={target} onAccessError={onAccessError} onLockChange={onLockChange} onConfirmed={confirmed}
      onInspect={inspect} ready={balance.isSuccess && movements.isSuccess && !balance.isFetching && !movements.isFetching} />
    </section>
    <section className={workbench.panel} aria-labelledby="admin-credit-history" aria-busy={movements.isFetching}>
      <h2 id="admin-credit-history" className={styles.subtitle}>Historial de la cuenta</h2>
      {movements.isPending || movements.isFetching ? <p role="status">Cargando los movimientos…</p>
        : movements.isError ? <><p role="alert" className={styles.error}>No se ha podido consultar el historial.</p>
          <button type="button" className={styles.secondary} onClick={() => movements.refetch()}>Reintentar historial</button></>
          : !movements.data.items.length ? <p>No hay movimientos en esta página.</p> : <ul className={admin.list} aria-label="Movimientos de la cuenta">
            {movements.data.items.map(item => <li key={item.id} className={admin.row}>
              <strong>{item.concept}<br /><time dateTime={item.occurredAt}>{dates.format(new Date(item.occurredAt)).replace(",", "")}</time></strong>
              <span>{operationLabels[item.operationType]} · {item.direction === "credit" ? "Abono" : "Cargo"}</span>
              <span><span className={item.direction === "credit" ? admin.credit : admin.debit}>{item.direction === "credit" ? "+" : "−"}{numbers.format(item.amount)} créditos</span><br />Saldo: {numbers.format(item.balanceAfter)} créditos</span>
            </li>)}
          </ul>}
      <ActivityPagination page={page} query={movements} label="Paginación de movimientos de la cuenta" onChange={setPage} />
    </section>
  </div>;
}
