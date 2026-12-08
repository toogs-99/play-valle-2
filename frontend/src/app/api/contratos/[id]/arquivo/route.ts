import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authorize";
import { lerPdf, responderPdf } from "@/lib/arquivo-pdf";

const PAPEIS_LEITURA = ["admin", "gestor_atas", "financeiro"] as const;
const PAPEIS_ESCRITA = ["admin", "gestor_atas"] as const;

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const contrato = await prisma.contrato.findUnique({ where: { id } });
  if (!contrato) return NextResponse.json({ error: "Contrato não encontrado." }, { status: 404 });

  const check = await requireRole(contrato.marcaId, [...PAPEIS_LEITURA]);
  if (check.error) return check.error;

  return responderPdf(contrato.arquivoNome, contrato.arquivoBase64);
}

export async function POST(request: Request, { params }: Params) {
  const { id } = await params;
  const contrato = await prisma.contrato.findUnique({ where: { id }, select: { marcaId: true } });
  if (!contrato) return NextResponse.json({ error: "Contrato não encontrado." }, { status: 404 });

  const check = await requireRole(contrato.marcaId, [...PAPEIS_ESCRITA]);
  if (check.error) return check.error;

  const pdf = await lerPdf(request);
  if (pdf.error) return pdf.error;

  await prisma.contrato.update({ where: { id }, data: pdf.arquivo });
  return NextResponse.json({ ok: true });
}
