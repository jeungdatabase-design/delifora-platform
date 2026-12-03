"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { Activity, Building2, CreditCard, LayoutDashboard, LogOut, ShieldCheck, Sparkles, Layers3, RefreshCw } from "lucide-react";

type Row = Record<string, unknown>;
type PageKey = "overview" | "organizations" | "subscriptions" | "plans" | "activity";
const sections: { key: PageKey; label: string; table: string; icon: typeof LayoutDashboard }[] = [
  { key: "overview", label: "Ringkasan", table: "", icon: LayoutDashboard },
  { key: "organizations", label: "Sekolah & Madrasah", table: "df_organizations", icon: Building2 },
  { key: "subscriptions", label: "Langganan", table: "df_subscriptions", icon: CreditCard },
  { key: "plans", label: "Paket & Fitur", table: "df_plans", icon: Layers3 },
  { key: "activity", label: "Aktivitas", table: "df_audit_logs", icon: Activity }
];
const pretty = (value: unknown) => value == null ? "—" : typeof value === "object" ? JSON.stringify(value) : String(value);

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState("");
  const [page, setPage] = useState<PageKey>("overview");
  const [rows, setRows] = useState<Row[]>([]);
  const [counts, setCounts] = useState({ organizations: 0, subscriptions: 0, plans: 0, activity: 0 });
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [schoolName, setSchoolName] = useState("");
  const [schoolType, setSchoolType] = useState("madrasah");
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [planPrice, setPlanPrice] = useState("0");
  const [planTrial, setPlanTrial] = useState("14");
  const [planActive, setPlanActive] = useState(true);
  const [savingPlan, setSavingPlan] = useState(false);

  async function loadOverview() {
    if (!supabase) return;
    const [orgs, subs, plans, logs] = await Promise.all([
      supabase.from("df_organizations").select("*", { count: "exact" }).order("created_at", { ascending: false }).limit(100),
      supabase.from("df_subscriptions").select("*", { count: "exact", head: true }),
      supabase.from("df_plans").select("*", { count: "exact", head: true }),
      supabase.from("df_audit_logs").select("*", { count: "exact", head: true })
    ]);
    setCounts({ organizations: orgs.count ?? 0, subscriptions: subs.count ?? 0, plans: plans.count ?? 0, activity: logs.count ?? 0 });
    if (orgs.error) setNotice("Data organisasi belum dapat dimuat: " + orgs.error.message);
    else setRows((orgs.data ?? []) as Row[]);
  }

  async function loadSection(nextPage: PageKey) {
    setPage(nextPage); setNotice("");
    if (!supabase) return;
    const table = sections.find(item => item.key === nextPage)?.table;
    if (!table) { await loadOverview(); return; }
    setLoading(true);
    let result;
    if (nextPage === "subscriptions") {
      result = await supabase.from("df_subscriptions")
        .select("id,status,starts_at,trial_ends_at,ends_at,created_at,df_organizations(name,slug),df_plans(name,code,price_amount,currency,billing_interval)")
        .order("created_at", { ascending: false }).limit(100);
    } else if (nextPage === "plans") {
      result = await supabase.from("df_plans")
        .select("id,name,code,description,price_amount,currency,billing_interval,trial_days,is_active,df_plan_features(feature_code,is_enabled,limit_value)")
        .order("price_amount", { ascending: true }).limit(100);
    } else {
      result = await supabase.from(table).select("*").order("created_at", { ascending: false }).limit(100);
    }
    const { data, error } = result;
    setLoading(false);
    if (error) { setRows([]); setNotice("Belum dapat memuat " + sections.find(item => item.key === nextPage)?.label + ": " + error.message); return; }
    setRows((data ?? []) as Row[]);
  }

  function choosePlan(plan: Row) {
    setSelectedPlanId(String(plan.id ?? ""));
    setPlanPrice(String(plan.price_amount ?? 0));
    setPlanTrial(String(plan.trial_days ?? 14));
    setPlanActive(Boolean(plan.is_active));
  }

  async function savePlan(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || !selectedPlanId) return;
    const price = Number(planPrice);
    const trial = Number(planTrial);
    if (!Number.isSafeInteger(price) || price < 0 || !Number.isInteger(trial) || trial < 0 || trial > 90) {
      setNotice("Periksa harga dan durasi trial. Trial maksimal 90 hari."); return;
    }
    setSavingPlan(true); setNotice("");
    const { error } = await supabase.rpc("df_admin_update_plan", {
      p_plan_id: selectedPlanId, p_price_amount: price, p_trial_days: trial, p_is_active: planActive
    });
    setSavingPlan(false);
    if (error) { setNotice("Paket belum berhasil diperbarui: " + error.message); return; }
    setNotice("Pengaturan paket berhasil disimpan.");
    await loadSection("plans");
  }

  async function toggleFeature(planId: string, featureCode: string, enabled: boolean) {
    if (!supabase) return;
    setNotice("");
    const { error } = await supabase.rpc("df_admin_set_plan_feature", {
      p_plan_id: planId, p_feature_code: featureCode, p_is_enabled: enabled
    });
    if (error) { setNotice("Fitur belum berhasil diubah: " + error.message); return; }
    setNotice("Fitur paket berhasil diperbarui.");
    await loadSection("plans");
  }

  async function createOrganization(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setCreating(true); setNotice("");
    const { data, error } = await supabase.functions.invoke("df-provision-school", {
      body: { name: schoolName, institution_type: schoolType, admin_name: adminName, admin_email: adminEmail }
    });
    setCreating(false);
    if (error || !data?.ok) { setNotice(data?.error || error?.message || "Pendaftaran lembaga belum berhasil."); return; }
    setNotice(data.message || "Lembaga berhasil ditambahkan.");
    setShowCreate(false); setSchoolName(""); setAdminName(""); setAdminEmail("");
    await loadSection("organizations");
  }

  async function verifySession() {
    if (!supabase) return;
    const { data } = await supabase.auth.getUser();
    if (!data.user) { setProfile(""); return; }
    const { data: admin, error } = await supabase.from("df_platform_admins").select("user_id,role").eq("user_id", data.user.id).eq("role", "super_admin").maybeSingle();
    if (error) { setProfile(""); setNotice("Hak akses akun belum dapat diverifikasi."); return; }
    if (!admin) {
      const { data: memberships, error: membershipError } = await supabase.from("df_memberships").select("id,status").eq("user_id", data.user.id);
      if (!membershipError && memberships?.some(item => item.status === "active")) {
        router.replace("/school"); return;
      }
      await supabase.auth.signOut(); setProfile("");
      setNotice(!membershipError && memberships?.some(item => item.status === "invited")
        ? "Undangan lembaga Anda belum diaktifkan. Buka tautan undangan dari email untuk menyelesaikan pendaftaran."
        : "Akun ini belum memiliki akses ke ruang administrasi.");
      return;
    }
    setProfile(data.user.email ?? "Super Admin");
    await loadOverview();
  }

  useEffect(() => { if (isSupabaseConfigured) void verifySession(); }, []);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setLoading(true); setNotice("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) { setNotice("Login belum berhasil. Periksa email dan kata sandi."); return; }
    await verifySession();
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut(); setProfile(""); setRows([]); setPage("overview"); setNotice("Anda telah keluar.");
  }

  if (!isSupabaseConfigured) return <main className="center"><section className="login-card"><div className="brand-mark"><Sparkles /></div><p className="eyebrow">DELIFORA PLATFORM</p><h1>Konfigurasi belum lengkap</h1><p className="muted">Tambahkan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY pada Environment Variables Vercel atau file .env.local.</p></section></main>;

  if (!profile) return <main className="center"><section className="login-card"><div className="brand-mark"><ShieldCheck /></div><p className="eyebrow">DELIFORA PLATFORM</p><h1>Ruang Kendali</h1><p className="muted">Masuk sebagai Super Admin atau administrator lembaga menggunakan akun yang terdaftar.</p><form onSubmit={signIn}><label>Email administrator</label><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email administrator" required/><label>Kata sandi</label><input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Masukkan kata sandi" required/><button className="primary full" disabled={loading}>{loading ? "Memeriksa akun..." : "Masuk ke ruang kendali"}</button></form>{notice && <p className="notice">{notice}</p>}<p className="footnote">Akses terbatas untuk administrator platform.</p></section></main>;

  const title = sections.find(item => item.key === page)?.label ?? "Ringkasan";
  const listColumns = page === "organizations" ? ["name", "status", "created_at"] : page === "subscriptions" ? ["df_organizations", "df_plans", "status", "starts_at", "trial_ends_at", "ends_at"] : page === "plans" ? ["name", "code", "price_amount", "billing_interval", "trial_days", "is_active", "df_plan_features"] : ["action", "entity", "created_at"];
  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark small"><Sparkles /></span><span><b>delifora</b><small>PLATFORM CONTROL</small></span></div><nav>{sections.map(item => { const Icon = item.icon; return <button key={item.key} className={page === item.key ? "selected" : ""} onClick={() => void loadSection(item.key)}><Icon/>{item.label}</button>; })}</nav><div className="side-bottom"><ShieldCheck/>Sistem administrasi terproteksi</div></aside><section className="main-area"><header className="topbar"><div><span className="eyebrow">PLATFORM ADMINISTRATION</span><h2>{title}</h2></div><div className="user-area"><span>{profile}</span><button className="logout" onClick={signOut}><LogOut size={16}/> Keluar</button></div></header><div className="content">{page === "overview" ? <><div className="welcome"><div><span className="pill">SUPER ADMIN</span><h1>Selamat datang kembali.</h1><p>Pantau organisasi dan layanan Delifora dari satu tempat.</p></div><div className="welcome-icon"><Sparkles/></div></div><div className="stats"><article><span>Total Sekolah</span><Building2/><strong>{counts.organizations}</strong><small>Organisasi terdaftar</small></article><article><span>Langganan</span><CreditCard/><strong>{counts.subscriptions}</strong><small>Data langganan tercatat</small></article><article><span>Paket</span><Layers3/><strong>{counts.plans}</strong><small>Paket terdaftar</small></article></div><section className="panel"><div className="panel-head"><div><h3>Sekolah & Madrasah Terbaru</h3><p>Organisasi yang tercatat di platform</p></div><button className="secondary" onClick={() => void loadOverview()}><RefreshCw size={14}/> Muat ulang</button></div><DataTable rows={rows} columns={["name","status","created_at"]}/></section></> : <section className="panel"><div className="panel-head"><div><h3>{title}</h3><p>{page === "subscriptions" ? "Paket aktif, masa trial, dan periode langganan setiap lembaga" : page === "plans" ? "Harga dan daftar fitur yang tersedia pada setiap paket" : "Data dari database Delifora"}</p></div><div className="panel-actions">{page === "organizations" && <button className="primary compact" onClick={() => setShowCreate(v => !v)}>{showCreate ? "Tutup formulir" : "+ Tambah lembaga"}</button>}<button className="secondary" onClick={() => void loadSection(page)}><RefreshCw size={14}/> Muat ulang</button></div></div>{page === "organizations" && showCreate && <form className="create-form" onSubmit={createOrganization}><div className="form-heading"><h3>Daftarkan sekolah atau madrasah</h3><p>Administrator akan menerima undangan melalui email jika akun belum terdaftar.</p></div><div className="form-grid"><label>Nama lembaga<input value={schoolName} onChange={e => setSchoolName(e.target.value)} minLength={3} maxLength={140} required placeholder="Contoh: MTs Anwarul Hidayah"/></label><label>Jenis lembaga<select value={schoolType} onChange={e => setSchoolType(e.target.value)}><option value="madrasah">Madrasah</option><option value="school">Sekolah</option><option value="course">Lembaga kursus</option><option value="other">Lainnya</option></select></label><label>Nama administrator<input value={adminName} onChange={e => setAdminName(e.target.value)} minLength={2} maxLength={100} required placeholder="Nama lengkap"/></label><label>Email administrator<input type="email" value={adminEmail} onChange={e => setAdminEmail(e.target.value)} required placeholder="admin@sekolah.id"/></label></div><button className="primary" disabled={creating}>{creating ? "Mendaftarkan lembaga..." : "Daftarkan lembaga"}</button></form>}{page === "plans" && !loading && <div className="plan-management">
  <div className="form-heading"><h3>Pengaturan paket</h3><p>Pilih paket untuk mengubah harga, masa trial, status, dan akses fitur.</p></div>
  <div className="plan-picker">{rows.map(plan => <button type="button" key={String(plan.id)} className={selectedPlanId === String(plan.id) ? "plan-choice active" : "plan-choice"} onClick={() => choosePlan(plan)}><b>{String(plan.name ?? plan.code)}</b><span>Rp{new Intl.NumberFormat("id-ID").format(Number(plan.price_amount ?? 0))} / bulan</span></button>)}</div>
  {selectedPlanId && (() => {
    const selected = rows.find(item => String(item.id) === selectedPlanId);
    const features = Array.isArray(selected?.df_plan_features) ? selected.df_plan_features as Row[] : [];
    return <div className="plan-editor">
      <form className="form-grid" onSubmit={savePlan}>
        <label>Harga per bulan (Rupiah)<input type="number" min="0" step="1000" value={planPrice} onChange={e => setPlanPrice(e.target.value)} required/></label>
        <label>Masa trial (hari)<input type="number" min="0" max="90" value={planTrial} onChange={e => setPlanTrial(e.target.value)} required/></label>
        <label className="inline-check"><input type="checkbox" checked={planActive} onChange={e => setPlanActive(e.target.checked)}/> Paket aktif dan dapat digunakan</label>
        <div><button className="primary" disabled={savingPlan}>{savingPlan ? "Menyimpan..." : "Simpan pengaturan paket"}</button></div>
      </form>
      <div className="feature-editor"><h4>Fitur yang termasuk paket</h4>{features.map(feature => <label key={String(feature.feature_code)} className="feature-row"><span>{String(feature.feature_code).replaceAll(".", " · ").replaceAll("_", " ")}</span><input type="checkbox" checked={Boolean(feature.is_enabled)} onChange={e => void toggleFeature(selectedPlanId, String(feature.feature_code), e.target.checked)}/></label>)}</div>
    </div>;
  })()}
