import { lazy } from "react";
import { Route } from "react-router";
import NotificationProvider from "../NotificationProvider/NotificationProvider.jsx";
import NotFoundPage from "./NotFoundPage/NotFoundPage.jsx";
import HomePage from "../../features/home/HomePage/HomePage.jsx";
import PublicLayout from "./PublicLayout/PublicLayout.jsx";
import { LazyImportError } from "./PublicLayout/lazyImportError.js";

const lazyRoute = (load) => lazy(() => load().catch((error) => { throw new LazyImportError(error); }));
const EstablishmentsPage = lazyRoute(() => import("../../features/establishments/EstablishmentsPage/EstablishmentsPage.jsx"));
const EstablishmentDetailPage = lazyRoute(() => import("../../features/establishments/EstablishmentDetailPage/EstablishmentDetailPage.jsx"));
const RegistrationPage = lazyRoute(() => import("../../features/auth/RegistrationPage/RegistrationPage.jsx"));
const LoginPage = lazyRoute(() => import("../../features/auth/LoginPage/LoginPage.jsx"));
const AccountPage = lazyRoute(() => import("../../features/account/AccountPage/AccountPage.jsx"));
const AccountSummaryPage = lazyRoute(() => import("../../features/account/AccountSummaryPage/AccountSummaryPage.jsx"));
const ProfilePage = lazyRoute(() => import("../../features/account/ProfilePage/ProfilePage.jsx"));
const ReservationsPage = lazyRoute(() => import("../../features/account/ReservationsPage/ReservationsPage.jsx"));
const CreditsPage = lazyRoute(() => import("../../features/account/CreditsPage/CreditsPage.jsx"));
const MembershipPage = lazyRoute(() => import("../../features/account/MembershipPage/MembershipPage.jsx"));
const AdminDashboardPage = lazyRoute(() => import("../../features/admin/AdminDashboardPage/AdminDashboardPage.jsx"));
const AdminAuditPage = lazyRoute(() => import("../../features/admin/AdminAuditPage/AdminAuditPage.jsx"));
const AdminUsersPage = lazyRoute(() => import("../../features/admin/AdminUsersPage/AdminUsersPage.jsx"));
const AdminMerchandisePage = lazyRoute(() => import("../../features/admin/AdminMerchandisePage/AdminMerchandisePage.jsx"));
const AdminRoutesPage = lazyRoute(() => import("../../features/admin/AdminRoutesPage/AdminRoutesPage.jsx"));
const AdminEstablishmentsPage = lazyRoute(() => import("../../features/admin/AdminEstablishmentsPage/AdminEstablishmentsPage.jsx"));
const AdminMembershipRequestsPage = lazyRoute(() => import("../../features/admin/AdminMembershipRequestsPage/AdminMembershipRequestsPage.jsx"));
const PromotionalCreditsPage = lazyRoute(() => import("../../features/management/PromotionalCreditsPage/PromotionalCreditsPage.jsx"));
const ManagedRidesPage = lazyRoute(() => import("../../features/management/ManagedRidesPage/ManagedRidesPage.jsx"));
const ManagedReservationsPage = lazyRoute(() => import("../../features/management/ManagedReservationsPage/ManagedReservationsPage.jsx"));
const ManagedEventsPage = lazyRoute(() => import("../../features/management/ManagedEventsPage/ManagedEventsPage.jsx"));
const ManagedRoutesPage = lazyRoute(() => import("../../features/management/ManagedRoutesPage/ManagedRoutesPage.jsx"));
const EstablishmentDashboardPage = lazyRoute(() => import("../../features/management/EstablishmentDashboardPage/EstablishmentDashboardPage.jsx"));
const ManagementEntryPage = lazyRoute(() => import("../../features/management/EstablishmentDashboardPage/ManagementEntryPage.jsx"));
const OperationalInfoPage = lazyRoute(() => import("../../features/management/OperationalInfoPage/OperationalInfoPage.jsx"));
const AdminCreditsPage = lazyRoute(() => import("../../features/admin/AdminCreditsPage/AdminCreditsPage.jsx"));
const ParkingAvailabilityPage = lazyRoute(() => import("../../features/parking/ParkingAvailabilityPage/ParkingAvailabilityPage.jsx"));
const ParkingManagementPage = lazyRoute(() => import("../../features/parking/ParkingManagementPage/ParkingManagementPage.jsx"));
const RoutesPage = lazyRoute(() => import("../../features/routes/RoutesPage.jsx"));
const RouteDetailPage = lazyRoute(() => import("../../features/routes/RouteDetailPage.jsx"));
const AgendaPage = lazyRoute(() => import("../../features/activities/AgendaPage.jsx"));
const ActivityDetailPage = lazyRoute(() => import("../../features/activities/ActivityDetailPage.jsx"));
const MerchandisePage = lazyRoute(() => import("../../features/merchandise/MerchandisePage.jsx"));
const MerchandiseDetailPage = lazyRoute(() => import("../../features/merchandise/MerchandiseDetailPage.jsx"));

