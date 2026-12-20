import { useCallback, useEffect, useState } from "react";
import { Activity, AlertTriangle, RefreshCw, Sun, Wind } from "lucide-react";

type KpRow = {
  time: string;
  value: number;
};

type SolarWind = {
  time: string;
  speed: number | null;
  density: number | null;
};

type Alert = {
  message: string;
  type: string;
  time: string;
};

const URLS = {
  kp: "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json",
  plasma: "https://services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json",
  alerts: "https://services.swpc.noaa.gov/json/notifications.json"
};

function parseNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function latestKp(data: unknown): KpRow | null {
  if (!Array.isArray(data) || data.length === 0) return null;

  // Новый формат NOAA: массив объектов с time_tag и Kp.
  if (typeof data[0] === "object" && data[0] !== null && !Array.isArray(data[0])) {
    for (let i = data.length - 1; i >= 0; i--) {
      const row = data[i] as Record<string, unknown>;
      const value = parseNumber(row.Kp ?? row.kp);
      if (value !== null && row.time_tag) {
        return { time: String(row.time_tag), value };
      }
    }
    return null;
  }

  // Совместимость со старым форматом NOAA.
  const rows = data.slice(1).filter(Array.isArray);
  for (let i = rows.length - 1; i >= 0; i--) {
    const value = parseNumber(rows[i][1]);
    if (value !== null) {
      return { time: String(rows[i][0]), value };
    }
  }
  return null;
}

function latestPlasma(data: unknown): SolarWind | null {
  if (!Array.isArray(data) || data.length === 0) return null;

  // Новый RTSW формат NOAA: массив объектов.
  if (typeof data[0] === "object" && data[0] !== null && !Array.isArray(data[0])) {
    for (let i = data.length - 1; i >= 0; i--) {
      const row = data[i] as Record<string, unknown>;
      const speed = parseNumber(row.proton_speed ?? row.speed);
      const density = parseNumber(row.proton_density ?? row.density);

      if (speed !== null || density !== null) {
        return {
          time: String(row.time_tag ?? ""),
          speed,
          density
        };
      }
    }
    return null;
  }

  // Совместимость со старым форматом с первой строкой-заголовком.
  const headers = (data[0] as unknown[]).map(String);
  const timeIndex = headers.indexOf("time_tag");
  const speedIndex = headers.indexOf("speed");
  const densityIndex = headers.indexOf("density");

  if (timeIndex < 0) return null;

  const rows = data.slice(1).filter(Array.isArray);
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i] as unknown[];
    const speed = speedIndex >= 0 ? parseNumber(row[speedIndex]) : null;
    const density = densityIndex >= 0 ? parseNumber(row[densityIndex]) : null;

    if (speed !== null || density !== null) {
      return { time: String(row[timeIndex] ?? ""), speed, density };
    }
  }
  return null;
}

