import { useRef } from "react";
import { Navigate, useNavigate } from "react-router";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import EstablishmentSelector from "./EstablishmentSelector.jsx";

export default function ManagementEntryPage() {
  const navigate = useNavigate(), opener = useRef(null);
  return <ParkingPage title="Gestión de establecimientos" showParkingLink={false}>{actor =>
    actor.administrativeRole === "general_administrator" ? <EstablishmentSelector verified opener={opener.current} onClose={() => navigate("/", { replace: true })} /> :
      actor.administrativeRole === "establishment_manager" ? actor.managedEstablishmentId ? <Navigate replace to={`/gestion/establecimientos/${actor.managedEstablishmentId}`} /> : <p>No tienes un establecimiento asignado.</p> : <p role="alert">Acceso denegado. Se requiere permiso de gestión.</p>}
  </ParkingPage>;
}
