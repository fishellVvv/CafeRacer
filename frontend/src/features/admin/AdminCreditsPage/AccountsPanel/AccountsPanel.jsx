import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listOptions } from "../../AdminUsersPage/users.js";
import { sessionKey } from "../../../auth/session.js";
import { adminEstablishmentsOptions as establishmentsOptions } from "../../../establishments/administration.js";
import AccountCreditsPanel from "./AccountCreditsPanel/AccountCreditsPanel.jsx";
import styles from "../../../workspace.module.css";

export default function AccountsPanel({ actor, onAccessError }) {
  const [kind, setKind] = useState("user"), [page, setPage] = useState(1), [selected, setSelected] = useState(null), [locked, setLocked] = useState(false);
  const client = useQueryClient(), source = client.getQueryData(sessionKey);
  const users = useQuery({ ...listOptions(actor.id, page), enabled: kind === "user" });
  const establishments = useQuery({ ...establishmentsOptions(actor.id), enabled: kind === "establishment" });
  const query = kind === "user" ? users : establishments;
  useEffect(() => {
    if ([401, 403].includes(query.error?.status)) void onAccessError(query.error.status, source);
  }, [query.error, source, onAccessError]);
  if ([401, 403].includes(query.error?.status)) return <p role="status">Actualizando el acceso…</p>;
  return <div className={styles.layout}>
    <section className={styles.panel} aria-labelledby="credit-accounts-title" aria-busy={query.isFetching}>
      <h2 id="credit-accounts-title" className={styles.subtitle}>Seleccionar destinatario</h2>
      <fieldset className={styles.fields} disabled={locked}>
        <legend>Tipo de cuenta</legend>
        <div className={styles.actions}>{[["user", "Usuarios"], ["establishment", "Establecimientos"]].map(([value, label]) =>
          <button className={styles.secondary} type="button" key={value} aria-pressed={kind === value}
            onClick={() => { setKind(value); setSelected(null); setPage(1); }}>{label}</button>)}</div>
      </fieldset>
      {query.isPending || query.isFetching ? <p role="status">Cargando destinatarios…</p>
        : query.isError ? <><p role="alert" className={styles.error}>No se ha podido consultar el listado de destinatarios.</p>
          <button className={styles.secondary} type="button" onClick={() => query.refetch()}>Reintentar destinatarios</button></>
          : <>
            {!query.data.items.length ? <p>No hay destinatarios en esta página.</p> : <ul className={styles.users} aria-label="Destinatarios de ajustes">
              {query.data.items.map(item => {
                const label = kind === "user" ? `${item.name} ${item.lastName}` : item.tradeName;
                return <li key={item.id}>
                  <div className={styles.userSummary}><h3>{label}</h3><p>{kind === "user" ? item.email : item.address}</p>
                    <p>{item.active ? "Activo" : "Inactivo"} · ID {item.id}</p></div>
                  <button className={styles.secondary} type="button" disabled={locked} aria-pressed={selected?.id === item.id}
                    aria-label={`Seleccionar ${label}`} onClick={() => setSelected({ kind, id: item.id, label, active: item.active })}>Seleccionar</button>
                </li>;
              })}
            </ul>}
            {kind === "user" && <nav className={styles.actions} aria-label="Paginación de destinatarios">
              <button type="button" className={styles.secondary} disabled={locked || page === 1} onClick={() => { setPage(page - 1); setSelected(null); }}>Anterior</button>
              <span>Página {page}</span>
              <button type="button" className={styles.secondary} disabled={locked || !query.data.pagination.hasNextPage}
                onClick={() => { setPage(page + 1); setSelected(null); }}>Siguiente</button>
            </nav>}
          </>}
    </section>
    {selected ? <AccountCreditsPanel key={`${actor.id}:${selected.kind}:${selected.id}`} actor={actor} target={selected} onAccessError={onAccessError} onLockChange={setLocked} />
      : <aside className={styles.panel}><h2 className={styles.subtitle}>Saldo y movimientos</h2><p>Selecciona un usuario o establecimiento, activo o inactivo, para consultar sus créditos.</p></aside>}
  </div>;
}
