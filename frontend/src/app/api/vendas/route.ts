import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authorize";
import type { Prisma, StatusVenda } from "@prisma/client";

const PAPEIS_LEITURA = ["admin", "gestor_atas", "financeiro"] as const;

const STATUS_VALIDOS: StatusVenda[] = ["pendente", "pago", "cancelado"];

export async function GET(request: Request) {
  const url = new URL(request.url);
  const marcaId = url.searchParams.get("marcaId");
  if (!marcaId) {
    return NextResponse.json({ error: "marcaId é obrigatório." }, { status: 400 });
  }

  const check = await requireRole(marcaId, [...PAPEIS_LEITURA]);
  if (check.error) return check.error;

  const status = url.searchParams.get("status");
  const representanteId = url.searchParams.get("representanteId");
  const ataId = url.searchParams.get("ataId");

  if (status && !STATUS_VALIDOS.includes(status as StatusVenda)) {
    return NextResponse.json({ error: "status inválido." }, { status: 400 });
  }

  const where: Prisma.VendaWhereInput = { marcaId };
  if (status) where.status = status as StatusVenda;
  if (representanteId) where.representanteId = representanteId;
  if (ataId) where.ataId = ataId;

  const vendas = await prisma.venda.findMany({
    where,
    include: {
      representante: { select: { id: true, nome: true, cidade: true } },
      ata: { select: { id: true, numero: true, orgao: true } },
      itemAta: { select: { id: true, descricao: true, unidade: true } },
      oficio: { select: { itens: { select: { quantidade: true, itemAta: { select: { descricao: true, unidade: true } } } } } },
    },
    orderBy: { criadaEm: "desc" },
  });

  return NextResponse.json({
    marcaId,
    papel: check.papel,
    // Venda antiga sem item guarda o valor total da ata: mostra zero, como o painel.
    vendas: vendas.map((v) => (v.itemAtaId || v.oficio.itens.length > 0 ? v : { ...v, valor: "0" })),
  });
}
