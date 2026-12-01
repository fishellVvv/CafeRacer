import RouteItinerary from "../../routes/RouteItinerary.jsx";
import styles from "./RideRouteItinerary.module.css";

export default function RideRouteItinerary({ route }) {
  return <section aria-label={`Ruta: ${route.name}`}>
    <h3 className={styles.heading}>Ruta: {route.name}</h3>
    <RouteItinerary points={route.points} pointClassName={styles.point} />
  </section>;
}
