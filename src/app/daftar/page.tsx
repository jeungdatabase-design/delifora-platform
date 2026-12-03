"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, LoaderCircle, ShieldCheck, Sparkles } from "lucide-react";
import { neonAuthClient } from "@/lib/neon-auth/client";

const institutionTypes = [
  { value: "madrasah", label: "Madrasah" },
  { value: "school", label: "Sekolah" },
  { value: "course", label: "Lembaga kursus" },
  { value: "other", label: "Lembaga lainnya" }
];

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [institutionType, setInstitutionType] = useState("madrasah");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice("");
    let stage = "account_signup";
    try {
      const { error: signUpError } = await neonAuthClient.signUp.email({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password
      });
      if (signUpError) {
        setNotice(signUpError.message || "Akun belum berhasil dibuat. Periksa kembali data pendaftaran.");
        setBusy(false);
        return;
      }

      stage = "organization_setup";
      const response = await fetch("/api/onboarding/organization", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: organizationName.trim(),
          institutionType
        })
      });
      const result = await response.json() as { error?: string; organizationId?: string; requestId?: string };
      if (!response.ok) {
        setNotice(result.error ? `${result.error}${result.requestId ? ` (Kode: ${result.requestId.slice(0, 8)})` : ""}` : "Akun berhasil dibuat, tetapi lembaga belum selesai disiapkan. Silakan masuk dan ulangi proses pembuatan lembaga.");
        setBusy(false);
        return;
      }
      router.replace("/dashboard");
    } catch (error) {
      console.error("[registration] request failed", { stage, errorName: error instanceof Error ? error.name : "UnknownError" });
      setNotice(stage === "account_signup"
        ? "Layanan pembuatan akun belum dapat dihubungi. Periksa koneksi, lalu coba lagi. Jika akun sudah pernah dibuat, silakan masuk."
        : "Akun mungkin sudah berhasil dibuat, tetapi lembaga belum selesai disiapkan. Silakan masuk dan lanjutkan pembuatan lembaga.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="center register-center">
    <section className="login-card register-card">
      <Link href="/" className="register-back"><ArrowLeft size={15}/> Kembali ke halaman masuk</Link>
      <div className="brand-mark"><Sparkles/></div>
      <p className="eyebrow">MULAI BERSAMA DELIFORA</p>
      <h1>Buat akun dan lembaga</h1>
      <p className="muted">Satu formulir sederhana. Setelah selesai, lembaga Anda langsung dibuat.</p>
      <form onSubmit={submit}>
        <div className="register-section-title"><span>01</span><b>Data akun pemilik</b></div>
        <label htmlFor="owner-name">Nama lengkap</label>
        <input id="owner-name" autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Nama Anda" required maxLength={100}/>
        <label htmlFor="register-email">Email</label>
        <input id="register-email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="nama@email.com" required maxLength={254}/>
        <label htmlFor="register-password">Kata sandi</label>
        <input id="register-password" type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Minimal 8 karakter" required minLength={8}/>
        <div className="register-section-title register-second"><span>02</span><b>Data lembaga</b></div>
        <label htmlFor="organization-name">Nama lembaga</label>
        <input id="organization-name" value={organizationName} onChange={e => setOrganizationName(e.target.value)} placeholder="Contoh: MTs Anwarul Hidayah" required maxLength={150}/>
        <label htmlFor="institution-type">Jenis lembaga</label>
        <select id="institution-type" value={institutionType} onChange={e => setInstitutionType(e.target.value)}>
          {institutionTypes.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
        </select>
        <button className="primary full register-submit" disabled={busy}>
          {busy ? <><LoaderCircle size={16}/> Menyiapkan akun dan lembaga...</> : <><Building2 size={16}/> Daftar dan buat lembaga</>}
        </button>
      </form>
      {notice ? <p className="notice" role="alert">{notice}</p> : null}
      <p className="register-login">Sudah punya akun? <Link href="/">Masuk di sini</Link></p>
      <p className="footnote">Pendaftar otomatis menjadi pemilik lembaga. Hak administrator platform tetap terpisah.</p>
    </section>
  </main>;
}
