import HomeHero from "./HomeHero/HomeHero.jsx";
import ExploreSection from "./ExploreSection/ExploreSection.jsx";
import UpcomingActivities from "./UpcomingActivities/UpcomingActivities.jsx";
import MerchandisingSection from "./MerchandisingSection/MerchandisingSection.jsx";
import ParkingSection from "./ParkingSection/ParkingSection.jsx";
import styles from "./HomePage.module.css";

export default function HomePage() {
  return (
    <div className={styles.home}>
      <title>Inicio · CafeRacer</title>
      <HomeHero />
      <ExploreSection />
      <UpcomingActivities />
      <MerchandisingSection />
      <ParkingSection />
    </div>
  );
}
