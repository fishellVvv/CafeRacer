import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AdminPage from "../AdminPage/AdminPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { listOptions, detailOptions, operationLabels, resourceLabels } from "./audit.js";
import styles from "../../workspace.module.css";
import local from "./AdminAuditPage.module.css";

const date = value => new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "long", timeZone: "Europe/Madrid" }).format(new Date(value));
function Summary({ record }) {
  return <><p><time dateTime={record.occurredAt}>{date(record.occurredAt)}</time></p>
    <p>{record.responsibleUser ? `${record.responsibleUser.name} ${record.responsibleUser.lastName} · Usuario ${record.responsibleUser.id}` : `Sistema · ${record.systemOrigin}`}</p>
    <p>{operationLabels[record.operationType]} · {resourceLabels[record.resource.type]} {record.resource.id}</p></>;
}
export default function AdminAuditPage() {
  return <AdminPage title="Historial administrativo">{(actor, onAccessError) => <Panel key={actor.id} actor={actor} onAccessError={onAccessError} />}</AdminPage>;
}
function Panel({ actor, onAccessError }) {
  const [page, setPage] = useState(1), [selected, setSelected] = useState(null);
  const list = useQuery(listOptions(actor.id, page)), detail = useQuery(detailOptions(actor.id, selected));
  const denied = useParkingAccess([list.error, detail.error].find(error => [401, 403].includes(error?.status)), onAccessError), heading = useRef(null);
  useEffect(() => { if (selected) heading.current?.focus(); }, [selected]);
  if (denied) return null;
  const turnPage = next => { setPage(next); setSelected(null); };
  return <div className={styles.layout}>
    <section className={styles.panel} aria-labelledby="audit-list" aria-busy={list.isFetching}>
      <h2 id="audit-list" className={styles.subtitle}>Operaciones registradas</h2>
      {list.isPending || list.isFetching ? <p role="status">Cargando operaciones…</p> : list.isError ? <>
        <p role="alert">No se ha podido consultar el historial.</p><button className={styles.secondary} onClick={() => list.refetch()}>Reintentar listado</button></> : <>
        {!list.data.items.length ? <p>No hay operaciones en esta página.</p> : <ul className={styles.users}>{list.data.items.map(record => <li key={record.id}>
          <div className={styles.userSummary}><h3>Operación {record.id}</h3><Summary record={record} /></div>
          <button className={styles.secondary} aria-pressed={selected === record.id} onClick={() => setSelected(record.id)} aria-label={`Ver operación ${record.id}`}>Ver detalle</button>
        </li>)}</ul>}
        <nav className={styles.actions} aria-label="Paginación del historial">
          <button className={styles.secondary} disabled={page === 1} onClick={() => turnPage(page - 1)}>Anterior</button><span aria-live="polite">Página {page}</span>
          <button className={styles.secondary} disabled={!list.data.pagination.hasNextPage} onClick={() => turnPage(page + 1)}>Siguiente</button>
        </nav></>}
    </section>
    <section className={styles.panel} aria-labelledby="audit-detail" aria-busy={selected !== null && detail.isFetching}>
      <h2 id="audit-detail" tabIndex={-1} ref={heading} className={styles.subtitle}>Detalle de operación</h2>
      {!selected ? <p>Selecciona una operación para consultar su detalle.</p> : detail.isPending || detail.isFetching ? <p role="status">Cargando detalle…</p> : detail.isError ? <>
        <p role="alert">{detail.error.status === 404 ? "El detalle de la operación no está disponible." : "No se ha podido consultar el detalle."}</p>
        <button className={styles.secondary} onClick={() => detail.refetch()}>Reintentar detalle</button></> : <>
        <h3>Operación {detail.data.id}</h3><Summary record={detail.data} />
        {detail.data.changeSummary !== null && <p>{detail.data.changeSummary}</p>}
        {[["Valores anteriores", detail.data.previousValues], ["Valores nuevos", detail.data.newValues]].map(([label, values]) => <div key={label}><h3>{label}</h3>
          {values === null ? <p>No se conservaron estos valores.</p> : <pre className={local.json}>{JSON.stringify(values, null, 2)}</pre>}</div>)}
      </>}
    </section>
  </div>;
}
