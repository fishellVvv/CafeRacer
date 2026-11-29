import { Suspense, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { matchPath, Navigate, NavLink, Outlet, useLocation } from "react-router";
import { useSession } from "../../auth/useSession.js";
import { refreshSession } from "../../auth/session.js";
import { loginPath } from "../../auth/auth.js";
import styles from "./AccountPage.module.css";
import LazyRouteBoundary from "../../../app/App/PublicLayout/LazyRouteBoundary.jsx";

const sections = [
  { path: "/cuenta", title: "Resumen", end: true },
  { path: "/cuenta/perfil", title: "Perfil" },
  { path: "/cuenta/membresia", title: "Membresía" },
  { path: "/cuenta/creditos", title: "Créditos" },
  { path: "/cuenta/reservas", title: "Reservas" },
];

export default function AccountPage() {
  const client = useQueryClient(), session = useSession({ enabled: false });
  const location = useLocation();
  const currentSection = sections.find(({ path, end }) => matchPath({ path, end: !!end }, location.pathname)) ?? sections[0];
  const [verification, setVerification] = useState({ state: "pending" });
  const [transitionKey, setTransitionKey] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const leaving = transitionKey === location.key;
  const busy = useRef(true), heading = useRef(null), error = useRef(null), request = useRef(null);
  const navigation = useRef(null), menuButton = useRef(null);

  useEffect(() => {
    if (!menuOpen) return;
    const outside = event => { if (!navigation.current?.contains(event.target)) setMenuOpen(false); };
    const keydown = event => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.target.closest?.("dialog")) {
        event.preventDefault(); setMenuOpen(false); menuButton.current?.focus();
      }
    };
    const resize = () => { if (window.innerWidth >= 768) setMenuOpen(false); };
    const back = () => setMenuOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keydown);
    window.addEventListener("resize", resize);
    window.addEventListener("popstate", back);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keydown);
      window.removeEventListener("resize", resize);
      window.removeEventListener("popstate", back);
    };
  }, [menuOpen]);

  useEffect(() => {
    let active = true;
    busy.current = true;
    const controller = new AbortController(); request.current = controller;
    // Always cross the server boundary on entry, even with an infinitely fresh cached session.
    refreshSession(client, { signal: controller.signal }).then(result => {
      if (active) setVerification({ state: "ready", user: result.user });
    }, () => {
      if (active) setVerification({ state: "error" });
    }).finally(() => { if (active) busy.current = false; });
    return () => { active = false; request.current?.abort(); };
  }, [client]);

  const valid = verification.state === "ready" && session.authenticated &&
    !session.isFetching && ["id", "administrativeRole", "managedEstablishmentId"].every(field => verification.user?.[field] === session.data.user[field]);
  useEffect(() => {
    if (valid) heading.current?.focus();
    else if (verification.state === "error") error.current?.focus();
  }, [valid, verification]);

  async function retry() {
    if (busy.current) return;
    busy.current = true; setVerification({ state: "pending" });
    const controller = new AbortController(); request.current = controller;
    try {
      const result = await refreshSession(client, { signal: controller.signal });
      if (!controller.signal.aborted) setVerification({ state: "ready", user: result.user });
    } catch { if (!controller.signal.aborted) setVerification({ state: "error" }); }
    finally { if (!controller.signal.aborted) busy.current = false; }
  }

  if (!leaving && verification.state === "ready" && session.known && !session.authenticated) {
    return <Navigate to={loginPath(location.pathname)} replace />;
  }
  const pending = leaving || verification.state === "pending" || session.isFetching;
  return <section className={styles.page} aria-labelledby="account-title">
    <div className={valid && !pending ? styles.layout : undefined}>
      {valid && !pending && <nav ref={navigation} className={styles.navigation} aria-label="Navegación de Mi cuenta">
        <button ref={menuButton} type="button" className={styles.mobileToggle} aria-expanded={menuOpen}
          aria-controls="account-navigation-links" aria-label={`Sección de Mi cuenta: ${currentSection.title}`}
          onClick={() => setMenuOpen(value => !value)}>
          <span>{currentSection.title}</span><span className={styles.chevron} aria-hidden="true" />
        </button>
        <div id="account-navigation-links" className={`${styles.navigationLinks} ${menuOpen ? styles.open : ""}`}>
          {sections.map(({ path, title, end }) => <NavLink key={path} end={end} to={path} className={styles.navLink}
            onClick={() => { if (menuOpen) { setMenuOpen(false); menuButton.current?.focus({ preventScroll: true }); } }}>{title}</NavLink>)}
        </div>
      </nav>}
      <div className={styles.content}>
        <p className={styles.eyebrow}>Área personal</p>
        <h1 id="account-title" ref={heading} tabIndex={-1} className={styles.title}>{currentSection.title}</h1>
        {pending ? <p role="status" className={styles.status}>{leaving ? "Actualizando el acceso…" : "Comprobando la sesión para acceder a Mi cuenta…"}</p>
          : !valid ? <div className={styles.error}>
            <p ref={error} tabIndex={-1} role="alert">No se ha podido confirmar tu acceso a Mi cuenta. Comprueba la sesión antes de continuar.</p>
            <button type="button" className={styles.retry} onClick={retry}>Comprobar sesión</button>
          </div> : <LazyRouteBoundary key={location.pathname}><Suspense fallback={<p role="status">Cargando sección…</p>}><Outlet context={{ ...session.data.user, beginSessionTransition: () => setTransitionKey(location.key),
            cancelSessionTransition: () => setTransitionKey(null) }} /></Suspense></LazyRouteBoundary>}
      </div>
    </div>
  </section>;
}
