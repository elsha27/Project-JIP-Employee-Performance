import { supabase } from "./supabase";

export async function getDailyLocationSettings() {
  const { data, error } = await supabase
    .from("daily_location_settings")
    .select("location_name, latitude, longitude, radius_meters")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    throw new Error(
      `Gagal memuat pengaturan lokasi daily: ${error.message}. Pastikan migrasi Supabase sudah dijalankan.`,
    );
  }

  if (
    !data ||
    !Number.isFinite(Number(data.latitude)) ||
    !Number.isFinite(Number(data.longitude)) ||
    !Number.isFinite(Number(data.radius_meters)) ||
    Number(data.radius_meters) <= 0
  ) {
    throw new Error("Lokasi kantor belum diatur oleh SPV. Hubungi supervisor.");
  }

  return {
    ...data,
    latitude: Number(data.latitude),
    longitude: Number(data.longitude),
    radius_meters: Number(data.radius_meters),
  };
}

export function getCurrentPosition() {
  if (!navigator.geolocation) {
    return Promise.reject(
      new Error("Perangkat atau browser ini tidak mendukung akses lokasi."),
    );
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      resolve,
      (error) => {
        const message =
          error.code === error.PERMISSION_DENIED
            ? "Izin lokasi ditolak. Izinkan akses lokasi pada perangkat untuk membuka atau mengirim daily."
            : error.code === error.POSITION_UNAVAILABLE
              ? "Lokasi perangkat tidak tersedia. Periksa GPS atau koneksi perangkat."
              : "Lokasi tidak berhasil dideteksi. Pastikan GPS aktif lalu coba lagi.";
        reject(new Error(message));
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  });
}

export function distanceInMeters(latitude1, longitude1, latitude2, longitude2) {
  const radians = (degrees) => (degrees * Math.PI) / 180;
  const earthRadiusMeters = 6371000;
  const deltaLatitude = radians(latitude2 - latitude1);
  const deltaLongitude = radians(longitude2 - longitude1);
  const haversine =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(radians(latitude1)) *
      Math.cos(radians(latitude2)) *
      Math.sin(deltaLongitude / 2) ** 2;

  return (
    earthRadiusMeters *
    2 *
    Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
  );
}

export async function verifyDailyLocation() {
  const settings = await getDailyLocationSettings();
  const position = await getCurrentPosition();
  const { latitude, longitude, accuracy } = position.coords;
  const distance = distanceInMeters(
    settings.latitude,
    settings.longitude,
    latitude,
    longitude,
  );

  if (distance > settings.radius_meters) {
    throw new Error(
      `Anda sedang tidak di lokasi kantor. Jarak Anda sekitar ${Math.round(distance)} m, sedangkan batasnya ${settings.radius_meters} m.`,
    );
  }

  return {
    submitted_latitude: latitude,
    submitted_longitude: longitude,
    location_distance_meters: Math.round(distance),
    location_accuracy_meters: Math.round(accuracy),
  };
}

export function coordinatesFromGoogleMapsLink(value) {
  const text = String(value ?? "").trim();
  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll|center)=(-?\d+(?:\.\d+)?)(?:%2C|,|\s)+(-?\d+(?:\.\d+)?)/i,
    /^(-?\d+(?:\.\d+)?)[,\s]+(-?\d+(?:\.\d+)?)$/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;

    const latitude = Number(match[1]);
    const longitude = Number(match[2]);
    if (latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180) {
      return { latitude, longitude };
    }
  }

  return null;
}
