import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import QueryFailure from "../establishments/QueryFailure/QueryFailure.jsx";
import { categories, formatPrice, getMerchandise } from "./merchandise.js";
import MerchandiseImage from "./MerchandiseImage/MerchandiseImage.jsx";
import styles from "./merchandise.module.css";

export default function MerchandisePage() {
  const [search, setSearch] = useState(""), [category, setCategory] = useState("");
  const [filters, setFilters] = useState({ search: "", category: "" });
  const { data, isPending, isError, isFetching, refetch } = useQuery({
    queryKey: ["merchandise", "list", filters.search, filters.category],
    queryFn: ({ signal }) => getMerchandise(filters.search, filters.category, { signal }),
    staleTime: 60_000, retry: false, refetchOnWindowFocus: false,
  });
  function submit(event) {
    event.preventDefault();
    setFilters({ search: search.trim(), category });
  }
  function clear() {
    setSearch(""); setCategory(""); setFilters({ search: "", category: "" });
  }
  return <div className={styles.page}>
    <title>Merchandising · CafeRacer</title>
    <header className={styles.introduction}><p className={styles.eyebrow}>CafeRacer · Merchandising</p>
      <h1>Merchandising</h1><p>Descubre los artículos de la franquicia.</p></header>
    <section aria-labelledby="merchandise-heading">
      <h2 id="merchandise-heading">Catálogo</h2>
      <form className={styles.filters} onSubmit={submit} aria-label="Buscar productos">
        <label>Buscar por nombre<input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label>Categoría<select value={category} onChange={event => setCategory(event.target.value)}>
          <option value="">Todas</option>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <button type="submit">Buscar</button>
        <button type="button" onClick={clear}>Limpiar filtros</button>
      </form>
      <p role="status">{isPending ? "Cargando productos…" : isFetching ? "Actualizando productos…" : ""}</p>
      <div aria-busy={isFetching}>
        {isError && <QueryFailure heading="h3" title="No se ha podido cargar el catálogo" onRetry={refetch} retrying={isFetching}>
          Inténtalo de nuevo para consultar los productos.</QueryFailure>}
        {!isError && data?.items.length === 0 && <p>{filters.search || filters.category
          ? "No hay productos que coincidan con los filtros." : "Todavía no hay productos publicados."}</p>}
        {!isError && data?.items.length > 0 && <ul className={styles.list} aria-label="Productos">
          {data.items.map(product => <li key={product.id} className={styles.card}><article>
            <MerchandiseImage key={product.primaryImageFileId} productId={product.id} fileId={product.primaryImageFileId}
              alt={`Imagen principal de ${product.name}`} variant="thumbnail" />
            <h3>{product.name}</h3><p>{categories[product.category]}</p><p>{formatPrice(product.priceEur)}</p>
            <Link className={styles.link} to={`/merchandising/${product.id}`} aria-label={`Ver producto: ${product.name}`}>Ver producto →</Link>
          </article></li>)}
        </ul>}
      </div>
    </section>
  </div>;
}
