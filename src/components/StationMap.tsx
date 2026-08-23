"use client";
import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import Link from "next/link";

function createCustomIcon(status: string, avail: number) {
  const isAvailable = status === "FREE" || avail > 0;
  const isBusy = status === "BUSY";
  const bg = isAvailable ? "linear-gradient(135deg, #10b981, #059669)" : isBusy ? "linear-gradient(135deg, #f59e0b, #d97706)" : "linear-gradient(135deg, #ef4444, #dc2626)";
  const glow = isAvailable ? "rgba(16, 185, 129, 0.4)" : isBusy ? "rgba(245, 158, 11, 0.4)" : "rgba(239, 68, 68, 0.4)";

  return L.divIcon({
    className: "custom-station-marker",
    html: `
      <div style="
        background: ${bg};
        width: 38px;
        height: 38px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 6px 16px ${glow};
        border: 2.5px solid white;
        transition: transform 0.2s;
      ">
        <span style="transform: rotate(45deg); font-size: 16px; font-weight: bold; color: white;">⚡</span>
      </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 38],
    popupAnchor: [0, -38],
  });
}

export default function StationMap({ stations }: { stations: any[] }) {
  const valid = stations.filter(s => s.lat != null && s.lng != null);
  const center: [number, number] = valid.length > 0 ? [valid[0].lat, valid[0].lng] : [10.776, 106.700];

  return (
    <div className="card overflow-hidden border-2 shadow-lg relative" style={{ height: "68vh", minHeight: "520px" }}>
      <MapContainer center={center} zoom={12} style={{ height: "100%", width: "100%" }}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        {valid.map(s => {
          const avail = s.available !== undefined ? s.available : (s.slots?.filter((sl: any) => sl.status === "AVAILABLE").length || 0);
          const total = s.total !== undefined ? s.total : (s.slots?.length || 0);
          const icon = createCustomIcon(s.status, avail);

          return (
            <Marker key={s.id} position={[s.lat, s.lng]} icon={icon}>
              <Popup className="custom-leaflet-popup">
                <div style={{ minWidth: "220px", padding: "4px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" }}>
                    <span style={{ fontSize: "10px", fontWeight: "700", textTransform: "uppercase", padding: "2px 6px", borderRadius: "4px", background: "#ecfdf5", color: "#047857" }}>
                      {s.brand || "V-GREEN"}
                    </span>
                    <span style={{ fontSize: "11px", fontWeight: "600", color: avail > 0 ? "#059669" : "#dc2626" }}>
                      {avail > 0 ? `● Còn ${avail}/${total} trụ` : "● Hết trụ trống"}
                    </span>
                  </div>
                  <p style={{ fontWeight: "700", margin: "4px 0 2px", fontSize: "14px", color: "#0f172a" }}>{s.name}</p>
                  <p style={{ color: "#64748b", margin: "0 0 10px", fontSize: "12px", lineHeight: "1.4" }}>📍 {s.address}</p>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginBottom: "10px" }}>
                    {Array.from(new Set(s.slots?.map((sl: any) => `${sl.connectorType} ${sl.powerKw}kW`) || [])).slice(0, 3).map((tag: any) => (
                      <span key={tag} style={{ background: "#f1f5f9", color: "#334155", padding: "2px 6px", borderRadius: "4px", fontSize: "10px", fontWeight: "600" }}>
                        {tag}
                      </span>
                    ))}
                  </div>

                  <a
                    href={`/stations/${s.id}`}
                    style={{
                      display: "block",
                      textAlign: "center",
                      background: "linear-gradient(135deg, #10b981, #059669)",
                      color: "white",
                      padding: "6px 12px",
                      borderRadius: "6px",
                      textDecoration: "none",
                      fontSize: "12px",
                      fontWeight: "600",
                      boxShadow: "0 2px 6px rgba(16, 185, 129, 0.3)"
                    }}
                  >
                    Xem chi tiết & Đặt chỗ →
                  </a>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