export function routeElements() {
  return (
    <>
      <Route element={<NotificationProvider><PublicLayout /></NotificationProvider>}>
        <Route index element={<HomePage />} />
        <Route path="/registro" element={<RegistrationPage />} />
        <Route path="/iniciar-sesion" element={<LoginPage />} />
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/admin/trazabilidad" element={<AdminAuditPage />} />
        <Route path="/admin/usuarios" element={<AdminUsersPage />} />
        <Route path="/admin/merchandising" element={<AdminMerchandisePage />} />
        <Route path="/admin/rutas" element={<AdminRoutesPage />} />
        <Route path="/admin/establecimientos" element={<AdminEstablishmentsPage />} />
        <Route path="/admin/membresias" element={<AdminMembershipRequestsPage />} />
        <Route path="/admin/creditos" element={<AdminCreditsPage />} />
        <Route path="/gestion" element={<ManagementEntryPage />} />
        <Route path="/gestion/establecimientos/:establecimientoId" element={<EstablishmentDashboardPage />} />
        <Route path="/gestion/establecimientos/:establecimientoId/creditos" element={<PromotionalCreditsPage />} />
        <Route path="/gestion/establecimientos/:establecimientoId/salidas" element={<ManagedRidesPage />} />
        <Route path="/gestion/establecimientos/:establecimientoId/reservas" element={<ManagedReservationsPage />} />
        <Route path="/gestion/establecimientos/:establecimientoId/eventos" element={<ManagedEventsPage />} />
        <Route path="/gestion/establecimientos/:establecimientoId/rutas" element={<ManagedRoutesPage />} />
        <Route path="/gestion/establecimientos/:establecimientoId/informacion" element={<OperationalInfoPage />} />
        <Route path="/aparcamiento" element={<ParkingAvailabilityPage />} />
        <Route path="/gestion/establecimientos/:establecimientoId/aparcamiento" element={<ParkingManagementPage />} />
        <Route path="/cuenta" element={<AccountPage />}>
          <Route index element={<AccountSummaryPage />} />
          <Route path="perfil" element={<ProfilePage />} />
          <Route path="creditos" element={<CreditsPage />} />
          <Route path="reservas" element={<ReservationsPage />} />
          <Route path="membresia" element={<MembershipPage />} />
        </Route>
        <Route path="/establecimientos" element={<EstablishmentsPage />} />
        <Route path="/establecimientos/:establecimientoId" element={<EstablishmentDetailPage />} />
        <Route path="/rutas" element={<RoutesPage />} />
        <Route path="/rutas/:rutaId" element={<RouteDetailPage />} />
        <Route path="/agenda" element={<AgendaPage />} />
        <Route path="/agenda/eventos/:eventoId" element={<ActivityDetailPage type="event" />} />
        <Route path="/agenda/salidas/:salidaId" element={<ActivityDetailPage type="ride" />} />
        <Route path="/merchandising" element={<MerchandisePage />}>
          <Route path=":productoId" element={<MerchandiseDetailPage />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </>
  );
}
