import { adminEstablishmentsOptions } from "../../../../establishments/administration.js";
import local from "../UsersPanel.module.css";
import AccountDialog from "../../../../account/AccountDialog.jsx";
import workbench from "../../../../management/workbench.module.css";
import admin from "../../../adminWorkbench.module.css";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../../../auth/auth.js";
import { sessionKey } from "../../../../auth/session.js";
import { activateAccount, deactivateAccount, detailKey, detailOptions, listsKey, roleLabels, updateAdministration, validateAdministration } from "../../users.js";
import styles from "../../../../workspace.module.css";
import { useNotification } from "../../../../../app/NotificationProvider/useNotification.js";

export default function UserAdministration({ actor, userId, onAccessError, onLockChange, opener, fallbackFocus, onClose }) {
  const client = useQueryClient(), query = useQuery(detailOptions(actor.id, userId));
  const notify = useNotification();
  const establishments = useQuery(adminEstablishmentsOptions(actor.id));
  const [editOpen, setEditOpen] = useState(false);
  const editOpener = useRef(null);
  const [draft, setDraft] = useState(null), [proposal, setProposal] = useState(null), [mode, setMode] = useState("editing");
  const [errors, setErrors] = useState({}), [feedback, setFeedback] = useState(null);
  const request = useRef(null), busy = useRef(false), form = useRef(null), message = useRef(null), confirm = useRef(null), reviewOpener = useRef(null);
  const confirmationReturnFocus = useRef(null);
  const source = client.getQueryData(sessionKey);
  const user = query.data, own = actor.id === userId;
  const role = draft?.role ?? user?.administrativeRole ?? "", establishment = draft?.establishment ?? user?.managedEstablishmentId ?? "";
  const activating = proposal?.action === "activate", deactivating = proposal?.action === "deactivate";
  useEffect(() => { onLockChange(mode !== "editing"); }, [mode, onLockChange]);
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  useEffect(() => {
    const status = [query.error?.status, establishments.error?.status].find(value => [401, 403].includes(value));
    if (status) void onAccessError(status, source);
  }, [query.error, establishments.error, onAccessError, source]);
  useEffect(() => {
    const field = form.current?.elements.namedItem(Object.keys(errors)[0] ?? "");
    if (mode === "confirming") confirm.current?.focus();
    else if (field && !field.matches(":disabled")) field.focus();
    else if (feedback) message.current?.focus();
  }, [errors, feedback, mode]);

  function updateCaches(updated) {
    client.setQueryData(detailKey(actor.id, userId), updated);
    const key = listsKey(actor.id);
    // Filtered pages must be recalculated by the server, including their boundaries.
    client.setQueriesData({ queryKey: key, predicate: entry => entry.queryKey.length === key.length + 1 },
      data => data ? { ...data, items: data.items.map(item => item.id === userId ? updated : item) } : data);
    void client.invalidateQueries({ queryKey: key });
  }
  function invalidateRelated() {
    void client.invalidateQueries({ predicate: query => query.queryKey[0] === "private" && query.queryKey[2] === actor.id && query.queryKey[1] !== "adminUsers" });
  }
  function review(event) {
    event.preventDefault();
    if (disabled || busy.current || own || assignmentUnavailable) return;
    const changes = { administrativeRole: role || null, managedEstablishmentId: establishment === "" ? null : establishment };
    const invalid = validateAdministration(changes);
    setErrors(invalid);
    if (Object.keys(invalid).length) { setFeedback({ kind: "error", text: "Revisa los campos indicados antes de continuar." }); return; }
    if (changes.administrativeRole === user.administrativeRole && changes.managedEstablishmentId === user.managedEstablishmentId) {
      setFeedback({ kind: "error", text: "Modifica el rol o la asignación antes de continuar." }); return;
    }
    reviewOpener.current = event.nativeEvent.submitter ?? form.current.querySelector('button[type="submit"]');
    setProposal(changes); setFeedback(null); setMode("confirming");
  }
  async function save() {
    if (busy.current || mode !== "confirming") return;
    busy.current = true; setMode("saving"); setFeedback(null);
    const controller = new AbortController(); request.current = controller;
    const session = client.getQueryData(sessionKey), cached = client.getQueryCache().find({ queryKey: detailKey(actor.id, userId), exact: true });
    const current = () => !controller.signal.aborted && client.getQueryData(sessionKey) === session &&
      client.getQueryCache().find({ queryKey: detailKey(actor.id, userId), exact: true }) === cached;
    try {
      const csrfToken = await getCsrf({ signal: controller.signal });
      if (!current()) return;
      const options = { csrfToken, signal: controller.signal };
      const updated = activating ? await activateAccount(userId, options) : deactivating ? await deactivateAccount(userId, options) : await updateAdministration(userId, proposal, options);
      if (!current()) return;
      confirmationReturnFocus.current = activating || deactivating ? reviewOpener.current : editOpener.current;
      updateCaches(updated); if (deactivating) invalidateRelated(); if (!activating && !deactivating) setEditOpen(false); setDraft(null); setProposal(null); setMode("editing"); setErrors({});
      notify?.({ type: "success", message: activating
        ? "Cuenta activada. La persona titular deberá iniciar sesión de nuevo; no se han restaurado reservas ni sesiones anteriores."
        : deactivating ? "Cuenta desactivada. Se han invalidado sus sesiones y cancelado las reservas futuras confirmadas con los reintegros correspondientes."
          : "Rol y asignación actualizados. Las sesiones anteriores de esta cuenta se han invalidado." });
    } catch (error) {
      if (!current()) return;
      if ([401, 403].includes(error.status)) { await onAccessError(error.status, session); return; }
      setMode(error.uncertain ? "uncertain" : "editing"); setErrors(error.fieldErrors ?? {});
      setFeedback({ kind: "error", text: error.uncertain
        ? "No se ha podido confirmar el resultado. Comprueba el estado de la cuenta antes de volver a modificarla."
        : error.status === 404 ? "La cuenta ya no está disponible. Comprueba sus datos antes de continuar."
          : error.status === 409 ? activating ? "La cuenta ya está activa. Comprueba su estado antes de continuar."
            : deactivating ? "La cuenta ha cambiado o la desactivación entra en conflicto con la protección administrativa. Comprueba su estado."
            : "El cambio entra en conflicto con la protección de administradores generales. No se ha aplicado."
            : error.status === 422 ? "El servidor ha rechazado los datos. Revisa el rol y que el establecimiento exista."
              : "No se ha podido preparar el cambio. Revisa la conexión y vuelve a intentarlo." });
      if (error.status === 404 || ((activating || deactivating) && error.status === 409)) setMode("uncertain");
    } finally { busy.current = false; }
  }
  async function check() {
    if (busy.current) return;
    busy.current = true;
    const session = client.getQueryData(sessionKey), cached = client.getQueryCache().find({ queryKey: detailKey(actor.id, userId), exact: true });
    const result = await query.refetch(); busy.current = false;
    if (client.getQueryData(sessionKey) !== session || client.getQueryCache().find({ queryKey: detailKey(actor.id, userId), exact: true }) !== cached) return;
    if (result.isSuccess) {
      updateCaches(result.data); if (deactivating) invalidateRelated(); setDraft(null); setProposal(null); setErrors({}); setMode("editing");
      setFeedback({ kind: "success", text: "Estado actual comprobado con el servidor. Revisa los datos antes de realizar otro cambio." });
    }
  }

  const establishmentName = id => id == null ? "Sin asignación" : establishments.data?.items.find(item => item.id === id)?.tradeName ?? (establishments.isFetching ? "Cargando establecimiento…" : "Establecimiento no disponible");
  const disabled = mode !== "editing" || query.isFetching;
  const assignmentUnavailable = role === "establishment_manager" && (!establishments.isSuccess || establishments.isFetching);
  useLayoutEffect(() => {
    if (disabled) return;
    // Both dialogs and their triggers must finish updating before focus can return.
    const target = confirmationReturnFocus.current;
    confirmationReturnFocus.current = null;
    if (target?.isConnected) target.focus({ preventScroll: true });
  }, [disabled]);
  const inspectInEditor = editOpen && mode === "uncertain" && user && ![401, 403, 404].includes(query.error?.status);
  const detailError = query.error?.status === 404 ? "La cuenta no está disponible." : "No se ha podido consultar el detalle de la cuenta.";
  function close() {
    if (busy.current || mode !== "editing") return;
    const dirty = draft && (role !== (user?.administrativeRole ?? "") || establishment !== (user?.managedEstablishmentId ?? ""));
    if (!dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) onClose();
  }
  function closeEdit() {
    if (mode !== "editing") return;
    const dirty = draft && (role !== (user?.administrativeRole ?? "") || establishment !== (user?.managedEstablishmentId ?? ""));
    if (dirty && !window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) return;
    setDraft(null); setErrors({}); setFeedback(null); setEditOpen(false);
  }
  function cancelReview() {
    confirmationReturnFocus.current = reviewOpener.current;
    setMode("editing"); setProposal(null);
  }
  return <AccountDialog eyebrow="Administración general" title={user ? `${user.name} ${user.lastName}` : "Detalle de la cuenta"} titleId="user-detail-title"
    opener={opener} fallbackFocus={fallbackFocus} pending={mode !== "editing" || editOpen} onClose={close} wide>
    <div className={admin.content} aria-busy={query.isFetching || mode === "saving"}>
    {query.isPending || (query.isFetching && !user) ? <p role="status">Cargando la cuenta…</p>
      : query.isError && !inspectInEditor ? <><p role="alert" className={styles.error}>{detailError}</p>
        <button type="button" className={styles.secondary} disabled={query.isFetching} onClick={check}>Comprobar cuenta</button></>
        : <>
          <p className={local.meta}>Identificador: {user.id} · <span className={user.active ? local.active : local.inactive}>{user.active ? "Cuenta activa" : "Cuenta inactiva"}</span></p>
          <dl className={local.details}>
            <div><dt>Correo electrónico</dt><dd>{user.email}</dd></div>
            <div><dt>Teléfono</dt><dd>{user.phone}</dd></div>
            <div><dt>Rol administrativo</dt><dd>{roleLabels[user.administrativeRole ?? ""]}</dd></div>
            <div><dt>Establecimiento asignado</dt><dd>{establishmentName(user.managedEstablishmentId)}</dd></div>
          </dl>
          {!editOpen && establishments.isError && ![401, 403].includes(establishments.error?.status) && <p role="alert" className={styles.error}>No se han podido consultar los establecimientos. <button type="button" className={workbench.secondary} onClick={() => establishments.refetch()}>Reintentar establecimientos</button></p>}
          {feedback && !editOpen && <p ref={message} tabIndex={-1} role={feedback.kind === "error" ? "alert" : "status"} className={styles[feedback.kind]}>{feedback.text}</p>}
          {!own && <div className={local.footer}>
            <button type="button" className={user.active ? local.destructive : workbench.secondary} disabled={disabled} onClick={event => {
              if (busy.current) return;
              reviewOpener.current = event.currentTarget;
              setErrors({}); setFeedback(null); setProposal({ action: user.active ? "deactivate" : "activate" }); setMode("confirming");
            }}>{user.active ? "Desactivar cuenta" : "Activar cuenta"}</button>
            <button ref={editOpener} type="button" className={workbench.button} disabled={disabled} onClick={() => {
              setDraft(null); setErrors({}); setFeedback(null); setEditOpen(true);
            }}>Editar rol y asignación</button>
          </div>}
          {editOpen && <AccountDialog eyebrow="Administración general" title="Editar rol y asignación" titleId="user-edit-title"
            opener={editOpener} pending={mode !== "editing"} onClose={closeEdit} wide>
            <div className={admin.content}>
              {query.isError ? <p role="alert" className={styles.error}>{detailError}</p>
                : feedback && <p ref={message} tabIndex={-1} role={feedback.kind === "error" ? "alert" : "status"} className={styles[feedback.kind]}>{feedback.text}</p>}
              <form ref={form} aria-label="Administración de la cuenta" onSubmit={review} noValidate>
                <fieldset disabled={disabled} className={admin.fields}>
                  <div className={styles.field}>
                    <label htmlFor="administrative-role">Rol administrativo</label>
                    <select id="administrative-role" name="administrativeRole" value={role} aria-invalid={!!errors.administrativeRole}
                      aria-describedby={errors.administrativeRole ? "role-error" : undefined}
                      onChange={event => { setDraft({ role: event.target.value, establishment: event.target.value === "establishment_manager" ? establishment : "" }); setErrors({}); }}>
                      {Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    {errors.administrativeRole && <p id="role-error" className={styles.fieldError}>{errors.administrativeRole}</p>}
                  </div>
                  {role === "establishment_manager" && <div className={styles.field}>
                    <label htmlFor="managed-establishment">Establecimiento asignado</label>
                    <select id="managed-establishment" name="managedEstablishmentId" value={establishment} disabled={!establishments.isSuccess || establishments.isFetching}
                      aria-invalid={!!errors.managedEstablishmentId} aria-describedby={errors.managedEstablishmentId ? "establishment-error" : undefined}
                      onChange={event => setDraft({ role, establishment: event.target.value })}>
                      <option value="">Sin asignación</option>
                      {establishment && establishments.isSuccess && !establishments.data.items.some(item => item.id === establishment) && <option value={establishment}>Establecimiento no disponible</option>}
                      {establishments.data?.items.map(item => <option key={item.id} value={item.id}>{item.tradeName}{item.active ? "" : " · Inactivo"}</option>)}
                    </select>
                    {establishments.isFetching && <p role="status">Cargando establecimientos…</p>}
                    {establishments.isError && <p role="alert">No se han podido consultar los establecimientos. <button type="button" className={workbench.secondary} onClick={() => establishments.refetch()}>Reintentar establecimientos</button></p>}
                    {errors.managedEstablishmentId && <p id="establishment-error" className={styles.fieldError}>{errors.managedEstablishmentId}</p>}
                  </div>}
                </fieldset>
                <div className={admin.actions}><button type="submit" className={workbench.button} disabled={disabled || assignmentUnavailable}>Revisar cambios</button></div>
              </form>
              {mode === "uncertain" && <button type="button" className={workbench.secondary} disabled={query.isFetching} onClick={check}>Comprobar cuenta</button>}
            </div>
          </AccountDialog>}
          {(mode === "confirming" || mode === "saving") && <AccountDialog eyebrow="Administración general"
            title={activating ? "Confirmar activación de cuenta" : deactivating ? "Confirmar desactivación de cuenta" : "Confirmar cambio de administración"}
            titleId="confirm-administration-title" opener={reviewOpener} pending={mode === "saving"} onClose={cancelReview}>
            <div className={admin.content}>
            <p>Cuenta: {user.name} {user.lastName} ({user.email}).</p>
            {activating ? <p>La cuenta recuperará el acceso con su rol y establecimiento actuales. Deberá iniciar sesión de nuevo. No se restaurarán reservas ni sesiones anteriores.</p>
              : deactivating ? <><p>La cuenta perderá el acceso a las funciones privadas y se invalidarán sus sesiones.</p>
                <p>Se cancelarán automáticamente sus reservas confirmadas cuyo inicio sea estrictamente posterior al instante de desactivación y se devolverán los créditos históricos consumidos.</p>
                <p>Se conservarán las reservas ya iniciadas, las históricas y los movimientos de créditos. La reactivación posterior no restaurará reservas canceladas.</p></>
              : <><p>Rol: {roleLabels[user.administrativeRole ?? ""]} → {roleLabels[proposal.administrativeRole ?? ""]}.</p>
                <p>Establecimiento: {establishmentName(user.managedEstablishmentId)} → {establishmentName(proposal.managedEstablishmentId)}.</p>
                <p>Las sesiones de esta cuenta dejarán de ser válidas y deberá iniciar sesión de nuevo.</p></>}
            <div className={admin.actions}>
              <button ref={confirm} type="button" className={styles.button} disabled={mode === "saving"} onClick={save}>{activating ? "Confirmar activación" : deactivating ? "Confirmar desactivación" : "Confirmar cambios"}</button>
              <button type="button" className={styles.secondary} disabled={mode === "saving"} onClick={cancelReview}>Volver al formulario</button>
            </div>
            {mode === "saving" && <p role="status">Aplicando los cambios…</p>}
            </div>
          </AccountDialog>}
          {mode === "uncertain" && !editOpen && <button type="button" className={styles.button} disabled={query.isFetching} onClick={check}>Comprobar cuenta</button>}
          {query.isFetching && <p role="status">Comprobando el estado actual…</p>}
        </>}
    </div>
  </AccountDialog>;
}
