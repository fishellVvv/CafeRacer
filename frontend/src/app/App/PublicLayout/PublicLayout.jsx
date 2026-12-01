import { lazy, Suspense, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import styles from "./PublicLayout.module.css";
import InformationDialog from "./InformationDialog/InformationDialog.jsx";
import LazyRouteBoundary from "./LazyRouteBoundary.jsx";
import PageLoading from "../PageLoading/PageLoading.jsx";
import SessionControls from "./SessionControls/SessionControls.jsx";
import { AuthBackground } from "../authBackground.js";
const LoginPage = lazy(() => import("../../../features/auth/LoginPage/LoginPage.jsx"));
const RegistrationPage = lazy(() => import("../../../features/auth/RegistrationPage/RegistrationPage.jsx"));
const EstablishmentSelector = lazy(() => import("../../../features/management/EstablishmentDashboardPage/EstablishmentSelector.jsx"));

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
  [
    /^\/gestion\/establecimientos\/[^/]+\/creditos\/?$/i,
    "Créditos promocionales",
  ],
  [/^\/gestion\/establecimientos\/[^/]+\/salidas\/?$/i, "Gestión de salidas"],
  [
    /^\/gestion\/establecimientos\/[^/]+\/reservas\/?$/i,
    "Reservas y participantes",
  ],
  [/^\/gestion\/establecimientos\/[^/]+\/eventos\/?$/i, "Gestión de eventos"],
  [/^\/gestion\/establecimientos\/[^/]+\/rutas\/?$/i, "Gestión de rutas"],
  [
    /^\/gestion\/establecimientos\/[^/]+\/informacion\/?$/i,
    "Información operativa",
  ],
  [
    /^\/gestion\/establecimientos\/[^/]+\/aparcamiento\/?$/i,
    "Gestión de aparcamiento",
  ],
];

function BrandLogo() {
  return (
    <>
      <img
        className={styles.logo}
        src="/images/brand/caferacer-logo-hz.png"
        srcSet="/images/brand/caferacer-logo-hz.png 271w, /images/brand/caferacer-logo-hz-2x.png 543w, /images/brand/caferacer-logo-hz-3x.png 814w"
        sizes="(min-width: 68rem) 271px, 227px"
        width={271}
        height={64}
        alt=""
      />
      <img
        className={styles.helmet}
        src="/images/brand/caferacer-helmet-64.png"
        srcSet="/images/brand/caferacer-helmet-64.png 64w, /images/brand/caferacer-helmet-128.png 128w, /images/brand/caferacer-helmet-192.png 192w, /images/brand/caferacer-helmet-512.png 512w"
        sizes="64px"
        width={64}
        height={64}
        alt=""
      />
    </>
  );
}

