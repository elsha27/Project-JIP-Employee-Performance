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
    return jsonResponse(500, { error: "Konfigurasi layanan pembaruan password belum lengkap." });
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
    return jsonResponse(403, { error: "Hanya supervisor aktif yang dapat mengganti password karyawan." });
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
  const body = requestBody as { no_batch?: unknown; password?: unknown };
  const noBatch = String(body.no_batch ?? "").trim();
  const password = typeof body.password === "string" ? body.password : "";

  if (!noBatch || password.length < 6) {
    return jsonResponse(400, { error: "Nomor batch wajib diisi dan password harus minimal 6 karakter." });
  }

  const { data: employee, error: employeeError } = await adminClient
    .from("employees")
    .select("user_id")
    .eq("no_batch", noBatch)
    .maybeSingle();

  if (employeeError) {
    console.error("Gagal membaca data karyawan:", employeeError.message);
    return jsonResponse(500, { error: "Gagal membaca data karyawan." });
  }
  if (!employee?.user_id) {
    return jsonResponse(400, { error: "Akun login karyawan tidak ditemukan." });
  }

  const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(
    employee.user_id,
    { password },
  );
  if (authUpdateError) {
    return jsonResponse(400, { error: `Gagal mengganti password akun login: ${authUpdateError.message}` });
  }

  const { data: profileData, error: profileError } = await adminClient
    .from("employees")
    .update({ password: null })
    .eq("no_batch", noBatch)
    .select("no_batch");

  if (profileError || !profileData?.length) {
    const detail = profileError?.message ?? "Data karyawan tidak ditemukan saat menghapus password lama.";
    console.error("Password Auth berubah, tetapi password lama pada profil gagal dihapus:", detail);
    return jsonResponse(500, {
      error: `Password akun sudah diganti, tetapi password lama pada profil gagal dihapus: ${detail}`,
    });
  }

  return jsonResponse(200, { success: true });
});
