import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { balanceOptions, movementsOptions, operationLabels } from "../../credits.js";
import styles from "./CreditsPage.module.css";

const dateFormat = new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" });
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
  return <section className={styles.panel} aria-labelledby="credits-title">
    <h2 id="credits-title" className={styles.title}>Créditos</h2>
    <section aria-labelledby="balance-title" className={styles.balance}>
      <h3 id="balance-title" className={styles.subtitle}>Saldo disponible</h3>
      {balance.isPending || balance.isFetching ? <p role="status">Cargando tu saldo…</p>
        : balance.isError ? <>
          <p role="alert" className={styles.error}>No se ha podido consultar tu saldo. Vuelve a intentarlo.</p>
          <button type="button" className={styles.button} onClick={() => balance.refetch()}>Reintentar saldo</button>
        </> : <p className={styles.total}>{numberFormat.format(balance.data.balance)} créditos</p>}
    </section>
    <section aria-labelledby="movements-title" aria-busy={movements.isFetching}>
      <h3 id="movements-title" className={styles.subtitle}>Historial de movimientos</h3>
      {movements.isPending || movements.isFetching ? <p role="status">Cargando tus movimientos…</p>
        : movements.isError ? <>
          <p role="alert" className={styles.error}>No se ha podido consultar tu historial. Vuelve a intentarlo.</p>
          <button type="button" className={styles.button} onClick={() => movements.refetch()}>Reintentar historial</button>
        </> : <div aria-live="polite">
          {!movements.data.items.length ? <p>{page === 1 ? "Todavía no tienes movimientos de créditos." : "No hay movimientos en esta página."}</p>
            : <ul className={styles.movements} aria-label="Movimientos de créditos">
              {movements.data.items.map(item => <li key={item.id} className={styles.movement}>
                <h4 className={styles.concept}>{item.concept}</h4>
                <p className={styles.operation}>{operationLabels[item.operationType]} · {item.origin === "system" ? "Automático" : "Manual"}</p>
                <p><time dateTime={item.occurredAt}>{dateFormat.format(new Date(item.occurredAt))}</time></p>
                <dl className={styles.details}>
                  <div><dt>Cantidad</dt><dd>{numberFormat.format(item.amount)} créditos</dd></div>
                  <div><dt>Sentido</dt><dd>{item.direction === "credit" ? "Abono" : "Cargo"}</dd></div>
                  <div><dt>Saldo resultante</dt><dd>{numberFormat.format(item.balanceAfter)} créditos</dd></div>
                </dl>
              </li>)}
            </ul>}
        </div>}
      <nav className={styles.pagination} aria-label="Paginación de movimientos">
        <button type="button" className={styles.button} disabled={page === 1 || movements.isFetching}
          onClick={() => setPage(value => value - 1)}>Anterior</button>
        <span role="status">Página {page}</span>
        <button type="button" className={styles.button} disabled={movements.isFetching || movements.isError || !movements.data?.pagination.hasNextPage}
          onClick={() => setPage(value => value + 1)}>Siguiente</button>
      </nav>
    </section>
  </section>;
}
