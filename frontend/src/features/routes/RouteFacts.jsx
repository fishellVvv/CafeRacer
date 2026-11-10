import styles from "./routes.module.css";

const difficulties = { easy: "Fácil", medium: "Media", difficult: "Difícil" };
const types = { circular: "Circular", linear: "Lineal" };
const number = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 });

export default function RouteFacts({ route }) {
  return <dl className={styles.facts}>
    {route.geographicArea !== null && <div><dt>Zona</dt><dd>{route.geographicArea}</dd></div>}
    <div><dt>Dificultad</dt><dd>{difficulties[route.difficulty]}</dd></div>
    <div><dt>Recorrido</dt><dd>{types[route.routeType]}</dd></div>
    {route.approximateDistanceKm !== null && <div><dt>Distancia aproximada</dt><dd>{number.format(route.approximateDistanceKm)} km</dd></div>}
    {route.estimatedDurationMinutes !== null && <div><dt>Duración estimada</dt><dd>{number.format(route.estimatedDurationMinutes)} min</dd></div>}
    {route.offroadPercentage !== null && <div><dt>Offroad aproximado</dt><dd>{number.format(route.offroadPercentage)} %</dd></div>}
    <div><dt>Archivo GPX</dt><dd>{route.hasGpx ? "Disponible" : "No disponible"}</dd></div>
  </dl>;
}
