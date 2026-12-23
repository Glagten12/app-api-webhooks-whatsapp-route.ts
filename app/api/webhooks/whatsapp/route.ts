import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

function resolveGreetingName(dbName?: string | null, waName?: string | null) {
  const cleanDb = dbName?.trim();
  if (cleanDb) return cleanDb;
  const cleanWa = waName?.trim();
  if (cleanWa && cleanWa.toLowerCase() !== "whatsapp") return cleanWa;
  return null;
}

async function sendWhatsAppText(to: string, body: string) {
  const url = `https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body },
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`WhatsApp send failed: ${err}`);
  }
}

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return new NextResponse(challenge ?? "", { status: 200 });
  }
  return new NextResponse("Forbidden", { status: 403 });
}

export async function POST(req: NextRequest) {
  const payload = await req.json();
  const entry = payload?.entry?.[0];
  const change = entry?.changes?.[0];
  const value = change?.value;
  const msg = value?.messages?.[0];

  // Ignora recibos de entrega/leitura ou eventos sem mensagem de texto
  if (!msg || msg.type !== "text") {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const phone: string = msg.from; // formato E.164, ex: 2449XXXXXXXX
  const text: string = (msg.text?.body ?? "").trim();
  const waName: string | undefined = value?.contacts?.[0]?.profile?.name;

  // 1. Garante registo em customers
  const { data: existingCustomer } = await supabase
    .from("customers")
    .select("id, phone, name, segment")
    .eq("phone", phone)
    .maybeSingle();

  let customer = existingCustomer;
  if (!customer) {
    const { data: created, error } = await supabase
      .from("customers")
      .insert({ phone, name: waName ?? null, segment: "lead" })
      .select("id, phone, name, segment")
      .single();
    if (error) throw error;
    customer = created;
  }

  const displayName = resolveGreetingName(customer.name, waName);
  const hello = displayName ? `Olá, ${displayName}!` : "Olá!";

  // 2. Verifica estado ativo de conversa
  const { data: state } = await supabase
    .from("conversation_state")
    .select("phone, mode, step, draft_json")
    .eq("phone", phone)
    .maybeSingle();

  // 3. Verifica assinaturas do cliente
  const { data: subs } = await supabase
    .from("subscriptions")
    .select("id, status, expires_at, slot_label")
    .eq("customer_id", customer.id)
    .order("expires_at", { ascending: false })
    .limit(1);

  const latestSub = subs?.[0] ?? null;
  const isClient = customer.segment === "active" || Boolean(latestSub);

  // ROTA B: Continuidade de triagem de suporte
  if (state?.mode === "support_intake") {
    const draft = (state.draft_json ?? {}) as Record<string, string>;

    if (state.step === "awaiting_device") {
      draft.device = text;
      await supabase.from("conversation_state").upsert({
        phone,
        mode: "support_intake",
        step: "awaiting_issue",
        draft_json: draft,
        updated_at: new Date().toISOString(),
      });
      await sendWhatsAppText(
        phone,
        `${hello} Entendido (${text}). Agora descreve em poucas palavras o erro ou o que aparece no ecrã.`
      );
      return NextResponse.json({ ok: true, route: "support_step_device" });
    }

    if (state.step === "awaiting_issue") {
      draft.issue = text;
      await supabase.from("support_tickets").insert({
        customer_id: customer.id,
        subscription_id: latestSub?.id ?? null,
        category: "outro",
        collected_data: draft,
        status: "aguarda_admin",
      });
      await supabase.from("conversation_state").upsert({
        phone,
        mode: "lead",
        step: "idle",
        draft_json: {},
        updated_at: new Date().toISOString(),
      });
      await sendWhatsAppText(
        phone,
        `${hello} Registei o teu ticket com o dispositivo e o detalhe do erro. A nossa equipa vai rever e responder assim que possível (alterações de senha/perfil passam por validação manual).`
      );
      return NextResponse.json({ ok: true, route: "support_ticket_created" });
    }
  }

  // ROTA B: Cliente pede suporte / renovação
  const lower = text.toLowerCase();
  const wantsSupport =
    lower.includes("erro") ||
    lower.includes("problema") ||
    lower.includes("caiu") ||
    lower.includes("senha") ||
    lower.includes("pin") ||
    lower.includes("suporte");

  if (isClient && wantsSupport) {
    await supabase.from("conversation_state").upsert({
      phone,
      mode: "support_intake",
      step: "awaiting_device",
      draft_json: { subscription_id: latestSub?.id ?? null },
      updated_at: new Date().toISOString(),
    });
    await sendWhatsAppText(
      phone,
      `${hello} Vi que tens registo connosco. Para abrir o ticket rápido, em qual dispositivo/app está a acontecer o problema (ex.: Smart TV, telemóvel, PC)?`
    );
    return NextResponse.json({ ok: true, route: "support_start" });
  }

  // ROTA A: Lead / dúvidas gerais / catálogo
  await supabase.from("conversation_state").upsert({
    phone,
    mode: "lead",
    step: "idle",
    draft_json: {},
    updated_at: new Date().toISOString(),
  });

  await sendWhatsAppText(
    phone,
    `${hello} Temos planos mensais (30 dias) de Netflix, Prime Video, HBO Max, Disney+, Crunchyroll e IPTV (perfis, contas completas e telas).\n\n• Novos clientes: registo no site + fecho manual aqui no WhatsApp.\n• Se já és cliente e precisas de ajuda, escreve *"suporte"* ou *"erro"*.`
  );

  return NextResponse.json({ ok: true, route: "lead_faq" });
}
