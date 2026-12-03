"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Building2, GraduationCap, LogOut, School, ShieldCheck, Users } from "lucide-react";
import { neonAuthClient } from "@/lib/neon-auth/client";

type SessionInfo = {
  authenticated: boolean;
  user?: { id: string; email?: string; name?: string };
  memberships?: Array<{ id: string; organization_id: string; organization_name: string; status: string }>;
};

export default function DashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/platform/session", { cache: "no-store" })
      .then(async response => {
        if (!response.ok) { router.replace("/"); return null; }
        return await response.json() as SessionInfo;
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

  if (loading) return <main className="center"><section className="login-card">Memeriksa akses lembaga...</section></main>;

  return <main className="school-shell">
    <header className="school-topbar">
      <div className="school-brand"><span className="school-logo"><School size={21}/></span><span><b>delifora</b><small>RUANG LEMBAGA</small></span></div>
      <button className="school-logout" onClick={signOut}><LogOut size={16}/> Keluar</button>
    </header>
    <section className="school-content">
      <div className="school-heading"><div><span className="eyebrow">DASHBOARD ADMINISTRATOR</span><h1>Ruang Lembaga</h1><p>{session?.user?.name || session?.user?.email || "Administrator"} · Akses terverifikasi melalui Neon</p></div></div>
      {session?.memberships?.length ? session.memberships.map(item => <section className="school-panel" key={item.id}>
        <div className="school-welcome"><div><span className="school-status">KEANGGOTAAN AKTIF</span><h2>{item.organization_name}</h2><p>Administrasi akademik lembaga</p></div><div className="school-welcome-icon"><Building2 size={28}/></div></div>
        <div className="school-module-grid">
          <div><BookOpen/><b>Akademik</b><small>Tahun ajaran, semester, dan mata pelajaran</small></div>
          <div><GraduationCap/><b>Peserta didik</b><small>Data dan administrasi siswa</small></div>
          <div><Users/><b>Guru & tenaga pendidik</b><small>Data pendidik lembaga</small></div>
          <div><ShieldCheck/><b>Hak akses</b><small>Keanggotaan terverifikasi</small></div>
        </div>
      </section>) : <section className="school-panel"><h3>Akses lembaga belum tersedia</h3><p>Belum ditemukan keanggotaan aktif untuk akun ini.</p></section>}
      <p className="school-footnote">Data ditampilkan berdasarkan sesi Neon Auth dan kebijakan keamanan database Neon.</p>
    </section>
  </main>;
}
