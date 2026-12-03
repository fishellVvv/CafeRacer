import ActivityPagination from "../../../management/ActivityPagination.jsx";
import workbench from "../../../management/workbench.module.css";
import admin from "../../adminWorkbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { listOptions, roleLabels } from "../../AdminUsersPage/users.js";
import AdminUserFilters from "../../AdminUsersPage/AdminUserFilters.jsx";
import { useAdminUserFilters } from "../../AdminUsersPage/useAdminUserFilters.js";
import userRows from "../../AdminUsersPage/UsersPanel/UsersPanel.module.css";
import establishmentRows from "../../AdminEstablishmentsPage/EstablishmentsPanel.module.css";
import { sessionKey } from "../../../auth/session.js";
import { adminEstablishmentsOptions, filterAdminEstablishments } from "../../../establishments/administration.js";
import AccountCreditsPanel from "./AccountCreditsPanel/AccountCreditsPanel.jsx";
import styles from "../../../workspace.module.css";
import local from "../AdminCreditsPage.module.css";

export default function AccountsPanel({ actor, onAccessError }) {
  const [kind, setKind] = useState("user"), [selected, setSelected] = useState(null), [locked, setLocked] = useState(false);
  const [establishmentSearch, setEstablishmentSearch] = useState(""), [establishmentStatus, setEstablishmentStatus] = useState("");
  const opener = useRef(null), accountType = useRef(null);
  const userFilters = useAdminUserFilters();
  const { page, setPage, filters, waitingForSearch } = userFilters;
  const personal = kind === "user";
  const client = useQueryClient(), source = client.getQueryData(sessionKey);
  const users = useQuery({ ...listOptions(actor.id, page, filters), enabled: personal && !waitingForSearch });
  const establishments = useQuery({ ...adminEstablishmentsOptions(actor.id), enabled: !personal });
  const query = personal ? users : establishments;
  const loading = query.isPending || query.isFetching || (personal && waitingForSearch);
  const items = personal ? users.data?.items ?? [] : filterAdminEstablishments(establishments.data?.items ?? [], establishmentSearch, establishmentStatus);
  const filtered = personal ? Boolean(Object.keys(filters).length) : Boolean(establishmentSearch.trim() || establishmentStatus);
  const rows = personal ? userRows : establishmentRows;

  useEffect(() => {
    if ([401, 403].includes(query.error?.status)) void onAccessError(query.error.status, source);
  }, [query.error, source, onAccessError]);

  function changeKind(event) {
    setKind(event.target.value);
    setSelected(null);
    userFilters.reset();
    setEstablishmentSearch("");
    setEstablishmentStatus("");
  }

  if ([401, 403].includes(query.error?.status)) return <p role="status">Actualizando el acceso…</p>;
  return <div className={styles.stack}>
    <section className={workbench.panel} aria-label="Destinatarios de créditos">
      <div className={admin.filters}>
        <div className={styles.field}>
          <label htmlFor="credit-account-type">Tipo de cuenta</label>
          <select ref={accountType} id="credit-account-type" value={kind} disabled={locked} onChange={changeKind}>
            <option value="user">Usuarios</option>
            <option value="establishment">Establecimientos</option>
          </select>
        </div>
        {personal ? <AdminUserFilters value={userFilters} disabled={locked} /> : <>
          <div className={styles.field}>
            <label htmlFor="credit-establishment-search">Buscar por nombre</label>
            <input id="credit-establishment-search" type="search" value={establishmentSearch} disabled={locked} onChange={event => setEstablishmentSearch(event.target.value)} />
          </div>
          <div className={styles.field}>
            <label htmlFor="credit-establishment-status">Estado</label>
            <select id="credit-establishment-status" value={establishmentStatus} disabled={locked} onChange={event => setEstablishmentStatus(event.target.value)}>
              <option value="">Todos</option><option value="active">Activos</option><option value="inactive">Inactivos</option>
            </select>
          </div>
        </>}
      </div>
      <div className={local.recipients} aria-busy={loading}>
        {loading ? <p role="status">Cargando destinatarios…</p>
          : query.isError ? <><p role="alert" className={styles.error}>No se ha podido consultar el listado de destinatarios.</p>
            <button className={styles.secondary} type="button" onClick={() => query.refetch()}>Reintentar destinatarios</button></>
            : <>
              {!items.length ? <p>{filtered ? "No hay destinatarios que coincidan con los filtros." : "No hay destinatarios en esta página."}</p>
                : <ul className={`${admin.list} ${rows.list} ${local.recipientList}`} aria-label="Destinatarios de ajustes">
                  {items.map(item => {
                    const label = personal ? `${item.name} ${item.lastName}` : item.tradeName;
                    return <li key={item.id}>
                      <button className={`${admin.row} ${rows.row}`} type="button" disabled={locked}
                        aria-label={"Seleccionar " + label} onClick={event => {
                          opener.current = event.currentTarget;
                          setSelected({ kind, id: item.id, label, active: item.active });
                        }}>
                        <strong>{label}</strong><span>{personal ? item.email : item.address}</span>
                        {personal && <span>{roleLabels[item.administrativeRole ?? ""]}</span>}
                        <span className={item.active ? rows.active : rows.inactive}>
                          {personal ? item.active ? "Activa" : "Inactiva" : item.active ? "Activo" : "Inactivo"}
                        </span>
                      </button>
                    </li>;
                  })}
                </ul>}
              {personal && <ActivityPagination page={page} query={users} disabled={locked} label="Paginación de destinatarios" onChange={setPage} />}
            </>}
      </div>
    </section>
    {selected && <AccountCreditsPanel key={`${selected.kind}:${selected.id}`} actor={actor} target={selected} onAccessError={onAccessError}
      onLockChange={setLocked} locked={locked} opener={opener} fallbackFocus={accountType} onClose={() => setSelected(null)} />}
  </div>;
}
