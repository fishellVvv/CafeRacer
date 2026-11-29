import { useLayoutEffect, useRef, useState } from "react";
import { useCredentialChange } from "../useCredentialChange.js";
import { changeEmail, validateEmailChange } from "./email-change.js";
import formStyles from "../ProfilePage.module.css";
import styles from "./EmailChange.module.css";
import AccountDialog from "../../AccountDialog.jsx";
import layout from "../../actionLayout.module.css";

const fields = [
  { name: "newEmail", label: "Nuevo correo electrónico", type: "email", autoComplete: "email" },
  { name: "currentPassword", label: "Contraseña actual", type: "password", autoComplete: "current-password" },
];

export default function EmailChange({ profile, disabled, onActiveChange, beginSessionTransition, cancelSessionTransition }) {
  const { pending, busy, run } = useCredentialChange({ userId: profile.id, beginSessionTransition, cancelSessionTransition });
  const [open, setOpen] = useState(false), [feedback, setFeedback] = useState(null), [errors, setErrors] = useState({});
  const form = useRef(null), message = useRef(null), toggle = useRef(null);
  const opened = useRef(false);
  const close = () => { setOpen(false); setErrors({}); setFeedback(null); onActiveChange(false); };
  useLayoutEffect(() => {
    const first = fields.find(field => errors[field.name]);
    if (first) form.current?.elements.namedItem(first.name)?.focus();
    else if (feedback) message.current?.focus();
    else if (open) { opened.current = true; form.current?.elements.namedItem("newEmail")?.focus(); }
    else if (opened.current) toggle.current?.focus();
  }, [open, errors, feedback]);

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
    setFeedback(null);
    try {
      const error = await run(options => changeEmail(profile.id, values, options), {
        success: "email-updated", uncertain: "email-change-uncertain", unauthenticated: "email-change-auth-required",
      });
      if (!error) return;
      setErrors(error.status === 409 ? { newEmail: "Ya existe una cuenta con ese correo electrónico." } : error.fieldErrors ?? {});
      setFeedback(error.status === 403
        ? "No se ha podido autorizar el cambio. Comprueba la contraseña actual y la sesión, e introduce de nuevo la contraseña antes de intentarlo."
        : error.status === 409 ? "El correo electrónico ya está en uso. Elige otro e introduce de nuevo la contraseña."
          : error.status === 422 ? "El servidor ha rechazado los datos. Revísalos e introduce de nuevo la contraseña."
            : "No se ha podido preparar el cambio. Revisa la conexión e introduce de nuevo la contraseña antes de intentarlo.");
    } finally {
      values.currentPassword = "";
    }
  }

  return <section className={`${styles.section} ${formStyles.credentialCard}`} aria-labelledby="email-change-title">
    <div className={`${layout.row} ${formStyles.credentialRow}`}><div className={layout.body}>
    <h2 id="email-change-title" className={styles.title}>Correo electrónico</h2>
    <p className={formStyles.credentialText}>{profile.email}</p>
    </div><button ref={toggle} className={`${formStyles.secondary} ${layout.action}`} disabled={disabled || open} type="button" aria-label="Cambiar correo electrónico"
      onClick={() => { setOpen(true); onActiveChange(true); }}>Cambiar</button>
    </div>
    {open && <AccountDialog title="Cambiar correo electrónico" titleId="email-dialog-title" opener={toggle} pending={pending} onClose={close}>
      <form ref={form} noValidate aria-label="Cambiar correo electrónico" aria-busy={pending} onSubmit={submit}>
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
        <div className={formStyles.notes}><p>Después del cambio se cerrarán todas tus sesiones. Tendrás que acceder con el nuevo correo.</p></div>
        <div className={formStyles.actions}>
          <button className={formStyles.button} type="submit" disabled={pending}>Confirmar</button>
        </div>
        {pending && <p role="status">Cambiando el correo electrónico…</p>}
      </form></AccountDialog>}
  </section>;
}
