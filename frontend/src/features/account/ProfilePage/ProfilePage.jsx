import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { contactMessages, getCsrf, validateContact, validatePhone } from "../../auth/auth.js";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";
import { editableFields, profileKey, profileOptions, updateProfile } from "./profile.js";
import styles from "./ProfilePage.module.css";
import EmailChange from "./EmailChange/EmailChange.jsx";
import PasswordChange from "./PasswordChange/PasswordChange.jsx";
import AccountDialog from "../AccountDialog.jsx";
import layout from "../actionLayout.module.css";
import { useNotification } from "../../../app/NotificationProvider/useNotification.js";

const fields = [
  { name: "name", label: "Nombre", autoComplete: "given-name" },
  { name: "lastName", label: "Apellidos", autoComplete: "family-name" },
  { name: "phone", label: "Teléfono", autoComplete: "tel", type: "tel" },
];

export default function ProfilePage() {
  const user = useOutletContext(), client = useQueryClient();
  const notify = useNotification();
  const query = useQuery(profileOptions(user.id));
  const [mode, setMode] = useState("reading"), [feedback, setFeedback] = useState(null), [errors, setErrors] = useState({});
  const [activeCredential, setActiveCredential] = useState(null);
  const form = useRef(null), message = useRef(null), request = useRef(null), busy = useRef(false), editButton = useRef(null);
  const mounted = useRef(true);
  const session = client.getQueryData(sessionKey);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.current?.abort(); };
  }, []);
  useEffect(() => {
    if (query.error?.status === 401 && session?.authenticated && session.user.id === user.id &&
        client.getQueryData(sessionKey) === session) void replaceSession(client, anonymousSession);
  }, [query.error, client, session, user.id]);
  useEffect(() => {
    const first = fields.find(field => errors[field.name]);
    if (first) form.current?.elements.namedItem(first.name)?.focus();
    else if (feedback) message.current?.focus();
    else if (mode === "editing") form.current?.elements.namedItem("name")?.focus();
    else if (mode === "reading") editButton.current?.focus();
  }, [feedback, errors, mode]);

  async function check() {
    if (busy.current) return;
    busy.current = true;
    const sourceSession = client.getQueryData(sessionKey), sourceQuery = client.getQueryCache().find({ queryKey: profileKey(user.id), exact: true });
    const result = await query.refetch();
    busy.current = false;
    if (result.isSuccess && mounted.current && sourceSession?.authenticated && client.getQueryData(sessionKey) === sourceSession &&
        client.getQueryCache().find({ queryKey: profileKey(user.id), exact: true }) === sourceQuery) {
      client.setQueryData(sessionKey, { ...sourceSession, user: { ...sourceSession.user, name: result.data.name } });
      setMode("reading"); setErrors({});
      setFeedback(null); notify?.({ type: "success", message: "Datos comprobados con el servidor." });
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy.current || mode !== "editing" || !query.data) return;
    const values = Object.fromEntries(new FormData(form.current)), invalid = validateContact(values);
    if (values.phone !== query.data.phone && !validatePhone(values.phone)) invalid.phone = contactMessages.phone;
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      setFeedback({ kind: "error", text: "Revisa los campos indicados antes de guardar." }); return;
    }
    const changes = Object.fromEntries(editableFields.filter(field => values[field] !== query.data[field]).map(field => [field, values[field]]));
    if (!Object.keys(changes).length) {
      setFeedback({ kind: "error", text: "Modifica al menos un campo antes de guardar." }); return;
    }
    busy.current = true; setMode("saving"); setFeedback(null);
    const controller = new AbortController(); request.current = controller;
    const sourceSession = client.getQueryData(sessionKey), sourceQuery = client.getQueryCache().find({ queryKey: profileKey(user.id), exact: true });
    // A cancelled/removed query or a replaced session cannot receive this operation's result.
    const current = () => !controller.signal.aborted && sourceSession?.authenticated && sourceSession.user.id === user.id &&
      client.getQueryData(sessionKey) === sourceSession &&
      client.getQueryCache().find({ queryKey: profileKey(user.id), exact: true }) === sourceQuery;
    try {
      let updated;
      {
        const csrfToken = await getCsrf({ signal: controller.signal });
        if (!current()) return;
        updated = await updateProfile(user.id, changes, { csrfToken, signal: controller.signal });
      }
      if (!current()) return;
      client.setQueryData(profileKey(user.id), updated);
      client.setQueryData(sessionKey, { ...sourceSession, user: { ...sourceSession.user, name: updated.name } });
      setMode("reading"); setFeedback(null); notify?.({ type: "success", message: "Perfil actualizado." });
    } catch (error) {
      if (!current()) return;
      if (error.status === 401) { await replaceSession(client, anonymousSession); return; }
      setMode(error.uncertain ? "uncertain" : "editing");
      setErrors(error.fieldErrors ?? {});
      if (!error.uncertain && ![403, 422].includes(error.status)) { notify?.({ type: "error", message: "No se ha podido preparar el guardado. Revisa la conexión y vuelve a intentarlo." }); return; }
      setFeedback({ kind: "error", text: error.uncertain
        ? "No se ha podido confirmar el guardado. Comprueba los datos antes de volver a editarlos."
        : error.status === 403 ? "No se ha podido verificar la seguridad del envío. No se ha guardado este cambio. Puedes volver a intentarlo."
          : error.status === 422 ? "Revisa los campos indicados. El servidor ha rechazado los datos."
            : "No se ha podido preparar el guardado. Revisa la conexión y vuelve a intentarlo." });
    } finally { busy.current = false; }
  }

  const editing = mode === "editing" || mode === "saving";
  return <div className={styles.panel}>
    {query.isFetching || query.isPending ? <p role="status">Cargando tu perfil…</p>
      : query.isError ? <>
        <p role="alert" className={styles.error}>No se ha podido consultar tu perfil. Comprueba la conexión o el acceso a tu cuenta.</p>
        <button className={styles.button} type="button" onClick={check}>Comprobar datos</button>
      </> : <>
        <section className={styles.card} aria-labelledby="personal-data-title">
        <div className={layout.row}><div className={`${layout.body} ${styles.personalBody}`}>
        <h2 id="personal-data-title" className={styles.subtitle}>Datos personales</h2>
        {!editing && feedback && <p role={feedback.kind === "error" ? "alert" : "status"} ref={message} tabIndex={-1}
          className={styles[feedback.kind]}>{feedback.text}</p>}
        <dl className={styles.details}>{fields.map(field => <div key={field.name}>
          <dt>{field.label}</dt><dd>{query.data[field.name]}</dd>
        </div>)}</dl>
        </div>
        {mode !== "uncertain" ? <button ref={editButton} className={`${styles.button} ${layout.action}`} type="button" disabled={!!activeCredential || editing}
          onClick={() => { setMode("editing"); setFeedback(null); }}>Editar perfil</button>
          : <button className={`${styles.button} ${layout.action}`} type="button" onClick={check}>Comprobar datos</button>}
        </div>
        {editing && <AccountDialog title="Editar perfil" titleId="edit-profile-title" opener={editButton} pending={mode === "saving"}
          onClose={() => { setMode("reading"); setErrors({}); setFeedback(null); }}>
        <form ref={form} aria-label="Editar perfil" noValidate onSubmit={submit}>
          {feedback && <p role={feedback.kind === "error" ? "alert" : "status"} ref={message} tabIndex={-1}
            className={styles[feedback.kind]}>{feedback.text}</p>}
          <fieldset disabled={mode === "saving"} className={styles.fields}>
            <legend className={styles.legend}>Datos personales</legend>
            {fields.map(field => <div key={field.name} className={styles.field}>
              <label className={styles.requiredLabel} htmlFor={"profile-" + field.name}>{field.label}</label>
              <input id={"profile-" + field.name} name={field.name} type={field.type ?? "text"} autoComplete={field.autoComplete}
                defaultValue={query.data[field.name]} required aria-invalid={!!errors[field.name]}
                aria-describedby={errors[field.name] ? "profile-" + field.name + "-error" : undefined} />
              {errors[field.name] && <p id={"profile-" + field.name + "-error"} className={styles.fieldError}>{errors[field.name]}</p>}
            </div>)}
          </fieldset>
          <div className={styles.actions}>
            <button className={styles.button} type="submit" disabled={mode === "saving"}>Guardar</button>
          </div>
          {mode === "saving" && <p role="status">Guardando los cambios…</p>}
        </form></AccountDialog>}
        </section>
        <div className={styles.credentials}>
        <EmailChange profile={query.data} disabled={mode !== "reading" || activeCredential === "password"}
          onActiveChange={active => setActiveCredential(active ? "email" : null)}
          beginSessionTransition={user.beginSessionTransition} cancelSessionTransition={user.cancelSessionTransition} />
        <PasswordChange userId={user.id} disabled={mode !== "reading" || activeCredential === "email"}
          onActiveChange={active => setActiveCredential(active ? "password" : null)}
          beginSessionTransition={user.beginSessionTransition} cancelSessionTransition={user.cancelSessionTransition} />
        </div>
      </>}
  </div>;
}
