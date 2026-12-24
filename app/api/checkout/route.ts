import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: "Variáveis do Supabase não configuradas na Vercel." },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    const formData = await req.formData();

    const customerName = String(formData.get("customerName") || "").trim();
    const customerPhone = String(formData.get("customerPhone") || "").trim();
    const quantity = Math.max(1, Number(formData.get("quantity") || 1));
    const unitPrice = Math.max(0, Number(formData.get("unitPrice") || 15000));
    const paymentMethod =
      formData.get("paymentMethod") === "direct" ? "direct" : "whatsapp_proof";
    const file = formData.get("file");

    if (!customerName || !customerPhone) {
      return NextResponse.json(
        { error: "Nome e telefone são obrigatórios." },
        { status: 400 }
      );
    }

    const orderCode = `WAWA-${Date.now().toString().slice(-6)}`;
    const totalAoa = quantity * unitPrice;
    let proofUrl: string | null = null;

    if (file instanceof File && file.size > 0) {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `${orderCode}/${Date.now()}-${safeName}`;
      const buffer = Buffer.from(await file.arrayBuffer());

      const { error: uploadError } = await supabase.storage
        .from("comprovativos")
        .upload(path, buffer, { contentType: file.type || "application/octet-stream" });

      if (uploadError) {
        return NextResponse.json({ error: uploadError.message }, { status: 500 });
      }
      proofUrl = path;
    }

    const status = paymentMethod === "direct" ? "awaiting_payment" : "pending_proof_review";

    const { error: insertError } = await supabase.from("orders").insert({
      order_code: orderCode,
      customer_name: customerName,
      customer_phone: customerPhone,
      quantity,
      total_aoa: totalAoa,
      payment_method: paymentMethod,
      status,
      proof_url: proofUrl,
    });

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({ orderCode });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Erro ao processar pedido." },
      { status: 500 }
    );
  }
}
