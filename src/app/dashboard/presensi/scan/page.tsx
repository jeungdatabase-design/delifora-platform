"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Camera, CameraOff, CheckCircle2, Flashlight, FlashlightOff,
  GraduationCap, QrCode, Search, Users, Volume2, VolumeX
} from "lucide-react";

type ClassItem = { id: string; name: string; gradeName: string; academicYearId: string };
type ScanResult = {
  fullName: string;
  identity?: string | null;
  label: string;
  at: string;
  personType: "student" | "teacher";
};

const panel: React.CSSProperties = {
  background: "#fff", border: "1px solid #e8edf5", borderRadius: 20,
  padding: 16, boxShadow: "0 8px 30px rgba(7,27,74,.045)"
};
const control: React.CSSProperties = {
  minHeight: 44, border: "1px solid #e5eaf2", borderRadius: 12,
  padding: "10px 12px", background: "#fff", color: "#17233d", font: "inherit"
};

export default function AttendanceQrScannerPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanningRef = useRef(false);
  const busyRef = useRef(false);
  const lastCodeRef = useRef("");
  const frameRef = useRef<number | null>(null);
  const [org, setOrg] = useState("");
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [classroomId, setClassroomId] = useState("");
  const [personType, setPersonType] = useState<"student" | "teacher">("student");
  const [date, setDate] = useState(() => {
    const d = new Date();
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  });
  const [camera, setCamera] = useState(false);
  const [torch, setTorch] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [sound, setSound] = useState(true);
  const [manualToken, setManualToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeKind, setNoticeKind] = useState<"success" | "error" | "info">("info");
  const [results, setResults] = useState<ScanResult[]>([]);
  const [cameraError, setCameraError] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const r = await fetch("/api/platform/session", { cache: "no-store" });
        if (!r.ok) { router.replace("/"); return; }
        const x = await r.json(), membership = x.memberships?.[0];
        if (!membership) { router.replace("/"); return; }
        const a = await fetch(
          "/api/attendance?organizationId=" + encodeURIComponent(membership.organization_id) +
          "&date=" + encodeURIComponent(date) + "&kind=students",
          { cache: "no-store" }
        );
        const data = await a.json();
        if (!a.ok) throw new Error(data.error || "Data kelas gagal dimuat.");
        if (live) {
          setOrg(membership.organization_id);
          setClasses(data.classes || []);
        }
      } catch (e) {
        if (live) { setNotice(e instanceof Error ? e.message : "Gagal memuat data."); setNoticeKind("error"); }
      }
    })();
    return () => { live = false; };
  }, [router, date]);

  const stopCamera = useCallback(() => {
    scanningRef.current = false;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamera(false);
    setTorch(false);
    setTorchAvailable(false);
  }, []);

  useEffect(() => () => {
    scanningRef.current = false;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    streamRef.current?.getTracks().forEach(track => track.stop());
  }, []);

  const feedback = useCallback(() => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.([80, 35, 80]);
    if (!sound) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start();
      oscillator.stop(ctx.currentTime + 0.17);
      oscillator.onended = () => void ctx.close();
    } catch { /* audio feedback is optional */ }
  }, [sound]);

  const submitToken = useCallback(async (token: string) => {
    if (!token.trim() || busyRef.current || !org) return;
    busyRef.current = true;
    setBusy(true);
    setNotice("");
    try {
      const r = await fetch("/api/attendance/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: org,
          classroomId: personType === "student" ? classroomId : "",
          date,
          token: token.trim(),
          personType
        })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "QR tidak dapat diproses.");
      const identity = data.person?.studentNumber || data.person?.employeeNumber || null;
      const label = personType === "student" ? (data.className || "Siswa · Hadir") : "Guru · " + data.action;
      const at = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setResults(old => [{
        fullName: data.person.fullName, identity, label, at, personType
      }, ...old].slice(0, 40));
      setManualToken("");
      setNotice(data.message || "Absensi berhasil disimpan.");
      setNoticeKind("success");
      feedback();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "QR tidak dapat diproses.");
      setNoticeKind("error");
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(180);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [org, classroomId, date, personType, feedback]);

  const startCamera = useCallback(async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Kamera tidak tersedia. Pastikan halaman dibuka melalui HTTPS.");
      return;
    }
    try {
      const detectorCtor = (window as any).BarcodeDetector;
      if (!detectorCtor) {
        setCameraError("Browser ini belum mendukung pemindai QR bawaan. Gunakan Chrome versi terbaru atau input QR manual.");
        return;
      }
      const supported = await detectorCtor.getSupportedFormats();
      if (!supported.includes("qr_code")) {
        setCameraError("Pembacaan QR belum didukung oleh browser ini.");
        return;
      }
      const detector = new detectorCtor({ formats: ["qr_code"] });
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      });
      streamRef.current = stream;
      if (!videoRef.current) throw new Error("Pratinjau kamera belum siap. Coba kembali.");
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      const track = stream.getVideoTracks()[0];
      const capabilities = track?.getCapabilities?.() as any;
      setTorchAvailable(Boolean(capabilities?.torch));
      setCamera(true);
      scanningRef.current = true;
      lastCodeRef.current = "";

      const scanFrame = async () => {
        if (!scanningRef.current) return;
        const video = videoRef.current;
        if (video && video.readyState >= 2 && !busyRef.current) {
          try {
            const codes = await detector.detect(video);
            const value = codes?.[0]?.rawValue;
            if (value && value !== lastCodeRef.current) {
              lastCodeRef.current = value;
              await submitToken(value);
            }
            if (!value) lastCodeRef.current = "";
          } catch { /* ignore a single unreadable camera frame */ }
        }
        if (scanningRef.current) frameRef.current = requestAnimationFrame(scanFrame);
      };
      frameRef.current = requestAnimationFrame(scanFrame);
    } catch (e) {
      stopCamera();
      setCameraError(e instanceof Error ? e.message : "Kamera tidak dapat dibuka. Periksa izin kamera.");
    }
  }, [submitToken, stopCamera]);

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchAvailable) return;
    try {
      const next = !torch;
      await track.applyConstraints({ advanced: [{ torch: next } as any] } as MediaTrackConstraints);
      setTorch(next);
    } catch {
      setCameraError("Senter tidak dapat diaktifkan pada kamera ini.");
    }
  }, [torch, torchAvailable]);

  return <main style={{ minHeight: "100dvh", background: camera ? "#050b18" : "#f5f8ff", paddingBottom: camera ? 0 : 24, position: camera ? "fixed" : "relative", inset: camera ? 0 : undefined, zIndex: camera ? 1000 : undefined, overflowY: camera ? "hidden" : "auto" }}>
    <header style={{ display: camera ? "none" : "flex", position: "sticky", top: 0, zIndex: 20, alignItems: "center", justifyContent: "space-between", gap: 12, padding: "12px 16px", background: "#fff", borderBottom: "1px solid #e8edf5" }}>
      <button className="secondary" onClick={() => { stopCamera(); router.push("/dashboard/presensi"); }}>
        <ArrowLeft size={16}/> Kembali
      </button>
      <div className="school-brand">
        <span className="school-logo"><QrCode size={20}/></span>
        <span><b>delifora</b><small>RUANG LEMBAGA</small></span>
      </div>
    </header>

    <section className="students-content" style={{ width: "100%", maxWidth: 900, margin: "0 auto", padding: "14px 14px 28px" }}>
      <div style={{ marginBottom: 12 }}>
        <span className="eyebrow">SCAN QR</span>
        <h1 style={{ color: "#071b4a", fontSize: 23, margin: "4px 0" }}>Scan Kehadiran</h1>
        <p style={{ color: "#71809b", fontSize: 12, margin: 0 }}>Arahkan QR identitas ke bingkai pemindai.</p>
      </div>

      <section style={{ ...panel, marginBottom: 14 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
          <button type="button" onClick={() => { setPersonType("student"); setClassroomId(""); setNotice(""); }}
            style={{ ...control, border: personType === "student" ? "2px solid #1677ff" : "1px solid #e5eaf2", background: personType === "student" ? "#edf5ff" : "#fff", color: personType === "student" ? "#1264d8" : "#66748a", fontWeight: 750, transition: "all 240ms cubic-bezier(0.2, 0.75, 0.25, 1)", transform: personType === "student" ? "translateY(0)" : "translateY(0)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <GraduationCap size={18}/> Absensi Siswa
          </button>
          <button type="button" onClick={() => { setPersonType("teacher"); setClassroomId(""); setNotice(""); }}
            style={{ ...control, border: personType === "teacher" ? "2px solid #1677ff" : "1px solid #e5eaf2", background: personType === "teacher" ? "#edf5ff" : "#fff", color: personType === "teacher" ? "#1264d8" : "#66748a", fontWeight: 750, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
            <Users size={18}/> Absensi Guru
          </button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: personType === "student" ? "1fr 1fr" : "1fr", gap: 10, marginTop: 13 }}>
          <label style={{ display: "grid", gap: 6, color: "#64748b", fontSize: 11, fontWeight: 700 }}>
            TANGGAL ABSENSI
            <input type="date" value={date} onChange={e => setDate(e.target.value)} style={control}/>
          </label>
          {personType === "student" && <label style={{ display: "grid", gap: 6, color: "#64748b", fontSize: 11, fontWeight: 700 }}>
            FILTER KELAS
            <select value={classroomId} onChange={e => setClassroomId(e.target.value)} style={control}>
              <option value="">Semua kelas aktif</option>
              {classes.map(c => <option key={c.id} value={c.id}>{c.gradeName} {c.name}</option>)}
            </select>
          </label>}
        </div>
      </section>

      <section style={camera ? { ...panel, position: "fixed", inset: 0, zIndex: 1001, border: 0, borderRadius: 0, padding: 0, margin: 0, boxShadow: "none", background: "#050b18", display: "flex", flexDirection: "column", color: "#fff" } : { ...panel, padding: 12, marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: camera ? "max(18px, env(safe-area-inset-top)) 16px 14px" : "4px 4px 12px" }}>
          <div>
            <b style={{ color: camera ? "#fff" : "#071b4a", fontSize: 15 }}>{camera ? "Scan QR Kehadiran" : "Kamera Pemindai"}</b>
            <div style={{ color: camera ? "#b9c5d8" : "#8491a7", fontSize: 11, marginTop: 3 }}>{camera ? "Arahkan kode QR ke dalam bingkai" : "Gunakan kamera belakang perangkat"}</div>
          </div>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: camera ? "#12835c" : "#8491a7", fontSize: 11, fontWeight: 750 }}>
            <span style={{ width: 7, height: 7, borderRadius: 9, background: camera ? "#18a66b" : "#aab4c3" }}/>
            {camera ? "KAMERA AKTIF" : "SIAGA"}
          </span>
        </div>

        <div style={camera ? { position: "relative", overflow: "hidden", borderRadius: 0, background: "#050b18", flex: 1, minHeight: 0 } : { position: "relative", overflow: "hidden", borderRadius: 17, background: "linear-gradient(145deg,#071b4a,#102d68)", aspectRatio: "4 / 3", minHeight: 250 }}>
          <video ref={videoRef} muted playsInline autoPlay
            style={{ width: "100%", height: "100%", position: "absolute", inset: 0, objectFit: "cover", opacity: camera ? 1 : 0 }}/>
          {!camera && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center", padding: 24, color: "#fff" }}>
            <div>
              <div style={{ width: 74, height: 74, borderRadius: 23, margin: "0 auto 15px", display: "grid", placeItems: "center", background: "#ffffff16", border: "1px solid #ffffff25" }}>
                <QrCode size={39}/>
              </div>
              <b style={{ display: "block", fontSize: 17 }}>Scanner siap digunakan</b>
              <span style={{ display: "block", fontSize: 12, color: "#c6d6f3", marginTop: 7 }}>Tekan tombol di bawah untuk membuka kamera</span>
            </div>
          </div>}
          {camera && <div style={{ position: "absolute", inset: 0, pointerEvents: "none", display: "grid", placeItems: "center" }}>
            <div style={{ width: "min(84vw, 420px)", aspectRatio: "1", position: "relative", borderRadius: 22, border: "1px solid #ffffff45", boxShadow: "0 0 0 999px rgba(4,15,39,.35)" }}>
              <i style={{ position: "absolute", left: -2, top: -2, width: 35, height: 35, borderTop: "4px solid #35d4ff", borderLeft: "4px solid #35d4ff", borderRadius: "18px 0 0 0" }}/>
              <i style={{ position: "absolute", right: -2, top: -2, width: 35, height: 35, borderTop: "4px solid #35d4ff", borderRight: "4px solid #35d4ff", borderRadius: "0 18px 0 0" }}/>
              <i style={{ position: "absolute", left: -2, bottom: -2, width: 35, height: 35, borderBottom: "4px solid #35d4ff", borderLeft: "4px solid #35d4ff", borderRadius: "0 0 0 18px" }}/>
              <i style={{ position: "absolute", right: -2, bottom: -2, width: 35, height: 35, borderBottom: "4px solid #35d4ff", borderRight: "4px solid #35d4ff", borderRadius: "0 0 18px 0" }}/>
              <div style={{ position: "absolute", left: "8%", right: "8%", top: "50%", height: 2, background: "linear-gradient(90deg,transparent,#35d4ff,transparent)", boxShadow: "0 0 12px #35d4ff" }}/>
            </div>
          </div>}
          {camera && <div style={{ position: "absolute", left: 0, right: 0, bottom: 13, textAlign: "center", color: "white", fontSize: 11, textShadow: "0 1px 5px #000" }}>Posisikan QR tepat di dalam bingkai</div>}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: camera ? "1fr 1fr 1fr" : "1fr", gap: 8, margin: camera ? 0 : "12px 0 0", padding: camera ? "12px 16px max(20px, env(safe-area-inset-bottom))" : 0, background: camera ? "#050b18" : "transparent" }}>
          {!camera
            ? <button type="button" onClick={() => void startCamera()} disabled={!org}
                style={{ ...control, background: "#1677ff", color: "#fff", border: 0, fontWeight: 800, display: "flex", justifyContent: "center", alignItems: "center", gap: 9, minHeight: 49, opacity: org ? 1 : .6 }}>
                <Camera size={19}/> Aktifkan Kamera
              </button>
            : <>
              <button type="button" onClick={() => void toggleTorch()} disabled={!torchAvailable}
                style={{ ...control, background: "#14213a", color: "#fff", borderColor: "#263754", display: "flex", justifyContent: "center", alignItems: "center", gap: 7, fontSize: 12, opacity: torchAvailable ? 1 : .45 }}>
                {torch ? <FlashlightOff size={17}/> : <Flashlight size={17}/>} {torch ? "Senter mati" : "Senter"}
              </button>
              <button type="button" onClick={() => setSound(v => !v)}
                style={{ ...control, display: "flex", justifyContent: "center", alignItems: "center", gap: 7, fontSize: 12 }}>
                {sound ? <Volume2 size={17}/> : <VolumeX size={17}/>} Suara {sound ? "aktif" : "mati"}
              </button>
              <button type="button" onClick={stopCamera}
                style={{ ...control, background: "#fff1f1", color: "#c23b3b", borderColor: "#ffd7d7", display: "flex", justifyContent: "center", alignItems: "center", gap: 7, fontSize: 12 }}>
                <CameraOff size={17}/> Matikan
              </button>
            </>}
        </div>
        {cameraError && <div style={{ marginTop: 10, padding: 11, borderRadius: 11, background: "#fff5e9", color: "#925d12", fontSize: 12, lineHeight: 1.5 }}>{cameraError}</div>}
        {notice && <div role="status" style={{ marginTop: 10, padding: 12, borderRadius: 11, background: noticeKind === "success" ? "#eaf8f1" : noticeKind === "error" ? "#fff1f1" : "#edf5ff", color: noticeKind === "success" ? "#14734f" : noticeKind === "error" ? "#b33333" : "#245caa", fontSize: 12, fontWeight: 650, display: "flex", alignItems: "center", gap: 8 }}>
          {noticeKind === "success" && <CheckCircle2 size={17}/>}
          {busy ? "Memproses hasil pemindaian..." : notice}
        </div>}
      </section>

      <section style={{ ...panel, marginBottom: 14 }}>
        <b style={{ display: "block", color: "#071b4a", fontSize: 14, marginBottom: 5 }}>Input QR manual</b>
        <p style={{ margin: "0 0 11px", color: "#8491a7", fontSize: 11 }}>Gunakan jika kamera perangkat tidak mendukung pemindaian otomatis.</p>
        <form onSubmit={e => { e.preventDefault(); void submitToken(manualToken); }} style={{ display: "flex", gap: 8 }}>
          <input value={manualToken} onChange={e => setManualToken(e.target.value)} placeholder="Masukkan token QR..." autoComplete="off" style={{ ...control, minWidth: 0, flex: 1 }}/>
          <button className="primary compact" disabled={busy || !manualToken.trim()} style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <Search size={15}/> Proses
          </button>
        </form>
      </section>

      <section style={panel}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 12 }}>
          <div><b style={{ color: "#071b4a", fontSize: 14 }}>Hasil Pemindaian</b><div style={{ color: "#8491a7", fontSize: 11, marginTop: 3 }}>Catatan terbaru pada sesi ini</div></div>
          <span style={{ background: "#edf5ff", color: "#176bd5", borderRadius: 20, padding: "6px 10px", fontSize: 11, fontWeight: 800 }}>{results.length} tercatat</span>
        </div>
        {!results.length
          ? <div style={{ padding: "26px 12px", textAlign: "center", color: "#9aa5b6", fontSize: 12 }}>
              <QrCode size={27} style={{ marginBottom: 8, opacity: .55 }}/>
              <div>Belum ada QR yang dipindai.</div>
            </div>
          : <div style={{ display: "grid", gap: 8 }}>
              {results.map((r, i) => <article key={r.fullName + r.at + i} style={{ display: "flex", alignItems: "center", gap: 10, padding: 11, border: "1px solid #e8edf5", borderRadius: 13 }}>
                <span style={{ width: 37, height: 37, borderRadius: 12, background: "#eaf8f1", color: "#16855f", display: "grid", placeItems: "center", flexShrink: 0 }}><CheckCircle2 size={20}/></span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: "block", color: "#17233d", fontSize: 12 }}>{r.fullName}</b>
                  <small style={{ display: "block", color: "#8491a7", fontSize: 10, marginTop: 3 }}>{r.identity || (r.personType === "student" ? "Nomor siswa —" : "Nomor pegawai —")} · {r.label}</small>
                </div>
                <time style={{ color: "#8491a7", fontSize: 10, whiteSpace: "nowrap" }}>{r.at}</time>
              </article>)}
            </div>}
      </section>
    </section>
  </main>;
}
