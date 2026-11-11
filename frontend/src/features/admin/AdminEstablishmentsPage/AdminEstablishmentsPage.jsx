import AdminPage from "../AdminPage/AdminPage.jsx";
import EstablishmentsPanel from "./EstablishmentsPanel.jsx";

export default function AdminEstablishmentsPage() {
  return <AdminPage title="Administración de establecimientos">
    {(actor, onAccessError) => <EstablishmentsPanel key={actor.id} actor={actor} onAccessError={onAccessError} />}
  </AdminPage>;
}
