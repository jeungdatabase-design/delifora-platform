"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Database, CalendarDays, Grid3X3, School } from "lucide-react";
import type { ReactNode } from "react";

const items = [
  { key: "home", label: "Beranda", short: "Beranda", href: "/dashboard", icon: Home },
  { key: "data", label: "Data Induk", short: "Data Induk", href: "/dashboard/data-induk", icon: Database },
  { key: "attendance", label: "Presensi", short: "Presensi", href: "/dashboard/presensi", icon: CalendarDays },
  { key: "more", label: "Layanan Lainnya", short: "Lainnya", href: "/dashboard/layanan", icon: Grid3X3 },
];

export default function WorkspaceFrame({ active, children }: { active: string; children: ReactNode }) {
  const pathname = usePathname();
  return <div className="workspace-layout">
    <aside className="workspace-sidebar">
      <Link href="/dashboard" className="workspace-brand">
        <span className="workspace-brand-mark"><School size={21}/></span>
        <span><b>delifora</b><small>RUANG LEMBAGA</small></span>
      </Link>
      <div className="workspace-org-label">RUANG KERJA</div>
      <nav aria-label="Navigasi utama">
        {items.map(item => { const Icon = item.icon; const selected = active === item.key || (item.key === "home" && pathname === "/dashboard"); return <Link key={item.key} href={item.href} className={selected ? "workspace-nav-link selected" : "workspace-nav-link"}><Icon size={19}/><span>{item.label}</span>{selected && <i/>}</Link>; })}
      </nav>
      <div className="workspace-sidebar-foot"><span className="workspace-foot-dot"/> Ruang kerja lembaga</div>
    </aside>
    <div className="workspace-main">{children}</div>
    <nav className="workspace-mobile-nav" aria-label="Navigasi utama">
      {items.map(item => { const Icon = item.icon; const selected = active === item.key || (item.key === "home" && pathname === "/dashboard"); return <Link key={item.key} href={item.href} className={selected ? "selected" : ""}><Icon size={19}/><span>{item.short}</span></Link>; })}
    </nav>
  </div>;
}
