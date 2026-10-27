import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

function RoleRoute({ allow, children }) {
  const [state, setState] = useState("loading");
  const allowKey = allow.join(",");

  useEffect(() => {
    let active = true;
    const allowed = allowKey.split(",");

    const check = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        if (active) setState("denied");
        return;
      }

      const { data } = await supabase
        .from("employees")
        .select("employee_position")
        .eq("user_id", session.user.id)
        .maybeSingle();

      const pos = (data?.employee_position || "").trim().toLowerCase();
      if (active) setState(allowed.includes(pos) ? "ok" : "denied");
    };

    check();

    // kalau logout dari tab lain, langsung keluar dari halaman ini
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT" && active) setState("denied");
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [allowKey]);

  if (state === "loading") return <p>Loading...</p>;
  if (state === "denied") return <Navigate to="/login" replace />;

  return children;
}

export default RoleRoute;