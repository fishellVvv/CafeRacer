import { useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useParams } from "react-router";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import { formatPrice, getProduct } from "./merchandise.js";
import MerchandiseImage from "./MerchandiseImage/MerchandiseImage.jsx";
import ThumbnailCarousel from "./ThumbnailCarousel.jsx";
import dialog from "../../app/App/PublicLayout/InformationDialog/InformationDialog.module.css";
import actions from "../../styles/actionStates.module.css";
import styles from "./MerchandiseDetailPage.module.css";

function ProductContent({ product }) {
  const [selected, setSelected] = useState(product.primaryImageFileId);
  const images = [product.images.find(image => image.isPrimary), ...product.images.filter(image => !image.isPrimary)];
  return <article className={styles.product}>
    <div className={styles.photos}>
      <div className={styles.mainImage}><MerchandiseImage key={selected} productId={product.id} fileId={selected} alt={`Fotografía de ${product.name}`} variant="large" /></div>
      {images.length > 1 && <ThumbnailCarousel product={product} images={images} selected={selected} onSelect={setSelected} />}
    </div>
    <div className={styles.information}>
      <section><h2 className={styles.heading}>Descripción</h2><p className={styles.prose}>{product.description}</p></section>
      {(product.sizesDescription || product.coloursDescription || product.featuresDescription) && <section><h2 className={styles.heading}>Características</h2>
        <dl className={styles.facts}>
          {product.sizesDescription && <div><dt>Tallas</dt><dd>{product.sizesDescription}</dd></div>}
          {product.coloursDescription && <div><dt>Colores</dt><dd>{product.coloursDescription}</dd></div>}
          {product.featuresDescription && <div><dt>Detalles</dt><dd>{product.featuresDescription}</dd></div>}
        </dl></section>}
      <section><h2 className={styles.heading}>Disponibilidad</h2><p>Consulta disponibilidad en tu establecimiento CafeRacer</p></section>
      <p className={styles.price}>{formatPrice(product.priceEur)} <span className={styles.tax}>IVA incluido</span></p>
    </div>
  </article>;
}

export default function MerchandiseDetailPage() {
  const { productoId } = useParams(), location = useLocation(), navigate = useNavigate();
  const modal = useRef(null), titleId = useId();
  const { data, error, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["merchandise", "detail", productoId], queryFn: ({ signal }) => getProduct(productoId, { signal }),
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  const terminal = isError && (error.status === 400 || error.status === 404);
  const visible = terminal ? undefined : data;
  function close() { if (location.state?.fromCatalogue) navigate(-1); else navigate("/merchandising", { replace: true }); }
  useEffect(() => {
    const element = modal.current, opener = document.activeElement;
    element.showModal();
    return () => { if (element.open) element.close(); if (opener?.isConnected && typeof opener.focus === "function") opener.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={modal} className={`${dialog.dialog} ${styles.dialog}`} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); close(); }}>
    <title>{visible ? `${visible.name} · CafeRacer` : "Producto · CafeRacer"}</title>
    <div className={`${dialog.header} ${styles.header}`}><h1 id={titleId} className={dialog.title}>{visible?.name ?? "Producto"}</h1>
      <button type="button" className={`${dialog.close} ${actions.secondary} ${styles.close}`} aria-label="Cerrar" onClick={close}>
        <span className={styles.closeText}>Cerrar</span><svg className={styles.closeIcon} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button></div>
    <div className={dialog.content}>
      <p role="status">{isPending ? "Cargando producto…" : isFetching ? "Actualizando producto…" : ""}</p>
      <div aria-busy={isFetching}>
        {isError && <QueryFailure heading="h1" title={error.status === 404 ? "Producto no disponible" : error.status === 400 ? "Dirección de producto no válida" : "No se ha podido cargar el producto"}
          onRetry={terminal ? undefined : refetch} retrying={isFetching}>{terminal ? "Comprueba el enlace o vuelve al catálogo." : visible ? "No se ha podido actualizar. La información anterior puede haber cambiado." : "Inténtalo de nuevo para consultar el producto."}</QueryFailure>}
        {visible && <ProductContent key={visible.id} product={visible} />}
      </div>
    </div>
  </dialog>;
}
