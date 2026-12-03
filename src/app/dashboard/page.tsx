"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BookOpen, Building2, GraduationCap, LogOut, School, ShieldCheck, Users, Clock3, Layers3, CalendarDays } from "lucide-react";
import { neonAuthClient } from "@/lib/neon-auth/client";

type Entitlement = { code: string; enabled: boolean; type: string; limit: Record<string, unknown> };
type Subscription = {
  planCode: string;
  planName: string;
  status: string;
  trialEndsAt: string | null;
  endsAt: string | null;
  daysRemaining: number | null;
};
type SessionInfo = {
  authenticated: boolean;
  user?: { id: string; email?: string; name?: string };
  memberships?: Array<{
    id: string;
    organization_id: string;
    organization_name: string;
    status: string;
    subscription: Subscription | null;
    entitlements: Entitlement[];
  }>;
};

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date(value));
}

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
      {session?.memberships?.length ? session.memberships.map(item => {
        const subscription = item.subscription;
        const enabledModules = item.entitlements.filter(feature => feature.type === "module" && feature.enabled).length;
        const statusLabel = subscription?.status === "trial" ? "MASA UJI COBA" : subscription?.status === "active" ? "LANGGANAN AKTIF" : subscription?.status === "expired" ? "MASA AKSES BERAKHIR" : "LANGGANAN BELUM TERSEDIA";
        return <section className="school-panel" key={item.id}>
          <div className="school-welcome"><div><span className="school-status">KEANGGOTAAN AKTIF</span><h2>{item.organization_name}</h2><p>Administrasi akademik lembaga</p></div><div className="school-welcome-icon"><Building2 size={28}/></div></div>
          <div className="school-module-grid">
            <Link className="school-module-link" href="/dashboard/akademik"><BookOpen/><b>Akademik</b><small>Tahun ajaran, tingkat kelas, rombel, dan penempatan siswa · Kelola akademik</small></Link>
            <Link className="school-module-link" href="/dashboard/peserta-didik"><GraduationCap/><b>Peserta didik</b><small>Data dan administrasi siswa · Kelola data</small></Link>
            <Link className="school-module-link" href="/dashboard/guru"><Users/><b>Guru & tenaga pendidik</b><small>Data guru, kontak, status kepegawaian · Kelola pendidik</small></Link>
            <Link className="school-module-link" href="/dashboard/presensi"><CalendarDays/><b>Presensi</b><small>Absensi siswa dan guru · Catat kehadiran</small></Link>
            <div><ShieldCheck/><b>Hak akses</b><small>Keanggotaan terverifikasi</small></div>
          </div>
          <div className="school-module-grid">
            <div><Layers3/><b>Paket {subscription?.planName || "Belum ditentukan"}</b><small>{enabledModules} modul tersedia dari 14 modul utama</small></div>
            <div><Clock3/><b>{statusLabel}</b><small>{subscription?.status === "trial" ? `Berakhir ${formatDate(subscription.trialEndsAt)} · ${subscription.daysRemaining ?? 0} hari tersisa` : subscription?.status === "active" ? `Berlaku sampai ${formatDate(subscription.endsAt)}` : "Periksa status langganan lembaga"}</small></div>
          </div>
        </section>;
      }) : <section className="school-panel"><h3>Akses lembaga belum tersedia</h3><p>Belum ditemukan keanggotaan aktif untuk akun ini.</p></section>}
      <p className="school-footnote">Data ditampilkan berdasarkan sesi Neon Auth dan kebijakan keamanan database Neon.</p>
    </section>
  </main>;
}
