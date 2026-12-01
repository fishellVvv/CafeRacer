import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import { Routes, useLocation, useNavigate, useNavigationType } from "react-router";
import { routeElements } from "./routeElements.jsx";
import { AuthBackground } from "./authBackground.js";
import PageLoading from "./PageLoading/PageLoading.jsx";
import NotificationProvider from "../NotificationProvider/NotificationProvider.jsx";

const LoginPage = lazy(() => import("../../features/auth/LoginPage/LoginPage.jsx"));
const RegistrationPage = lazy(() => import("../../features/auth/RegistrationPage/RegistrationPage.jsx"));
const publicPath = /^(?:\/|\/establecimientos(?:\/[^/]+)?|\/rutas(?:\/[^/]+)?|\/agenda(?:\/(?:eventos|salidas)\/[^/]+)?|\/merchandising(?:\/[^/]+)?)\/?$/i;
const home = { pathname: "/", search: "", hash: "", state: null, key: "default" };

export default function App() { return <NotificationProvider><AppContent /></NotificationProvider>; }

function AppContent() {
  const location = useLocation(), navigate = useNavigate();
  const [background, setBackground] = useState(home);
  const navigationType = useNavigationType(), previous = useRef(null), returnByBack = useRef(false), opener = useRef(null);
  const isLogin = /^\/iniciar-sesion\/?$/i.test(location.pathname);
  const isRegistration = /^\/registro\/?$/i.test(location.pathname);
  const auth = isLogin || isRegistration;
  if (publicPath.test(location.pathname) && (background.key !== location.key || background.pathname !== location.pathname || background.search !== location.search || background.hash !== location.hash)) setBackground(location);
  useLayoutEffect(() => {
    const fromPublic = previous.current !== null && publicPath.test(previous.current);
    const fromAuth = previous.current !== null && /^\/(?:registro|iniciar-sesion)\/?$/i.test(previous.current);
    if (fromAuth && publicPath.test(location.pathname)) {
      const target = opener.current?.isConnected && opener.current.getClientRects().length ? opener.current : document.getElementById("contenido");
      target?.focus({ preventScroll: true });
      opener.current = null;
    }
    if (!auth) returnByBack.current = !publicPath.test(location.pathname) && fromPublic && navigationType === "PUSH";
    else if (fromPublic) returnByBack.current = navigationType === "PUSH";
    previous.current = location.pathname;
  }, [location, auth, navigationType]);
  function close() {
    const target = background;
    if (returnByBack.current) navigate(-1);
    else navigate(target.pathname + target.search + target.hash, { replace: true, state: target.state });
  }
  function switchPage(type) {
    navigate({ pathname: type === "login" ? "/iniciar-sesion" : "/registro", search: location.search }, { replace: true, state: location.state });
  }
  return <>
    <div inert={auth ? true : undefined} aria-hidden={auth ? "true" : undefined}
      onClickCapture={event => { if (publicPath.test(location.pathname)) opener.current = event.target.closest("a, button"); }}>
      <AuthBackground.Provider value={auth}><Routes location={auth ? background : location}>{routeElements({ notifications: false })}</Routes></AuthBackground.Provider>
    </div>
    {auth && <Suspense fallback={<PageLoading overBackground />}>{isLogin
      ? <LoginPage modal onClose={close} onSwitch={switchPage} returnSearch={location.search} />
      : <RegistrationPage modal onClose={close} onSwitch={switchPage} />}</Suspense>}
  </>;
}
