import { useOutletContext } from "react-router";

export default function AdminPage({ children }) {
  const { actor, accessError } = useOutletContext();
  return children(actor, accessError);
}
