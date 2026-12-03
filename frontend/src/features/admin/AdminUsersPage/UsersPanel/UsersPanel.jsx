import ActivityPagination from "../../../management/ActivityPagination.jsx";
import workbench from "../../../management/workbench.module.css";
import admin from "../../adminWorkbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { sessionKey } from "../../../auth/session.js";
import { listOptions, roleLabels } from "../users.js";
import UserAdministration from "./UserAdministration/UserAdministration.jsx";
import styles from "../../../workspace.module.css";
import local from "./UsersPanel.module.css";

export default function UsersPanel({ actor, onAccessError }) {
  const [page, setPage] = useState(1), [selected, setSelected] = useState(null), [locked, setLocked] = useState(false);
  const [search, setSearch] = useState(""), [debouncedSearch, setDebouncedSearch] = useState("");
  const [role, setRole] = useState(""), [status, setStatus] = useState("");
  const opener = useRef(null), listHeading = useRef(null);
  const client = useQueryClient(), source = client.getQueryData(sessionKey);
  const searchTerm = search.trim();
  const waitingForSearch = searchTerm !== debouncedSearch;
  const filters = {
    ...(debouncedSearch && { search: debouncedSearch }),
    ...(role && { role }),
    ...(status && { status }),
  };
  const query = useQuery({ ...listOptions(actor.id, page, filters), enabled: !waitingForSearch });
  const loading = waitingForSearch || query.isFetching || query.isPending;
  useEffect(() => {
    if (!waitingForSearch) return;
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(timer);
  }, [searchTerm, waitingForSearch]);
  useEffect(() => {
    if ([401, 403].includes(query.error?.status)) void onAccessError(query.error.status, source);
  }, [query.error, source, onAccessError]);

  function changeFilter(event, setFilter) {
    setFilter(event.target.value);
    setPage(1);
  }

  return <div className={styles.stack}>
    <section className={workbench.panel} aria-labelledby="users-list-title">
      <h2 ref={listHeading} tabIndex={-1} id="users-list-title" className={local.srOnly}>Cuentas de usuario</h2>
      <div className={admin.filters}>
        <div className={styles.field}>
          <label htmlFor="user-search">Buscar</label>
          <input id="user-search" type="search" value={search} disabled={locked} onChange={event => changeFilter(event, setSearch)} />
        </div>
        <div className={styles.field}>
          <label htmlFor="user-role-filter">Rol administrativo</label>
          <select id="user-role-filter" value={role} disabled={locked} onChange={event => changeFilter(event, setRole)}>
            <option value="">Todos</option>
            {Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value || "none"}>{label}</option>)}
          </select>
        </div>
        <div className={styles.field}>
          <label htmlFor="user-status-filter">Estado</label>
          <select id="user-status-filter" value={status} disabled={locked} onChange={event => changeFilter(event, setStatus)}>
            <option value="">Todos</option>
            <option value="active">Activas</option>
            <option value="inactive">Inactivas</option>
          </select>
        </div>
      </div>
      <div className={local.results} aria-busy={loading}>
        {loading ? <p role="status">Cargando usuarios…</p>
          : query.isError ? <><p role="alert" className={styles.error}>No se ha podido consultar el listado de usuarios.</p>
            <button className={styles.secondary} onClick={() => query.refetch()} type="button">Reintentar listado</button></>
            : <>
              {!query.data.items.length ? <p>{Object.keys(filters).length ? "No hay usuarios que coincidan con los filtros." : "No hay usuarios en esta página."}</p>
                : <ul className={`${admin.list} ${local.list}`}>
                  {query.data.items.map(user => <li key={user.id}>
                    <button className={`${admin.row} ${local.row}`} type="button" disabled={locked}
                      aria-label={`Ver cuenta de ${user.name} ${user.lastName}`}
                      onClick={event => { opener.current = event.currentTarget; setSelected(user.id); }}>
                      <strong>{user.name} {user.lastName}</strong><span>{user.email}</span>
                      <span>{roleLabels[user.administrativeRole ?? ""]}</span><span className={user.active ? local.active : local.inactive}>{user.active ? "Activa" : "Inactiva"}</span>
                    </button>
                  </li>)}
                </ul>}
              <ActivityPagination page={page} query={query} disabled={locked} label="Paginación de usuarios" onChange={setPage} />
            </>}
      </div>
    </section>
    {selected && <UserAdministration key={selected} actor={actor} userId={selected} onAccessError={onAccessError}
      onLockChange={setLocked} opener={opener} fallbackFocus={listHeading} onClose={() => setSelected(null)} />}
  </div>;
}
