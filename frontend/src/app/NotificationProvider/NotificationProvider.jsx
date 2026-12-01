import { useCallback, useEffect, useRef, useState } from "react";
import NotificationToast from "./NotificationToast/NotificationToast.jsx";
import { NotificationContext } from "./useNotification.js";

export default function NotificationProvider({ children }) {
  const [notification, setNotification] = useState(null);
  const [dialog, setDialog] = useState(null);
  const nextId = useRef(0);

  const notify = useCallback(({ message, type = "info" }) => {
    const next = { id: ++nextId.current, message, type };
    setDialog([...document.querySelectorAll("dialog[open]")].at(-1) ?? null);
    setNotification(current => current?.type === "error" && type !== "error" ? current : next);
  }, []);
  const dismiss = useCallback(id => {
    setNotification(current => current?.id === id ? null : current);
  }, []);
  useEffect(() => {
    const observer = new MutationObserver(() => setDialog([...document.querySelectorAll("dialog[open]")].at(-1) ?? null));
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
    return () => observer.disconnect();
  }, []);

  return <NotificationContext.Provider value={notify}>
    {children}
    <NotificationToast notification={notification} onDismiss={dismiss} container={dialog} />
  </NotificationContext.Provider>;
}
