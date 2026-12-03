"use client";

import Link from "next/link";
import { ShieldCheck, Mail } from "lucide-react";

export default function AcceptInvitePage() {
  return <main className="center">
    <section className="login-card">
      <div className="brand-mark"><ShieldCheck/></div>
      <p className="eyebrow">DELIFORA PLATFORM</p>
      <h1>Aktivasi undangan sedang disiapkan</h1>
      <p className="muted">Fitur undangan sedang disiapkan kembali. Tautan undangan yang lama belum dapat digunakan.</p>
      <p className="notice"><Mail size={16}/> Silakan hubungi administrator lembaga untuk mendapatkan informasi aktivasi akun.</p>
      <Link href="/" className="primary full">Kembali ke halaman masuk</Link>
    </section>
  </main>;
}
