import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { getCsrf, validateCredentials } from "../auth.js";
import { getSession, loginUser } from "./login.js";
import styles from "../AuthForm.module.css";

const fields = [
  { name: "email", label: "Correo electrónico", type: "email", autoComplete: "username" },
  { name: "password", label: "Contraseña", type: "password", autoComplete: "current-password" },
];

export default function LoginPage() {
  const form = useRef(null), message = useRef(null), csrf = useRef(null), request = useRef(null);
  const busy = useRef(true), blockSubmit = useRef(true);
  const [phase, setPhase] = useState("checking");
  const [user, setUser] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [errors, setErrors] = useState({});

  const loadSession = useCallback((signal, afterLogin = false) => {
    return getSession({ signal }).then(result => {
      if (signal.aborted) return;
      setUser(result.user); blockSubmit.current = result.authenticated;
      setPhase(result.authenticated ? "authenticated" : "form");
      setFeedback(result.authenticated ? { kind: "success", text: "Tu sesión está iniciada." }
        : afterLogin ? { kind: "error", text: "No hay una sesión autenticada. Puedes iniciar sesión de nuevo." } : null);
    }, () => {
      if (signal.aborted) return;
      setUser(null); blockSubmit.current = true; setPhase("unknown");
      setFeedback({ kind: "error", text: "No se ha podido comprobar la sesión. Revisa la conexión y comprueba su estado antes de continuar." });
    }).finally(() => { if (!signal.aborted) busy.current = false; });
  }, []);

  useEffect(() => {
    const controller = new AbortController(); request.current = controller;
    void loadSession(controller.signal);
    return () => { request.current?.abort(); csrf.current = null; };
  }, [loadSession]);
  useEffect(() => {
    if (!feedback) return;
    const first = fields.find(field => errors[field.name]);
    if (first && form.current) form.current.elements.namedItem(first.name)?.focus();
    else message.current?.focus();
  }, [feedback, errors]);

  async function checkSession() {
    if (busy.current) return;
    busy.current = true; blockSubmit.current = true; setErrors({}); setPhase("checking");
    const controller = new AbortController(); request.current = controller;
    await loadSession(controller.signal, true);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy.current || blockSubmit.current) return;
    const values = Object.fromEntries(new FormData(form.current));
    const invalid = validateCredentials(values); setErrors(invalid);
    if (Object.keys(invalid).length) {
      setFeedback({ kind: "error", text: "Revisa los campos indicados antes de continuar." }); return;
    }
    busy.current = true; blockSubmit.current = true; setPhase("submitting"); setFeedback(null);
    const controller = new AbortController(); request.current = controller;
    form.current.elements.namedItem("password").value = "";
    try {
      csrf.current ??= await getCsrf({ signal: controller.signal });
      if (controller.signal.aborted) return;
      try { await loginUser(values, { csrfToken: csrf.current, signal: controller.signal }); }
      finally { csrf.current = null; } // Regeneration invalidates the old token; never replay it.
      if (controller.signal.aborted) return;
      await loadSession(controller.signal, true);
    } catch (error) {
      if (controller.signal.aborted) return;
      csrf.current = null; setUser(null);
      if (error.uncertain) {
        setPhase("unknown");
        setFeedback({ kind: "error", text: "No se ha podido confirmar el inicio de sesión. Comprueba la sesión antes de volver a enviar tus credenciales." });
      } else {
        blockSubmit.current = false; setPhase("form");
        if (error.status === 401) {
          setFeedback({ kind: "error", text: "No se ha podido iniciar sesión con los datos facilitados." });
        } else if (error.status === 422) {
          setErrors(error.fieldErrors ?? {});
          setFeedback({ kind: "error", text: "Revisa los datos de acceso e introduce de nuevo la contraseña." });
        } else if (error.status === 403) {
          setFeedback({ kind: "error", text: "No se ha podido verificar la seguridad del envío. Introduce de nuevo la contraseña y vuelve a enviar el formulario." });
        } else {
          setFeedback({ kind: "error", text: "No se ha podido preparar el acceso. Revisa la conexión e introduce de nuevo la contraseña antes de volver a intentarlo." });
        }
      }
    } finally { values.password = ""; if (!controller.signal.aborted) busy.current = false; }
  }

  // Provisional IF-12 result: /cuenta and the authorized REC-02 return remain pending.
  const authenticated = phase === "authenticated";
  const submitting = phase === "submitting";
  return (
    <section className={styles.page} aria-labelledby="login-title">
      <header className={styles.heading}>
        <p className={styles.eyebrow}>CafeRacer</p>
        <h1 id="login-title" className={styles.title}>Iniciar sesión</h1>
        <p className={styles.introduction}>Accede con tu correo electrónico y contraseña.</p>
      </header>
      <div className={styles.panel}>
        {feedback && <div ref={message} tabIndex={-1} role={authenticated ? "status" : "alert"}
          className={`${styles.message} ${authenticated ? styles.success : styles.error}`}>
          <h2 className={styles.messageTitle}>{authenticated ? "Sesión iniciada" : "Revisa el acceso"}</h2>
          <p>{feedback.text}</p>
          {authenticated && user && <p>Hola, {user.name}.</p>}
        </div>}
        {phase === "checking" && <p role="status">Comprobando sesión…</p>}
        {phase === "unknown" && <button type="button" className={styles.submit} onClick={checkSession}>Comprobar sesión</button>}
        {authenticated && <Link className={styles.actionLink} to="/establecimientos">Explorar establecimientos</Link>}
        {(phase === "form" || submitting) && <form ref={form} onSubmit={submit} noValidate aria-label="Inicio de sesión" aria-busy={submitting}>
          <p className={styles.required}>Todos los campos son obligatorios.</p>
          <fieldset disabled={submitting} className={styles.fields}>
            <legend className={styles.legend}>Datos de acceso</legend>
            {fields.map(field => <div key={field.name} className={styles.field}>
              <label htmlFor={`login-${field.name}`}>{field.label}</label>
              <input id={`login-${field.name}`} name={field.name} type={field.type} autoComplete={field.autoComplete} required
                aria-invalid={Boolean(errors[field.name])} aria-describedby={errors[field.name] ? `login-${field.name}-error` : undefined} />
              {errors[field.name] && <p id={`login-${field.name}-error`} className={styles.fieldError}>{errors[field.name]}</p>}
            </div>)}
          </fieldset>
          <p className={styles.progress} role="status">{submitting ? "Iniciando sesión…" : ""}</p>
          <button className={styles.submit} type="submit" disabled={submitting}>{submitting ? "Enviando…" : "Iniciar sesión"}</button>
        </form>}
        {!authenticated && <p className={styles.alternative}>¿No tienes cuenta? <Link to="/registro">Crear una cuenta</Link></p>}
      </div>
    </section>
  );
}
