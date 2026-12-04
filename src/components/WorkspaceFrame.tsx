"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Database, QrCode, School, CalendarDays, BookOpen, Users, GraduationCap, Bell } from "lucide-react";
import type { ReactNode } from "react";

const items = [
  { key: "home", label: "Beranda", short: "Beranda", href: "/dashboard", icon: Home },
  { key: "data", label: "Data Induk", short: "Data Induk", href: "/dashboard/data-induk", icon: Database },
  { key: "academic", label: "Akademik", short: "Akademik", href: "/dashboard/akademik", icon: BookOpen },
  { key: "classes", label: "Data Kelas", short: "Data Kelas", href: "/dashboard/data-kelas", icon: School },
  { key: "students", label: "Data Siswa", short: "Data Siswa", href: "/dashboard/peserta-didik", icon: GraduationCap },
  { key: "teachers", label: "Data Guru", short: "Data Guru", href: "/dashboard/guru", icon: Users },
  { key: "schedule", label: "Jadwal", short: "Jadwal", href: "/dashboard/jadwal", icon: CalendarDays },
  { key: "subjects", label: "Mata Pelajaran", short: "Mapel", href: "/dashboard/mapel", icon: BookOpen },
  { key: "attendance", label: "Scan", short: "Scan", href: "/dashboard/presensi/scan", icon: QrCode },
];
const mobileItems = [
  { key: "home", label: "Beranda", href: "/dashboard", icon: Home },
  { key: "attendance", label: "Scan", href: "/dashboard/presensi/scan", icon: QrCode },
  { key: "schedule", label: "Jadwal", href: "/dashboard/jadwal", icon: CalendarDays },
  { key: "notifications", label: "Notifikasi", href: "/dashboard/notifikasi", icon: Bell },
];

export default function WorkspaceFrame({ active, children }: { active: string; children: ReactNode }) {
  const pathname = usePathname();
  const isSelected = (key: string) => active === key || (key === "attendance" && pathname.startsWith("/dashboard/presensi")) || (key === "notifications" && pathname.startsWith("/dashboard/notifikasi"));
  return <div className="workspace-layout">
    <aside className="workspace-sidebar">
      <Link href="/dashboard" className="workspace-brand">
        <span className="workspace-brand-mark"><School size={21}/></span>
        <span><b>delifora</b><small>RUANG LEMBAGA</small></span>
      </Link>
      <div className="workspace-org-label">RUANG KERJA</div>
      <nav aria-label="Navigasi utama">
        {items.map(item => { const Icon = item.icon; const selected = isSelected(item.key) || (item.key === "home" && pathname === "/dashboard"); return <Link key={item.key} href={item.href} className={selected ? "workspace-nav-link selected" : "workspace-nav-link"}><Icon size={19}/><span>{item.label}</span>{selected && <i/>}</Link>; })}
      </nav>
      <div className="workspace-sidebar-foot"><span className="workspace-foot-dot"/> Ruang kerja lembaga</div>
    </aside>
    <div className="workspace-main">{children}</div>
    <nav className="workspace-mobile-nav" aria-label="Navigasi utama">
      {mobileItems.map(item => { const Icon = item.icon; const selected = isSelected(item.key) || (item.key === "home" && pathname === "/dashboard"); return <Link key={item.key} href={item.href} aria-current={selected ? "page" : undefined} className={selected ? "selected" : ""}><span className="workspace-mobile-icon"><Icon size={21} strokeWidth={selected ? 2.35 : 1.8}/></span><span className="workspace-mobile-label">{item.label}</span></Link>; })}
    </nav>
  </div>;
}
