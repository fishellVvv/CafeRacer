import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { sessionKey } from "../auth/session.js";

export function useParkingAccess(error, onAccessError) {
  const client = useQueryClient(), source = client.getQueryData(sessionKey);
  useEffect(() => {
    if ([401, 403].includes(error?.status)) void onAccessError(error.status, source);
  }, [error, onAccessError, source]);
  return [401, 403].includes(error?.status);
}
