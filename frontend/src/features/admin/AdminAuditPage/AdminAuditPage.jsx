import AccountDialog from "../../account/AccountDialog.jsx";
import ActivityPagination from "../../management/ActivityPagination.jsx";
import workbench from "../../management/workbench.module.css";
import admin from "../adminWorkbench.module.css";
import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AdminPage from "../AdminPage/AdminPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { listOptions, detailOptions, operationLabels, resourceLabels } from "./audit.js";
import styles from "../../workspace.module.css";
import local from "./AdminAuditPage.module.css";

const date = value => new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }).format(new Date(value)).replace(",", "");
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
  const denied = useParkingAccess([list.error, detail.error].find(error => [401, 403].includes(error?.status)), onAccessError), opener = useRef(null), listHeading = useRef(null);
  if (denied) return null;
  return <div className={styles.stack}>
    <section className={workbench.panel} aria-labelledby="audit-list" aria-busy={list.isFetching}>
      <h2 ref={listHeading} tabIndex={-1} id="audit-list" className={styles.subtitle}>Operaciones registradas</h2>
      {list.isPending || list.isFetching ? <p role="status">Cargando operaciones…</p> : list.isError ? <>
        <p role="alert">No se ha podido consultar el historial.</p><button className={styles.secondary} onClick={() => list.refetch()}>Reintentar listado</button></> : <>
        {!list.data.items.length ? <p>No hay operaciones en esta página.</p> : <ul className={admin.list}>{list.data.items.map(record => <li key={record.id}>
          <button type="button" className={admin.row} onClick={event => { opener.current = event.currentTarget; setSelected(record.id); }}
            aria-label={"Ver operación " + record.id}>
            <strong>Operación {record.id} · {operationLabels[record.operationType]}<br />{resourceLabels[record.resource.type]} {record.resource.id}</strong>
            <span>{record.responsibleUser ? record.responsibleUser.name + " " + record.responsibleUser.lastName + " · Usuario " + record.responsibleUser.id : "Sistema · " + record.systemOrigin}</span>
            <time dateTime={record.occurredAt}>{date(record.occurredAt)}</time>
          </button>
        </li>)}</ul>}
        <ActivityPagination page={page} query={list} label="Paginación del historial" onChange={setPage} /></>}
    </section>
    {selected && <AccountDialog eyebrow="Administración general" title="Detalle de operación" titleId="audit-detail" opener={opener}
      fallbackFocus={listHeading} onClose={() => setSelected(null)} wide>
      <div className={admin.content} aria-busy={detail.isFetching}>
      {detail.isPending || detail.isFetching ? <p role="status">Cargando detalle…</p> : detail.isError ? <>
        <p role="alert">{detail.error.status === 404 ? "El detalle de la operación no está disponible." : "No se ha podido consultar el detalle."}</p>
        <button className={styles.secondary} onClick={() => detail.refetch()}>Reintentar detalle</button></> : <>
        <h3>Operación {detail.data.id}</h3><Summary record={detail.data} />
        {detail.data.changeSummary !== null && <p>{detail.data.changeSummary}</p>}
        {[["Valores anteriores", detail.data.previousValues], ["Valores nuevos", detail.data.newValues]].map(([label, values]) => <div key={label}><h3>{label}</h3>
          {values === null ? <p>No se conservaron estos valores.</p> : <pre className={local.json}>{JSON.stringify(values, null, 2)}</pre>}</div>)}
      </>}
      </div>
    </AccountDialog>}
  </div>;
}
