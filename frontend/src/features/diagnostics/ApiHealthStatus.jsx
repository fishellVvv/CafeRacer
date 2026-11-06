import { useQuery } from "@tanstack/react-query";
import { getApiHealth } from "./health.js";

export default function ApiHealthStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: ["diagnostics", "health"],
    queryFn: getApiHealth,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const status = isPending
    ? "Conectando..."
    : isError
      ? "Error de conexión"
      : data.status;

  return <p role="status">Estado de la API: {status}</p>;
}
