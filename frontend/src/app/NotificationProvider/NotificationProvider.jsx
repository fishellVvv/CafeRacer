import { useCallback, useRef, useState } from "react";
import NotificationToast from "./NotificationToast/NotificationToast.jsx";
import { NotificationContext } from "./useNotification.js";

export default function NotificationProvider({ children }) {
  const [notification, setNotification] = useState(null);
  const nextId = useRef(0);

  const notify = useCallback(({ message, type = "info" }) => {
    const next = { id: ++nextId.current, message, type };
    setNotification(current => current?.type === "error" && type !== "error" ? current : next);
  }, []);
  const dismiss = useCallback(id => {
    setNotification(current => current?.id === id ? null : current);
  }, []);

  return <NotificationContext.Provider value={notify}>
    {children}
    <NotificationToast notification={notification} onDismiss={dismiss} />
  </NotificationContext.Provider>;
}
