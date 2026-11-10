import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { sessionKey } from "../../../auth/session.js";
import { listOptions, roleLabels } from "../users.js";
import UserAdministration from "./UserAdministration/UserAdministration.jsx";
import styles from "../../../workspace.module.css";

export default function UsersPanel({ actor, onAccessError }) {
  const [page, setPage] = useState(1), [selected, setSelected] = useState(null), [locked, setLocked] = useState(false);
  const client = useQueryClient(), source = client.getQueryData(sessionKey);
  const query = useQuery(listOptions(actor.id, page));
  useEffect(() => {
    if ([401, 403].includes(query.error?.status)) void onAccessError(query.error.status, source);
  }, [query.error, source, onAccessError]);
  return <div className={styles.layout}>
    <section className={styles.panel} aria-labelledby="users-list-title" aria-busy={query.isFetching}>
      <h2 id="users-list-title" className={styles.subtitle}>Cuentas de usuario</h2>
      {query.isFetching || query.isPending ? <p role="status">Cargando usuarios…</p>
        : query.isError ? <><p role="alert" className={styles.error}>No se ha podido consultar el listado de usuarios.</p>
          <button className={styles.secondary} onClick={() => query.refetch()} type="button">Reintentar listado</button></>
          : <>
            {!query.data.items.length ? <p>No hay usuarios en esta página.</p> : <ul className={styles.users}>
              {query.data.items.map(user => <li key={user.id}>
                <div className={styles.userSummary}>
                  <h3>{user.name} {user.lastName}</h3><p>{user.email}</p>
                  <p>{user.active ? "Cuenta activa" : "Cuenta inactiva"} · {roleLabels[user.administrativeRole ?? ""]}</p>
                </div>
                <button className={styles.secondary} type="button" disabled={locked} aria-pressed={selected === user.id}
                  aria-label={`Ver cuenta de ${user.name} ${user.lastName}`} onClick={() => setSelected(user.id)}>Ver cuenta</button>
              </li>)}
            </ul>}
            <nav className={styles.actions} aria-label="Paginación de usuarios">
              <button type="button" className={styles.secondary} disabled={locked || page === 1} onClick={() => { setPage(page - 1); setSelected(null); }}>Anterior</button>
              <span>Página {page}</span>
              <button type="button" className={styles.secondary} disabled={locked || !query.data.pagination.hasNextPage}
                onClick={() => { setPage(page + 1); setSelected(null); }}>Siguiente</button>
            </nav>
          </>}
    </section>
    {selected ? <UserAdministration key={selected} actor={actor} userId={selected} onAccessError={onAccessError} onLockChange={setLocked} />
      : <aside className={styles.panel}><h2 className={styles.subtitle}>Detalle de la cuenta</h2><p>Selecciona una cuenta para consultar sus datos y gestionar su rol.</p></aside>}
  </div>;
}
