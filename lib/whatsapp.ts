const WHATSAPP_MAIN = "244923157713";

export function buildWhatsAppUrl(message: string) {
  return `https://wa.me/${WHATSAPP_MAIN}?text=${encodeURIComponent(message)}`;
}

export const QUICK_QUESTIONS = [
  { id: "preco", label: "Ver tabela de preços", text: "Olá wawabusiness, gostaria de consultar a tabela de preços atual." },
  { id: "entrega", label: "Prazos e entrega", text: "Olá wawabusiness, como funcionam as entregas?" },
  { id: "pagamento", label: "Formas de pagamento", text: "Olá wawabusiness, quais são as formas de pagamento?" },
  { id: "suporte", label: "Suporte humano", text: "Olá wawabusiness, preciso de ajuda com um pedido." },
];

export function buildProofMessage(orderCode: string, customerName: string, totalAoa: number) {
  return [
    `Olá wawabusiness, acabei de fazer o pedido #${orderCode}.`,
    `Nome: ${customerName}`,
    `Total: ${totalAoa.toLocaleString("pt-AO")} Kz`,
    `Segue o comprovativo para validação.`,
  ].join("\n");
}

export function buildReceiptMessage(orderCode: string, receiptCode: string, customerName: string) {
  return [
    `Olá ${customerName}, o seu pedido #${orderCode} na wawabusiness foi concluído.`,
    `Código do recibo: ${receiptCode}`,
    `Obrigado pela preferência.`,
  ].join("\n");
}
