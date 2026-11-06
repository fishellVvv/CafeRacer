import { Link } from "react-router";

export default function NotFoundPage() {
  return (
    <main>
      <title>Página no encontrada · CafeRacer</title>
      <h1>Página no encontrada</h1>
      <p>No existe una página para esta dirección.</p>
      <Link to="/">Volver al inicio</Link>
    </main>
  );
}
