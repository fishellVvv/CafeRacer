import { useEffect, useState } from "react";

function App() {
  const [status, setStatus] = useState("Conectando...");

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/v1/health", {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error("Error HTTP");
        return response.json();
      })
      .then((data) => {
        if (
          data === null ||
          typeof data !== "object" ||
          Array.isArray(data) ||
          typeof data.status !== "string" ||
          data.status.trim() === ""
        ) {
          throw new Error("Respuesta de la API no válida");
        }

        setStatus(data.status);
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          setStatus("Error de conexión");
        }
      });

    return () => controller.abort();
  }, []);

  return (
    <main>
      <h1>CafeRacer</h1>
      <p>Estado de la API: {status}</p>
    </main>
  );
}

export default App;
