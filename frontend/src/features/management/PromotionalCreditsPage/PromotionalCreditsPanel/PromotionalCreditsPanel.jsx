import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { creditsKey, operationLabels, promotionalBalanceOptions, promotionalCreditsKey, promotionalMovementsOptions } from "../../../credits.js";
import { sessionKey } from "../../../auth/session.js";
import TransferForm from "./TransferForm/TransferForm.jsx";
import styles from "../PromotionalCreditsPage.module.css";

const numbers = new Intl.NumberFormat("es-ES");
const dates = new Intl.DateTimeFormat("es-ES", { timeZone: "Europe/Madrid", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
export default function PromotionalCreditsPanel({ actor, establishmentId, onAccessError }) {
  const client = useQueryClient(), [page, setPage] = useState(1);
  const balance = useQuery(promotionalBalanceOptions(actor.id, establishmentId));
  const movements = useQuery(promotionalMovementsOptions(actor.id, establishmentId, page));
  const session = client.getQueryData(sessionKey);
  const accessStatus = [balance.error?.status, movements.error?.status].find(status => [401, 403].includes(status));
  useEffect(() => { if (accessStatus) void onAccessError(accessStatus, session); }, [accessStatus, session, onAccessError]);
  function confirmed(result) {
    setPage(1);
    const root = promotionalCreditsKey(actor.id, establishmentId);
    void client.invalidateQueries({ queryKey: [...root, "balance"], exact: true });
    void client.invalidateQueries({ queryKey: [...root, "movements"] });
    if (result.recipientId === actor.id) void client.invalidateQueries({ queryKey: creditsKey(actor.id) });
  }
  if (accessStatus) return <p role="status">Actualizando el acceso…</p>;
  return <div className={styles.workspace}>
    <section className={styles.panel} aria-labelledby="promotional-balance">
      <h2 className={styles.subtitle} id="promotional-balance">Saldo promocional disponible</h2>
      {balance.isPending || balance.isFetching ? <p role="status">Cargando el saldo promocional…</p>
        : balance.isError ? <p role="alert" className={styles.error}>No se ha podido consultar el saldo promocional.</p>
          : <p className={styles.total}>{numbers.format(balance.data.balance)} créditos</p>}
      <button type="button" className={styles.secondary} disabled={balance.isFetching || movements.isFetching}
        onClick={() => { void balance.refetch(); void movements.refetch(); }}>Actualizar saldo e historial</button>
    </section>
    {actor.administrativeRole === "establishment_manager" && actor.managedEstablishmentId === establishmentId
      ? <TransferForm actor={actor} establishmentId={establishmentId} ready={balance.isSuccess && !balance.isFetching}
        onAccessError={onAccessError} onConfirmed={confirmed} />
      : <p className={styles.panel}>Consulta administrativa. Las transferencias corresponden exclusivamente al gestor asignado al establecimiento.</p>}
    <section className={`${styles.panel} ${styles.history}`} aria-labelledby="promotional-movements" aria-busy={movements.isFetching}>
      <h2 className={styles.subtitle} id="promotional-movements">Historial promocional</h2>
      {movements.isPending || movements.isFetching ? <p role="status">Cargando el historial promocional…</p>
        : movements.isError ? <><p role="alert" className={styles.error}>No se ha podido consultar el historial promocional.</p>
          <button type="button" className={styles.secondary} onClick={() => movements.refetch()}>Reintentar historial</button></>
          : !movements.data.items.length ? <p>No hay movimientos en esta página.</p>
            : <ul className={styles.movements} aria-label="Movimientos promocionales">
              {movements.data.items.map(item => <li key={item.id} className={styles.movement}>
                <h3>{item.concept}</h3><p>{operationLabels[item.operationType]} · {item.direction === "credit" ? "Abono" : "Cargo"}</p>
                <p><time dateTime={item.occurredAt}>{dates.format(new Date(item.occurredAt)).replace(",", "")}</time></p>
                <dl className={styles.details}><div><dt>Cantidad</dt><dd>{numbers.format(item.amount)} créditos</dd></div>
                  <div><dt>Saldo resultante</dt><dd>{numbers.format(item.balanceAfter)} créditos</dd></div></dl>
              </li>)}
            </ul>}
      <nav className={styles.actions} aria-label="Paginación del historial promocional">
        <button type="button" className={styles.pageArrow} aria-label="Anterior" disabled={page === 1 || movements.isFetching} onClick={() => setPage(value => value - 1)}>&lt;</button>
        <span role="status">Página {page}</span>
        <button type="button" className={styles.pageArrow} aria-label="Siguiente" disabled={movements.isFetching || movements.isError || !movements.data?.pagination.hasNextPage}
          onClick={() => setPage(value => value + 1)}>&gt;</button>
      </nav>
    </section>
  </div>;
}
