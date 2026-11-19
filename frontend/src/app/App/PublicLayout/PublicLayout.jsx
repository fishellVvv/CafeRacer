import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import styles from "./PublicLayout.module.css";
import LazyRouteBoundary from "./LazyRouteBoundary.jsx";
import SessionControls from "./SessionControls/SessionControls.jsx";

const privateTitles = [
  [/^\/registro\/?$/i, "Crear cuenta"],
  [/^\/iniciar-sesion\/?$/i, "Iniciar sesión"],
  [/^\/aparcamiento\/?$/i, "Aparcamiento"],
  [/^\/cuenta\/?$/i, "Mi cuenta"],
  [/^\/cuenta\/perfil\/?$/i, "Perfil"],
  [/^\/cuenta\/creditos\/?$/i, "Créditos"],
  [/^\/cuenta\/reservas\/?$/i, "Mis reservas"],
  [/^\/cuenta\/membresia\/?$/i, "Membresía"],
  [/^\/admin\/?$/i, "Administración general"],
  [/^\/admin\/trazabilidad\/?$/i, "Trazabilidad"],
  [/^\/admin\/usuarios\/?$/i, "Administración de usuarios"],
  [/^\/admin\/merchandising\/?$/i, "Administración de merchandising"],
  [/^\/admin\/rutas\/?$/i, "Administración de rutas"],
  [/^\/admin\/establecimientos\/?$/i, "Administración de establecimientos"],
  [/^\/admin\/membresias\/?$/i, "Solicitudes de membresía"],
  [/^\/admin\/creditos\/?$/i, "Ajustes de créditos"],
  [/^\/gestion\/?$/i, "Gestión de establecimientos"],
  [/^\/gestion\/establecimientos\/[^/]+\/?$/i, "Resumen del establecimiento"],
  [/^\/gestion\/establecimientos\/[^/]+\/creditos\/?$/i, "Créditos promocionales"],
  [/^\/gestion\/establecimientos\/[^/]+\/salidas\/?$/i, "Gestión de salidas"],
  [/^\/gestion\/establecimientos\/[^/]+\/reservas\/?$/i, "Reservas y participantes"],
  [/^\/gestion\/establecimientos\/[^/]+\/eventos\/?$/i, "Gestión de eventos"],
  [/^\/gestion\/establecimientos\/[^/]+\/rutas\/?$/i, "Gestión de rutas"],
  [/^\/gestion\/establecimientos\/[^/]+\/informacion\/?$/i, "Información operativa"],
  [/^\/gestion\/establecimientos\/[^/]+\/aparcamiento\/?$/i, "Gestión de aparcamiento"],
];

function BrandLogo() {
  return <>
    <img className={styles.logo} src="/images/brand/caferacer-logo-hz.png"
      srcSet="/images/brand/caferacer-logo-hz.png 271w, /images/brand/caferacer-logo-hz-2x.png 543w, /images/brand/caferacer-logo-hz-3x.png 814w"
      sizes="(min-width: 68rem) 271px, 227px" width={271} height={64} alt="" />
    <img className={styles.helmet} src="/images/brand/caferacer-helmet-64.png"
      srcSet="/images/brand/caferacer-helmet-64.png 64w, /images/brand/caferacer-helmet-128.png 128w, /images/brand/caferacer-helmet-192.png 192w, /images/brand/caferacer-helmet-512.png 512w"
      sizes="64px" width={64} height={64} alt="" />
  </>;
}

