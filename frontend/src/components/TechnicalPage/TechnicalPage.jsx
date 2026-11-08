import { Link } from "react-router";
import styles from "./TechnicalPage.module.css";

export default function TechnicalPage({ title, heading, children, to, linkText }) {
  return (
    <main className={styles.page}>
      <title>{title}</title>
      <div className={styles.panel}>
        <h1 className={styles.heading}>{heading}</h1>
        {children}
        <Link className={styles.actionLink} to={to}>{linkText}</Link>
      </div>
    </main>
  );
}
