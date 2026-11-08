import { useLayoutEffect, useRef, useState } from "react";
import { useCredentialChange } from "../useCredentialChange.js";
import { changePassword, validatePasswordChange } from "./password-change.js";
import formStyles from "../ProfilePage.module.css";
import styles from "./PasswordChange.module.css";

const fields = [
  { name: "currentPassword", label: "Contraseña actual", autoComplete: "current-password" },
  { name: "newPassword", label: "Contraseña nueva", autoComplete: "new-password" },
];

export default function PasswordChange({ userId, disabled, onActiveChange, beginSessionTransition, cancelSessionTransition }) {
  const { pending, busy, run } = useCredentialChange({ userId, beginSessionTransition, cancelSessionTransition });
  const [open, setOpen] = useState(false), [feedback, setFeedback] = useState(null), [errors, setErrors] = useState({});
  const form = useRef(null), message = useRef(null), toggle = useRef(null), opened = useRef(false);
  useLayoutEffect(() => {
    const first = fields.find(field => errors[field.name]);
    if (first) form.current?.elements.namedItem(first.name)?.focus();
    else if (feedback) message.current?.focus();
    else if (open) { opened.current = true; form.current?.elements.namedItem("currentPassword")?.focus(); }
    else if (opened.current) toggle.current?.focus();
  }, [open, errors, feedback]);

  async function submit(event) {
    event.preventDefault();
    if (busy.current || disabled) return;
    const values = Object.fromEntries(new FormData(form.current)), invalid = validatePasswordChange(values);
    for (const field of fields) form.current.elements.namedItem(field.name).value = "";
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      values.currentPassword = ""; values.newPassword = "";
      setFeedback("Revisa los campos indicados e introduce de nuevo ambas contraseñas."); return;
    }
    setFeedback(null);
    try {
      const error = await run(options => changePassword(values, options), {
        success: "password-updated", uncertain: "password-change-uncertain", unauthenticated: "password-change-auth-required",
      });
      if (!error) return;
      setErrors(error.fieldErrors ?? {});
      setFeedback(error.status === 403
        ? "No se ha podido autorizar el cambio. Comprueba la contraseña actual y la sesión, e introduce de nuevo ambas contraseñas antes de intentarlo."
        : error.status === 422 ? "El servidor ha rechazado los datos. Revísalos e introduce de nuevo ambas contraseñas."
          : "No se ha podido preparar el cambio. Revisa la conexión e introduce de nuevo ambas contraseñas antes de intentarlo.");
    } finally { values.currentPassword = ""; values.newPassword = ""; }
  }

  return <section className={styles.section} aria-labelledby="password-change-title">
    <h3 id="password-change-title" className={styles.title}>Contraseña</h3>
    {!open ? <button ref={toggle} className={formStyles.secondary} disabled={disabled} type="button"
      onClick={() => { setOpen(true); onActiveChange(true); }}>Cambiar contraseña</button>
      : <form ref={form} noValidate aria-label="Cambiar contraseña" aria-busy={pending} onSubmit={submit}>
        <p className={formStyles.hint}>Después del cambio se cerrarán todas tus sesiones. Tendrás que acceder con la nueva contraseña.</p>
        <p id="password-change-policy" className={formStyles.hint}>Utiliza entre 15 y 128 caracteres. Se conservan los espacios y los caracteres que introduzcas.</p>
        {feedback && <p ref={message} role="alert" tabIndex={-1} className={formStyles.error}>{feedback}</p>}
        <fieldset className={formStyles.fields} disabled={pending}>
          <legend className={formStyles.legend}>Cambio de contraseña</legend>
          {fields.map(field => <div key={field.name} className={formStyles.field}>
            <label htmlFor={"password-change-" + field.name}>{field.label}</label>
            <input id={"password-change-" + field.name} name={field.name} type="password" autoComplete={field.autoComplete} required
              aria-invalid={!!errors[field.name]} aria-describedby={["password-change-policy", errors[field.name] && "password-change-" + field.name + "-error"].filter(Boolean).join(" ")} />
            {errors[field.name] && <p id={"password-change-" + field.name + "-error"} className={formStyles.fieldError}>{errors[field.name]}</p>}
          </div>)}
        </fieldset>
        <div className={formStyles.actions}>
          <button className={formStyles.button} type="submit" disabled={pending}>Confirmar cambio de contraseña</button>
          <button className={formStyles.secondary} type="button" disabled={pending}
            onClick={() => { setOpen(false); setErrors({}); setFeedback(null); onActiveChange(false); }}>Cancelar cambio de contraseña</button>
        </div>
        {pending && <p role="status">Cambiando la contraseña…</p>}
      </form>}
  </section>;
}
