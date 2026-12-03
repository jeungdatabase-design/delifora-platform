"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, CreditCard, Layers3, LogOut, ShieldCheck, Sparkles } from "lucide-react";
import { neonAuthClient } from "@/lib/neon-auth/client";

type SessionInfo = { authenticated: boolean; isPlatformSuperAdmin?: boolean; user?: { email?: string; name?: string } };

export default function PlatformPage() {
  const router = useRouter();
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/platform/session", { cache: "no-store" })
      .then(async response => {
        if (!response.ok) { router.replace("/"); return null; }
        const data = await response.json() as SessionInfo;
        if (!data.isPlatformSuperAdmin) { router.replace("/dashboard"); return null; }
        return data;
      })
      .then(data => { if (active && data) setSession(data); })
      .catch(() => router.replace("/"))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router]);

  async function signOut() {
    await neonAuthClient.signOut();
    router.replace("/");
  }

  if (loading) return <main className="center"><section className="login-card">Memeriksa hak akses Super Admin...</section></main>;

  return <main className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark small"><Sparkles/></span><span><b>delifora</b><small>PLATFORM CONTROL</small></span></div>
      <nav><button className="selected"><ShieldCheck/>Ringkasan</button><button disabled><Building2/>Sekolah & Madrasah</button><button disabled><CreditCard/>Langganan</button><button disabled><Layers3/>Paket & Fitur</button></nav>
      <div className="side-bottom"><ShieldCheck/>Akses Super Admin terverifikasi</div>
    </aside>
    <section className="main-area">
      <header className="topbar"><div><span className="eyebrow">PLATFORM ADMINISTRATION</span><h2>Ruang Kendali</h2></div><div className="user-area"><span>{session?.user?.name || session?.user?.email || "Super Admin"}</span><button className="logout" onClick={signOut}><LogOut size={16}/> Keluar</button></div></header>
      <div className="content">
        <div className="welcome"><div><span className="pill">SUPER ADMIN</span><h1>Selamat datang di Delifora.</h1><p>Identitas dan hak akses akun telah diverifikasi melalui Neon Auth.</p></div><div className="welcome-icon"><Sparkles/></div></div>
        <section className="panel"><div className="panel-head"><div><h3>Fondasi platform sedang disiapkan</h3><p>Database Neon dan pemeriksaan hak akses sudah terhubung. Modul pengelolaan organisasi, langganan, serta paket sedang dipindahkan ke API Neon yang aman.</p></div></div><p className="notice">Panel ini belum menampilkan atau mengubah data produksi. Modul akan diaktifkan setelah kebijakan akses database dan seluruh operasi backend selesai diuji.</p></section>
      </div>
    </section>
  </main>;
}
