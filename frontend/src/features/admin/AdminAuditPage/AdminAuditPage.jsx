import AccountDialog from "../../account/AccountDialog.jsx";
import ActivityPagination from "../../management/ActivityPagination.jsx";
import workbench from "../../management/workbench.module.css";
import admin from "../adminWorkbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import AdminPage from "../AdminPage/AdminPage.jsx";
import { useParkingAccess } from "../../parking/useParkingAccess.js";
import { listOptions, detailOptions, operationLabels, resourceLabels } from "./audit.js";
import styles from "../../workspace.module.css";
import local from "./AdminAuditPage.module.css";

const madridDateTime = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
const responsibleName = ({ responsibleUser, systemOrigin }) => responsibleUser
  ? `${responsibleUser.name} ${responsibleUser.lastName}` : `Sistema · ${systemOrigin}`;
const resourceName = ({ type, id }) => `${resourceLabels[type]} ${id}`;
const periods = { today: "Hoy", last7: "Últimos 7 días", last30: "Últimos 30 días", custom: "Personalizado" };

function FilterSelect({ name, label, value, options, onChange }) {
  const id = `audit-filter-${name}`;
  return <div className={styles.field}>
    <label htmlFor={id}>{label}</label>
    <select id={id} value={value} onChange={event => onChange(name, event.target.value)}>
      <option value="">Todos</option>
      {Object.entries(options).map(([code, text]) => <option value={code} key={code}>{text}</option>)}
    </select>
  </div>;
}

function AuditFilters({ values, search, onSearch, onChange, dateError }) {
  return <>
    <div className={`${admin.filters} ${local.filters}`} role="group" aria-label="Filtros de trazabilidad">
      <div className={styles.field}>
        <label htmlFor="audit-filter-responsible">Responsable</label>
        <input id="audit-filter-responsible" type="search" value={search} onChange={event => onSearch(event.target.value)} />
      </div>
      <FilterSelect name="operationType" label="Operación" value={values.operationType} options={operationLabels} onChange={onChange} />
      <FilterSelect name="resourceType" label="Entidad" value={values.resourceType} options={resourceLabels} onChange={onChange} />
      <FilterSelect name="period" label="Periodo" value={values.period} options={periods} onChange={onChange} />
      {values.period === "custom" && [["from", "Desde"], ["to", "Hasta"]].map(([name, label]) => <div className={styles.field} key={name}>
        <label htmlFor={`audit-filter-${name}`}>{label}</label>
        <input id={`audit-filter-${name}`} type="date" min="0001-01-01" max="9999-12-31" value={values[name]}
          aria-invalid={Boolean(dateError)} aria-describedby={dateError ? "audit-date-error" : undefined}
          onChange={event => onChange(name, event.target.value)} />
      </div>)}
    </div>
    {dateError && <p id="audit-date-error" role="alert" className={styles.error}>{dateError}</p>}
  </>;
}

function OperationTime({ value }) {
  return <time dateTime={value}>{madridDateTime.format(new Date(value)).replace(",", "")}</time>;
}

function RecordValues({ title, values }) {
  return <section className={local.valuesColumn} aria-label={title}>
    <h3>{title}</h3>
    {values === null ? <p>No se conservaron estos valores.</p> : <pre className={local.json}>{JSON.stringify(values, null, 2)}</pre>}
  </section>;
}

