import { Route, Routes } from "react-router";
import NotFoundPage from "./app/NotFoundPage.jsx";
import HomePage from "./features/home/HomePage.jsx";
import PublicLayout from "./components/layout/PublicLayout.jsx";
import EstablishmentsPage from "./features/establishments/EstablishmentsPage.jsx";

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route element={<PublicLayout />}>
        <Route path="/establecimientos" element={<EstablishmentsPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
