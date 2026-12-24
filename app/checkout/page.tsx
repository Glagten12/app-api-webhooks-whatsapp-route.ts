"use client";

import { useState } from "react";
import { buildProofMessage, buildWhatsAppUrl } from "@/lib/whatsapp";

export default function CheckoutPage() {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [unitPrice] = useState(15000);
  const [paymentMethod, setPaymentMethod] = useState<"direct" | "whatsapp_proof">("whatsapp_proof");
  const [file, setFile] = useState<File | null>(null);
  const [orderCode, setOrderCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const totalAoa = quantity * unitPrice;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      formData.append("customerName", customerName);
      formData.append("customerPhone", customerPhone);
      formData.append("quantity", String(quantity));
      formData.append("unitPrice", String(unitPrice));
      formData.append("paymentMethod", paymentMethod);
      if (file) {
        formData.append("file", file);
      }

      const res = await fetch("/api/checkout", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Falha ao registar o pedido.");
      }

      setOrderCode(data.orderCode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Erro inesperado.");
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
      {errorMsg && <p className="text-red-600 font-medium">{errorMsg}</p>}

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          required
          placeholder="Nome completo"
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          className="w-full border p-2 rounded"
        />
        <input
          required
          placeholder="Telefone (+244...)"
          value={customerPhone}
          onChange={(e) => setCustomerPhone(e.target.value)}
          className="w-full border p-2 rounded"
        />
        <input
          type="number"
          min={1}
          value={quantity}
          onChange={(e) => setQuantity(Number(e.target.value))}
          className="w-full border p-2 rounded"
        />
        <select
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value as "direct" | "whatsapp_proof")}
          className="w-full border p-2 rounded"
        >
          <option value="whatsapp_proof">Confirmar comprovativo via WhatsApp</option>
          <option value="direct">Pagamento direto</option>
        </select>
        <input
          type="file"
          accept="image/*,application/pdf"
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <button disabled={loading} className="w-full bg-black text-white p-2 rounded">
          {loading ? "A enviar..." : `Confirmar pedido (${totalAoa.toLocaleString("pt-AO")} Kz)`}
        </button>
      </form>

      {orderCode && (
        <div className="border p-4 rounded space-y-2">
          <p>
            Pedido criado: <strong>#{orderCode}</strong>
          </p>
          {whatsappProofUrl && (
            <a
              href={whatsappProofUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-block bg-green-600 text-white px-4 py-2 rounded"
            >
              Enviar comprovativo no WhatsApp
            </a>
          )}
        </div>
      )}
    </main>
  );
}

