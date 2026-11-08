import { useQuery, useQueryClient } from "@tanstack/react-query";
import { sessionOptions } from "./session.js";

export function useSession({ enabled = true } = {}) {
  const client = useQueryClient();
  const query = useQuery({ ...sessionOptions(client), enabled });
  const known = query.isSuccess && query.data != null;
  return { ...query, known, authenticated: known && query.data.authenticated };
}
