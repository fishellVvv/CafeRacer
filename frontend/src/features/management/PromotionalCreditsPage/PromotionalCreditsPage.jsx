import { useContext } from "react";
import { useParams } from "react-router";
import { ManagementContext } from "../EstablishmentNavigation/ManagementContext.js";
import PromotionalCreditsPanel from "./PromotionalCreditsPanel/PromotionalCreditsPanel.jsx";

export default function PromotionalCreditsPage() {
  const { establecimientoId } = useParams();
  const { actor, accessError } = useContext(ManagementContext);
  return <div>
    <PromotionalCreditsPanel key={`${actor.id}:${establecimientoId}`} actor={actor} establishmentId={establecimientoId} onAccessError={accessError} />
  </div>;
}
