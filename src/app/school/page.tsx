"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, CalendarDays, GraduationCap, LogOut, RefreshCw, School, Users, UserRoundCheck, ShieldAlert } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Org = { id: string; name: string; institution_type: string; status: string };
type Counts = { years: number; classes: number; teachers: number; students: number; subjects: number };

const emptyCounts: Counts = { years: 0, classes: 0, teachers: 0, students: 0, subjects: 0 };

export default function SchoolDashboardPage() {
  const router = useRouter();
  const [org, setOrg] = useState<Org | null>(null);
  const [counts, setCounts] = useState<Counts>(emptyCounts);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState("Memeriksa akses lembaga...");

  async function load() {
    if (!supabase) { setNotice("Layanan belum terhubung."); setBusy(false); return; }
    setBusy(true);
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;
    if (!user) { router.replace("/"); return; }

    const { data: memberships, error: membershipError } = await supabase
      .from("df_memberships")
      .select("id,organization_id,status,df_organizations(id,name,institution_type,status)")
      .eq("user_id", user.id)
      .eq("status", "active");
    if (membershipError || !memberships?.length) {
      setOrg(null);
      setNotice("Akun ini belum memiliki keanggotaan lembaga yang aktif. Jika baru menerima undangan, selesaikan aktivasi terlebih dahulu.");
      setBusy(false);
      return;
    }

    const membership = memberships[0] as unknown as { id: string; organization_id: string; df_organizations: Org | Org[] | null };
    const organization = Array.isArray(membership.df_organizations) ? membership.df_organizations[0] : membership.df_organizations;
    if (!organization) { setNotice("Data lembaga tidak dapat ditemukan."); setBusy(false); return; }

    const { data: roleRows, error: roleError } = await supabase
      .from("df_membership_roles")
      .select("df_roles(code,name)")
      .eq("membership_id", membership.id);
    const roles = (roleRows ?? []).flatMap(row => {
      const value = row.df_roles as unknown as { code: string; name: string } | { code: string; name: string }[] | null;
      return Array.isArray(value) ? value : value ? [value] : [];
    });
    if (roleError || !roles.some(role => role.code === "school_admin")) {
      setOrg(null);
      setNotice("Akun belum memiliki peran administrator lembaga.");
      setBusy(false);
      return;
    }

    setOrg(organization);
    const tables = [
      ["df_academic_years", "years"],
      ["df_classrooms", "classes"],
      ["df_teachers", "teachers"],
      ["df_students", "students"],
      ["df_subjects", "subjects"],
    ] as const;
    const results = await Promise.all(tables.map(async ([table]) => {
      const { count, error } = await supabase!.from(table).select("id", { count: "exact", head: true }).eq("organization_id", organization.id);
      return error ? 0 : (count ?? 0);
    }));
    setCounts({ years: results[0], classes: results[1], teachers: results[2], students: results[3], subjects: results[4] });
    setNotice("");
    setBusy(false);
  }

  useEffect(() => { void load(); }, []);

  async function signOut() {
    await supabase?.auth.signOut();
    router.replace("/");
  }

  const cards = [
    { label: "Peserta didik", value: counts.students, icon: GraduationCap },
    { label: "Guru & tenaga pendidik", value: counts.teachers, icon: Users },
    { label: "Rombongan belajar", value: counts.classes, icon: School },
    { label: "Mata pelajaran", value: counts.subjects, icon: BookOpen },
    { label: "Tahun ajaran", value: counts.years, icon: CalendarDays },
  ];

  return <main className="school-shell">
    <header className="school-topbar">
      <div className="school-brand"><span className="school-logo"><School size={21}/></span><span><b>delifora</b><small>RUANG LEMBAGA</small></span></div>
      <button className="school-logout" onClick={signOut}><LogOut size={16}/> Keluar</button>
    </header>
    <section className="school-content">
      <div className="school-heading"><div><span className="eyebrow">DASHBOARD ADMINISTRATOR</span><h1>{org?.name ?? "Ruang Sekolah"}</h1><p>Kelola administrasi akademik lembaga dari satu tempat.</p></div><button className="secondary" onClick={() => void load()}><RefreshCw size={15}/> Muat ulang</button></div>
      {notice ? <div className="school-notice"><ShieldAlert size={18}/><span>{notice}</span></div> : null}
      {org ? <>
        <div className="school-welcome"><div><span className="school-status">LEMBAGA AKTIF</span><h2>Selamat datang di ruang administrasi.</h2><p>Ringkasan data akademik lembaga Anda.</p></div><div className="school-welcome-icon"><UserRoundCheck size={28}/></div></div>
        <div className="school-stats">{cards.map(card => { const Icon = card.icon; return <article key={card.label}><span>{card.label}</span><Icon size={19}/><strong>{busy ? "—" : card.value.toLocaleString("id-ID")}</strong><small>Data terdaftar</small></article>; })}</div>
        <section className="school-panel"><div><h3>Pengelolaan Akademik</h3><p>Fondasi data akademik lembaga telah terhubung dengan database.</p></div><div className="school-module-grid">
          <div><CalendarDays/><b>Tahun ajaran & semester</b><small>Pengaturan periode akademik</small></div>
          <div><School/><b>Kelas & rombongan belajar</b><small>Pengelompokan peserta didik</small></div>
          <div><Users/><b>Guru & tenaga pendidik</b><small>Data pendidik lembaga</small></div>
          <div><GraduationCap/><b>Data peserta didik</b><small>Identitas dan status siswa</small></div>
          <div><BookOpen/><b>Mata pelajaran</b><small>Daftar pelajaran lembaga</small></div>
        </div></section>
      </> : !busy ? <div className="school-panel school-empty"><h3>Akses belum tersedia</h3><p>Dashboard akan terbuka setelah undangan administrator diterima dan akun diaktifkan.</p><button className="secondary" onClick={() => router.replace("/")}>Kembali ke halaman masuk</button></div> : <div className="school-panel school-empty">Memeriksa keamanan akun...</div>}
      <p className="school-footnote">Data ditampilkan sesuai keanggotaan dan hak akses lembaga Anda.</p>
    </section>
  </main>;
}
