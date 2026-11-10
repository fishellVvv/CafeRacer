import { useParams } from "react-router";
import ParkingPage from "../ParkingPage/ParkingPage.jsx";
import ManagementPanel from "./ManagementPanel/ManagementPanel.jsx";

export default function ParkingManagementPage() {
  const { establecimientoId } = useParams();
  return <ParkingPage title="Bloques de aparcamiento" establishmentId={establecimientoId}>{(actor, onAccessError) =>
    <ManagementPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={onAccessError} />}
  </ParkingPage>;
}
