import { useEffect, useRef, useState } from "react";
import { NavLink } from "react-router";
import styles from "./account/AccountPage/AccountPage.module.css";

export default function WorkspaceNavigation({ sections, currentSection, label, controlsId, ariaLabel, children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const navigation = useRef(null), menuButton = useRef(null);
  useEffect(() => {
    if (!menuOpen) return;
    const outside = event => { if (!navigation.current?.contains(event.target)) setMenuOpen(false); };
    const keydown = event => {
      if (event.key === "Escape" && !event.defaultPrevented && !event.target.closest?.("dialog")) {
        event.preventDefault(); setMenuOpen(false); menuButton.current?.focus();
      }
    };
    const resize = () => { if (window.innerWidth >= 768) setMenuOpen(false); };
    const back = () => setMenuOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keydown);
    window.addEventListener("resize", resize);
    window.addEventListener("popstate", back);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keydown);
      window.removeEventListener("resize", resize);
      window.removeEventListener("popstate", back);
    };
  }, [menuOpen]);

  return <nav ref={navigation} className={styles.navigation} aria-label={ariaLabel ?? `Navegación de ${label}`}>
        {children}
        <button ref={menuButton} type="button" className={styles.mobileToggle} aria-expanded={menuOpen}
          aria-controls={controlsId} aria-label={`Sección de ${label}: ${currentSection.title}`}
          onClick={() => setMenuOpen(value => !value)}>
          <span>{currentSection.title}</span><span className={styles.chevron} aria-hidden="true" />
        </button>
        <div id={controlsId} className={`${styles.navigationLinks} ${menuOpen ? styles.open : ""}`}>
          {sections.map(({ path, title, end }) => <NavLink key={path} end={end} to={path} className={styles.navLink}
            onClick={() => { if (menuOpen) { setMenuOpen(false); menuButton.current?.focus({ preventScroll: true }); } }}>{title}</NavLink>)}
        </div>
      </nav>;
}
