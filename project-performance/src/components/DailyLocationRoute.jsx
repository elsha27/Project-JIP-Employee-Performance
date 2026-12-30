import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { verifyDailyLocation } from "../lib/dailyLocation";
import { supabase } from "../lib/supabase";

function DailyLocationRoute({ children }) {
  const navigate = useNavigate();
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      setMessage(`Gagal keluar: ${error.message}`);
      return;
    }

    navigate("/login", { replace: true });
  };

  useEffect(() => {
    let active = true;

    const checkLocation = async () => {
      setStatus("loading");
      setMessage("");

      try {
        await verifyDailyLocation();
        if (active) setStatus("allowed");
      } catch (error) {
        if (active) {
          setMessage(error.message || "Lokasi gagal diperiksa.");
          setStatus("blocked");
        }
      }
    };

    checkLocation();

    return () => {
      active = false;
    };
  }, []);

  if (status === "loading") {
    return <p role="status">Memeriksa lokasi perangkat...</p>;
  }

  if (status === "blocked") {
    return (
      <main className="container py-5">
        <div className="alert alert-warning" role="alert">
          <h1 className="h5">Daily tidak dapat dibuka</h1>
          <p>{message}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleLogout}
          >
            Log out
          </button>
        </div>
      </main>
    );
  }

  return children;
}

export default DailyLocationRoute;
