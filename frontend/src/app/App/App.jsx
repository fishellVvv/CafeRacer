import { Route, Routes } from "react-router";
import NotFoundPage from "./NotFoundPage/NotFoundPage.jsx";
import HomePage from "../../features/home/HomePage/HomePage.jsx";
import PublicLayout from "./PublicLayout/PublicLayout.jsx";
import EstablishmentsPage from "../../features/establishments/EstablishmentsPage/EstablishmentsPage.jsx";
import EstablishmentDetailPage from "../../features/establishments/EstablishmentDetailPage/EstablishmentDetailPage.jsx";
import RegistrationPage from "../../features/auth/RegistrationPage/RegistrationPage.jsx";
import LoginPage from "../../features/auth/LoginPage/LoginPage.jsx";
import AccountPage from "../../features/account/AccountPage/AccountPage.jsx";

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route element={<PublicLayout />}>
        <Route path="/registro" element={<RegistrationPage />} />
        <Route path="/iniciar-sesion" element={<LoginPage />} />
        <Route path="/cuenta" element={<AccountPage />} />
        <Route path="/establecimientos" element={<EstablishmentsPage />} />
        <Route path="/establecimientos/:establecimientoId" element={<EstablishmentDetailPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
