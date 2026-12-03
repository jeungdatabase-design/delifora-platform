"use client";

import Link from "next/link";
import { BookOpen, GraduationCap, Users, ArrowRight, Database } from "lucide-react";
import WorkspaceFrame from "@/components/WorkspaceFrame";

const sections = [
  { title: "Akademik", description: "Tahun ajaran, tingkat pendidikan, kelas, dan rombongan belajar.", href: "/dashboard/akademik", icon: BookOpen, tone: "violet", note: "Struktur pendidikan" },
  { title: "Peserta Didik", description: "Biodata siswa, nomor induk, penempatan kelas, dan status siswa.", href: "/dashboard/peserta-didik", icon: GraduationCap, tone: "blue", note: "Data siswa" },
  { title: "Guru & Tenaga Kependidikan", description: "Biodata guru, nomor pegawai, jabatan, dan status kepegawaian.", href: "/dashboard/guru", icon: Users, tone: "teal", note: "Data pendidik" },
];

export default function DataIndukPage() {
  return <WorkspaceFrame active="data">
    <main className="students-content" style={{ maxWidth: 980, paddingTop: 28 }}>
      <div style={{ marginBottom: 22 }}>
        <span className="eyebrow">PUSAT DATA LEMBAGA</span>
        <h1 style={{ color: "#071b4a", fontSize: 28, margin: "7px 0" }}>Data Induk</h1>
        <p style={{ color: "#71809b", fontSize: 14, margin: 0, lineHeight: 1.65 }}>Semua data dasar lembaga dikelola dari satu tempat. Pilih bagian yang ingin Anda kelola.</p>
      </div>
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))", gap: 14 }}>
        {sections.map(section => { const Icon = section.icon; return <Link key={section.href} href={section.href} style={{ display: "flex", flexDirection: "column", gap: 14, minHeight: 205, padding: 20, border: "1px solid #e8edf5", borderRadius: 20, background: "#fff", boxShadow: "0 8px 30px rgba(7,27,74,.045)", textDecoration: "none", color: "inherit" }}>
          <span style={{ width: 54, height: 54, borderRadius: 16, display: "grid", placeItems: "center", background: section.tone === "violet" ? "#f0eaff" : section.tone === "blue" ? "#e8f2ff" : "#e5f8f5", color: section.tone === "violet" ? "#7544d8" : section.tone === "blue" ? "#1677ff" : "#159b8c" }}><Icon size={26}/></span>
          <span style={{ display: "grid", gap: 6, flex: 1 }}>
            <small style={{ color: "#8a96aa", fontSize: 10, fontWeight: 800, letterSpacing: ".09em" }}>{section.note.toUpperCase()}</small>
            <b style={{ color: "#10234a", fontSize: 17 }}>{section.title}</b>
            <span style={{ color: "#7a879c", fontSize: 12, lineHeight: 1.6 }}>{section.description}</span>
          </span>
          <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", color: "#1677ff", fontSize: 12, fontWeight: 750 }}>Buka data <ArrowRight size={17}/></span>
        </Link>; })}
      </section>
      <div style={{ marginTop: 18, padding: 15, borderRadius: 14, background: "#f1f6ff", color: "#526783", fontSize: 12, lineHeight: 1.6 }}>
        <b style={{ color: "#164b91" }}>Satu sumber data.</b> Data siswa, guru, dan akademik tetap tersimpan sesuai jenisnya. Modul lain seperti Presensi menggunakan data yang sama agar tidak perlu mengisi ulang.
      </div>
    </main>
  </WorkspaceFrame>;
}
