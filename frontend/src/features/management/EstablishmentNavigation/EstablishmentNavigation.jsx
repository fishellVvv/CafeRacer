import { Link } from "react-router";
import shared from "../../workspace.module.css";

export default function EstablishmentNavigation({ establishmentId, activeSection }) {
  const base = `/gestion/establecimientos/${establishmentId}`;
  return <nav className={shared.navigation} aria-label="Gestión del establecimiento">
    <Link className={shared.navLink} aria-current={activeSection === "dashboard" ? "page" : undefined} to={base}>Resumen</Link>
    <Link className={shared.navLink} aria-current={activeSection === "information" ? "page" : undefined} to={`${base}/informacion`}>Información</Link>
    <Link className={shared.navLink} aria-current={activeSection === "events" ? "page" : undefined} to={`${base}/eventos`}>Eventos</Link>
    <Link className={shared.navLink} aria-current={activeSection === "rides" ? "page" : undefined} to={`${base}/salidas`}>Salidas</Link>
    <Link className={shared.navLink} aria-current={activeSection === "routes" ? "page" : undefined} to={`${base}/rutas`}>Rutas</Link>
    <Link className={shared.navLink} aria-current={activeSection === "parking" ? "page" : undefined} to={`${base}/aparcamiento`}>Aparcamiento</Link>
    <Link className={shared.navLink} aria-current={activeSection === "reservations" ? "page" : undefined} to={`${base}/reservas`}>Reservas y participantes</Link>
    <Link className={shared.navLink} aria-current={activeSection === "credits" ? "page" : undefined} to={`${base}/creditos`}>Créditos promocionales</Link>
  </nav>;
}
