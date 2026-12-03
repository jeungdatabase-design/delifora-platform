"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity, Building2, CreditCard, Layers3, LogOut, RefreshCw,
  ShieldCheck, Sparkles, CalendarClock
} from "lucide-react";
import { neonAuthClient } from "@/lib/neon-auth/client";

type Feature = {
  feature_code: string;
  name: string;
  feature_type: string;
  is_enabled: boolean;
  limit_value: Record<string, unknown>;
};
type Plan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price_amount: number | string;
  currency: string;
  billing_interval: string;
  masa coba_days: number;
  is_active: boolean;
  features: Feature[];
};
type Organization = {
  id: string;
  name: string;
  slug: string;
  institution_type: string;
  status: string;
  created_at: string;
  subscription_status: string | null;
  plan_name: string | null;
  masa coba_ends_at: string | null;
  ends_at: string | null;
};
type Subscription = {
  id: string;
  status: string;
  starts_at: string;
  masa coba_ends_at: string | null;
  ends_at: string | null;
  created_at: string;
  organization_name: string;
  plan_name: string;
  plan_code: string;
  price_amount: number | string;
};
type AdminData = {
  user?: { email?: string; name?: string };
  summary: {
    organizations: number;
    masa cobas: number;
    active_subscriptions: number;
    plans: number;
  };
  organizations: Organization[];
  subscriptions: Subscription[];
  plans: Plan[];
};
type PageKey = "overview" | "organizations" | "subscriptions" | "plans" | "activity";

const navigation: { key: PageKey; label: string; icon: typeof Building2 }[] = [
  { key: "overview", label: "Ringkasan", icon: Activity },
  { key: "organizations", label: "Sekolah & Madrasah", icon: Building2 },
  { key: "subscriptions", label: "Langganan", icon: CreditCard },
  { key: "plans", label: "Paket & Fitur", icon: Layers3 }
];

const rupiah = (value: number | string) =>
  "Rp" + new Intl.NumberFormat("id-ID").format(Number(value || 0));
const dateLabel = (value: string | null) =>
  value ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(value)) : "—";
const statusLabel = (value: string | null) => {
  if (value === "masa coba") return "Masa coba";
  if (value === "active") return "Aktif";
  if (value === "expired") return "Berakhir";
  if (value === "suspended") return "Ditangguhkan";
  if (value === "archived") return "Diarsipkan";
  return value || "Belum ada";
};

