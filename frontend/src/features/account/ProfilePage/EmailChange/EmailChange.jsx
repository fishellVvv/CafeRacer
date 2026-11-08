import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../../auth/auth.js";
import { anonymousSession, replaceSession, sessionKey } from "../../../auth/session.js";
import { changeEmail, validateEmailChange } from "./email-change.js";
import formStyles from "../ProfilePage.module.css";
import styles from "./EmailChange.module.css";

const fields = [
  { name: "newEmail", label: "Nuevo correo electrónico", type: "email", autoComplete: "email" },
  { name: "currentPassword", label: "Contraseña actual", type: "password", autoComplete: "current-password" },
];

export default function EmailChange({ profile, disabled, onActiveChange, beginSessionTransition, cancelSessionTransition }) {
  const client = useQueryClient(), navigate = useNavigate();
  const [open, setOpen] = useState(false), [pending, setPending] = useState(false), [feedback, setFeedback] = useState(null), [errors, setErrors] = useState({});
  const form = useRef(null), message = useRef(null), toggle = useRef(null), busy = useRef(false), request = useRef(null), operation = useRef(null);
  const opened = useRef(false);
  useEffect(() => () => {
    request.current?.abort();
    const current = operation.current;
    if (current?.submitted) void replaceSession(client, null, { expected: current.session });
  }, [client]);
  useEffect(() => {
    const first = fields.find(field => errors[field.name]);
    if (first) form.current?.elements.namedItem(first.name)?.focus();
    else if (feedback) message.current?.focus();
    else if (open) { opened.current = true; form.current?.elements.namedItem("newEmail")?.focus(); }
    else if (opened.current) toggle.current?.focus();
  }, [open, errors, feedback]);

  async function leave(notice, value, source) {
    operation.current.submitted = false;
    // The boundary yields navigation until cleanup finishes, preserving the safe notice.
    beginSessionTransition();
    if (await replaceSession(client, value, { expected: source })) {
      navigate("/iniciar-sesion", { replace: true, state: { notice } });
    } else cancelSessionTransition();
  }

  async function submit(event) {
    event.preventDefault();
    if (busy.current || disabled) return;
    const values = Object.fromEntries(new FormData(form.current)), invalid = validateEmailChange(values);
    form.current.elements.namedItem("currentPassword").value = "";
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      values.currentPassword = "";
      setFeedback("Revisa los campos indicados e introduce de nuevo la contraseña."); return;
    }
    busy.current = true; setPending(true); setFeedback(null);
    const controller = new AbortController(), source = client.getQueryData(sessionKey);
    request.current = controller; operation.current = { submitted: false, session: source };
    const current = () => !controller.signal.aborted && source?.authenticated && source.user.id === profile.id && client.getQueryData(sessionKey) === source;
    try {
      {
        const csrfToken = await getCsrf({ signal: controller.signal });
        if (!current()) return;
        operation.current.submitted = true;
        await changeEmail(profile.id, values, { csrfToken, signal: controller.signal });
      }
      if (current()) await leave("email-updated", anonymousSession, source);
    } catch (error) {
      if (!current()) return;
      if (error.uncertain || (operation.current.submitted && error.name === "AbortError")) {
        await leave("email-change-uncertain", null, source); return;
      }
      operation.current.submitted = false;
      if (error.status === 401) { await leave("email-change-auth-required", anonymousSession, source); return; }
      setErrors(error.status === 409 ? { newEmail: "Ya existe una cuenta con ese correo electrónico." } : error.fieldErrors ?? {});
      setFeedback(error.status === 403
        ? "No se ha podido autorizar el cambio. Comprueba la contraseña actual y la sesión, e introduce de nuevo la contraseña antes de intentarlo."
        : error.status === 409 ? "El correo electrónico ya está en uso. Elige otro e introduce de nuevo la contraseña."
          : error.status === 422 ? "El servidor ha rechazado los datos. Revísalos e introduce de nuevo la contraseña."
            : "No se ha podido preparar el cambio. Revisa la conexión e introduce de nuevo la contraseña antes de intentarlo.");
    } finally {
      values.currentPassword = ""; busy.current = false;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return <section className={styles.section} aria-labelledby="email-change-title">
    <h3 id="email-change-title" className={styles.title}>Correo electrónico</h3>
    <p>{profile.email}</p>
    <p className={formStyles.hint}>El correo electrónico no se modifica en el formulario de datos personales.</p>
    {!open ? <button ref={toggle} className={formStyles.secondary} disabled={disabled} type="button"
      onClick={() => { setOpen(true); onActiveChange(true); }}>Cambiar correo electrónico</button>
      : <form ref={form} noValidate aria-label="Cambiar correo electrónico" aria-busy={pending} onSubmit={submit}>
        <p className={formStyles.hint}>Después del cambio se cerrarán todas tus sesiones. Tendrás que acceder con el nuevo correo.</p>
        {feedback && <p ref={message} role="alert" tabIndex={-1} className={formStyles.error}>{feedback}</p>}
        <fieldset className={formStyles.fields} disabled={pending}>
          <legend className={formStyles.legend}>Cambio de correo electrónico</legend>
          {fields.map(field => <div key={field.name} className={formStyles.field}>
            <label htmlFor={"email-change-" + field.name}>{field.label}</label>
            <input id={"email-change-" + field.name} name={field.name} type={field.type} autoComplete={field.autoComplete} required
              aria-invalid={!!errors[field.name]} aria-describedby={errors[field.name] ? "email-change-" + field.name + "-error" : undefined} />
            {errors[field.name] && <p id={"email-change-" + field.name + "-error"} className={formStyles.fieldError}>{errors[field.name]}</p>}
          </div>)}
        </fieldset>
        <div className={formStyles.actions}>
          <button className={formStyles.button} type="submit" disabled={pending}>Confirmar cambio de correo</button>
          <button className={formStyles.secondary} type="button" disabled={pending}
            onClick={() => { setOpen(false); setErrors({}); setFeedback(null); onActiveChange(false); }}>Cancelar cambio de correo</button>
        </div>
        {pending && <p role="status">Cambiando el correo electrónico…</p>}
      </form>}
  </section>;
}
