import AdminPage from "../AdminPage/AdminPage.jsx";
import MembershipRequestsPanel from "./MembershipRequestsPanel/MembershipRequestsPanel.jsx";

export default function AdminMembershipRequestsPage() {
  return <AdminPage title="Solicitudes de membresía">
    {(actor, onAccessError) => <MembershipRequestsPanel key={actor.id} actor={actor} onAccessError={onAccessError} />}
  </AdminPage>;
}
