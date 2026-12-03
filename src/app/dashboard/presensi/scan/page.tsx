"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Camera, CameraOff, CheckCircle2, Flashlight, FlashlightOff,
  QrCode, Search, Volume2, VolumeX, ImagePlus
} from "lucide-react";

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
  const galleryRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanningRef = useRef(false);
  const busyRef = useRef(false);
  const lastCodeRef = useRef("");
  const frameRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [org, setOrg] = useState("");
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
        if (live) setOrg(membership.organization_id);
      } catch (e) {
        if (live) { setNotice(e instanceof Error ? e.message : "Gagal memuat data."); setNoticeKind("error"); }
      }
    })();
    return () => { live = false; };
  }, [router]);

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
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
  }, []);

  const feedback = useCallback(() => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.([80, 35, 80]);
    if (!sound) return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      void ctx.resume();
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.075, ctx.currentTime + 0.015);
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
          token: token.trim()
        })
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "QR tidak dapat diproses.");
      const identity = data.person?.studentNumber || data.person?.employeeNumber || null;
      const label = data.personType === "student" ? (data.className || "Siswa · Hadir") : "Guru · " + data.action;
      const at = new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setResults(old => [{
        fullName: data.person.fullName, identity, label, at, personType: data.personType
      }, ...old].slice(0, 40));
      setManualToken("");
      setNotice(data.message || "Absensi berhasil disimpan.");
      setNoticeKind("success");
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = setTimeout(() => setNotice(""), 2200);
      feedback();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "QR tidak dapat diproses.");
      setNoticeKind("error");
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      noticeTimerRef.current = setTimeout(() => setNotice(""), 3200);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(180);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [org, feedback]);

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
      // Some Android browsers omit torch from getCapabilities even when flash control works.
      setTorchAvailable(Boolean(track));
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
    if (!track) return;
    try {
      const next = !torch;
      try {
        await track.applyConstraints({ advanced: [{ torch: next } as any] } as MediaTrackConstraints);
      } catch {
        // Fallback for browsers that accept torch as a direct constraint.
        await track.applyConstraints({ torch: next } as MediaTrackConstraints);
      }
      setTorch(next);
    } catch {
      setTorch(false);
      setCameraError("Browser atau kamera ini tidak mengizinkan kontrol flash. Coba buka Delifora melalui Chrome dan izinkan akses kamera.");
    }
  }, [torch, torchAvailable]);

  useEffect(() => {
    if (org) void startCamera();
  }, [org, startCamera]);

  const scanGalleryImage = useCallback(async (file?: File) => {
    if (!file) return;
    try {
      const Detector = (window as any).BarcodeDetector;
      if (!Detector) throw new Error("Pemindai gambar tidak didukung browser ini.");
      const detector = new Detector({ formats: ["qr_code"] });
      const bitmap = await createImageBitmap(file);
      const codes = await detector.detect(bitmap);
      bitmap.close();
      const token = codes?.[0]?.rawValue;
      if (!token) throw new Error("QR tidak ditemukan pada gambar.");
      await submitToken(token);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Gambar tidak dapat dipindai.");
      setNoticeKind("error");
    }
  }, [submitToken]);

  return <main style={{ position: "fixed", inset: 0, zIndex: 1000, overflow: "hidden", background: "#07182b", color: "#fff" }}>
    <video ref={videoRef} muted playsInline autoPlay style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}/>
    <div style={{ position: "absolute", inset: 0, background: "rgba(3,13,29,.42)" }}/>
    <header style={{ position: "absolute", top: 0, left: 0, right: 0, padding: "max(22px, env(safe-area-inset-top)) 22px 12px", display: "grid", gridTemplateColumns: "42px 1fr 42px", alignItems: "center", zIndex: 2 }}>
      <button type="button" aria-label="Kembali" onClick={() => { stopCamera(); router.push("/dashboard/presensi"); }} style={{ width: 42, height: 42, border: 0, background: "transparent", color: "#fff", display: "grid", placeItems: "center" }}><ArrowLeft size={29}/></button>
      <b style={{ textAlign: "center", fontSize: 21, letterSpacing: ".5px" }}>SCAN ABSENSI</b>
      <span/>
    </header>

    <div style={{ position: "absolute", top: "15%", left: 20, right: 20, textAlign: "center", zIndex: 2, fontSize: 15, fontWeight: 500, textShadow: "0 1px 5px #000" }}>
      Arahkan kode QR untuk mencatat kehadiran.
    </div>

    <div style={{ position: "absolute", left: "50%", top: "48%", transform: "translate(-50%,-50%)", width: "min(70vw, 440px)", aspectRatio: "1", zIndex: 2, pointerEvents: "none" }}>
      <div style={{ position: "absolute", inset: 0, border: "1px solid rgba(255,255,255,.25)", boxShadow: "0 0 0 999px rgba(2,12,28,.12)" }}/>
      <i style={{ position: "absolute", left: -2, top: -2, width: 72, height: 72, borderTop: "7px solid white", borderLeft: "7px solid white" }}/>
      <i style={{ position: "absolute", right: -2, top: -2, width: 72, height: 72, borderTop: "7px solid white", borderRight: "7px solid white" }}/>
      <i style={{ position: "absolute", left: -2, bottom: -2, width: 72, height: 72, borderBottom: "7px solid white", borderLeft: "7px solid white" }}/>
      <i style={{ position: "absolute", right: -2, bottom: -2, width: 72, height: 72, borderBottom: "7px solid white", borderRight: "7px solid white" }}/>
    </div>

    <div style={{ position: "absolute", left: 0, right: 0, bottom: "12%", display: "flex", justifyContent: "space-between", alignItems: "center", padding: "0 9%", zIndex: 3 }}>
      <button type="button" aria-label="Senter" onClick={() => void toggleTorch()} disabled={!camera} style={{ width: 68, height: 68, borderRadius: "50%", border: 0, background: "#fff", color: torch ? "#1677ff" : "#1474b8", display: "grid", placeItems: "center", opacity: camera ? 1 : .5 }}>
        <Flashlight size={28} fill={torch ? "currentColor" : "none"}/>
      </button>
      <button type="button" aria-label="Pilih gambar QR" onClick={() => galleryRef.current?.click()} style={{ width: 68, height: 68, borderRadius: "50%", border: 0, background: "#fff", color: "#1474b8", display: "grid", placeItems: "center" }}>
        <ImagePlus size={27}/>
      </button>
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={e => { void scanGalleryImage(e.target.files?.[0]); e.currentTarget.value = ""; }}/>
    </div>

    {cameraError && <div role="alert" style={{ position: "absolute", left: 16, right: 16, bottom: "4%", zIndex: 4, borderRadius: 12, padding: 12, background: "#fff4e5", color: "#8b5410", fontSize: 12, textAlign: "center" }}>{cameraError}</div>}
    {notice && <div role="status" aria-live="polite" style={{ position: "absolute", top: "max(82px, calc(env(safe-area-inset-top) + 68px))", left: "50%", transform: "translateX(-50%)", zIndex: 5, width: "max-content", maxWidth: "calc(100% - 36px)", borderRadius: 999, padding: "9px 15px", background: noticeKind === "success" ? "rgba(12,112,76,.94)" : "rgba(155,48,48,.94)", color: "#fff", fontSize: 12, fontWeight: 650, textAlign: "center", boxShadow: "0 5px 18px rgba(0,0,0,.22)", backdropFilter: "blur(8px)", pointerEvents: "none" }}>{busy ? "Memproses QR..." : notice}</div>}
  </main>;
}
