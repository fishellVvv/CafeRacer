import useThumbnailNavigation from "../../components/PhotoCarousel/useThumbnailNavigation.js";
import useHorizontalSwipe from "../../components/PhotoCarousel/useHorizontalSwipe.js";
import carousel from "../../components/PhotoCarousel/PhotoCarousel.module.css";
import MerchandiseImage from "./MerchandiseImage/MerchandiseImage.jsx";
import styles from "./MerchandiseDetailPage.module.css";

export default function ThumbnailCarousel({ product, images, selected, onSelect }) {
  const { viewport, track, region, previous, next, edges, update, move, onKeyDown } = useThumbnailNavigation(images.length);
  const swipe = useHorizontalSwipe(move);
  return <section ref={region} className={styles.carousel} aria-label={`Imágenes de ${product.name}`} aria-roledescription="carrusel" tabIndex={0}
    onKeyDown={onKeyDown}>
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