function OperationDetails({ record }) {
  return <>
    <p className={local.meta}><OperationTime value={record.occurredAt} /></p>
    <dl className={local.details}>
      <div><dt>Tipo de operación</dt><dd>{operationLabels[record.operationType]}</dd></div>
      <div><dt>Entidad afectada</dt><dd>{resourceName(record.resource)}</dd></div>
      <div><dt>Responsable</dt><dd>{responsibleName(record)}</dd></div>
      <div><dt>Identificador del usuario</dt><dd>{record.responsibleUser?.id ?? "No aplica"}</dd></div>
    </dl>
    {record.changeSummary !== null && <p className={local.summary}>{record.changeSummary}</p>}
    <div className={local.comparison}>
      <RecordValues title="Valores anteriores" values={record.previousValues} />
      <RecordValues title="Valores nuevos" values={record.newValues} />
    </div>
  </>;
}
export default function AdminAuditPage() {
  return <AdminPage title="Historial administrativo">{(actor, onAccessError) => <Panel key={actor.id} actor={actor} onAccessError={onAccessError} />}</AdminPage>;
}
function Panel({ actor, onAccessError }) {
  const [page, setPage] = useState(1), [selected, setSelected] = useState(null);
  const [values, setValues] = useState({ operationType: "", resourceType: "", period: "", from: "", to: "" });
  const [search, setSearch] = useState(""), [responsible, setResponsible] = useState("");
  const searchTerm = search.trim();
  const waitingForSearch = searchTerm !== responsible;
  const { operationType, resourceType, period, from, to } = values;
  const custom = period === "custom";
  const validDate = value => !value || /^(?!0000)\d{4}-\d{2}-\d{2}$/u.test(value);
  const dateError = !custom ? "" : !validDate(from) || !validDate(to) ? "Introduce fechas válidas." :
    from && to && from > to ? "Hasta debe ser igual o posterior a Desde." : "";
  const filters = {
    ...(responsible && { responsible }),
    ...(operationType && { operationType }),
    ...(resourceType && { resourceType }),
    ...(custom ? { ...(from && { from }), ...(to && { to }) } : period && { period }),
  };
  const list = useQuery({ ...listOptions(actor.id, page, filters), enabled: !waitingForSearch && !dateError });
  const detail = useQuery(detailOptions(actor.id, selected));
  const denied = useParkingAccess([list.error, detail.error].find(error => [401, 403].includes(error?.status)), onAccessError), opener = useRef(null), listHeading = useRef(null);

  useEffect(() => {
    if (!waitingForSearch) return;
    const timer = setTimeout(() => {
      setResponsible(searchTerm);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm, waitingForSearch]);

  function changeFilter(name, value) {
    if (values[name] === value) return;
    if (name === "period") {
      setValues({ ...values, period: value, from: "", to: "" });
      if (from || to || (period && !custom) || (value && value !== "custom")) setPage(1);
    } else {
      setValues({ ...values, [name]: value });
      setPage(1);
    }
  }

  if (denied) return null;
  const loading = !dateError && (waitingForSearch || list.isPending || list.isFetching);
  return <div className={styles.stack}>
    <section className={`${workbench.panel} ${local.panel}`} aria-labelledby="audit-list" aria-busy={list.isFetching}>
      <h2 ref={listHeading} tabIndex={-1} id="audit-list" className={local.srOnly}>Operaciones registradas</h2>
      <AuditFilters values={values} search={search} onSearch={setSearch} onChange={changeFilter} dateError={dateError} />
      {dateError ? null : loading ? <p role="status">Cargando operaciones…</p> : list.isError ? <>
        <p role="alert">No se ha podido consultar el historial.</p><button className={styles.secondary} onClick={() => list.refetch()}>Reintentar listado</button></> : <>
        {!list.data.items.length ? <p>No hay operaciones en esta página.</p> : <>
          <div className={local.columns} aria-hidden="true">
            <span>Identificador</span><span>Operación</span><span>Entidad afectada</span><span>Responsable</span><span>Fecha</span>
          </div>
          <ul className={`${admin.list} ${local.list}`}>{list.data.items.map(record => {
            const rowId = `audit-${record.id}`;
            return <li key={record.id}>
              <button type="button" className={`${admin.row} ${local.row}`} onClick={event => { opener.current = event.currentTarget; setSelected(record.id); }}
                aria-label={`Ver operación ${record.id}`} aria-describedby={`${rowId}-operation ${rowId}-resource ${rowId}-responsible ${rowId}-date`}>
                <span>{record.id}</span>
                <strong id={`${rowId}-operation`}>{operationLabels[record.operationType]}</strong>
                <span id={`${rowId}-resource`}>{resourceName(record.resource)}</span>
                <span id={`${rowId}-responsible`}>{responsibleName(record)}</span>
                <span id={`${rowId}-date`}><OperationTime value={record.occurredAt} /></span>
              </button>
            </li>;
          })}</ul>
        </>}
        <ActivityPagination page={page} query={list} label="Paginación del historial" onChange={setPage} /></>}
    </section>
    {selected && <AccountDialog eyebrow="Administración general" title={<span className={local.operationTitle}>Operación {selected}</span>} titleId="audit-detail" opener={opener}
      fallbackFocus={listHeading} onClose={() => setSelected(null)} wide="large">
      <div className={`${admin.content} ${local.detail}`} aria-busy={detail.isFetching}>
      {detail.isPending || detail.isFetching ? <p role="status">Cargando detalle…</p> : detail.isError ? <>
        <p role="alert">{detail.error.status === 404 ? "El detalle de la operación no está disponible." : "No se ha podido consultar el detalle."}</p>
        <button className={styles.secondary} onClick={() => detail.refetch()}>Reintentar detalle</button></> : <OperationDetails record={detail.data} />}
      </div>
    </AccountDialog>}
  </div>;
}
