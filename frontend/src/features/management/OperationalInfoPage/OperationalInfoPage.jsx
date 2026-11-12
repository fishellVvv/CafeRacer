import { useParams } from "react-router";
import EstablishmentNavigation from "../EstablishmentNavigation/EstablishmentNavigation.jsx";
import ParkingPage from "../../parking/ParkingPage/ParkingPage.jsx";
import OperationalPanel from "./OperationalPanel.jsx";
import shared from "../../workspace.module.css";

export default function OperationalInfoPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Información operativa" establishmentId={establecimientoId} accessLabel="a la información operativa" showParkingLink={false}>
    {(actor, onAccessError) => <div className={shared.workspace}>
      <EstablishmentNavigation establishmentId={establecimientoId} activeSection="information"
        showPromotionalCredits={actor.administrativeRole === "establishment_manager"} />
      <OperationalPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={onAccessError} />
    </div>}
  </ParkingPage>;
}
