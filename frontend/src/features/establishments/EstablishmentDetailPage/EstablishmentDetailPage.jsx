import { useParams } from "react-router";
import DetailQuery from "./DetailQuery/DetailQuery.jsx";

export default function EstablishmentDetailPage() {
  const { establecimientoId } = useParams();
  // Remount retry state and the observer when the resource changes.
  return <DetailQuery key={establecimientoId} id={establecimientoId} />;
}
