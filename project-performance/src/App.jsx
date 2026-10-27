import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import FormDailyOffice from "./pages/Office/FormDailyOffice";
import About from "./pages/about";
import Services from "./pages/Services";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import DashboardSPV from "./pages/SPV/dashboard_spv";
import RoleRoute from "./components/RoleRoute";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* halaman publik */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/about" element={<About />} />
        <Route path="/services" element={<Services />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />

        {/* halaman yang harus login */}
        <Route
          path="/formDailyOffice"
          element={
            <RoleRoute allow={["admin"]}>
              <FormDailyOffice />
            </RoleRoute>
          }
        />
        {/* <Route
          path="/formDailyTeknisi"
          element={
            <RoleRoute allow={["teknisi"]}>
              <FormDailyTeknisi />
            </RoleRoute>
          }
        /> */}
        <Route
          path="/DashboardSPV"
          element={
            <RoleRoute allow={["supervisor"]}>
              <DashboardSPV />
            </RoleRoute>  
          }
        />

        {/* URL yang tidak dikenal → kembali ke landing page */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
