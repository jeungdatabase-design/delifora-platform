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
    setNotice("Akun berhasil dibuka, tetapi belum terhubung dengan lembaga. Silakan hubungi pengelola.");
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
          ? "Akun berhasil dibuka, tetapi belum siap digunakan. Silakan muat ulang halaman dan coba masuk kembali."
          : `Akun berhasil dibuka, tetapi belum dapat disiapkan. Silakan coba lagi beberapa saat.`);
        setSubmitting(false);
        return;
      }
      const info = sessionResult;
      if (info.isPlatformSuperAdmin) router.replace("/platform");
      else if (info.memberships?.length) router.replace("/dashboard");
      else setNotice("Akun ini belum terhubung dengan lembaga. Silakan hubungi pengelola.");
    } catch (error) {
      console.error("[login] request failed", { stage, errorName: error instanceof Error ? error.name : "UnknownError" });
      setNotice(stage === "auth_sign_in_request"
        ? "Belum dapat masuk. Periksa koneksi internet, lalu coba lagi."
        : "Akun berhasil dibuka, tetapi halaman belum siap. Silakan muat ulang dan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  if (busy) return <main className="center"><section className="login-card"><div className="brand-mark"><LoaderCircle/></div><p className="muted">Menyiapkan halaman masuk...</p></section></main>;

  return <main className="center">
    <section className="login-card">
      <div className="brand-mark"><Sparkles/></div>
      <p className="eyebrow">DELIFORA PLATFORM</p>
      <h1>Selamat Datang</h1>
      <p className="muted">Masuk untuk melanjutkan pengelolaan lembaga Anda.</p>
      <form onSubmit={signIn}>
        <label htmlFor="email">Alamat email</label>
        <input id="email" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} placeholder="nama@email.com" required/>
        <label htmlFor="password">Kata sandi</label>
        <input id="password" type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Masukkan kata sandi" required/>
        <button className="primary full" disabled={submitting}>
          {submitting ? <><LoaderCircle size={16}/> Memeriksa akun...</> : <><ShieldCheck size={16}/> Masuk ke Delifora</>}
        </button>
      </form>
      {notice ? <p className="notice">{notice}</p> : null}
      <p className="register-login">Belum punya akun? <Link href="/daftar">Daftar dan buat lembaga</Link></p>
      <p className="footnote">Akun Anda terlindungi. Selamat bekerja.</p>
    </section>
  </main>;
}
