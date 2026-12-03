"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ShieldCheck, Sparkles, LoaderCircle } from "lucide-react";
import { neonAuthClient } from "@/lib/neon-auth/client";

type SessionInfo = {
  authenticated: boolean;
  stage?: string;
  isPlatformSuperAdmin?: boolean;
  memberships?: Array<{ id: string; organization_id: string; organization_name: string }>;
};

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");

  async function routeByAccess() {
    const response = await fetch("/api/platform/session", { cache: "no-store" });
    if (!response.ok) return false;
    const info = await response.json() as SessionInfo;
    if (!info.authenticated) return false;
    if (info.isPlatformSuperAdmin) {
      router.replace("/platform");
      return true;
    }
    if (info.memberships?.length) {
      router.replace("/dashboard");
      return true;
    }
    setNotice("Akun sudah masuk, tetapi belum memiliki akses lembaga atau peran platform.");
    return true;
  }

  useEffect(() => {
    let active = true;
    void routeByAccess().finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setNotice("");
    let stage = "auth_sign_in_request";
    try {
      const { error: signInError } = await neonAuthClient.signIn.email({ email: email.trim(), password });
      if (signInError) {
        setNotice(signInError.message || "Email atau kata sandi tidak sesuai.");
        setSubmitting(false);
        return;
      }
      stage = "session_api_request";
      const response = await fetch("/api/platform/session", { cache: "no-store" });
      const sessionResult = await response.json() as SessionInfo & { error?: string; requestId?: string; stage?: string };
      if (!response.ok) {
        setNotice(response.status === 401
          ? "Login diterima, tetapi sesi belum terbaca. Muat ulang halaman lalu masuk kembali."
          : `Login diterima, tetapi pemeriksaan sesi gagal pada tahap: ${sessionResult.stage || "tidak diketahui"}. Kode: ${sessionResult.requestId?.slice(0, 8) || "tidak tersedia"}.`);
        setSubmitting(false);
        return;
      }
      const info = sessionResult;
      if (info.isPlatformSuperAdmin) router.replace("/platform");
      else if (info.memberships?.length) router.replace("/dashboard");
      else setNotice("Akun belum memiliki akses. Hubungi administrator platform.");
    } catch (error) {
      console.error("[login] request failed", { stage, errorName: error instanceof Error ? error.name : "UnknownError" });
      setNotice(stage === "auth_sign_in_request"
        ? "Permintaan login ke layanan autentikasi gagal diproses. Periksa koneksi atau coba lagi beberapa saat."
        : "Login diterima, tetapi layanan pemeriksaan sesi tidak dapat dihubungi. Silakan coba muat ulang.");
    } finally {
      setSubmitting(false);
    }
  }

  if (busy) return <main className="center"><section className="login-card"><div className="brand-mark"><LoaderCircle/></div><p className="muted">Memeriksa sesi Delifora...</p></section></main>;

  return <main className="center">
    <section className="login-card">
      <div className="brand-mark"><Sparkles/></div>
      <p className="eyebrow">DELIFORA PLATFORM</p>
      <h1>Ruang Kendali</h1>
      <p className="muted">Masuk untuk mengelola platform atau administrasi lembaga Anda.</p>
      <form onSubmit={signIn}>
        <label htmlFor="email">Email administrator</label>
        <input id="email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="nama@email.com" required/>
        <label htmlFor="password">Kata sandi</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Masukkan kata sandi" required/>
        <button className="primary full" disabled={submitting}>
          {submitting ? <><LoaderCircle size={16}/> Memeriksa akun...</> : <><ShieldCheck size={16}/> Masuk ke Delifora</>}
        </button>
      </form>
      {notice ? <p className="notice">{notice}</p> : null}
      <p className="register-login">Belum punya akun? <Link href="/daftar">Daftar dan buat lembaga</Link></p>
      <p className="footnote">Autentikasi dan sesi dikelola oleh Neon.</p>
    </section>
  </main>;
}
