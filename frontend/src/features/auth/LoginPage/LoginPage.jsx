import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf, loginReturnPath, validateCredentials } from "../auth.js";
import { useSession } from "../useSession.js";
import { refreshSession, replaceSession } from "../session.js";
import { loginUser } from "./login.js";
import styles from "../AuthForm.module.css";
import heading from "../../../styles/sectionHeading.module.css";
import dialogStyles from "../../../app/App/PublicLayout/InformationDialog/InformationDialog.module.css";
import loginStyles from "./LoginPage.module.css";

const fields = [
  { name: "email", label: "Correo electrónico", type: "email", autoComplete: "username", placeholder: "nombre@ejemplo.com" },
  { name: "password", label: "Contraseña", type: "password", autoComplete: "current-password", placeholder: "Introduce tu contraseña" },
];
const notices = {
  "email-updated": "El correo electrónico se ha actualizado. Vuelve a iniciar sesión con el nuevo correo.",
  "email-change-uncertain": "No se ha podido confirmar el cambio de correo. Comprueba la sesión antes de continuar. Si ya no está activa, intenta acceder con el nuevo correo; si no funciona, prueba con el anterior. No se repetirá el cambio automáticamente.",
  "email-change-auth-required": "La sesión ya no está activa. Vuelve a iniciar sesión para consultar tu perfil.",
  "password-updated": "La contraseña se ha actualizado. Vuelve a iniciar sesión con tu nueva contraseña.",
  "password-change-uncertain": "No se ha podido confirmar el cambio de contraseña. Comprueba la sesión antes de continuar. Si ya no está activa, intenta acceder con la nueva contraseña; si no funciona, prueba con la anterior. No se repetirá el cambio automáticamente.",
  "password-change-auth-required": "La sesión ya no está activa. Vuelve a iniciar sesión para consultar tu perfil.",
};

export default function LoginPage({ modal = false, opener, onClose }) {
  const client = useQueryClient(), session = useSession();
  const location = useLocation(), notice = Object.hasOwn(notices, location.state?.notice) ? location.state.notice : null;
  const uncertain = ["email-change-uncertain", "password-change-uncertain"].includes(notice);
  const successNotice = ["email-updated", "password-updated"].includes(notice);
  const [loggedIn, setLoggedIn] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    if (!modal) return;
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => { if (element.open) element.close(); if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, [modal, opener]);
  const noticeMessage = useRef(null);
  const form = useRef(null), message = useRef(null), request = useRef(null), busy = useRef(false);
  const [mode, setMode] = useState("idle");
  const [feedback, setFeedback] = useState(null);
  const [errors, setErrors] = useState({});
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (notice) noticeMessage.current?.focus(); }, [notice]);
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
        if (!controller.signal.aborted && current.authenticated) setLoggedIn(true);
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

  const authenticated = session.authenticated;
  const submitting = mode === "submitting";
  const phase = submitting ? "submitting"
    : mode === "checking" || (session.isFetching && !session.known) ? "checking" : session.known ? "form" : "unknown";
  const visibleFeedback = feedback ?? (session.isError ? { kind: "error", text: "No se ha podido comprobar la sesión. Revisa la conexión y comprueba su estado antes de continuar." } : null);
  if (authenticated && (!uncertain || loggedIn)) return <Navigate to={loginReturnPath(modal ? "" : location.search, session.data.user)} replace />;
  const content = <>
      <header className={styles.heading}>
        <p className={heading.linedEyebrow}>Acceso personal</p>
        <h1 id="login-title" className={styles.title}>Iniciar sesión</h1>
      </header>
      <div>
        {notice && <p ref={noticeMessage} tabIndex={-1} role={successNotice ? "status" : "alert"}
          className={`${styles.message} ${successNotice ? styles.success : styles.error}`}>{notices[notice]}</p>}
        {authenticated && uncertain && <p className={styles.alternative}>La sesión sigue activa. {notice === "password-change-uncertain" && "Esta consulta no confirma si la contraseña cambió. "}
          <Link to="/cuenta/perfil">{notice === "password-change-uncertain" ? "Volver a mi perfil" : "Comprobar el correo en mi perfil"}</Link> antes de solicitar otro cambio.</p>}
        {visibleFeedback && <div ref={message} tabIndex={-1} role="alert"
          className={`${styles.message} ${styles.error}`}>
          <h2 className={styles.messageTitle}>Revisa el acceso</h2>
          <p>{visibleFeedback.text}</p>
        </div>}
        {phase === "checking" && <p role="status">Comprobando sesión…</p>}
        {phase === "unknown" && <button type="button" className={styles.submit} onClick={checkSession}>Comprobar sesión</button>}
        {!authenticated && (phase === "form" || submitting) && <form ref={form} onSubmit={submit} noValidate aria-label="Inicio de sesión" aria-busy={submitting}>
          <fieldset disabled={submitting} className={styles.fields}>
            <legend className={styles.legend}>Datos de acceso</legend>
            {fields.map(field => <div key={field.name} className={loginStyles.field}>
              <label htmlFor={`login-${field.name}`}>{field.label}</label>
              <input id={`login-${field.name}`} name={field.name} type={field.type} autoComplete={field.autoComplete} placeholder={field.placeholder} required
                aria-invalid={Boolean(errors[field.name])} aria-describedby={errors[field.name] ? `login-${field.name}-error` : undefined} />
              {errors[field.name] && <p id={`login-${field.name}-error`} className={styles.fieldError}>{errors[field.name]}</p>}
            </div>)}
          </fieldset>
          <p className={styles.progress} role="status">{submitting ? "Iniciando sesión…" : ""}</p>
          <button className={loginStyles.submit} type="submit" disabled={submitting}>{submitting ? "Enviando…" : "Iniciar sesión"}</button>
        </form>}
        <p className={loginStyles.alternative}>¿No tienes una cuenta? <Link className={loginStyles.registration} to="/registro">Regístrate</Link></p>
      </div>
    </>;
  const close = modal ? <button type="button" className={loginStyles.close} aria-label="Cerrar inicio de sesión" disabled={submitting} onClick={onClose}>×</button>
    : <Link className={loginStyles.close} aria-label="Cerrar inicio de sesión" to="/">×</Link>;
  if (modal) return <dialog ref={dialog} className={`${dialogStyles.dialog} ${loginStyles.dialog}`} aria-labelledby="login-title"
    onCancel={event => { event.preventDefault(); if (!submitting) onClose(); }}>
    {close}<div className={loginStyles.content}>{content}</div>
  </dialog>;
  return <section className={loginStyles.page} aria-labelledby="login-title">
    <div className={loginStyles.surface}>{close}{content}</div>
  </section>;
}
