import { useParams } from "react-router";
import ParkingPage from "../ParkingPage/ParkingPage.jsx";
import ManagementPanel from "./ManagementPanel/ManagementPanel.jsx";
import EstablishmentNavigation from "../../management/EstablishmentNavigation/EstablishmentNavigation.jsx";
import shared from "../../workspace.module.css";

export default function ParkingManagementPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Bloques de aparcamiento" establishmentId={establecimientoId}>{(actor, onAccessError) =>
    <div className={shared.workspace}>
      <EstablishmentNavigation establishmentId={establecimientoId} activeSection="parking" />
      <ManagementPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={onAccessError} />
    </div>}
  </ParkingPage>;
}
