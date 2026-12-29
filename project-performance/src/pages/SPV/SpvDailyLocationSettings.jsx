import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import {
  coordinatesFromGoogleMapsLink,
  getCurrentPosition,
} from "../../lib/dailyLocation";

const emptySettings = {
  location_name: "Kantor",
  latitude: "",
  longitude: "",
  radius_meters: "300",
};

export default function SpvDailyLocationSettings() {
  const [settings, setSettings] = useState(emptySettings);
  const [mapsLink, setMapsLink] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    let active = true;

    const loadSettings = async () => {
      const { data, error } = await supabase
        .from("daily_location_settings")
        .select("location_name, latitude, longitude, radius_meters")
        .eq("id", 1)
        .maybeSingle();

      if (!active) return;
      if (error) {
        setMessage({
          type: "error",
          text: `Gagal memuat pengaturan lokasi: ${error.message}. Pastikan migrasi Supabase sudah dijalankan.`,
        });
      } else if (data) {
        setSettings({
          location_name: data.location_name || "Kantor",
          latitude: String(data.latitude),
          longitude: String(data.longitude),
          radius_meters: String(data.radius_meters),
        });
      }
      setLoading(false);
    };

    loadSettings();
    return () => {
      active = false;
    };
  }, []);

  const setCoordinate = (key, value) =>
    setSettings((current) => ({ ...current, [key]: value }));

  const useCurrentLocation = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const { coords } = await getCurrentPosition();
      setSettings((current) => ({
        ...current,
        latitude: String(coords.latitude),
        longitude: String(coords.longitude),
      }));
      setMessage({ type: "success", text: "Koordinat lokasi perangkat terisi." });
    } catch (error) {
      setMessage({ type: "error", text: error.message });
    } finally {
      setBusy(false);
    }
  };

  const useGoogleMapsLink = () => {
    const coordinates = coordinatesFromGoogleMapsLink(mapsLink);
    if (!coordinates) {
      setMessage({
        type: "error",
        text: "Koordinat tidak ditemukan. Tempel tautan Google Maps yang memuat pin atau masukkan format latitude, longitude.",
      });
      return;
    }

    setCoordinate("latitude", String(coordinates.latitude));
    setCoordinate("longitude", String(coordinates.longitude));
    setMessage({ type: "success", text: "Koordinat pin Google Maps berhasil diambil." });
  };

  const saveSettings = async (event) => {
    event.preventDefault();
    setMessage(null);

    const latitude = Number(settings.latitude);
    const longitude = Number(settings.longitude);
    const radius = Number(settings.radius_meters);
    if (
      !Number.isFinite(latitude) ||
      latitude < -90 ||
      latitude > 90 ||
      !Number.isFinite(longitude) ||
      longitude < -180 ||
      longitude > 180 ||
      !Number.isInteger(radius) ||
      radius <= 0
    ) {
      setMessage({
        type: "error",
        text: "Masukkan koordinat yang valid dan radius berupa bilangan bulat lebih dari 0 meter.",
      });
      return;
    }

    setBusy(true);
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData.user) throw new Error("Sesi login tidak valid. Silakan login ulang.");

      const { error } = await supabase.from("daily_location_settings").upsert(
        {
          id: 1,
          location_name: settings.location_name.trim() || "Kantor",
          latitude,
          longitude,
          radius_meters: radius,
          updated_at: new Date().toISOString(),
          updated_by: userData.user.id,
        },
        { onConflict: "id" },
      );

      if (error) throw error;
      setMessage({ type: "success", text: "Pengaturan lokasi daily berhasil disimpan." });
    } catch (error) {
      setMessage({ type: "error", text: `Gagal menyimpan: ${error.message}` });
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="sp-card sp-loading">Memuat lokasi daily...</div>;

  return (
    <div className="sp-card p-4">
      <h2 className="h4">Pengaturan Lokasi Daily</h2>
      <p className="text-muted">
        Atur satu lokasi kantor dan radius yang berlaku untuk Admin, Drafter, dan Lapangan.
      </p>

      {message && (
        <div
          className={`alert ${message.type === "error" ? "alert-danger" : "alert-success"}`}
          role="status"
        >
          {message.text}
        </div>
      )}

      <form onSubmit={saveSettings}>
        <label className="form-label" htmlFor="daily-location-name">Nama lokasi</label>
        <input
          id="daily-location-name"
          className="form-control mb-3"
          value={settings.location_name}
          onChange={(event) => setCoordinate("location_name", event.target.value)}
          required
        />

        <label className="form-label" htmlFor="daily-location-maps">Tautan Google Maps atau koordinat pin</label>
        <div className="input-group mb-2">
          <input
            id="daily-location-maps"
            className="form-control"
            value={mapsLink}
            onChange={(event) => setMapsLink(event.target.value)}
            placeholder="Tempel tautan Google Maps atau latitude, longitude"
          />
          <button type="button" className="btn btn-outline-primary" onClick={useGoogleMapsLink}>
            Ambil pin
          </button>
        </div>
        <a
          className="d-inline-block mb-3"
          href="https://maps.google.com/"
          target="_blank"
          rel="noreferrer"
        >
          Buka Google Maps untuk memilih pin
        </a>

        <div className="row">
          <div className="col-md-6 mb-3">
            <label className="form-label" htmlFor="daily-location-lat">Latitude</label>
            <input
              id="daily-location-lat"
              type="number"
              step="any"
              min="-90"
              max="90"
              className="form-control"
              value={settings.latitude}
              onChange={(event) => setCoordinate("latitude", event.target.value)}
              required
            />
          </div>
          <div className="col-md-6 mb-3">
            <label className="form-label" htmlFor="daily-location-lng">Longitude</label>
            <input
              id="daily-location-lng"
              type="number"
              step="any"
              min="-180"
              max="180"
              className="form-control"
              value={settings.longitude}
              onChange={(event) => setCoordinate("longitude", event.target.value)}
              required
            />
          </div>
        </div>

        <button
          type="button"
          className="btn btn-outline-secondary mb-3"
          onClick={useCurrentLocation}
          disabled={busy}
        >
          Pakai lokasi saya sekarang
        </button>

        <label className="form-label" htmlFor="daily-location-radius">Radius yang diizinkan (meter)</label>
        <input
          id="daily-location-radius"
          type="number"
          min="1"
          step="1"
          className="form-control mb-3"
          value={settings.radius_meters}
          onChange={(event) => setCoordinate("radius_meters", event.target.value)}
          required
        />

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Menyimpan..." : "Simpan pengaturan"}
        </button>
      </form>
    </div>
  );
}
