import { useLocation } from "react-router";
import ParkingPage from "../ParkingPage/ParkingPage.jsx";
import AvailabilityPanel from "./AvailabilityPanel/AvailabilityPanel.jsx";

export default function ParkingAvailabilityPage() {
  const location = useLocation();
  return <ParkingPage title="Reserva de aparcamiento" publicHero>{(actor, onAccessError) =>
    <AvailabilityPanel key={`${actor.id}:${location.search}`} actor={actor} onAccessError={onAccessError} search={location.search} />}
  </ParkingPage>;
}
