import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

const normalizePosition = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z]/g, "");

function PositionRoute({ allowPositions, children }) {
  const [state, setState] = useState("loading");

  useEffect(() => {
    let active = true;
    const allowed = Array.isArray(allowPositions) ? allowPositions.map(normalizePosition) : [];

    const check = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        if (active) setState("denied");
        return;
      }

      const { data: employee } = await supabase
        .from("employees")
        .select("employee_position, is_active")
        .eq("user_id", session.user.id)
        .maybeSingle();

      const position = normalizePosition(employee?.employee_position);
      const isActive = employee?.is_active !== false;
      if (active) setState(isActive && allowed.includes(position) ? "ok" : "denied");
    };

    check();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" && active) setState("denied");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [allowPositions]);

  if (state === "loading") return <p>Loading...</p>;
  if (state === "denied") return <Navigate to="/login" replace />;

  return children;
}

export default PositionRoute;