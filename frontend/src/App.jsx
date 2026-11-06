import { Route, Routes } from "react-router";
import NotFoundPage from "./app/NotFoundPage.jsx";
import HomePage from "./features/home/HomePage.jsx";

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

export default App;
