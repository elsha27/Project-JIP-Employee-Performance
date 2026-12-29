import { useEffect, useState } from "react";
import { verifyDailyLocation } from "../lib/dailyLocation";

function DailyLocationRoute({ children }) {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");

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
  }, [attempt]);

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
            onClick={() => setAttempt((current) => current + 1)}
          >
            Coba lagi
          </button>
        </div>
      </main>
    );
  }

  return children;
}

export default DailyLocationRoute;
