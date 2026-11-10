import AdminPage from "../AdminPage/AdminPage.jsx";
import AccountsPanel from "./AccountsPanel/AccountsPanel.jsx";

export default function AdminCreditsPage() {
  return <AdminPage title="Ajustes administrativos de créditos">
    {(actor, onAccessError) => <AccountsPanel key={actor.id} actor={actor} onAccessError={onAccessError} />}
  </AdminPage>;
}
