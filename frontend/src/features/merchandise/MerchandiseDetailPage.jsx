import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import { categories, formatPrice, getProduct } from "./merchandise.js";
import MerchandiseImage from "./MerchandiseImage/MerchandiseImage.jsx";
import styles from "./merchandise.module.css";

export default function MerchandiseDetailPage() {
  const { productoId } = useParams();
  const { data, error, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["merchandise", "detail", productoId], queryFn: ({ signal }) => getProduct(productoId, { signal }),
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  const terminal = isError && (error.status === 400 || error.status === 404);
  const visible = terminal ? undefined : data;
  return <div className={styles.page}>
    <title>{visible ? `${visible.name} · CafeRacer` : "Producto · CafeRacer"}</title>
    <Link className={styles.link} to="/merchandising">← Volver a merchandising</Link>
    <p role="status">{isPending ? "Cargando producto…" : isFetching ? "Actualizando producto…" : ""}</p>
    <div aria-busy={isFetching}>
      {isError && <QueryFailure heading={visible ? "h2" : "h1"}
        title={error.status === 404 ? "Producto no disponible" : error.status === 400 ? "Dirección de producto no válida" : "No se ha podido cargar el producto"}
        onRetry={terminal ? undefined : refetch} retrying={isFetching}>
        {terminal ? "Comprueba el enlace o vuelve al catálogo." : visible
          ? "No se ha podido actualizar. La información anterior puede haber cambiado." : "Inténtalo de nuevo para consultar el producto."}
      </QueryFailure>}
      {visible && <article>
        <header className={styles.introduction}><p className={styles.eyebrow}>{categories[visible.category]}</p>
          <h1>{visible.name}</h1><p className={styles.price}>{formatPrice(visible.priceEur)} · IVA incluido</p></header>
        <ul className={styles.gallery} aria-label="Imágenes del producto">
          {visible.images.map((image, index) => <li key={`${visible.id}:${image.fileId}`}>
            <figure className={styles.figure}>
              <MerchandiseImage productId={visible.id} fileId={image.fileId}
                alt={image.isPrimary ? `Imagen principal de ${visible.name}` : `Imagen ${index + 1} de ${visible.name}`} />
              <figcaption>{image.isPrimary ? "Imagen principal" : `Imagen ${index + 1}`}</figcaption>
            </figure>
          </li>)}
        </ul>
        <section aria-labelledby="product-description"><h2 id="product-description">Descripción</h2>
          <p className={styles.description}>{visible.description}</p></section>
        {(visible.sizesDescription || visible.coloursDescription || visible.featuresDescription) &&
          <section aria-labelledby="product-features"><h2 id="product-features">Características</h2>
            <dl className={styles.facts}>
              {visible.sizesDescription && <div><dt>Tallas</dt><dd>{visible.sizesDescription}</dd></div>}
              {visible.coloursDescription && <div><dt>Colores</dt><dd>{visible.coloursDescription}</dd></div>}
              {visible.featuresDescription && <div><dt>Detalles</dt><dd>{visible.featuresDescription}</dd></div>}
            </dl>
          </section>}
        <section aria-labelledby="availability"><h2 id="availability">Disponibilidad</h2>
          <p>Consulta disponibilidad en tu establecimiento CafeRacer</p>
          <Link className={styles.link} to="/establecimientos">Ver establecimientos</Link>
        </section>
      </article>}
    </div>
  </div>;
}
