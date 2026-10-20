import { BrowserRouter, Routes, Route } from "react-router-dom";

import LandingPage from "./pages/LandingPage";
import FormDailyOffice from "./pages/Office/FormDailyOffice";
import About from "./pages/about";
import Services from "./pages/Services";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import DashboardSPV from "./pages/SPV/dashboard_spv";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/form-daily-office" element={<FormDailyOffice />} />
        <Route path="/about" element={<About />} />
        <Route path="/services" element={<Services />} />
        <Route path="/Contact" element={<Contact />} />
        <Route path="/Login" element={<Login />} />
        <Route path="/DashboardSPV" element={<DashboardSPV />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
