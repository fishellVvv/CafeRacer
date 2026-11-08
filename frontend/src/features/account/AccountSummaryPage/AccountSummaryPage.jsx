import { useOutletContext } from "react-router";
import styles from "./AccountSummaryPage.module.css";

export default function AccountSummaryPage() {
  const user = useOutletContext();
  return <section className={styles.welcome} aria-labelledby="account-welcome">
    <h2 id="account-welcome" className={styles.title}>Hola, {user.name}.</h2>
    <p>Has accedido a tu espacio personal.</p>
  </section>;
}
