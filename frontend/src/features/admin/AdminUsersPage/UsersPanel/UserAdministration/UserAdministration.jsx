import AccountDialog from "../../../../account/AccountDialog.jsx";
import workbench from "../../../../management/workbench.module.css";
import admin from "../../../adminWorkbench.module.css";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../../../auth/auth.js";
import { sessionKey } from "../../../../auth/session.js";
import { activateAccount, deactivateAccount, detailKey, detailOptions, roleLabels, updateAdministration, usersKey, validateAdministration } from "../../users.js";
import styles from "../../../../workspace.module.css";
import { useNotification } from "../../../../../app/NotificationProvider/useNotification.js";

export default function UserAdministration({ actor, userId, onAccessError, onLockChange, opener, fallbackFocus, onClose }) {
  const client = useQueryClient(), query = useQuery(detailOptions(actor.id, userId));
  const notify = useNotification();
  const [draft, setDraft] = useState(null), [proposal, setProposal] = useState(null), [mode, setMode] = useState("editing");
  const [errors, setErrors] = useState({}), [feedback, setFeedback] = useState(null);
  const request = useRef(null), busy = useRef(false), form = useRef(null), message = useRef(null), heading = useRef(null), confirm = useRef(null), reviewOpener = useRef(null);
  const source = client.getQueryData(sessionKey);
  const user = query.data, own = actor.id === userId;
  const role = draft?.role ?? user?.administrativeRole ?? "", establishment = draft?.establishment ?? user?.managedEstablishmentId ?? "";
  const activating = proposal?.action === "activate", deactivating = proposal?.action === "deactivate";
  useEffect(() => { onLockChange(mode !== "editing"); }, [mode, onLockChange]);
  useEffect(() => () => { request.current?.abort(); onLockChange(false); }, [onLockChange]);
  useEffect(() => {
    if ([401, 403].includes(query.error?.status)) void onAccessError(query.error.status, source);
  }, [query.error, onAccessError, source]);
  useEffect(() => {
    const field = Object.keys(errors)[0];
    if (field) form.current?.elements.namedItem(field)?.focus();
    else if (feedback) message.current?.focus();
    else if (mode === "confirming") confirm.current?.focus();
    else if (user) heading.current?.focus();
  }, [errors, feedback, mode, user]);

  function updateCaches(updated) {
    client.setQueryData(detailKey(actor.id, userId), updated);
    const key = [...usersKey(actor.id), "list"];
    client.setQueriesData({ queryKey: key }, data => data ? { ...data, items: data.items.map(item => item.id === userId ? updated : item) } : data);
    void client.invalidateQueries({ queryKey: key });
  }
  function invalidateRelated() {
    void client.invalidateQueries({ predicate: query => query.queryKey[0] === "private" && query.queryKey[2] === actor.id && query.queryKey[1] !== "adminUsers" });
  }
  function review(event) {
    event.preventDefault();
    if (mode !== "editing" || busy.current) return;
    const changes = { administrativeRole: role || null, managedEstablishmentId: establishment === "" ? null : establishment };
    const invalid = validateAdministration(changes);
    if (own && changes.administrativeRole !== "general_administrator") invalid.administrativeRole = "No puedes retirar ni sustituir tu propio rol de administrador general.";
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
      updateCaches(updated); if (deactivating) invalidateRelated(); setDraft(null); setProposal(null); setMode("editing"); setErrors({});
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

  const disabled = mode !== "editing" || query.isFetching;
  function close() {
    if (busy.current || mode !== "editing") return;
    const dirty = draft && (role !== (user?.administrativeRole ?? "") || establishment !== (user?.managedEstablishmentId ?? ""));
    if (!dirty || window.confirm("Hay cambios sin guardar. ¿Descartarlos?")) onClose();
  }
  function cancelReview() { setMode("editing"); setProposal(null); }
  return <AccountDialog eyebrow="Administración general" title="Detalle de la cuenta" titleId="user-detail-title"
    opener={opener} fallbackFocus={fallbackFocus} pending={mode !== "editing"} onClose={close} wide>
    <div ref={heading} tabIndex={-1} className={admin.content} aria-busy={query.isFetching || mode === "saving"}>
    {query.isPending || (query.isFetching && !user) ? <p role="status">Cargando la cuenta…</p>
      : query.isError ? <><p role="alert" className={styles.error}>{query.error.status === 404 ? "La cuenta no está disponible." : "No se ha podido consultar el detalle de la cuenta."}</p>
        <button type="button" className={styles.secondary} disabled={query.isFetching} onClick={check}>Comprobar cuenta</button></>
        : <>
          <dl className={admin.fields}>
            <div><dt>Nombre</dt><dd>{user.name} {user.lastName}</dd></div>
            <div><dt>Correo electrónico</dt><dd>{user.email}</dd></div>
            <div><dt>Teléfono</dt><dd>{user.phone}</dd></div>
            <div><dt>Identificador</dt><dd>{user.id}</dd></div>
            <div><dt>Estado</dt><dd>{user.active ? "Cuenta activa" : "Cuenta inactiva"}</dd></div>
          </dl>
          {feedback && <p ref={message} tabIndex={-1} role={feedback.kind === "error" ? "alert" : "status"} className={styles[feedback.kind]}>{feedback.text}</p>}
          <form ref={form} aria-label="Administración de la cuenta" onSubmit={review} noValidate>
            <fieldset disabled={disabled} className={admin.fields}>
              <legend>Rol y establecimiento</legend>
              <div className={styles.field}>
                <label htmlFor="administrative-role">Rol administrativo</label>
                <select id="administrative-role" name="administrativeRole" value={role} disabled={own} aria-invalid={!!errors.administrativeRole}
                  aria-describedby={own ? "own-role-hint" : errors.administrativeRole ? "role-error" : undefined}
                  onChange={event => { setDraft({ role: event.target.value, establishment: event.target.value === "establishment_manager" ? establishment : "" }); setErrors({}); }}>
                  {Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {own && <p id="own-role-hint">No puedes retirar ni sustituir tu propio rol de administrador general.</p>}
                {errors.administrativeRole && <p id="role-error" className={styles.fieldError}>{errors.administrativeRole}</p>}
              </div>
              <div className={styles.field}>
                <label htmlFor="managed-establishment">Identificador del establecimiento asignado</label>
                <input id="managed-establishment" name="managedEstablishmentId" type="text" inputMode="numeric" autoComplete="off" value={establishment}
                  disabled={role !== "establishment_manager"} aria-invalid={!!errors.managedEstablishmentId}
                  aria-describedby={`establishment-hint${errors.managedEstablishmentId ? " establishment-error" : ""}`}
                  onChange={event => setDraft({ role, establishment: event.target.value })} />
                <p id="establishment-hint">Solo para gestores. Deja el campo vacío para no asignar establecimiento. El identificador debe corresponder a uno existente.</p>
                {errors.managedEstablishmentId && <p id="establishment-error" className={styles.fieldError}>{errors.managedEstablishmentId}</p>}
              </div>
            </fieldset>
            <div className={admin.actions} hidden={mode !== "editing"}>
              <button type="submit" className={workbench.button} disabled={own || query.isFetching}>Revisar cambios</button>
              {user.active && !own && <button type="button" className={styles.secondary} disabled={query.isFetching} onClick={event => {
                if (busy.current) return;
                reviewOpener.current = event.currentTarget;
                setErrors({}); setFeedback(null); setProposal({ action: "deactivate" }); setMode("confirming");
              }}>Desactivar cuenta</button>}
              {!user.active && <button type="button" className={styles.secondary} disabled={query.isFetching} onClick={event => {
                if (busy.current) return;
                reviewOpener.current = event.currentTarget;
                setErrors({}); setFeedback(null); setProposal({ action: "activate" }); setMode("confirming");
              }}>Activar cuenta</button>}
            </div>
          </form>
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
                <p>Establecimiento: {user.managedEstablishmentId ?? "Sin asignación"} → {proposal.managedEstablishmentId ?? "Sin asignación"}.</p>
                <p>Las sesiones de esta cuenta dejarán de ser válidas y deberá iniciar sesión de nuevo.</p></>}
            <div className={admin.actions}>
              <button ref={confirm} type="button" className={styles.button} disabled={mode === "saving"} onClick={save}>{activating ? "Confirmar activación" : deactivating ? "Confirmar desactivación" : "Confirmar cambios"}</button>
              <button type="button" className={styles.secondary} disabled={mode === "saving"} onClick={cancelReview}>Volver al formulario</button>
            </div>
            {mode === "saving" && <p role="status">Aplicando los cambios…</p>}
            </div>
          </AccountDialog>}
          {mode === "uncertain" && <button type="button" className={styles.button} disabled={query.isFetching} onClick={check}>Comprobar cuenta</button>}
          {query.isFetching && <p role="status">Comprobando el estado actual…</p>}
        </>}
    </div>
  </AccountDialog>;
}
