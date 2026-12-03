"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BookOpen, GraduationCap, Users, CalendarDays, Home, LogOut, School, ChevronRight, Clock3 } from "lucide-react";
import { neonAuthClient } from "@/lib/neon-auth/client";

type Subscription = { planCode: string; planName: string; status: string; trialEndsAt: string | null; endsAt: string | null; daysRemaining: number | null };
type SessionInfo = { authenticated: boolean; user?: { id: string; email?: string; name?: string }; memberships?: Array<{ id: string; organization_id: string; organization_name: string; status: string; subscription: Subscription | null }> };

function greeting() { const hour = new Date().getHours(); return hour < 11 ? "Selamat pagi" : hour < 15 ? "Selamat siang" : hour < 18 ? "Selamat sore" : "Selamat malam"; }
function formatToday() { return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date()); }
function formatDate(value: string | null) { return value ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(new Date(value)) : "—"; }

const apps = [
  { title: "Akademik", description: "Atur tahun ajaran dan kelas", href: "/dashboard/akademik", icon: BookOpen, color: "violet" },
  { title: "Peserta Didik", description: "Kelola data siswa", href: "/dashboard/peserta-didik", icon: GraduationCap, color: "blue" },
  { title: "Guru", description: "Data guru dan tenaga pendidik", href: "/dashboard/guru", icon: Users, color: "teal" },
  { title: "Kehadiran", description: "Catat kehadiran siswa dan guru", href: "/dashboard/presensi", icon: CalendarDays, color: "orange" },
];

export default function DashboardPage() {
  const router = useRouter();
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeOrg, setActiveOrg] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/api/platform/session", { cache: "no-store" })
      .then(async response => { if (!response.ok) { router.replace("/"); return null; } return await response.json() as SessionInfo; })
      .then(data => { if (active && data) setSession(data); })
      .catch(() => router.replace("/"))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router]);

  async function signOut() { await neonAuthClient.signOut(); router.replace("/"); }
  if (loading) return <main className="center"><section className="login-card">Sebentar, kami siapkan beranda...</section></main>;

  const memberships = session?.memberships ?? [];
  const selected = memberships[activeOrg] ?? memberships[0];
  const subscription = selected?.subscription;
  const userName = session?.user?.name || session?.user?.email?.split("@")[0] || "Sahabat Delifora";
  const firstName = userName.split(/[ ._-]/)[0];

  return <main className="skula-home">
    <header className="skula-header">
      <Link href="/dashboard" className="skula-brand" aria-label="Delifora Beranda"><span className="skula-mark"><School size={23}/></span><span><b>delifora</b><small>RUANG LEMBAGA</small></span></Link>
      <div className="skula-header-actions"><button className="skula-icon-button" aria-label="Keluar" onClick={signOut}><LogOut size={19}/></button><span className="skula-avatar">{firstName.slice(0,1).toUpperCase()}</span></div>
    </header>
    <div className="skula-page">
      {memberships.length > 1 && <label className="skula-school-picker"><span>Pilih lembaga</span><select value={activeOrg} onChange={event => setActiveOrg(Number(event.target.value))}>{memberships.map((item,index)=><option value={index} key={item.id}>{item.organization_name}</option>)}</select></label>}
      {selected ? <>
        <section className="skula-greeting"><div><span className="skula-kicker">BERANDA</span><h1>{greeting()}, {firstName} 👋</h1><p>{formatToday()}</p></div><div className="skula-date-icon"><School size={25}/></div></section>
        <section className="skula-school-card"><div className="skula-school-symbol"><School size={22}/></div><div className="skula-school-name"><small>LEMBAGA ANDA</small><b>{selected.organization_name}</b><span>Semua kegiatan sekolah dalam satu tempat</span></div><ChevronRight size={19}/></section>
        <div className="skula-section-title"><div><h2>Aplikasi</h2><p>Pilih layanan yang ingin dibuka</p></div></div>
        <section className="skula-app-grid">{apps.map(app => { const Icon = app.icon; return <Link href={app.href} className="skula-app-tile" key={app.href}><span className={"skula-app-icon "+app.color}><Icon size={27}/></span><b>{app.title}</b><small>{app.description}</small></Link>; })}</section>
        <section className="skula-plan-card"><div className="skula-plan-icon"><Clock3 size={21}/></div><div className="skula-plan-copy"><small>PAKET LEMBAGA</small><b>{subscription?.planName || "Paket belum tersedia"}</b><span>{subscription?.status === "trial" ? "Masa coba sampai "+formatDate(subscription.trialEndsAt) : subscription?.status === "active" ? "Aktif sampai "+formatDate(subscription.endsAt) : "Lihat informasi paket lembaga"}</span></div>{subscription?.status === "trial" && <span className="skula-days">{subscription.daysRemaining ?? 0} hari lagi</span>}</section>
      </> : <section className="skula-empty"><div className="skula-empty-icon"><School size={30}/></div><h2>Lembaga belum tersedia</h2><p>Akun ini belum terhubung dengan lembaga. Silakan hubungi pengelola untuk mendapatkan akses.</p></section>}
    </div>
    <nav className="skula-bottom-nav" aria-label="Navigasi utama"><Link className="active" href="/dashboard"><Home size={21}/><span>Beranda</span></Link><Link href="/dashboard/akademik"><BookOpen size={21}/><span>Akademik</span></Link><Link href="/dashboard/peserta-didik"><GraduationCap size={21}/><span>Siswa</span></Link><Link href="/dashboard/guru"><Users size={21}/><span>Guru</span></Link><Link href="/dashboard/presensi"><CalendarDays size={21}/><span>Presensi</span></Link></nav>
  </main>;
}
