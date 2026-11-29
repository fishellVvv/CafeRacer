import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { balanceOptions, movementsOptions, operationLabels } from "../../credits.js";
import styles from "./CreditsPage.module.css";

const dateFormat = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const numberFormat = new Intl.NumberFormat("es-ES");

export default function CreditsPage() {
  const user = useOutletContext(), client = useQueryClient();
  const [page, setPage] = useState(1);
  const balance = useQuery(balanceOptions(user.id)), movements = useQuery(movementsOptions(user.id, page));
  const session = client.getQueryData(sessionKey);
  const unauthorized = balance.error?.status === 401 || movements.error?.status === 401;
  useEffect(() => {
    if (unauthorized && session?.authenticated && session.user.id === user.id) {
      void replaceSession(client, anonymousSession, { expected: session });
    }
  }, [unauthorized, session, user.id, client]);

  if (unauthorized) return <p role="status">Actualizando el acceso…</p>;
  return <div className={styles.panel}>
    <section aria-labelledby="balance-title" className={styles.balance}>
      <h2 id="balance-title" className={styles.subtitle}>Saldo disponible</h2>
      {balance.isPending || balance.isFetching ? <p role="status">Cargando tu saldo…</p>
        : balance.isError ? <>
          <p role="alert" className={styles.error}>No se ha podido consultar tu saldo. Vuelve a intentarlo.</p>
          <button type="button" className={styles.button} onClick={() => balance.refetch()}>Reintentar saldo</button>
        </> : <p className={styles.total}>{numberFormat.format(balance.data.balance)} <span>créditos</span></p>}
    </section>
    <section aria-labelledby="movements-title" aria-busy={movements.isFetching}>
      <h2 id="movements-title" className={styles.listTitle}>Historial de movimientos</h2>
      {movements.isPending || movements.isFetching ? <p role="status">Cargando tus movimientos…</p>
        : movements.isError ? <>
          <p role="alert" className={styles.error}>No se ha podido consultar tu historial. Vuelve a intentarlo.</p>
          <button type="button" className={styles.button} onClick={() => movements.refetch()}>Reintentar historial</button>
        </> : <div aria-live="polite">
          {!movements.data.items.length ? <p>{page === 1 ? "Todavía no tienes movimientos de créditos." : "No hay movimientos en esta página."}</p>
            : <ul className={styles.movements} aria-label="Movimientos de créditos">
              {movements.data.items.map(item => <li key={item.id} className={`${styles.movement} ${styles.creditMovement}`}>
                <div className={styles.movementMain}>
                <div className={styles.operationBlock}>
                  <p className={styles.operation}>{operationLabels[item.operationType]} · {item.origin === "system" ? "Automático" : "Manual"}</p>
                  <p><time dateTime={item.occurredAt}>{dateFormat.format(new Date(item.occurredAt)).replace(", ", " ")}</time></p>
                </div>
                <dl className={styles.creditDetails}>
                  <div><dt>Cantidad</dt><dd>{numberFormat.format(item.amount)} créditos</dd></div>
                  <div><dt>Sentido</dt><dd>{item.direction === "credit" ? "Abono" : "Cargo"}</dd></div>
                  <div><dt>Saldo resultante</dt><dd>{numberFormat.format(item.balanceAfter)} créditos</dd></div>
                </dl>
                </div>
                {item.concept.trim().toLocaleLowerCase("es-ES") !== operationLabels[item.operationType].toLocaleLowerCase("es-ES") && <p className={styles.concept}>{item.concept}</p>}
              </li>)}
            </ul>}
        </div>}
      <nav className={styles.pagination} aria-label="Paginación de movimientos">
        <button type="button" className={styles.pageArrow} aria-label="Anterior" disabled={page === 1 || movements.isFetching}
          onClick={() => setPage(value => value - 1)}>&lt;</button>
        <span role="status">Página {page}</span>
        <button type="button" className={styles.pageArrow} aria-label="Siguiente" disabled={movements.isFetching || movements.isError || !movements.data?.pagination.hasNextPage}
          onClick={() => setPage(value => value + 1)}>&gt;</button>
      </nav>
    </section>
  </div>;
}