function formatTime(value: string | null | undefined): string {
  if (!value) return "Время неизвестно";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function kpLabel(value: number | null): string {
  if (value === null) return "Нет данных";
  if (value < 5) return "Спокойная обстановка";
  if (value < 6) return "Слабая геомагнитная буря";
  if (value < 7) return "Умеренная геомагнитная буря";
  if (value < 8) return "Сильная геомагнитная буря";
  return "Экстремальная геомагнитная буря";
}

export default function SpaceWeather() {
  const [kp, setKp] = useState<KpRow | null>(null);
  const [plasma, setPlasma] = useState<SolarWind | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);
  const [updated, setUpdated] = useState<Date | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const refresh = useCallback(async () => {
    setLoading(true);

    const results = await Promise.allSettled([
      fetch(URLS.kp, { cache: "no-store" }).then(r => {
        if (!r.ok) throw new Error("Kp HTTP " + r.status);
        return r.json();
      }),
      fetch(URLS.plasma, { cache: "no-store" }).then(r => {
        if (!r.ok) throw new Error("Solar wind HTTP " + r.status);
        return r.json();
      }),
      fetch(URLS.alerts, { cache: "no-store" }).then(r => {
        if (!r.ok) throw new Error("Alerts HTTP " + r.status);
        return r.json();
      })
    ]);

    const failed: string[] = [];

    if (results[0].status === "fulfilled") {
      setKp(latestKp(results[0].value));
    } else {
      failed.push("Kp index");
      setKp(null);
    }

    if (results[1].status === "fulfilled") {
      setPlasma(latestPlasma(results[1].value));
    } else {
      failed.push("Solar wind");
      setPlasma(null);
    }

    if (results[2].status === "fulfilled" && Array.isArray(results[2].value)) {
      const parsed = results[2].value.slice(0, 8).map((item: any) => ({
        message: String(item.message ?? item.message_type ?? "NOAA notification"),
        type: String(item.message_type ?? "Notification"),
        time: String(item.issue_datetime ?? item.start_time ?? "")
      }));
      setAlerts(parsed);
    } else {
      failed.push("Notifications");
      setAlerts([]);
    }

    setErrors(failed);
    setUpdated(new Date());
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const cardStyle: React.CSSProperties = {
    background: "rgba(15, 27, 45, 0.72)",
    border: "1px solid #263a57",
    borderRadius: 14,
    padding: 20,
    minWidth: 0
  };

  const metricStyle: React.CSSProperties = {
    fontSize: 30,
    fontWeight: 700,
    letterSpacing: "-1px",
    margin: "12px 0 5px",
    color: "#e8f2ff"
  };

  const mutedStyle: React.CSSProperties = {
    color: "#8ba0ba",
    fontSize: 12,
    lineHeight: 1.6
  };

  return (
    <div className="panel generic-panel">
      <div className="panel-heading">
        <div>
          <div className="panel-kicker">NOAA SPACE WEATHER PREDICTION CENTER</div>
          <h2>Space weather monitoring</h2>
        </div>
        <span className="weather-status">
          {loading ? "UPDATING" : errors.length === 0 ? "NOAA CONNECTED" : "PARTIAL DATA"}
        </span>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <span style={mutedStyle}>
          {updated ? `Last checked: ${updated.toLocaleTimeString()}` : "Waiting for NOAA data"}
        </span>
        <button className="outline-button compact" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw size={14} /> {loading ? "UPDATING..." : "REFRESH DATA"}
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
        <div style={cardStyle}>
          <Sun size={21} color="#f5b94c" />
          <div style={mutedStyle}>PLANETARY K-INDEX</div>
          <div style={metricStyle}>{kp ? kp.value.toFixed(1) : "—"}</div>
          <div style={{ color: "#b8c9dc", fontSize: 13 }}>{kpLabel(kp?.value ?? null)}</div>
          <p style={mutedStyle}>Measurement: {formatTime(kp?.time)}</p>
        </div>

        <div style={cardStyle}>
          <Wind size={21} color="#52b8ff" />
          <div style={mutedStyle}>SOLAR WIND SPEED</div>
          <div style={metricStyle}>{plasma?.speed !== null && plasma?.speed !== undefined ? Math.round(plasma.speed) : "—"} <span style={{ fontSize: 14 }}>km/s</span></div>
          <div style={mutedStyle}>Latest available plasma measurement</div>
          <p style={mutedStyle}>Measurement: {formatTime(plasma?.time)}</p>
        </div>

        <div style={cardStyle}>
          <Activity size={21} color="#62d6ad" />
          <div style={mutedStyle}>SOLAR WIND DENSITY</div>
          <div style={metricStyle}>{plasma?.density !== null && plasma?.density !== undefined ? plasma.density.toFixed(1) : "—"} <span style={{ fontSize: 14 }}>p/cm³</span></div>
          <div style={mutedStyle}>Proton density from NOAA plasma feed</div>
          <p style={mutedStyle}>Source: NOAA SWPC</p>
        </div>
      </div>

      <div style={{ marginTop: 22 }}>
        <div className="panel-heading">
          <div>
            <div className="panel-kicker">OFFICIAL NOAA FEED</div>
            <h2 style={{ fontSize: 18 }}>Space weather alerts</h2>
          </div>
          <span className="live-pill">{alerts.length} NOTIFICATIONS</span>
        </div>

        {alerts.length > 0 ? (
          <div style={{ display: "grid", gap: 10 }}>
            {alerts.map((alert, index) => (
              <div key={`${alert.time}-${index}`} style={{ ...cardStyle, display: "flex", gap: 12, alignItems: "flex-start" }}>
                <AlertTriangle size={18} color="#f5b94c" style={{ flexShrink: 0, marginTop: 2 }} />
                <div style={{ minWidth: 0 }}>
                  <strong style={{ color: "#e8f2ff", fontSize: 13 }}>{alert.type}</strong>
                  <p style={{ color: "#b8c9dc", fontSize: 13, lineHeight: 1.6, margin: "6px 0" }}>{alert.message}</p>
                  <span style={mutedStyle}>{formatTime(alert.time)}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ ...cardStyle, color: "#a9bad0", fontSize: 13 }}>
            {loading ? "Loading NOAA notifications..." : errors.includes("Notifications") ? "NOAA notification feed is currently unavailable." : "No notifications returned by the NOAA feed."}
          </div>
        )}
      </div>

      {errors.length > 0 && (
        <p className="profile-note" style={{ color: "#e9b66a" }}>
          Some NOAA sources could not be loaded: {errors.join(", ")}. Available measurements are shown independently; missing values are not fabricated.
        </p>
      )}

      <p className="profile-note">
        Data source: NOAA Space Weather Prediction Center. Kp is a planetary geomagnetic index; solar-wind values are the latest valid records returned by the feed. These measurements may have different observation times.
      </p>
    </div>
  );
}