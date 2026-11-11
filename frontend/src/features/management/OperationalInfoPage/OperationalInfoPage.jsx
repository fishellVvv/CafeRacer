import { useParams, Link } from "react-router";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import OperationalPanel from "./OperationalPanel.jsx";
import shared from "../../workspace.module.css";

export default function OperationalInfoPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Información operativa" establishmentId={establecimientoId} accessLabel="a la información operativa" showParkingLink={false}>
    {(actor, onAccessError) => <div className={shared.workspace}>
      <nav className={shared.navigation} aria-label="Gestión del establecimiento">
        <Link className={shared.navLink} aria-current="page" to={`/gestion/establecimientos/${establecimientoId}/informacion`}>Información</Link>
        <Link className={shared.navLink} to={`/gestion/establecimientos/${establecimientoId}/eventos`}>Eventos</Link>
        <Link className={shared.navLink} to={`/gestion/establecimientos/${establecimientoId}/salidas`}>Salidas</Link>
        <Link className={shared.navLink} to={`/gestion/establecimientos/${establecimientoId}/rutas`}>Rutas</Link>
        <Link className={shared.navLink} to={`/gestion/establecimientos/${establecimientoId}/aparcamiento`}>Aparcamiento</Link>
        <Link className={shared.navLink} to={`/gestion/establecimientos/${establecimientoId}/reservas`}>Reservas y participantes</Link>
        {actor.administrativeRole === "establishment_manager" && <Link className={shared.navLink} to={`/gestion/establecimientos/${establecimientoId}/creditos`}>Créditos promocionales</Link>}
      </nav>
      <OperationalPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={onAccessError} />
    </div>}
  </ParkingPage>;
}
