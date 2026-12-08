import { NextResponse } from "next/server";

// ~8MB de PDF em base64, o mesmo limite do ofício.
const MAX_BASE64_LENGTH = 11_000_000;

// Valida o corpo { arquivoNome, arquivoBase64 } de um upload de PDF.
export async function lerPdf(request: Request) {
  const body = await request.json().catch(() => null);
  const { arquivoNome, arquivoBase64 } = body ?? {};
  const erro = (error: string) => ({ error: NextResponse.json({ error }, { status: 400 }) });

  if (typeof arquivoNome !== "string" || !arquivoNome.trim() || typeof arquivoBase64 !== "string") {
    return erro("arquivoNome e arquivoBase64 são obrigatórios.");
  }
  if (arquivoBase64.length > MAX_BASE64_LENGTH) return erro("Arquivo muito grande (limite ~8MB).");
  if (!Buffer.from(arquivoBase64.slice(0, 20), "base64").toString("latin1").startsWith("%PDF-")) {
    return erro("O conteúdo enviado não é um PDF válido.");
  }
  return { error: null, arquivo: { arquivoNome: arquivoNome.trim().slice(0, 200), arquivoBase64 } };
}

export function responderPdf(nome: string | null, base64: string | null) {
  if (!base64) return NextResponse.json({ error: "Nenhum arquivo anexado." }, { status: 404 });
  return new NextResponse(Buffer.from(base64, "base64"), {
    headers: {
      "Content-Type": "application/pdf",
      // filename* aceita acentos; o header simples quebraria com eles.
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(nome ?? "arquivo.pdf")}`,
    },
  });
}
