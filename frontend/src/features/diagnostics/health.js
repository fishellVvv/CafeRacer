export async function getApiHealth({ signal }) {
  const response = await fetch("/api/v1/health", {
    headers: { Accept: "application/json" },
    signal,
  });

  if (!response.ok) throw new Error("Error HTTP");

  const data = await response.json();
  if (
    data === null ||
    typeof data !== "object" ||
    Array.isArray(data) ||
    typeof data.status !== "string" ||
    data.status.trim() === ""
  ) {
    throw new Error("Respuesta de la API no válida");
  }

  return data;
}
