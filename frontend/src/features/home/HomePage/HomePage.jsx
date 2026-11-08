import ApiHealthStatus from "./ApiHealthStatus/ApiHealthStatus.jsx";
import TechnicalPage from "../../../components/TechnicalPage/TechnicalPage.jsx";

export default function HomePage() {
  return (
    <TechnicalPage title="CafeRacer" heading="CafeRacer" to="/establecimientos" linkText="Ver establecimientos">
      <ApiHealthStatus />
    </TechnicalPage>
  );
}