export default function PublicLayout() {
  const location = useLocation();
  const authBackground = useContext(AuthBackground);
  const pageTitle = privateTitles.find(([pattern]) =>
    pattern.test(location.pathname),
  )?.[1];
  const header = useRef(null);
  const content = useRef(null);
  const [routeKey, setRouteKey] = useState(location.key);
  const [disclosure, setDisclosure] = useState(null);
  const [login, setLogin] = useState(null);
  const [management, setManagement] = useState(null);
  const openPanel = disclosure?.panel;
  const navigationOpen = openPanel === "navigation";

  if (location.key !== routeKey) {
    setRouteKey(location.key);
    setDisclosure(null);
    setLogin(null);
    setManagement(null);
  }

  useLayoutEffect(() => {
    const focused = document.activeElement;
    if (
      header.current?.contains(focused) &&
      focused.closest("a") &&
      !focused.getClientRects().length
    ) {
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
    setDisclosure((current) =>
      current?.panel === panel ? null : { panel, trigger },
    );
  }

  function closeOnEscape(event) {
    if (event.key !== "Escape" || !disclosure) return;
    event.preventDefault();
    setDisclosure(null);
    disclosure.trigger.focus();
  }

  function closeOnFocusLeave(event) {
    if (
      openPanel &&
      event.relatedTarget &&
      !event.currentTarget.contains(event.relatedTarget)
    ) {
      setDisclosure(null);
    }
  }

  return (
    <div className={styles.layout}>
      {pageTitle && <title>{`${pageTitle} · CafeRacer`}</title>}
      <a className={styles.skipLink} href="#contenido">
        Saltar al contenido
      </a>
      <header
        ref={header}
        className={styles.header}
        onKeyDown={closeOnEscape}
        onBlur={closeOnFocusLeave}
      >
        <div className={styles.headerBar}>
          <Link
            className={styles.homeLink}
            to="/"
            aria-label="CafeRacer · Inicio"
          >
            <BrandLogo />
          </Link>
          <button
            className={styles.menuToggle}
            type="button"
            aria-label="Menú principal"
            aria-expanded={navigationOpen}
            aria-controls="menu-principal"
            onClick={(event) => togglePanel("navigation", event)}
          >
            <svg
              className={styles.menuIcon}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path
                d={
                  navigationOpen
                    ? "M4 4l16 16M20 4L4 20"
                    : "M1 3h22M1 12h22M1 21h22"
                }
              />
            </svg>
          </button>
          <SessionControls
            onOpenManagement={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault(); setManagement(header.current?.querySelector('[aria-controls="opciones-cuenta"]') ?? event.currentTarget); setDisclosure(null);
            }}
            onOpenLogin={(event) => {
              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || location.pathname === "/iniciar-sesion") return;
              event.preventDefault();
              event.currentTarget.focus({ preventScroll: true });
              setLogin({ opener: event.currentTarget, type: "login" });
            }}
            navigationOpen={navigationOpen}
            accountOpen={openPanel === "account"}
            onToggleAccount={(event) => togglePanel("account", event)}
            onCloseAccount={() =>
              setDisclosure((current) =>
                current?.panel === "account" ? null : current,
              )
            }
          >
            <nav
              className={styles.navigation}
              aria-label="Navegación principal"
            >
              <NavLink className={styles.navLink} to="/establecimientos">
                Establecimientos
              </NavLink>
              <NavLink className={styles.navLink} to="/rutas">
                Rutas
              </NavLink>
              <NavLink className={styles.navLink} to="/agenda">
                Agenda
              </NavLink>
              <NavLink className={styles.navLink} to="/merchandising">
                Merchandising
              </NavLink>
              <NavLink className={styles.navLink} to="/aparcamiento">
                Aparcamiento
              </NavLink>
            </nav>
          </SessionControls>
        </div>
      </header>
      <main
        ref={content}
        id="contenido"
        tabIndex={-1}
        className={styles.content}
      >
        <LazyRouteBoundary key={`${authBackground ? "background:" : "page:"}${/^\/(cuenta|admin)(?:\/|$)/iu.exec(location.pathname)?.[0].replace(/\/$/u, "") ?? (location.pathname.match(/^\/gestion\/establecimientos\/[^/]+/iu)?.[0] ?? (/^\/merchandising(?:\/[^/]+)?\/?$/u.test(location.pathname) ? "/merchandising" : location.pathname))}`}>
          <Suspense fallback={<PageLoading />}>
            <Outlet />
          </Suspense>
        </LazyRouteBoundary>
      </main>
      {login && <Suspense fallback={null}>{login.type === "login"
        ? <LoginPage modal opener={login.opener} onClose={() => setLogin(null)} onSwitch={type => setLogin(current => type === "registration" && /^\/registro\/?$/i.test(location.pathname) ? null : { ...current, type })} />
        : <RegistrationPage modal opener={login.opener} onClose={() => setLogin(null)} onSwitch={type => setLogin(current => type === "registration" && /^\/registro\/?$/i.test(location.pathname) ? null : { ...current, type })} />}</Suspense>}
      {management && <Suspense fallback={null}><EstablishmentSelector opener={management} onClose={() => setManagement(null)} /></Suspense>}
      <footer className={styles.footer}>
        <div className={styles.bar}>
          <Link
            className={styles.footerBrand}
            to="/"
            aria-label="CafeRacer · Inicio"
          >
            <BrandLogo />
          </Link>
          <span className={styles.separator} aria-hidden="true" />
          <nav className={styles.footerNav} aria-label="Navegación del pie">
            <Link className={styles.navLink} to="/establecimientos">
              Establecimientos
            </Link>
            <Link className={styles.navLink} to="/rutas">
              Rutas
            </Link>
            <Link className={styles.navLink} to="/agenda">
              Agenda
            </Link>
            <Link className={styles.navLink} to="/merchandising">
              Merchandising
            </Link>
            <Link className={styles.navLink} to="/aparcamiento">
              Aparcamiento
            </Link>
          </nav>
          <span
            className={`${styles.separator} ${styles.mobileSeparator}`}
            aria-hidden="true"
          />
          <div className={styles.social} aria-label="Redes sociales">
            <a
              className={styles.socialLink}
              href="https://www.instagram.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram (se abre en una pestaña nueva)"
            >
              <span
                className={`${styles.socialIcon} ${styles.instagram}`}
                aria-hidden="true"
              />
            </a>
            <a
              className={styles.socialLink}
              href="https://www.youtube.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube (se abre en una pestaña nueva)"
            >
              <span
                className={`${styles.socialIcon} ${styles.youtube}`}
                aria-hidden="true"
              />
            </a>
            <a
              className={styles.socialLink}
              href="https://www.facebook.com/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook (se abre en una pestaña nueva)"
            >
              <span
                className={`${styles.socialIcon} ${styles.facebook}`}
                aria-hidden="true"
              />
            </a>
          </div>
          <span className={styles.separator} aria-hidden="true" />
          <div className={styles.information}>
            <InformationDialog
              title="Contacto"
              triggerClassName={`${styles.navLink} ${styles.informationButton}`}
            >
              <h3>Sobre CafeRacer</h3>
              <p>
                CafeRacer es una aplicación desarrollada como Trabajo Fin de
                Grado de Desarrollo de Aplicaciones Web. La franquicia y sus
                establecimientos son ficticios y forman parte de una
                demostración académica.
              </p>
              <h3>Contacto del desarrollador</h3>
              <p>
                <strong>Nombre:</strong> Víctor García Vigil
              </p>
              <p>
                <strong>Correo electrónico:</strong>{" "}
                <a href="mailto:victorvigilvela@gmail.com">
                  victorvigilvela@gmail.com
                </a>
              </p>
              <p>
                <strong>GitHub:</strong>{" "}
                <a
                  href="https://github.com/fishellVvv"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="https://github.com/fishellVvv (se abre en una pestaña nueva)"
                >
                  https://github.com/fishellVvv
                </a>
              </p>
              <p>
                Estos canales están destinados a consultas sobre el proyecto.
                Los datos de contacto de los establecimientos se muestran
                únicamente como parte de la demostración.
              </p>
            </InformationDialog>
            <InformationDialog
              title="Privacidad"
              triggerClassName={`${styles.navLink} ${styles.informationButton}`}
            >
              <p>
                CafeRacer es un Trabajo Fin de Grado de Desarrollo de
                Aplicaciones Web. La aplicación demuestra el funcionamiento de
                una plataforma para establecimientos ficticios.
              </p>
              <h3>Datos y finalidad</h3>
              <p>
                Al registrarte, se piden tu nombre, apellidos, teléfono, correo
                electrónico y contraseña. Estos datos se utilizan para gestionar
                tu cuenta y autenticarte. Si utilizas las funciones de
                membresía, créditos o reservas, se registran las solicitudes y
                operaciones necesarias para gestionarlas y mostrarte tu
                historial.
              </p>
              <p>
                Si activas la búsqueda de establecimientos cercanos, las
                distancias se calculan en tu dispositivo sin enviar ni guardar
                tus coordenadas.
              </p>
              <h3>Sesión y protección</h3>
              <p>
                Una cookie con un identificador permite reconocer tu sesión, que
                se gestiona en el servidor. Las contraseñas se guardan como un
                hash generado con Argon2id. El servidor comprueba los permisos
                de acceso, protege las operaciones que modifican datos y usa la
                dirección IP para limitar solicitudes abusivas.
              </p>
              <h3>Derechos y contacto</h3>
              <p>
                En "Mi cuenta" puedes consultar y actualizar tus datos de
                perfil. El canal del proyecto para ejercer derechos de
                protección de datos, como el acceso, la rectificación o la
                supresión, está pendiente de confirmación.
              </p>
            </InformationDialog>
          </div>
        </div>
      </footer>
    </div>
  );
}
