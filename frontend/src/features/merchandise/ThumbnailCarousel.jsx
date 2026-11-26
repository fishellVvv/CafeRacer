import { useLayoutEffect, useRef, useState } from "react";
import useHorizontalSwipe from "../../components/PhotoCarousel/useHorizontalSwipe.js";
import carousel from "../../components/PhotoCarousel/PhotoCarousel.module.css";
import MerchandiseImage from "./MerchandiseImage/MerchandiseImage.jsx";
import styles from "./MerchandiseDetailPage.module.css";

export default function ThumbnailCarousel({ product, images, selected, onSelect }) {
  const viewport = useRef(null), track = useRef(null), region = useRef(null), previous = useRef(null), next = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  function update() {
    const element = viewport.current;
    if (!element) return;
    const start = element.scrollLeft <= 1, end = element.scrollLeft + element.clientWidth >= element.scrollWidth - 1;
    if ((start && document.activeElement === previous.current) || (end && document.activeElement === next.current)) region.current?.focus({ preventScroll: true });
    setEdges(current => current.start === start && current.end === end ? current : { start, end });
  }
  useLayoutEffect(() => {
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    if (observer) { observer.observe(viewport.current); observer.observe(track.current); }
    update();
    return () => observer?.disconnect();
  }, [images.length]);
  function move(direction) { viewport.current?.scrollBy({ left: direction * viewport.current.clientWidth, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
  const swipe = useHorizontalSwipe(move);
  return <section ref={region} className={styles.carousel} aria-label={`Imágenes de ${product.name}`} aria-roledescription="carrusel" tabIndex={0}
    onKeyDown={event => { if (event.target === region.current && ["ArrowLeft", "ArrowRight"].includes(event.key)) { event.preventDefault(); move(event.key === "ArrowLeft" ? -1 : 1); } }}>
    <div ref={viewport} className={styles.thumbnailViewport} onScroll={update} {...swipe}>
      <ul ref={track} className={styles.thumbnails} aria-label="Imágenes del producto" onLoadCapture={update}>
        {images.map((image, index) => <li key={image.fileId}><button type="button" className={styles.thumbnail} aria-pressed={selected === image.fileId}
          aria-label={`${image.isPrimary ? "Imagen principal" : `Imagen ${index + 1}`} de ${product.name}`} onClick={() => onSelect(image.fileId)}>
          <MerchandiseImage productId={product.id} fileId={image.fileId} alt="" variant="thumbnail" />
        </button></li>)}
      </ul>
    </div>
    {!edges.start && <button ref={previous} type="button" className={`${carousel.control} ${carousel.previous}`} aria-label="Ver fotografía anterior" onClick={() => move(-1)} />}
    {!edges.end && <button ref={next} type="button" className={`${carousel.control} ${carousel.next}`} aria-label="Ver fotografía siguiente" onClick={() => move(1)} />}
  </section>;
}
