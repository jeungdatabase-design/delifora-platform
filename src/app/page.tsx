"use client";

import { useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { Activity, Building2, CreditCard, LayoutDashboard, LogOut, ShieldCheck, Sparkles } from "lucide-react";

type Org = { id: string; name: string; status: string; created_at: string };
type Profile = { email?: string };

export default function Home() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [organizations, setOrganizations] = useState<Org[]>([]);
  const [subscriptionCount, setSubscriptionCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");

  async function loadWorkspace() {
    if (!supabase) return;
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) { setProfile(null); return; }
    const { data: admin } = await supabase
      .from("df_platform_admins")
      .select("user_id, role")
      .eq("user_id", auth.user.id)
      .eq("role", "super_admin")
      .maybeSingle();
    if (!admin) {
      await supabase.auth.signOut();
      setNotice("Akun ini belum memiliki akses Super Admin.");
      setProfile(null);
      return;
    }
    setProfile({ email: auth.user.email ?? "Super Admin" });
    const [orgs, subs] = await Promise.all([
      supabase.from("df_organizations").select("id,name,status,created_at").order("created_at", { ascending: false }).limit(100),
      supabase.from("df_subscriptions").select("id", { count: "exact", head: true })
    ]);
    if (orgs.error) setNotice("Data organisasi belum dapat dimuat: " + orgs.error.message);
    else setOrganizations((orgs.data ?? []) as Org[]);
    if (!subs.error) setSubscriptionCount(subs.count ?? 0);
  }

  useEffect(() => {
    if (isSupabaseConfigured) void loadWorkspace();
  }, []);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setLoading(true); setNotice("");
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) { setNotice("Login belum berhasil. Periksa email dan kata sandi."); return; }
    await loadWorkspace();
  }

  async function signOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null); setOrganizations([]); setNotice("Anda telah keluar.");
  }

  if (!isSupabaseConfigured) {
    return <main className="center"><section className="login-card"><div className="brand-mark"><Sparkles /></div><p className="eyebrow">DELIFORA PLATFORM</p><h1>Konfigurasi belum lengkap</h1><p className="muted">Tambahkan NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY pada Environment Variables Vercel atau file .env.local.</p></section></main>;
  }

  if (!profile) {
    return <main className="center"><section className="login-card"><div className="brand-mark"><ShieldCheck /></div><p className="eyebrow">DELIFORA PLATFORM</p><h1>Ruang Kendali</h1><p className="muted">Masuk menggunakan akun Super Admin untuk mengelola sekolah dan madrasah.</p><form onSubmit={signIn}><label>Email administrator</label><input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@domain.id" required/><label>Kata sandi</label><input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Masukkan kata sandi" required/><button className="primary full" disabled={loading}>{loading ? "Memeriksa akun..." : "Masuk ke ruang kendali"}</button></form>{notice && <p className="notice">{notice}</p>}<p className="footnote">Akses terbatas untuk administrator platform.</p></section></main>;
  }

  return <main className="app-shell"><aside className="sidebar"><div className="brand"><span className="brand-mark small"><Sparkles /></span><span><b>delifora</b><small>PLATFORM CONTROL</small></span></div><nav><a className="selected"><LayoutDashboard/>Ringkasan</a><a><Building2/>Sekolah & Madrasah</a><a><CreditCard/>Langganan</a><a><Activity/>Aktivitas</a></nav><div className="side-bottom"><ShieldCheck/>Sistem administrasi terproteksi</div></aside><section className="main-area"><header className="topbar"><div><span className="eyebrow">PLATFORM ADMINISTRATION</span><h2>Ringkasan Platform</h2></div><div className="user-area"><span>{profile.email}</span><button className="logout" onClick={signOut}><LogOut size={16}/> Keluar</button></div></header><div className="content"><div className="welcome"><div><span className="pill">SUPER ADMIN</span><h1>Selamat datang kembali.</h1><p>Pantau organisasi dan layanan Delifora dari satu tempat.</p></div><div className="welcome-icon"><Sparkles/></div></div><div className="stats"><article><span>Total Sekolah</span><Building2/><strong>{organizations.length}</strong><small>Organisasi terdaftar (maks. 100 ditampilkan)</small></article><article><span>Langganan</span><CreditCard/><strong>{subscriptionCount}</strong><small>Data langganan tercatat</small></article><article><span>Status Akses</span><ShieldCheck/><strong className="status">Aktif</strong><small>Akun Super Admin terverifikasi</small></article></div><section className="panel"><div className="panel-head"><div><h3>Sekolah & Madrasah Terbaru</h3><p>Organisasi yang tercatat di platform</p></div><button className="secondary" onClick={loadWorkspace}>Muat ulang</button></div>{organizations.length ? <div className="table-wrap"><table><thead><tr><th>Nama organisasi</th><th>Status</th><th>Tanggal dibuat</th></tr></thead><tbody>{organizations.map(org => <tr key={org.id}><td>{org.name}</td><td><span className="status-tag">{org.status}</span></td><td>{new Date(org.created_at).toLocaleDateString("id-ID")}</td></tr>)}</tbody></table></div> : <div className="empty">Belum ada organisasi yang terdaftar.</div>}</section>{notice && <p className="notice">{notice}</p>}<p className="footnote">Baseline awal — beberapa modul navigasi dan alur pengelolaan masih dalam tahap integrasi.</p></div></section></main>;
}