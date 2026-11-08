import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { registerUser, validateRegistration } from "./registration.js";
import { getCsrf } from "../auth.js";
import styles from "../AuthForm.module.css";
import pageStyles from "./RegistrationPage.module.css";

const fields = [
  { name: "name", label: "Nombre", type: "text", autoComplete: "given-name" },
  { name: "lastName", label: "Apellidos", type: "text", autoComplete: "family-name" },
  { name: "phone", label: "Teléfono", type: "tel", autoComplete: "tel" },
  { name: "email", label: "Correo electrónico", type: "email", autoComplete: "email" },
  { name: "password", label: "Contraseña", type: "password", autoComplete: "new-password" },
];

export default function RegistrationPage() {
  const form = useRef(null), message = useRef(null), csrf = useRef(null), request = useRef(null), sending = useRef(false);
  const outcomeLocked = useRef(false);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [errors, setErrors] = useState({});
  const [uncertain, setUncertain] = useState(false);

  useEffect(() => () => { request.current?.abort(); csrf.current = null; }, []);
  useEffect(() => {
    if (!feedback) return;
    const first = fields.find(field => errors[field.name]);
    if (first) form.current?.elements.namedItem(first.name)?.focus();
    else message.current?.focus();
  }, [feedback, errors]);

  async function submit(event) {
    event.preventDefault();
    if (sending.current || outcomeLocked.current) return;
    const values = Object.fromEntries(new FormData(form.current));
    const invalid = validateRegistration(values);
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      setFeedback({ kind: "error", text: "Revisa los campos indicados antes de continuar." });
      return;
    }
    // A synchronous guard covers rapid click/Enter events before React renders disabled controls.
    sending.current = true;
    setPending(true); setFeedback(null);
    const controller = new AbortController(); request.current = controller;
    form.current.elements.namedItem("password").value = "";
    try {
      csrf.current ??= await getCsrf({ signal: controller.signal });
      if (controller.signal.aborted) return;
      await registerUser(values, { csrfToken: csrf.current, signal: controller.signal });
      if (controller.signal.aborted) return;
      csrf.current = null;
      outcomeLocked.current = true;
      form.current.reset();
      setFeedback({ kind: "success", text: "Tu cuenta se ha creado correctamente. Todavía no has iniciado sesión." });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error.status === 403) csrf.current = null;
      if (error.uncertain) {
        outcomeLocked.current = true;
        setUncertain(true);
        setFeedback({ kind: "error", text: "No se ha podido confirmar el resultado del registro. La cuenta podría haberse creado; compruébalo antes de repetir la operación." });
      } else if (error.status === 409) {
        setErrors({ email: "Ya existe una cuenta con este correo electrónico." });
        setFeedback({ kind: "error", text: "No se ha podido crear la cuenta con ese correo electrónico." });
      } else if (error.status === 422) {
        setErrors(error.fieldErrors ?? {});
        setFeedback({ kind: "error", text: "Revisa los datos del formulario e introduce de nuevo la contraseña." });
      } else if (error.status === 403) {
        setFeedback({ kind: "error", text: "No se ha podido verificar la seguridad del envío. Introduce de nuevo la contraseña y vuelve a enviar el formulario." });
      } else {
        setFeedback({ kind: "error", text: "No se ha podido preparar el registro. No se ha confirmado la creación de la cuenta. Revisa la conexión e introduce de nuevo la contraseña antes de volver a intentarlo." });
      }
    } finally {
      values.password = "";
      sending.current = false;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  const success = feedback?.kind === "success";
  return (
    <section className={styles.page} aria-labelledby="registration-title">
      <header className={styles.heading}>
        <p className={styles.eyebrow}>CafeRacer</p>
        <h1 id="registration-title" className={styles.title}>Crear una cuenta</h1>
        <p className={styles.introduction}>Regístrate con tus datos de contacto.</p>
      </header>
      <div className={styles.panel}>
        {feedback && <div ref={message} tabIndex={-1} role={success ? "status" : "alert"}
          className={`${styles.message} ${success ? styles.success : styles.error}`}>
          <h2 className={styles.messageTitle}>{success ? "Cuenta creada" : "Revisa el registro"}</h2>
          <p>{feedback.text}</p>
        </div>}
        {success ? <>
          <Link className={styles.actionLink} to="/iniciar-sesion">Iniciar sesión</Link>
          <p className={styles.alternative}><Link to="/establecimientos">Explorar establecimientos</Link></p>
        </>
          : <form ref={form} onSubmit={submit} noValidate aria-label="Registro de usuario" aria-busy={pending}>
            <p className={styles.required}>Todos los campos son obligatorios.</p>
            <fieldset disabled={pending} className={`${styles.fields} ${pageStyles.fields}`}>
              <legend className={styles.legend}>Datos de registro</legend>
              {fields.map(field => <div key={field.name} className={`${styles.field} ${pageStyles.field}`}>
                <label htmlFor={`registration-${field.name}`}>{field.label}</label>
                <input name={field.name} type={field.type} autoComplete={field.autoComplete} id={`registration-${field.name}`} required
                  aria-invalid={Boolean(errors[field.name])}
                  aria-describedby={[field.name === "password" && "password-help", errors[field.name] && `registration-${field.name}-error`].filter(Boolean).join(" ") || undefined} />
                {field.name === "password" && <p id="password-help" className={styles.hint}>Entre 15 y 128 caracteres. No es necesario combinar mayúsculas, números o símbolos.</p>}
                {errors[field.name] && <p id={`registration-${field.name}-error`} className={styles.fieldError}>{errors[field.name]}</p>}
              </div>)}
            </fieldset>
            <p className={styles.progress} role="status">{pending ? "Creando cuenta…" : ""}</p>
            <button className={styles.submit} type="submit" disabled={pending || uncertain}>
              {pending ? "Enviando…" : "Crear cuenta"}
            </button>
          </form>}
        {!success && <p className={styles.alternative}>¿Ya tienes una cuenta? <Link to="/iniciar-sesion">Iniciar sesión</Link></p>}
      </div>
    </section>
  );
}