export default function PlatformPage() {
  const router = useRouter();
  const [page, setPage] = useState<PageKey>("overview");
  const [data, setData] = useState<AdminData | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState("");
  const [planPrice, setPlanPrice] = useState("0");
  const [planMasa coba, setPlanMasa coba] = useState("14");
  const [planActive, setPlanActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  async function load() {
    setLoading(true);
    setNotice("");
    try {
      const response = await fetch("/api/platform/admin/overview", { cache: "no-store" });
      if (response.status === 401 || response.status === 403) {
        router.replace("/");
        return;
      }
      const result = await response.json() as AdminData & { error?: string };
      if (!response.ok) {
        setNotice(result.error || "Data administrasi belum dapat dimuat.");
        return;
      }
      setData(result);
      if (!selectedPlanId && result.plans?.length) choosePlan(result.plans[0]);
    } catch {
      setNotice("Layanan administrasi belum dapat dihubungi. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function choosePlan(plan: Plan) {
    setSelectedPlanId(plan.id);
    setPlanPrice(String(plan.price_amount ?? 0));
    setPlanMasa coba(String(plan.masa coba_days ?? 14));
    setPlanActive(Boolean(plan.is_active));
  }

  const selectedPlan = useMemo(
    () => data?.plans.find(plan => plan.id === selectedPlanId) ?? null,
    [data, selectedPlanId]
  );

  async function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPlan) return;
    const price = Number(planPrice);
    const masa coba = Number(planMasa coba);
    if (!Number.isSafeInteger(price) || price < 0 || !Number.isInteger(masa coba) || masa coba < 0 || masa coba > 90) {
      setNotice("Periksa harga dan masa masa coba. Masa coba maksimal 90 hari.");
      return;
    }
    setSaving(true);
    setNotice("");
    try {
      const response = await fetch("/api/platform/admin/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: selectedPlan.id, priceAmount: price, masa cobaDays: masa coba, isActive: planActive })
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Paket belum berhasil diperbarui.");
      setNotice("Pengaturan paket berhasil disimpan.");
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Paket belum berhasil diperbarui.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleFeature(featureCode: string, enabled: boolean) {
    if (!selectedPlan) return;
    setNotice("");
    try {
      const response = await fetch("/api/platform/admin/feature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: selectedPlan.id, featureCode, enabled })
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Fitur belum berhasil diperbarui.");
      setNotice("Akses fitur paket berhasil diperbarui.");
      await load();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Fitur belum berhasil diperbarui.");
    }
  }

  async function signOut() {
    await neonAuthClient.signOut();
    router.replace("/");
  }

  const title = navigation.find(item => item.key === page)?.label ?? "Ringkasan";

  if (loading && !data) {
    return <main className="center"><section className="login-card"><div className="brand-mark"><RefreshCw/></div><p className="muted">Memuat ruang kendali Delifora...</p></section></main>;
  }

  return <main className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark small"><Sparkles/></span><span><b>delifora</b><small>PENGELOLAAN DELIFORA</small></span></div>
      <nav>{navigation.map(item => { const Icon = item.icon; return <button key={item.key} className={page === item.key ? "selected" : ""} onClick={() => setPage(item.key)}><Icon/>{item.label}</button>; })}</nav>
      <div className="side-bottom"><ShieldCheck/>Akses pengelola utama aktif</div>
    </aside>
    <section className="main-area">
      <header className="topbar">
        <div><span className="eyebrow">PENGELOLAAN PLATFORM</span><h2>{title}</h2></div>
        <div className="user-area"><span>{data?.user?.name || data?.user?.email || "Super Admin"}</span><button className="logout" onClick={signOut}><LogOut size={16}/> Keluar</button></div>
      </header>
      <div className="content">
        {page === "overview" ? <>
          <div className="welcome"><div><span className="pill">SUPER ADMIN</span><h1>Selamat datang di Delifora.</h1><p>Kelola lembaga, pembayaran, dan paket layanan dari satu tempat.</p></div><div className="welcome-icon"><Sparkles/></div></div>
          <div className="stats">
            <article><span>Total lembaga</span><Building2/><strong>{data?.summary.organizations ?? 0}</strong><small>Lembaga terdaftar</small></article>
            <article><span>Masa coba</span><CalendarClock/><strong>{data?.summary.masa cobas ?? 0}</strong><small>Lembaga dalam masa coba</small></article>
            <article><span>Langganan aktif</span><CreditCard/><strong>{data?.summary.active_subscriptions ?? 0}</strong><small>Berlangganan aktif</small></article>
            <article><span>Paket layanan</span><Layers3/><strong>{data?.summary.plans ?? 0}</strong><small>Paket terdaftar</small></article>
          </div>
          <section className="panel">
            <div className="panel-head"><div><h3>Lembaga terbaru</h3><p>Daftar lembaga yang terdaftar di platform</p></div><button className="secondary" onClick={() => void load()}><RefreshCw size={14}/> Muat ulang</button></div>
            <OrganizationTable rows={data?.organizations ?? []}/>
          </section>
        </> : null}

        {page === "organizations" ? <section className="panel">
          <div className="panel-head"><div><h3>Sekolah & Madrasah</h3><p>Seluruh lembaga yang terdaftar di Delifora</p></div><button className="secondary" onClick={() => void load()}><RefreshCw size={14}/> Muat ulang</button></div>
          <OrganizationTable rows={data?.organizations ?? []}/>
        </section> : null}

        {page === "subscriptions" ? <section className="panel">
          <div className="panel-head"><div><h3>Langganan</h3><p>Pantau masa masa coba, status, dan paket setiap lembaga</p></div><button className="secondary" onClick={() => void load()}><RefreshCw size={14}/> Muat ulang</button></div>
          <div className="table-wrap"><table><thead><tr><th>Lembaga</th><th>Paket</th><th>Harga/tahun</th><th>Status</th><th>Mulai</th><th>Masa coba berakhir</th></tr></thead><tbody>
            {(data?.subscriptions ?? []).map(item => <tr key={item.id}><td>{item.organization_name}</td><td>{item.plan_name}</td><td>{rupiah(item.price_amount)}</td><td><span className="status-tag">{statusLabel(item.status)}</span></td><td>{dateLabel(item.starts_at)}</td><td>{dateLabel(item.masa coba_ends_at)}</td></tr>)}
          </tbody></table></div>
        </section> : null}

        {page === "plans" ? <section className="panel">
          <div className="panel-head"><div><h3>Paket & Fitur</h3><p>Atur harga tahunan, masa masa coba, dan akses setiap fitur</p></div><button className="secondary" onClick={() => void load()}><RefreshCw size={14}/> Muat ulang</button></div>
          <div className="plan-management">
            <div className="plan-picker">{(data?.plans ?? []).map(plan => <button type="button" key={plan.id} className={selectedPlanId === plan.id ? "plan-choice active" : "plan-choice"} onClick={() => choosePlan(plan)}><b>{plan.name}</b><span>{rupiah(plan.price_amount)} / tahun</span></button>)}</div>
            {selectedPlan ? <div className="plan-editor">
              <form className="form-grid" onSubmit={savePlan}>
                <label>Harga per tahun (Rupiah)<input type="number" min="0" step="1000" value={planPrice} onChange={e => setPlanPrice(e.target.value)} required/></label>
                <label>Masa coba (hari)<input type="number" min="0" max="90" value={planMasa coba} onChange={e => setPlanMasa coba(e.target.value)} required/></label>
                <label className="inline-check"><input type="checkbox" checked={planActive} onChange={e => setPlanActive(e.target.checked)}/> Paket aktif dan dapat dipilih</label>
                <div><button className="primary" disabled={saving}>{saving ? "Menyimpan..." : "Simpan pengaturan paket"}</button></div>
              </form>
              <div className="feature-editor"><h4>Fitur dalam paket {selectedPlan.name}</h4>
                {selectedPlan.features.map(feature => <label key={feature.feature_code} className="feature-row"><span>{feature.name || feature.feature_code.replaceAll(".", " · ").replaceAll("_", " ")}</span><input type="checkbox" checked={feature.is_enabled} onChange={e => void toggleFeature(feature.feature_code, e.target.checked)}/></label>)}
              </div>
            </div> : <div className="empty">Belum ada paket yang dapat dikelola.</div>}
          </div>
        </section> : null}

        {notice ? <p className="notice" role="status">{notice}</p> : null}
        <p className="footnote">Setiap perubahan paket dan layanan tercatat dan hanya dapat dilakukan oleh pengelola utama.</p>
      </div>
    </section>
  </main>;
}

function OrganizationTable({ rows }: { rows: Organization[] }) {
  if (!rows.length) return <div className="empty">Belum ada lembaga yang terdaftar.</div>;
  return <div className="table-wrap"><table><thead><tr><th>Nama lembaga</th><th>Jenis</th><th>Paket</th><th>Status lembaga</th><th>Langganan</th><th>Terdaftar</th></tr></thead><tbody>
    {rows.map(item => <tr key={item.id}><td><b>{item.name}</b><small className="table-subtitle">{item.slug}</small></td><td>{item.institution_type}</td><td>{item.plan_name || "—"}</td><td><span className="status-tag">{statusLabel(item.status)}</span></td><td>{statusLabel(item.subscription_status)}</td><td>{dateLabel(item.created_at)}</td></tr>)}
  </tbody></table></div>;
}
