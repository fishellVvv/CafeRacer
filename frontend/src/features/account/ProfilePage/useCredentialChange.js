import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { getCsrf } from "../../auth/auth.js";
import { anonymousSession, replaceSession, sessionKey } from "../../auth/session.js";

// Shared only by the two credential procedures; passwords remain in their callers.
export function useCredentialChange({ userId, beginSessionTransition, cancelSessionTransition }) {
  const client = useQueryClient(), navigate = useNavigate();
  const [pending, setPending] = useState(false);
  const busy = useRef(false), request = useRef(null), operation = useRef(null);
  useEffect(() => () => {
    request.current?.abort();
    const current = operation.current;
    if (current?.submitted) void replaceSession(client, null, { expected: current.session });
  }, [client]);

  async function leave(notice, value, source) {
    operation.current.submitted = false;
    beginSessionTransition();
    if (await replaceSession(client, value, { expected: source })) {
      navigate("/iniciar-sesion", { replace: true, state: { notice } });
    } else cancelSessionTransition();
  }

  async function run(send, notices) {
    if (busy.current) return;
    busy.current = true; setPending(true);
    const controller = new AbortController(), source = client.getQueryData(sessionKey);
    request.current = controller; operation.current = { submitted: false, session: source };
    const current = () => !controller.signal.aborted && source?.authenticated && source.user.id === userId && client.getQueryData(sessionKey) === source;
    try {
      {
        const csrfToken = await getCsrf({ signal: controller.signal });
        if (!current()) return;
        operation.current.submitted = true;
        await send({ csrfToken, signal: controller.signal });
      }
      if (current()) await leave(notices.success, anonymousSession, source);
    } catch (error) {
      if (!current()) return;
      if (error.uncertain || (operation.current.submitted && error.name === "AbortError")) {
        await leave(notices.uncertain, null, source); return;
      }
      operation.current.submitted = false;
      if (error.status === 401) { await leave(notices.unauthenticated, anonymousSession, source); return; }
      return error;
    } finally {
      busy.current = false;
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return { pending, busy, run };
}
