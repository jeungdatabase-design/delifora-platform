"use client";

import Link from "next/link";
import { School, ArrowRight } from "lucide-react";
import WorkspaceFrame from "@/components/WorkspaceFrame";

export default function DataIndukPage() {
  return <WorkspaceFrame active="data">
    <main className="students-content" style={{ maxWidth: 980, paddingTop: 20 }}>
      <div style={{ marginBottom: 18 }}>
        <span className="eyebrow">PUSAT DATA LEMBAGA</span>
        <h1 style={{ color: "#071b4a", fontSize: 28, margin: "7px 0" }}>Data Induk</h1>
        <p style={{ color: "#7a879c", fontSize: 13, margin: 0 }}>Pusat pengelolaan data kelas dan rombongan belajar.</p>
      </div>
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,280px),1fr))", gap: 10 }}>
        <Link href="/dashboard/akademik" style={{ display: "flex", flexDirection: "row", alignItems: "center", gap: 12, minHeight: 0, padding: 16, border: "1px solid #e8edf5", borderRadius: 20, background: "#fff", boxShadow: "0 8px 30px rgba(7,27,74,.045)", textDecoration: "none", color: "inherit" }}>
          <span style={{ width: 46, height: 46, minWidth: 46, borderRadius: 14, display: "grid", placeItems: "center", background: "#e8f2ff", color: "#1677ff" }}><School size={23}/></span>
          <span style={{ display: "grid", gap: 4, flex: 1, minWidth: 0 }}>
            <small style={{ color: "#8a96aa", fontSize: 10, fontWeight: 800, letterSpacing: ".09em" }}>DATA AKADEMIK</small>
            <b style={{ color: "#10234a", fontSize: 15 }}>Data Kelas</b>
            <span style={{ color: "#7a879c", fontSize: 11, lineHeight: 1.45 }}>Kelola tahun ajaran, tingkat kelas, rombongan belajar, dan penempatan siswa.</span>
          </span>
          <span style={{ display: "flex", alignItems: "center", color: "#1677ff", flexShrink: 0 }}><ArrowRight size={17}/></span>
        </Link>
      </section>
    </main>
  </WorkspaceFrame>;
}
