import AdminPage from "../AdminPage/AdminPage.jsx";
import UsersPanel from "./UsersPanel/UsersPanel.jsx";

export default function AdminUsersPage() {
  return <AdminPage title="Administración de usuarios">
    {(actor, onAccessError) => <UsersPanel key={actor.id} actor={actor} onAccessError={onAccessError} />}
  </AdminPage>;
}
