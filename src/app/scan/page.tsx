"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AppShell from "@/components/AppShell";
import { Icon, BoltMark } from "@/components/ui/Icon";

export default function ScanPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const scannerRef = useRef<any>(null);
  const containerId = "qr-reader";

  async function lookup(c: string) {
    if (!c.trim()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/slots/qr/${encodeURIComponent(c.trim())}`);
      setLoading(false);
      if (!res.ok) {
        const d = await res.json();
        setError(d.error || "Không tìm thấy trụ sạc này");
        return;
      }
      const slot = await res.json();
      if (slot.status !== "AVAILABLE") {
        setError(`Trụ ${slot.slotNumber} hiện đang ${slot.status === "OCCUPIED" ? "có xe đang sạc" : "trong trạng thái bảo trì"}.`);
        return;
      }
      stopScan();
      // 1 chạm: đã có lịch PENDING của chính slot này → check-in thẳng, khỏi đặt lại
      try {
        const mine = await fetch("/api/reservations");
        if (mine.ok) {
          const list = await mine.json();
          const arr = Array.isArray(list) ? list : list.items ?? [];
          const hit = arr.find((r: any) => r.slotId === slot.id && r.status === "PENDING");
          if (hit) {
            const ci = await fetch(`/api/reservations/${hit.id}/checkin`, { method: "POST" });
            if (ci.ok) {
              router.push("/sessions");
              return;
            }
            // check-in sớm/quá hạn → rơi xuống đặt mới như thường
          }
        }
      } catch { /* bỏ qua, đặt mới như thường */ }
      router.push(`/reservations/new?slotId=${slot.id}&stationName=${encodeURIComponent(slot.station?.name || "")}`);
    } catch {
      setLoading(false);
      setError("Lỗi kết nối kiểm tra mã QR");
    }
  }

  async function startScan() {
    setError("");
    setScanning(true);
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const cameras = await Html5Qrcode.getCameras();
      if (!cameras || cameras.length === 0) {
        setError("Không phát hiện camera trên thiết bị của bạn");
        setScanning(false);
        return;
      }
      const cameraId = cameras.find((c: any) => c.label.toLowerCase().includes("back"))?.id || cameras[0].id;
      const scanner = new Html5Qrcode(containerId);
      scannerRef.current = scanner;
      await scanner.start(
        cameraId,
        { fps: 10, qrbox: { width: 260, height: 260 } },
        async (decodedText: string) => {
          await scanner.stop();
          setScanning(false);
          setCode(decodedText);
          lookup(decodedText);
        },
        () => {}
      );
    } catch (e: any) {
      setError("Không thể khởi động camera: " + (e?.message || "Vui lòng cấp quyền camera"));
      setScanning(false);
    }
  }

  async function stopScan() {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
      } catch { /* camera đã dừng, bỏ qua */ }
      scannerRef.current = null;
    }
    setScanning(false);
  }

  useEffect(() => {
    return () => {
      stopScan();
    };
  }, []);

  return (
    <AppShell title="Quét mã QR trụ sạc">
      <div className="max-w-md mx-auto space-y-6">
        {/* Viewfinder & Scanner Card */}
        <div className="card volt-line p-6 sm:p-7 space-y-5 border-2 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Icon name="camera" className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold font-display">Quét QR tại Trụ sạc</h2>
              <p className="text-xs text-muted">Hướng camera vào mã QR dán tại trụ để mở khóa sạc</p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <Icon name="warning" className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!scanning ? (
            <div className="text-center py-10 rounded-2xl bg-slate-50 dark:bg-slate-900 border-2 border-dashed space-y-4" style={{ borderColor: "var(--border-strong)" }}>
              <div className="relative w-20 h-20 mx-auto bg-gradient-to-br from-emerald-400 via-teal-500 to-cyan-600 rounded-3xl flex items-center justify-center text-white shadow-xl shadow-emerald-500/30">
                <Icon name="camera" className="w-10 h-10" />
              </div>
              <div className="space-y-1">
                <p className="font-bold text-sm font-display">Sẵn sàng kích hoạt camera</p>
                <p className="text-xs text-muted max-w-xs mx-auto">
                  Nhấn nút bên dưới để mở camera quét mã QR dán trên thân trụ sạc
                </p>
              </div>
              <button onClick={startScan} className="btn-primary !px-6 !py-3 font-bold text-sm shadow-lg">
                <Icon name="camera" className="w-4 h-4" />
                <span>Bật Camera Quét QR</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden bg-black border-2 border-emerald-500 shadow-2xl">
                <div id={containerId} className="w-full min-h-[300px]"></div>
                {/* Laser scan line overlay */}
                <div className="absolute inset-x-4 top-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-scanline shadow-lg shadow-emerald-500"></div>
              </div>
              <button onClick={stopScan} className="btn-secondary w-full text-xs font-bold !py-2.5 justify-center">
                <span>Dừng quét camera</span>
              </button>
            </div>
          )}

          {/* Manual Input Fallback */}
          <div className="pt-4 border-t space-y-2" style={{ borderColor: "var(--border)" }}>
            <label className="label">Hoặc nhập mã định danh trụ thủ công</label>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="VD: EV-EVStationQuan1-A1"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="input font-mono uppercase font-bold text-xs"
              />
              <button
                onClick={() => lookup(code)}
                disabled={!code || loading}
                className="btn-primary text-xs font-bold shrink-0 !py-2"
              >
                {loading ? "Đang tìm..." : "Kiểm tra"}
              </button>
            </div>
          </div>

          {/* Demo Presets */}
          <div className="pt-3 border-t space-y-2" style={{ borderColor: "var(--border)" }}>
            <p className="text-[10px] font-bold text-muted uppercase tracking-wider">Mã trụ sạc demo sẵn có</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {["EV-EVStationQuan1-A1", "EV-EVStationQuan7-A1", "EV-EVStationThuDuc-A1"].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCode(c);
                    lookup(c);
                  }}
                  className="p-2 text-left rounded-lg text-xs font-mono font-bold bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500 hover:text-white transition truncate border"
                  style={{ borderColor: "var(--border)" }}
                >
                  ⚡ {c}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* OCPP Info Callout */}
        <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
          <p className="font-bold flex items-center gap-1.5">
            <Icon name="info" className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Giao thức kết nối thông minh OCPP 1.6-J</span>
          </p>
          <p className="text-muted leading-relaxed">
            Hệ thống tự động kích hoạt phiên sạc và bắt đầu truyền dữ liệu dòng điện, công suất và số kWh nạp qua WebSocket bảo mật.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