export default function PublicLayout() {
  const location = useLocation();
  const pageTitle = privateTitles.find(([pattern]) => pattern.test(location.pathname))?.[1];
  const header = useRef(null);
  const content = useRef(null);
  const [routeKey, setRouteKey] = useState(location.key);
  const [disclosure, setDisclosure] = useState(null);
  const openPanel = disclosure?.panel;
  const navigationOpen = openPanel === "navigation";

  if (location.key !== routeKey) {
    setRouteKey(location.key);
    setDisclosure(null);
  }

  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (header.current?.contains(focused) && focused.closest("a") && !focused.getClientRects().length) {
      content.current?.focus();
    }
  }, [location.key]);

  useEffect(() => {
    if (!openPanel) return;
    function closeOutside(event) {
      if (!header.current?.contains(event.target)) setDisclosure(null);
    }
    document.addEventListener("click", closeOutside);
    return () => document.removeEventListener("click", closeOutside);
  }, [openPanel]);

  function togglePanel(panel, event) {
    const trigger = event.currentTarget;
    setDisclosure(current => current?.panel === panel ? null : { panel, trigger });
  }

  function closeOnEscape(event) {
    if (event.key !== "Escape" || !disclosure) return;
    event.preventDefault();
    setDisclosure(null);
    disclosure.trigger.focus();
  }

  function closeOnFocusLeave(event) {
    if (openPanel && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      setDisclosure(null);
    }
  }

  return (
    <div className={styles.layout}>
      {pageTitle && <title>{`${pageTitle} · CafeRacer`}</title>}
      <a className={styles.skipLink} href="#contenido">Saltar al contenido</a>
      <header ref={header} className={styles.header} onKeyDown={closeOnEscape} onBlur={closeOnFocusLeave}>
        <div className={styles.headerBar}>
          <Link className={styles.homeLink} to="/" aria-label="CafeRacer · Inicio">
            <BrandLogo />
          </Link>
          <button className={styles.menuToggle} type="button" aria-label="Menú principal"
            aria-expanded={navigationOpen} aria-controls="menu-principal"
            onClick={event => togglePanel("navigation", event)}>
            <svg className={styles.menuIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d={navigationOpen ? "M4 4l16 16M20 4L4 20" : "M1 3h22M1 12h22M1 21h22"} />
            </svg>
          </button>
          <SessionControls navigationOpen={navigationOpen} accountOpen={openPanel === "account"}
            onToggleAccount={event => togglePanel("account", event)}
            onCloseAccount={() => setDisclosure(current => current?.panel === "account" ? null : current)}>
            <nav className={styles.navigation} aria-label="Navegación principal">
              <NavLink className={styles.navLink} to="/establecimientos">Establecimientos</NavLink>
              <NavLink className={styles.navLink} to="/rutas">Rutas</NavLink>
              <NavLink className={styles.navLink} to="/agenda">Agenda</NavLink>
              <NavLink className={styles.navLink} to="/merchandising">Merchandising</NavLink>
              <NavLink className={styles.navLink} to="/aparcamiento">Aparcamiento</NavLink>
            </nav>
          </SessionControls>
        </div>
      </header>
      <main ref={content} id="contenido" tabIndex={-1} className={styles.content}>
        <LazyRouteBoundary key={location.pathname}>
          <Suspense fallback={<p role="status">Cargando página…</p>}>
            <Outlet />
          </Suspense>
        </LazyRouteBoundary>
      </main>
      <footer className={styles.footer}>
        <div className={styles.bar}>
          <Link className={styles.footerBrand} to="/" aria-label="CafeRacer · Inicio"><BrandLogo /></Link>
          <span className={styles.separator} aria-hidden="true" />
          <nav className={styles.footerNav} aria-label="Navegación del pie">
            <Link className={styles.navLink} to="/establecimientos">Establecimientos</Link>
            <Link className={styles.navLink} to="/rutas">Rutas</Link>
            <Link className={styles.navLink} to="/agenda">Agenda</Link>
            <Link className={styles.navLink} to="/merchandising">Merchandising</Link>
            <Link className={styles.navLink} to="/aparcamiento">Aparcamiento</Link>
          </nav>
          <span className={`${styles.separator} ${styles.mobileSeparator}`} aria-hidden="true" />
          <div className={styles.social} aria-label="Redes sociales">
            <a className={styles.socialLink} href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer" aria-label="Instagram (se abre en una pestaña nueva)"><span className={`${styles.socialIcon} ${styles.instagram}`} aria-hidden="true" /></a>
            <a className={styles.socialLink} href="https://www.youtube.com/" target="_blank" rel="noopener noreferrer" aria-label="YouTube (se abre en una pestaña nueva)"><span className={`${styles.socialIcon} ${styles.youtube}`} aria-hidden="true" /></a>
            <a className={styles.socialLink} href="https://www.facebook.com/" target="_blank" rel="noopener noreferrer" aria-label="Facebook (se abre en una pestaña nueva)"><span className={`${styles.socialIcon} ${styles.facebook}`} aria-hidden="true" /></a>
          </div>
          <span className={styles.separator} aria-hidden="true" />
          <div className={styles.information}>
            <span className={styles.navLink}>Contacto</span>
            <span className={styles.navLink}>Privacidad</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
