"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, LoaderCircle, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";

export default function AcceptInvitePage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Memeriksa undangan Anda...");
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    async function check() {
      if (!supabase) { if (alive) { setError("Layanan belum terhubung."); setReady(true); } return; }
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (!alive) return;
      if (sessionError || !data.session) {
        setError("Tautan undangan tidak valid atau sudah kedaluwarsa. Minta administrator platform mengirim ulang undangan.");
        setReady(true);
        return;
      }
      setMessage("Undangan ditemukan. Buat kata sandi untuk mengaktifkan akun Anda.");
      setReady(true);
    }
    void check();
    const { data: listener } = supabase?.auth.onAuthStateChange((_event, session) => {
      if (session && alive) { setError(""); setMessage("Undangan ditemukan. Buat kata sandi untuk mengaktifkan akun Anda."); setReady(true); }
    }) ?? { data: { subscription: { unsubscribe: () => undefined } } };
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);

  async function accept(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setError("");
    if (password.length < 10) { setError("Gunakan kata sandi minimal 10 karakter."); return; }
    if (password !== confirm) { setError("Konfirmasi kata sandi belum sama."); return; }
    setBusy(true);
    const { error: passwordError } = await supabase.auth.updateUser({ password });
    if (passwordError) { setBusy(false); setError("Kata sandi belum dapat disimpan. Silakan coba kembali."); return; }
    const { data, error: activateError } = await supabase.rpc("df_accept_school_invitation");
    setBusy(false);
    if (activateError || !data?.length) { setError(activateError?.message || "Undangan belum dapat diaktifkan. Hubungi administrator platform."); return; }
    setMessage("Akun berhasil diaktifkan. Silakan masuk ke ruang sekolah.");
    setTimeout(() => router.replace("/school"), 900);
  }

  return <main className="center invite-center"><section className="login-card invite-card">
    <div className="brand-mark"><ShieldCheck /></div>
    <p className="eyebrow">DELIFORA PLATFORM</p>
    <h1>Aktifkan akun lembaga</h1>
    <p className="muted">{message}</p>
    {error ? <p className="notice">{error}</p> : null}
    {ready && !error ? <form onSubmit={accept}>
      <label>Kata sandi baru</label><input type="password" autoComplete="new-password" minLength={10} value={password} onChange={e => setPassword(e.target.value)} placeholder="Minimal 10 karakter" required />
      <label>Ulangi kata sandi</label><input type="password" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Ketik ulang kata sandi" required />
      <button className="primary full" disabled={busy}>{busy ? <><LoaderCircle size={16}/> Mengaktifkan...</> : <><KeyRound size={16}/> Aktifkan akun</>}</button>
    </form> : !ready ? <div className="invite-loading"><LoaderCircle size={18}/> Memeriksa keamanan tautan...</div> : null}
    <p className="footnote">Tautan undangan hanya dapat digunakan oleh penerima yang dituju.</p>
  </section></main>;
}
