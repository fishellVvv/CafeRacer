import TechnicalPage from "../../../components/TechnicalPage/TechnicalPage.jsx";

export default function NotFoundPage() {
  return (
    <TechnicalPage title="Página no encontrada · CafeRacer" heading="Página no encontrada"
      to="/" linkText="Volver al inicio">
      <p>No existe una página para esta dirección.</p>
    </TechnicalPage>
  );
}
