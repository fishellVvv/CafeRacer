import { Link, NavLink, Outlet } from "react-router";
import styles from "./PublicLayout.module.css";
import SessionControls from "./SessionControls/SessionControls.jsx";

export default function PublicLayout() {
  return (
    <div className={styles.layout}>
      <a className={styles.skipLink} href="#contenido">Saltar al contenido</a>
      <header className={styles.header}>
        <div className={styles.bar}>
          <Link className={styles.brand} to="/" aria-label="CafeRacer · Inicio">CafeRacer</Link>
          <nav className={styles.navigation} aria-label="Navegación principal">
            <NavLink className={styles.navLink} to="/establecimientos">Establecimientos</NavLink>
            <NavLink className={styles.navLink} to="/rutas">Rutas</NavLink>
            <NavLink className={styles.navLink} to="/agenda">Agenda</NavLink>
            <NavLink className={styles.navLink} to="/merchandising">Merchandising</NavLink>
            <NavLink className={styles.navLink} to="/aparcamiento">Aparcamiento</NavLink>
            <SessionControls />
          </nav>
        </div>
      </header>
      <main id="contenido" tabIndex={-1} className={styles.content}>
        <Outlet />
      </main>
      <footer className={styles.footer}>
        <div className={styles.bar}>
          <span className={styles.brand}>CafeRacer</span>
          <nav className={styles.footerNav} aria-label="Navegación del pie">
            <Link className={styles.navLink} to="/">Inicio</Link>
            <Link className={styles.navLink} to="/establecimientos">Establecimientos</Link>
            <Link className={styles.navLink} to="/rutas">Rutas</Link>
            <Link className={styles.navLink} to="/agenda">Agenda</Link>
            <Link className={styles.navLink} to="/merchandising">Merchandising</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
