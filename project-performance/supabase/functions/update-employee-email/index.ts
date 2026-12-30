import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const jsonResponse = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse(405, { error: "Metode tidak diizinkan." });
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return jsonResponse(401, { error: "Sesi login tidak valid." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    console.error("Konfigurasi Supabase Edge Function belum lengkap.");
    return jsonResponse(500, { error: "Konfigurasi layanan pembaruan email belum lengkap." });
  }

  const accessToken = authorization.slice("Bearer ".length);
  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: authData, error: authError } = await authClient.auth.getUser(accessToken);
  if (authError || !authData.user) {
    return jsonResponse(401, { error: "Sesi login tidak valid. Silakan login ulang." });
  }

  const { data: supervisor, error: supervisorError } = await adminClient
    .from("employees")
    .select("employee_position, is_active")
    .eq("user_id", authData.user.id)
    .maybeSingle();

  if (supervisorError) {
    console.error("Gagal memeriksa hak supervisor:", supervisorError.message);
    return jsonResponse(500, { error: "Gagal memeriksa hak akses supervisor." });
  }
  if (
    !supervisor ||
    String(supervisor.employee_position ?? "").toUpperCase() !== "SUPERVISOR" ||
    supervisor.is_active === false
  ) {
    return jsonResponse(403, { error: "Hanya supervisor aktif yang dapat mengubah email karyawan." });
  }

  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return jsonResponse(400, { error: "Permintaan tidak berisi JSON yang valid." });
  }
  if (!requestBody || typeof requestBody !== "object" || Array.isArray(requestBody)) {
    return jsonResponse(400, { error: "Format permintaan tidak valid." });
  }
  const body = requestBody as { no_batch?: unknown; email?: unknown };

  const noBatch = String(body.no_batch ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  if (!noBatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse(400, { error: "Nomor batch dan alamat email yang valid wajib diisi." });
  }

  const { data: employee, error: employeeError } = await adminClient
    .from("employees")
    .select("user_id, email")
    .eq("no_batch", noBatch)
    .maybeSingle();

  if (employeeError) {
    console.error("Gagal membaca data karyawan:", employeeError.message);
    return jsonResponse(500, { error: "Gagal membaca data karyawan." });
  }
  if (!employee?.user_id) {
    return jsonResponse(400, { error: "Akun login karyawan tidak ditemukan." });
  }

  const oldEmail = String(employee.email ?? "").trim();
  if (oldEmail.toLowerCase() === email) {
    return jsonResponse(200, { success: true });
  }

  const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(
    employee.user_id,
    { email, email_confirm: true },
  );
  if (authUpdateError) {
    return jsonResponse(400, { error: `Gagal memperbarui email akun login: ${authUpdateError.message}` });
  }

  const { data: updatedEmployee, error: profileUpdateError } = await adminClient
    .from("employees")
    .update({ email })
    .eq("no_batch", noBatch)
    .select("no_batch");

  if (profileUpdateError || !updatedEmployee?.length) {
    const { error: rollbackError } = await adminClient.auth.admin.updateUserById(
      employee.user_id,
      { email: oldEmail, email_confirm: true },
    );
    if (rollbackError) {
      console.error("Gagal mengembalikan email auth setelah update profil gagal:", rollbackError.message);
      return jsonResponse(500, {
        error: "Update profil gagal dan email akun login tidak berhasil dikembalikan. Hubungi administrator.",
      });
    }

    const detail = profileUpdateError?.message ?? "Tidak ada baris karyawan yang diperbarui.";
    console.error("Gagal memperbarui email profil:", detail);
    return jsonResponse(500, { error: `Gagal memperbarui email profil: ${detail}` });
  }

  return jsonResponse(200, { success: true });
});