</div>}
{loading ? <div className="empty">Memuat data...</div> : <DataTable rows={rows} columns={listColumns}/ >}</section>}{notice && <p className="notice">{notice}</p>}<p className="footnote">Modul ini saat ini menyediakan tampilan data. Aksi perubahan data dan alur provisioning sekolah akan diaktifkan setelah kontrak backend diverifikasi.</p></div></section></main>;
}

const columnLabels: Record<string, string> = {
  name: "Nama lembaga", status: "Status", created_at: "Dibuat",
  df_organizations: "Lembaga", df_plans: "Paket", starts_at: "Mulai",
  trial_ends_at: "Trial berakhir", ends_at: "Langganan berakhir",
  code: "Kode paket", price_amount: "Harga (Rp)", billing_interval: "Periode",
  trial_days: "Trial (hari)", is_active: "Aktif", df_plan_features: "Fitur paket",
  action: "Aktivitas", entity: "Objek"
};
function displayCell(key: string, value: unknown): string {
  if (key === "price_amount" && typeof value === "number") return new Intl.NumberFormat("id-ID").format(value);
  if (key === "df_organizations" && value && typeof value === "object") {
    const item = value as Record<string, unknown>; return String(item.name ?? item.slug ?? "—");
  }
  if (key === "df_plans" && value && typeof value === "object") {
    const item = value as Record<string, unknown>;
    const price = typeof item.price_amount === "number" ? " · Rp" + new Intl.NumberFormat("id-ID").format(item.price_amount) : "";
    return String(item.name ?? item.code ?? "—") + price;
  }
  if (key === "df_plan_features" && Array.isArray(value)) {
    return value.map(item => {
      const feature = item as Record<string, unknown>;
      return String(feature.feature_code ?? "") + (feature.is_enabled ? " ✓" : " —");
    }).join(" • ") || "Belum ada fitur";
  }
  if (key === "billing_interval") return value === "month" ? "Bulanan" : value === "year" ? "Tahunan" : pretty(value);
  if (key === "is_active") return value ? "Ya" : "Tidak";
  if ((key === "starts_at" || key === "trial_ends_at" || key === "ends_at" || key === "created_at") && value) {
    const date = new Date(String(value)); return Number.isNaN(date.getTime()) ? pretty(value) : date.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
  }
  return pretty(value);
}
function DataTable({ rows, columns }: { rows: Row[]; columns: string[] }) {
  if (!rows.length) return <div className="empty">Belum ada data untuk ditampilkan.</div>;
  const keys = columns.filter(key => rows.some(row => key in row));
  const visibleKeys = keys.length ? keys : Object.keys(rows[0]).slice(0, 4);
  return <div className="table-wrap"><table><thead><tr>{visibleKeys.map(key => <th key={key}>{columnLabels[key] ?? key.replaceAll("_", " ")}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={String(row.id ?? index)}>{visibleKeys.map(key => <td key={key}>{displayCell(key, row[key])}</td>)}</tr>)}</tbody></table></div>;
}