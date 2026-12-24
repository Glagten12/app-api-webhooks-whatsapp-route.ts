"use client";

import { useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { buildProofMessage, buildWhatsAppUrl } from "@/lib/whatsapp";

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export default function CheckoutPage() {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [unitPrice] = useState(15000);
  const [paymentMethod, setPaymentMethod] = useState<"direct" | "whatsapp_proof">("whatsapp_proof");
  const [file, setFile] = useState<File | null>(null);
  const [orderCode, setOrderCode] = useState<string | null>(null);
  const [configError, setConfigError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const totalAoa = quantity * unitPrice;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setConfigError(null);

    try {
      const supabase = getSupabaseClient();
      if (!supabase) {
        setConfigError("Configura NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY na Vercel.");
        return;
      }

      const code = `WAWA-${Date.now().toString().slice(-6)}`;
      let proofUrl: string | null = null;

      if (file) {
        const path = `${code}/${Date.now()}-${file.name}`;
        const { error: uploadError } = await supabase.storage.from("comprovativos").upload(path, file);
        if (uploadError) throw uploadError;
        proofUrl = path;
      }

      const status = paymentMethod === "direct" ? "awaiting_payment" : "pending_proof_review";
      const { error } = await supabase.from("orders").insert({
        order_code: code,
        customer_name: customerName,
        customer_phone: customerPhone,
        quantity,
        total_aoa: totalAoa,
        payment_method: paymentMethod,
        status,
        proof_url: proofUrl,
      });

      if (error) throw error;
      setOrderCode(code);
    } finally {
      setLoading(false);
    }
  }

  const whatsappProofUrl = orderCode
    ? buildWhatsAppUrl(buildProofMessage(orderCode, customerName, totalAoa))
    : null;

  return (
    <main className="mx-auto max-w-xl p-6 space-y-4">
      <h1 className="text-2xl font-bold">Checkout — wawabusiness</h1>
      {configError && <p className="text-red-600 font-medium">{configError}</p>}
      <form onSubmit={handleSubmit} className="space-y-3">
        <input required placeholder="Nome completo" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full border p-2 rounded" />
        <input required placeholder="Telefone (+244...)" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="w-full border p-2 rounded" />
        <input type="number" min={1} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} className="w-full border p-2 rounded" />
        <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as "direct" | "whatsapp_proof")} className="w-full border p-2 rounded">
          <option value="whatsapp_proof">Confirmar comprovativo via WhatsApp</option>
          <option value="direct">Pagamento direto</option>
        </select>
        <input type="file" accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <button disabled={loading} className="w-full bg-black text-white p-2 rounded">
          {loading ? "A enviar..." : `Confirmar pedido (${totalAoa.toLocaleString("pt-AO")} Kz)`}
        </button>
      </form>
      {orderCode && (
        <div className="border p-4 rounded space-y-2">
          <p>Pedido criado: <strong>#{orderCode}</strong></p>
          {whatsappProofUrl && (
            <a href={whatsappProofUrl} target="_blank" rel="noreferrer" className="inline-block bg-green-600 text-white px-4 py-2 rounded">
              Enviar comprovativo no WhatsApp
            </a>
          )}
        </div>
      )}
    </main>
  );
}
