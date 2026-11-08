import styles from "./EstablishmentServices.module.css";

export default function EstablishmentServices({ services }) {
  if (services.length === 0) return <p>No hay servicios informados para este establecimiento.</p>;
  return (
    <ul className={styles.list} aria-label="Servicios del establecimiento">
      {services.map(service => (
        <li className={styles.card} key={service.id}>
          {service.name !== null && <p className={styles.type}>{service.type.name}</p>}
          <h3 className={styles.title}>{service.name ?? service.type.name}</h3>
          {service.description !== null && <p className={styles.description}>{service.description}</p>}
          <p className={service.available ? styles.available : styles.unavailable}>
            {service.available ? "Disponible" : "No disponible"}
          </p>
        </li>
      ))}
    </ul>
  );
}
