"use client";

import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { buildWhatsAppUrl, QUICK_QUESTIONS } from "@/lib/whatsapp";

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export default function SupportPage() {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [orderCode, setOrderCode] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [configError, setConfigError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function handleTicket(e: React.FormEvent) {
    e.preventDefault();
    setConfigError(null);

    const supabase = getSupabaseClient();
    if (!supabase) {
      setConfigError("Configura NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY na Vercel.");
      return;
    }

    const { error } = await supabase.from("support_tickets").insert({
      order_code: orderCode || null,
      customer_name: customerName,
      customer_phone: customerPhone,
      subject,
      message,
    });
    if (!error) setSent(true);
  }

  return (
    <main className="mx-auto max-w-xl p-6 space-y-6">
      <h1 className="text-2xl font-bold">Suporte — wawabusiness</h1>
      {configError && <p className="text-red-600 font-medium">{configError}</p>}
      <div className="flex flex-wrap gap-2">
        {QUICK_QUESTIONS.map((q) => (
          <a key={q.id} href={buildWhatsAppUrl(q.text)} target="_blank" rel="noreferrer" className="border px-3 py-2 rounded text-sm">
            {q.label}
          </a>
        ))}
      </div>
      <form onSubmit={handleTicket} className="space-y-3">
        <input required placeholder="Seu nome" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full border p-2 rounded" />
        <input required placeholder="Seu telefone" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full border p-2 rounded" />
        <input placeholder="Código do pedido (opcional)" value={orderCode} onChange={(e) => setOrderCode(e.target.value)} className="w-full border p-2 rounded" />
        <input required placeholder="Assunto" value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full border p-2 rounded" />
        <textarea required placeholder="Descreva o problema" value={message} onChange={(e) => setMessage(e.target.value)} className="w-full border p-2 rounded" rows={4} />
        <button className="w-full bg-black text-white p-2 rounded">Abrir ticket</button>
      </form>
      {sent && <p className="text-green-700 font-medium">Ticket registado com sucesso.</p>}
    </main>
  );
}

