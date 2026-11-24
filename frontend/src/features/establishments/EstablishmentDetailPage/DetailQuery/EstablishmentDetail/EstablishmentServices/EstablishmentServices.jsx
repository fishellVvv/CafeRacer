import styles from "./EstablishmentServices.module.css";

export default function EstablishmentServices({ services }) {
  const availableServices = services.filter(service => service.available);
  if (availableServices.length === 0) return <p>No hay servicios disponibles para este establecimiento.</p>;
  return (
    <ul className={styles.list} role="list" aria-label="Servicios del establecimiento">
      {availableServices.map(service => (
        <li className={styles.card} key={service.id}>
          {service.name !== null && <p className={styles.type}>{service.type.name}</p>}
          <h3 className={styles.title}>{service.name ?? service.type.name}</h3>
          {service.description !== null && <p className={styles.description}>{service.description}</p>}
        </li>
      ))}
    </ul>
  );
}
