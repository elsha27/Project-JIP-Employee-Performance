import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import FormDailyOffice from "./pages/Office/FormDailyOffice";
import FormDailyReport from "./pages/Field/FormDailyReport";
import About from "./pages/about";
import Services from "./pages/Services";
import Contact from "./pages/Contact";
import Login from "./pages/Login";
import DashboardSPV from "./pages/SPV/dashboard_spv";
import ReviewerPage from "./pages/ReviewerPage";
import PositionRoute from "./components/PositionRoute";
import DaftarDaily from "./pages/DaftarDaily";
import FieldDailyReportImport from "./pages/Field/FieldDailyReportImport";
import DailyLocationRoute from "./components/DailyLocationRoute";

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
          path="/DaftarDaily"
          element={
            <PositionRoute allowPositions={["ADMIN", "PMCOW", "DRAFTER"]}>
              <DailyLocationRoute>
                <DaftarDaily />
              </DailyLocationRoute>
            </PositionRoute>
          }
        />
        <Route
          path="/formDailyOffice"
          element={
            <PositionRoute allowPositions={["ADMIN", "DRAFTER"]}>
              <DailyLocationRoute>
                <FormDailyOffice />
              </DailyLocationRoute>
            </PositionRoute>
          }
        />
        <Route
          path="/formDailyTeknisi"
          element={
            <PositionRoute allowPositions={["PMCOW"]}>
              <DailyLocationRoute>
                <FormDailyReport />
              </DailyLocationRoute>
            </PositionRoute>
          }
        />
        <Route
          path="/DashboardSPV"
          element={
            <PositionRoute allowPositions={["SUPERVISOR"]}>
              <DashboardSPV />
            </PositionRoute>
          }
        />
        <Route
          path="/Reviewer"
          element={
            <PositionRoute allowPositions={["REVIEWER"]}>
              <ReviewerPage />
            </PositionRoute>
          }
        />
        <Route
          path="/importDailyReport"
          element={<FieldDailyReportImport />}
        />
        {/* URL yang tidak dikenal → kembali ke landing page */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;