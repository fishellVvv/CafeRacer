import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf, validateCredentials } from "../auth.js";
import { useSession } from "../useSession.js";
import { refreshSession, replaceSession } from "../session.js";
import { loginUser } from "./login.js";
import styles from "../AuthForm.module.css";

const fields = [
  { name: "email", label: "Correo electrónico", type: "email", autoComplete: "username" },
  { name: "password", label: "Contraseña", type: "password", autoComplete: "current-password" },
];

export default function LoginPage() {
  const client = useQueryClient(), session = useSession();
  const form = useRef(null), message = useRef(null), request = useRef(null), busy = useRef(false);
  const [mode, setMode] = useState("idle");
  const [feedback, setFeedback] = useState(null);
  const [errors, setErrors] = useState({});
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!feedback && !session.authenticated) return;
    const first = fields.find(field => errors[field.name]);
    if (first && form.current) form.current.elements.namedItem(first.name)?.focus();
    else message.current?.focus();
  }, [feedback, errors, session.authenticated]);

  async function checkSession() {
    if (busy.current) return;
    busy.current = true; setMode("checking"); setErrors({});
    try {
      const current = await refreshSession(client);
      setFeedback(current.authenticated ? null : { kind: "error", text: "No hay una sesión autenticada. Puedes iniciar sesión de nuevo." });
    } catch {
      setFeedback({ kind: "error", text: "No se ha podido comprobar la sesión. Revisa la conexión y comprueba su estado antes de continuar." });
    } finally { busy.current = false; setMode("idle"); }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy.current || !session.known || session.authenticated) return;
    const values = Object.fromEntries(new FormData(form.current));
    const invalid = validateCredentials(values); setErrors(invalid);
    if (Object.keys(invalid).length) {
      setFeedback({ kind: "error", text: "Revisa los campos indicados antes de continuar." }); return;
    }
    busy.current = true; setMode("submitting"); setFeedback(null);
    const controller = new AbortController(); request.current = controller;
    form.current.elements.namedItem("password").value = "";
    let submitted = false;
    try {
      {
        const csrfToken = await getCsrf({ signal: controller.signal });
        if (controller.signal.aborted) return;
        submitted = true;
        await loginUser(values, { csrfToken, signal: controller.signal });
      }
      await replaceSession(client);
      try {
        const current = await refreshSession(client);
        if (!controller.signal.aborted && !current.authenticated) setFeedback({ kind: "error", text: "No hay una sesión autenticada. Puedes iniciar sesión de nuevo." });
      } catch {
        if (!controller.signal.aborted) setFeedback({ kind: "error", text: "No se ha podido comprobar la sesión. Revisa la conexión y comprueba su estado antes de continuar." });
      }
    } catch (error) {
      if (controller.signal.aborted) {
        if (submitted) await replaceSession(client);
        return;
      }
      if (error.uncertain) {
        await replaceSession(client);
        setFeedback({ kind: "error", text: "No se ha podido confirmar el inicio de sesión. Comprueba la sesión antes de volver a enviar tus credenciales." });
      } else if (error.status === 401) {
        setFeedback({ kind: "error", text: "No se ha podido iniciar sesión con los datos facilitados." });
      } else if (error.status === 422) {
        setErrors(error.fieldErrors ?? {});
        setFeedback({ kind: "error", text: "Revisa los datos de acceso e introduce de nuevo la contraseña." });
      } else if (error.status === 403) {
        setFeedback({ kind: "error", text: "No se ha podido verificar la seguridad del envío. Introduce de nuevo la contraseña y vuelve a enviar el formulario." });
      } else {
        setFeedback({ kind: "error", text: "No se ha podido preparar el acceso. Revisa la conexión e introduce de nuevo la contraseña antes de volver a intentarlo." });
      }
    } finally {
      values.password = ""; busy.current = false;
      if (!controller.signal.aborted) setMode("idle");
    }
  }

  // Provisional IF-12 result: /cuenta and authorized REC-02 return remain pending.
  const authenticated = session.authenticated;
  const submitting = mode === "submitting";
  const phase = authenticated ? "authenticated" : submitting ? "submitting"
    : mode === "checking" || (session.isFetching && !session.known) ? "checking" : session.known ? "form" : "unknown";
  const user = authenticated ? session.data.user : null;
  const visibleFeedback = authenticated ? { kind: "success", text: "Tu sesión está iniciada." }
    : feedback ?? (session.isError ? { kind: "error", text: "No se ha podido comprobar la sesión. Revisa la conexión y comprueba su estado antes de continuar." } : null);
  return (
    <section className={styles.page} aria-labelledby="login-title">
      <header className={styles.heading}>
        <p className={styles.eyebrow}>CafeRacer</p>
        <h1 id="login-title" className={styles.title}>Iniciar sesión</h1>
        <p className={styles.introduction}>Accede con tu correo electrónico y contraseña.</p>
      </header>
      <div className={styles.panel}>
        {visibleFeedback && <div ref={message} tabIndex={-1} role={authenticated ? "status" : "alert"}
          className={`${styles.message} ${authenticated ? styles.success : styles.error}`}>
          <h2 className={styles.messageTitle}>{authenticated ? "Sesión iniciada" : "Revisa el acceso"}</h2>
          <p>{visibleFeedback.text}</p>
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
