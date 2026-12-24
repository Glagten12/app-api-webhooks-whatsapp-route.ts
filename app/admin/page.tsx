"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { buildReceiptMessage, buildWhatsAppUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

type OrderRow = { id: string; order_code: string; customer_name: string; total_aoa: number; status: string; receipt_code: string | null };
type DeviceRow = { id: string; device_label: string; last_active_at: string; is_active: boolean };

export default function AdminPage() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [devices, setDevices] = useState<DeviceRow[]>([]);
  const [configError, setConfigError] = useState<string | null>(null);

  async function loadData() {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setConfigError("Configura NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY na Vercel.");
      return;
    }

    const [{ data: ord }, { data: dev }] = await Promise.all([
      supabase.from("orders").select("id, order_code, customer_name, total_aoa, status, receipt_code").order("created_at", { ascending: false }),
      supabase.from("admin_devices").select("id, device_label, last_active_at, is_active").eq("is_active", true),
    ]);
    setOrders(ord ?? []);
    setDevices(dev ?? []);
  }

  useEffect(() => { loadData(); }, []);

  async function approveOrder(order: OrderRow) {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    const receiptCode = `REC-${Date.now().toString().slice(-6)}`;
    await supabase.from("orders").update({ status: "completed", receipt_code: receiptCode }).eq("id", order.id);
    await loadData();
  }

  async function revokeDevice(deviceId: string) {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.from("admin_devices").update({ is_active: false }).eq("id", deviceId);
    await loadData();
  }

  return (
    <main className="mx-auto max-w-4xl p-6 space-y-8">
      <h1 className="text-2xl font-bold">Painel Admin — wawabusiness</h1>
      {configError && <p className="text-red-600 font-medium">{configError}</p>}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Pedidos</h2>
        {orders.map((o) => (
          <div key={o.id} className="flex items-center justify-between border p-3 rounded">
            <div><strong>#{o.order_code}</strong> — {o.customer_name} ({o.total_aoa.toLocaleString("pt-AO")} Kz) · <span>{o.status}</span></div>
            <div className="flex gap-2">
              {o.status !== "completed" && (
                <button onClick={() => approveOrder(o)} className="bg-black text-white px-3 py-1 rounded text-sm">Aprovar e gerar recibo</button>
              )}
              {o.receipt_code && (
                <a href={buildWhatsAppUrl(buildReceiptMessage(o.order_code, o.receipt_code, o.customer_name))} target="_blank" rel="noreferrer" className="bg-green-600 text-white px-3 py-1 rounded text-sm">
                  Enviar recibo
                </a>
              )}
            </div>
          </div>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Dispositivos ativos (máx. 2)</h2>
        {devices.map((d) => (
          <div key={d.id} className="flex items-center justify-between border p-3 rounded">
            <div>{d.device_label} — último acesso: {new Date(d.last_active_at).toLocaleString("pt-AO")}</div>
            <button onClick={() => revokeDevice(d.id)} className="border px-3 py-1 rounded text-sm">Revogar</button>
          </div>
        ))}
      </section>
    </main>
  );
}
