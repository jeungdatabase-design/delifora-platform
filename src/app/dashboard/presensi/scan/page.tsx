"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Camera, CameraOff, CheckCircle2, QrCode, Search } from "lucide-react";
import WorkspaceFrame from "@/components/WorkspaceFrame";

type ClassItem = { id: string; name: string; gradeName: string; academicYearId: string };
type ScanResult = { fullName: string; identity?: string | null; label: string; at: string };

export default function AttendanceQrScannerPage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanningRef = useRef(false);
  const busyRef = useRef(false);
  const lastCodeRef = useRef("");
  const [org, setOrg] = useState("");
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [classroomId, setClassroomId] = useState("");
  const [personType, setPersonType] = useState<"student" | "teacher">("student");
  const [date, setDate] = useState(() => {
    const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  });
  const [camera, setCamera] = useState(false);
  const [manualToken, setManualToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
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
        const a = await fetch("/api/attendance?organizationId=" + encodeURIComponent(membership.organization_id) + "&date=" + encodeURIComponent(date) + "&kind=students", { cache: "no-store" });
        const data = await a.json();
        if (!a.ok) throw new Error(data.error || "Data kelas gagal dimuat.");
        if (live) { setOrg(membership.organization_id); setClasses(data.classes || []); }
      } catch (e) { if (live) setNotice(e instanceof Error ? e.message : "Gagal memuat data."); }
    })();
    return () => { live = false; };
  }, [router, date]);

  const stopCamera = useCallback(() => {
    scanningRef.current = false;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamera(false);
  }, []);

  useEffect(() => () => {
    scanningRef.current = false;
    streamRef.current?.getTracks().forEach(track => track.stop());
  }, []);

  const submitToken = useCallback(async (token: string) => {
    if (!token.trim() || busyRef.current || !org) return;
    busyRef.current = true; setBusy(true); setNotice("");
    try {
      const r = await fetch("/api/attendance/scan", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ organizationId: org, classroomId: personType === "student" ? classroomId : "", date, token: token.trim(), personType })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "QR tidak dapat diproses.");
      const identity = data.person.studentNumber || data.person.employeeNumber || null;
      const label = personType === "student" ? data.className : "Guru · " + data.action;
      setResults(old => [{ fullName: data.person.fullName, identity, label, at: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) }, ...old].slice(0, 50));
      setManualToken("");
      setNotice(data.message);
    } catch (e) { setNotice(e instanceof Error ? e.message : "QR tidak dapat diproses."); }
    finally { busyRef.current = false; setBusy(false); }
  }, [org, classroomId, date, personType]);

  const startCamera = useCallback(async () => {
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) { setCameraError("Kamera tidak tersedia. Buka melalui HTTPS atau gunakan input QR manual."); return; }
    try {
      const detectorCtor = (window as any).BarcodeDetector;
      if (!detectorCtor) { setCameraError("Pemindai QR bawaan tidak didukung browser ini. Gunakan Chrome terbaru atau input QR manual."); return; }
      const supported = await detectorCtor.getSupportedFormats();
      if (!supported.includes("qr_code")) { setCameraError("Browser belum mendukung pembacaan QR. Gunakan input QR manual."); return; }
      const detector = new detectorCtor({ formats: ["qr_code"] });
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      scanningRef.current = true; setCamera(true);
      const scanFrame = async () => {
        if (!scanningRef.current || !videoRef.current || videoRef.current.readyState < 2) {
          if (scanningRef.current) requestAnimationFrame(scanFrame);
          return;
        }
        try {
          const codes = await detector.detect(videoRef.current);
          const value = codes?.[0]?.rawValue;
          if (value && value !== lastCodeRef.current && !busyRef.current) {
            lastCodeRef.current = value;
            await submitToken(value);
          }
          if (!value) lastCodeRef.current = "";
        } catch { /* ignore transient camera frame errors */ }
        if (scanningRef.current) requestAnimationFrame(scanFrame);
      };
      requestAnimationFrame(scanFrame);
    } catch (e) {
      stopCamera();
      setCameraError(e instanceof Error ? e.message : "Kamera tidak dapat dibuka. Periksa izin kamera.");
    }
  }, [submitToken, stopCamera]);

  return <WorkspaceFrame active="attendance">
    <header className="students-top"><button className="secondary" onClick={() => { stopCamera(); router.push("/dashboard/presensi"); }}><ArrowLeft size={16}/> Kembali</button><div className="school-brand"><span className="school-logo"><QrCode size={20}/></span><span><b>delifora</b><small>SMART ATTENDANCE</small></span></div></header>
    <section className="students-content">
      <div className="students-title"><div><span className="eyebrow">PRESENSI DIGITAL</span><h1>Scan QR</h1><p style={{ color: "#718096", marginTop: 5 }}>Scanner khusus Admin Sekolah untuk presensi siswa dan guru.</p></div></div>
      <section className="students-panel" style={{ padding: 16, marginBottom: 14 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
          <button type="button" className={personType === "student" ? "primary" : "secondary"} onClick={() => { setPersonType("student"); setClassroomId(""); }}>Presensi Siswa</button>
          <button type="button" className={personType === "teacher" ? "primary" : "secondary"} onClick={() => { setPersonType("teacher"); setClassroomId(""); }}>Presensi Guru</button>
        </div>
        <div className="student-form-grid">
          <label>Tanggal presensi<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
          {personType === "student" && <label>Filter kelas (opsional)<select value={classroomId} onChange={e => setClassroomId(e.target.value)}><option value="">Semua kelas aktif</option>{classes.map(c => <option key={c.id} value={c.id}>{c.gradeName} {c.name}</option>)}</select></label>}
        </div>
      </section>
      <section className="students-panel" style={{ padding: 16, marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 12 }}><h2 style={{ margin: 0, fontSize: 18 }}>Pemindai kamera</h2><span className="students-count">{camera ? "Kamera aktif" : "Kamera mati"}</span></div>
        {camera ? <div style={{ position: "relative", overflow: "hidden", borderRadius: 14, background: "#071b4a" }}><video ref={videoRef} muted playsInline style={{ display: "block", width: "100%", maxHeight: 380, objectFit: "cover" }}/><div style={{ position: "absolute", inset: "18% 14%", border: "2px solid #fff", borderRadius: 18, boxShadow: "0 0 0 999px #071b4a33", pointerEvents: "none" }}/><button className="secondary" onClick={stopCamera} style={{ width: "100%", justifyContent: "center", marginTop: 10 }}><CameraOff size={16}/> Matikan kamera</button></div> : <button className="primary" onClick={() => void startCamera()} style={{ width: "100%", justifyContent: "center" }}><Camera size={17}/> Aktifkan kamera belakang</button>}
        {cameraError && <div className="students-notice" style={{ marginTop: 10 }}>{cameraError}</div>}
        {notice && <div className="students-notice" style={{ marginTop: 10 }}>{notice}</div>}
      </section>
      <section className="students-panel" style={{ padding: 16, marginBottom: 14 }}>
        <h2 style={{ margin: "0 0 10px", fontSize: 18 }}>Input QR manual</h2>
        <form onSubmit={e => { e.preventDefault(); void submitToken(manualToken); }} style={{ display: "flex", gap: 8 }}>
          <input value={manualToken} onChange={e => setManualToken(e.target.value)} placeholder="Tempel token QR..." autoComplete="off" style={{ minWidth: 0, flex: 1 }} />
          <button className="primary compact" disabled={busy || !manualToken.trim()}><Search size={16}/> Proses</button>
        </form>
      </section>
      <section className="students-panel" style={{ padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}><h2 style={{ margin: 0, fontSize: 18 }}>Hasil pemindaian</h2><span className="students-count">{results.length} tercatat</span></div>
        {!results.length ? <div style={{ padding: 22, textAlign: "center", color: "#718096" }}>Belum ada QR dipindai.</div> : <div style={{ display: "grid", gap: 9 }}>{results.map((r, i) => <article key={r.fullName + r.at + i} style={{ display: "flex", alignItems: "center", gap: 10, padding: 12, border: "1px solid #e6eaf0", borderRadius: 12 }}><CheckCircle2 color="#16834a" size={22}/><div style={{ flex: 1, minWidth: 0 }}><b>{r.fullName}</b><small style={{ display: "block", color: "#718096" }}>{r.identity || (personType === "student" ? "NISN —" : "Nomor pegawai —")} · {r.label}</small></div><span style={{ fontSize: 12, color: "#718096" }}>{r.at}</span></article>)}</div>}
      </section>
    </section>
  </WorkspaceFrame>;
}
