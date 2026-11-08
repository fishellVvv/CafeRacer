import { useQuery, useQueryClient } from "@tanstack/react-query";
import { sessionOptions } from "./session.js";

export function useSession() {
  const client = useQueryClient();
  const query = useQuery(sessionOptions(client));
  const known = query.isSuccess && query.data != null;
  return { ...query, known, authenticated: known && query.data.authenticated };
}
