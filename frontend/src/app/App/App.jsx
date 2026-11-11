import { Route, Routes } from "react-router";
import NotFoundPage from "./NotFoundPage/NotFoundPage.jsx";
import HomePage from "../../features/home/HomePage/HomePage.jsx";
import PublicLayout from "./PublicLayout/PublicLayout.jsx";
import EstablishmentsPage from "../../features/establishments/EstablishmentsPage/EstablishmentsPage.jsx";
import EstablishmentDetailPage from "../../features/establishments/EstablishmentDetailPage/EstablishmentDetailPage.jsx";
import RegistrationPage from "../../features/auth/RegistrationPage/RegistrationPage.jsx";
import LoginPage from "../../features/auth/LoginPage/LoginPage.jsx";
import AccountPage from "../../features/account/AccountPage/AccountPage.jsx";
import AccountSummaryPage from "../../features/account/AccountSummaryPage/AccountSummaryPage.jsx";
import ProfilePage from "../../features/account/ProfilePage/ProfilePage.jsx";
import CreditsPage from "../../features/account/CreditsPage/CreditsPage.jsx";
import MembershipPage from "../../features/account/MembershipPage/MembershipPage.jsx";
import AdminUsersPage from "../../features/admin/AdminUsersPage/AdminUsersPage.jsx";
import AdminEstablishmentsPage from "../../features/admin/AdminEstablishmentsPage/AdminEstablishmentsPage.jsx";
import AdminMembershipRequestsPage from "../../features/admin/AdminMembershipRequestsPage/AdminMembershipRequestsPage.jsx";
import PromotionalCreditsPage from "../../features/management/PromotionalCreditsPage/PromotionalCreditsPage.jsx";
import OperationalInfoPage from "../../features/management/OperationalInfoPage/OperationalInfoPage.jsx";
import AdminCreditsPage from "../../features/admin/AdminCreditsPage/AdminCreditsPage.jsx";
import ParkingAvailabilityPage from "../../features/parking/ParkingAvailabilityPage/ParkingAvailabilityPage.jsx";
import ParkingManagementPage from "../../features/parking/ParkingManagementPage/ParkingManagementPage.jsx";
import RoutesPage from "../../features/routes/RoutesPage.jsx";
import RouteDetailPage from "../../features/routes/RouteDetailPage.jsx";
import AgendaPage from "../../features/activities/AgendaPage.jsx";
import ActivityDetailPage from "../../features/activities/ActivityDetailPage.jsx";
import MerchandisePage from "../../features/merchandise/MerchandisePage.jsx";
import MerchandiseDetailPage from "../../features/merchandise/MerchandiseDetailPage.jsx";

function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="/registro" element={<RegistrationPage />} />
        <Route path="/iniciar-sesion" element={<LoginPage />} />
        <Route path="/admin/usuarios" element={<AdminUsersPage />} />
        <Route path="/admin/establecimientos" element={<AdminEstablishmentsPage />} />
        <Route path="/admin/membresias" element={<AdminMembershipRequestsPage />} />
        <Route path="/admin/creditos" element={<AdminCreditsPage />} />
        <Route path="/gestion/establecimientos/:establecimientoId/creditos" element={<PromotionalCreditsPage />} />
        <Route path="/gestion/establecimientos/:establecimientoId/informacion" element={<OperationalInfoPage />} />
        <Route path="/aparcamiento" element={<ParkingAvailabilityPage />} />
        <Route path="/gestion/establecimientos/:establecimientoId/aparcamiento" element={<ParkingManagementPage />} />
        <Route path="/cuenta" element={<AccountPage />}>
          <Route index element={<AccountSummaryPage />} />
          <Route path="perfil" element={<ProfilePage />} />
          <Route path="creditos" element={<CreditsPage />} />
          <Route path="membresia" element={<MembershipPage />} />
        </Route>
        <Route path="/establecimientos" element={<EstablishmentsPage />} />
        <Route path="/establecimientos/:establecimientoId" element={<EstablishmentDetailPage />} />
        <Route path="/rutas" element={<RoutesPage />} />
        <Route path="/rutas/:rutaId" element={<RouteDetailPage />} />
        <Route path="/agenda" element={<AgendaPage />} />
        <Route path="/agenda/eventos/:eventoId" element={<ActivityDetailPage type="event" />} />
        <Route path="/agenda/salidas/:salidaId" element={<ActivityDetailPage type="ride" />} />
        <Route path="/merchandising" element={<MerchandisePage />} />
        <Route path="/merchandising/:productoId" element={<MerchandiseDetailPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
