import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Link, Outlet } from "react-router";
import PhotoHero from "../../components/PhotoHero/PhotoHero.jsx";
import SingleSelect from "../../components/SingleSelect/SingleSelect.jsx";
import SearchField from "../../components/SearchField/SearchField.jsx";
import layout from "../establishments/EstablishmentsPage/EstablishmentsPage.module.css";
import card from "../establishments/EstablishmentsPage/EstablishmentCardLayout.module.css";
import heading from "../../styles/sectionHeading.module.css";
import agenda from "../activities/AgendaPage.module.css";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import { categories, formatPrice, getMerchandise } from "./merchandise.js";
import MerchandiseImage from "./MerchandiseImage/MerchandiseImage.jsx";
import styles from "./MerchandisePage.module.css";

export default function MerchandisePage() {
  const [search, setSearch] = useState(""), [category, setCategory] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [compactCategories, setCompactCategories] = useState(false);
  const controls = useRef(null), categoryFilters = useRef(null);
  useLayoutEffect(() => {
    const container = controls.current, filters = categoryFilters.current;
    const update = () => setCompactCategories(container.clientWidth < filters.scrollWidth);
    update();
    if (typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(container); observer.observe(filters);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);
  const waitingForSearch = search.trim() !== debouncedSearch;
  const { data, isPending, isError, isFetching, isPlaceholderData, refetch } = useQuery({
    queryKey: ["merchandise", "list", debouncedSearch, category],
    queryFn: ({ signal }) => getMerchandise(debouncedSearch, category, { signal }),
    placeholderData: keepPreviousData,
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  return <>
    <title>Merchandising · CafeRacer</title>
    <PhotoHero image={{ small: "/images/merchandise/hero-1600.webp", medium: "/images/merchandise/hero-2560.webp", large: "/images/merchandise/hero-3840.webp", position: "center" }}
      titleId="merchandise-title" title="Merchandising CafeRacer" introduction="Lleva contigo nuestra pasión por las motos." />
    <section className={`${layout.container} ${layout.results}`} aria-labelledby="merchandise-heading">
      <div className={heading.sectionHeader}><p className={heading.linedEyebrow}>Estilo CafeRacer</p>
        <h2 className={heading.sectionTitle} id="merchandise-heading">Nuestro catálogo</h2></div>
      <div className={styles.controls} ref={controls}>
        <div ref={categoryFilters} className={`${agenda.filters} ${styles.categoryFilters} ${compactCategories ? styles.hiddenCategories : ""}`}
          role="group" aria-label="Categoría" aria-hidden={compactCategories || undefined} inert={compactCategories || undefined}>
          {[["", "Todos"], ...Object.entries(categories)].map(([value, label]) => <button key={value} type="button" className={agenda.filter}
            aria-pressed={category === value} onClick={() => setCategory(value)}>{label}</button>)}
        </div>
        {compactCategories && <SingleSelect className={styles.categorySelect} label="Categoría" value={category}
          options={[["", "Todos"], ...Object.entries(categories)].map(([value, label]) => ({ value, label }))}
          onChange={setCategory} />}
        <div className={styles.search}>
          <SearchField label="Buscar por nombre" value={search} onChange={setSearch} />
        </div>
      </div>
      <p className={data?.items.length ? layout.announcement : styles.status} role="status">{isPending ? "Cargando productos…" : isFetching || waitingForSearch ? "Actualizando productos…" : ""}</p>
      <div aria-busy={isFetching || waitingForSearch}>
        {isError && <QueryFailure heading="h3" title="No se ha podido cargar el catálogo" onRetry={refetch} retrying={isFetching}>
          Inténtalo de nuevo para consultar los productos.</QueryFailure>}
        {!isError && !isPlaceholderData && !waitingForSearch && data?.items.length === 0 && <p>{debouncedSearch || category
          ? "No hay productos que coincidan con los filtros." : "Todavía no hay productos publicados."}</p>}
        {!isError && data?.items.length > 0 && <ul className={styles.list} aria-label="Productos">
          {data.items.map(product => <li key={product.id}><Link className={`${card.card} ${styles.card}`} to={`/merchandising/${product.id}`} state={{ fromCatalogue: true }} aria-label={`Ver producto: ${product.name}`}>
            <div className={styles.media}><MerchandiseImage key={product.primaryImageFileId} productId={product.id} fileId={product.primaryImageFileId}
              alt={`Imagen principal de ${product.name}`} variant="thumbnail" /></div>
            <article className={styles.information}><p className={heading.linedEyebrow}>{categories[product.category]}</p>
              <h3 className={styles.title}>{product.name}</h3><p className={styles.price}>{formatPrice(product.priceEur)}</p></article>
          </Link></li>)}
        </ul>}
      </div>
    </section>
    <Suspense fallback={<p role="status">Cargando producto…</p>}><Outlet /></Suspense>
  </>;
}
