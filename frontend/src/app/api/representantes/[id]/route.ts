import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/authorize";
import { getOrCreateConfiguracao } from "@/lib/configuracao";

const PAPEIS_ESCRITA = ["admin", "gestor_atas"] as const;

type Params = { params: Promise<{ id: string }> };

// Outro representante segurando a mesma cidade nesta ata (nem vencido, nem em fila).
function titularDaCidade(rep: { id: string; ataId: string; cidade: string }) {
  return {
    id: { not: rep.id },
    ataId: rep.ataId,
    cidade: { equals: rep.cidade, mode: "insensitive" as const },
    status: { in: ["waiting_letter" as const, "active" as const] },
  };
}

// Altera o prazo da reserva. Uma reserva vencida volta a aguardar o ofício (ou
// entra na fila, se a cidade já tiver outro titular).
export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;

  const rep = await prisma.representante.findUnique({ where: { id } });
  if (!rep) return NextResponse.json({ error: "Reserva não encontrada." }, { status: 404 });

  const check = await requireRole(rep.marcaId, [...PAPEIS_ESCRITA]);
  if (check.error) return check.error;

  if (rep.status === "active") {
    return NextResponse.json({ error: "Reserva já homologada não tem prazo a alterar." }, { status: 409 });
  }

  const prazo = (await request.json().catch(() => null))?.prazo;
  // Meio-dia UTC: a data não muda de dia no fuso do Brasil.
  const data = new Date(`${prazo}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(prazo) || Number.isNaN(data.getTime()) || data < new Date()) {
    return NextResponse.json({ error: "Informe uma data futura para o prazo." }, { status: 400 });
  }

  let status = rep.status;
  if (status === "expired") {
    status = (await prisma.representante.count({ where: titularDaCidade(rep) })) ? "waitlist" : "waiting_letter";
  }

  const representante = await prisma.representante.update({
    where: { id },
    data: { waitingDeadline: data, status },
  });
  return NextResponse.json({ representante });
}

// Exclui a reserva e libera a cidade. Reserva com ofício homologado não pode ser
// excluída: a cascata apagaria a autorização de adesão e a venda.
export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;

  const rep = await prisma.representante.findUnique({ where: { id } });
  if (!rep) return NextResponse.json({ error: "Reserva não encontrada." }, { status: 404 });

  const check = await requireRole(rep.marcaId, [...PAPEIS_ESCRITA]);
  if (check.error) return check.error;

  const { prazoPadraoDias } = await getOrCreateConfiguracao();

  const excluiu = await prisma.$transaction(async (tx) => {
    const { count } = await tx.representante.deleteMany({
      where: {
        id,
        status: { not: "active" },
        oficios: { none: { status: "approved" } },
        vendas: { none: {} },
      },
    });
    if (!count) return false;

    // Cidade liberada: o primeiro da fila assume, com um prazo novo.
    if (!(await tx.representante.count({ where: titularDaCidade(rep) }))) {
      const proximo = await tx.representante.findFirst({
        where: { ataId: rep.ataId, cidade: { equals: rep.cidade, mode: "insensitive" }, status: "waitlist" },
        orderBy: { createdAt: "asc" },
      });
      if (proximo) {
        const waitingDeadline = new Date();
        waitingDeadline.setDate(waitingDeadline.getDate() + prazoPadraoDias);
        await tx.representante.update({
          where: { id: proximo.id },
          data: { status: "waiting_letter", waitingDeadline },
        });
      }
    }
    return true;
  });

  if (!excluiu) {
    return NextResponse.json(
      { error: "Reserva com ofício homologado não pode ser excluída." },
      { status: 409 }
    );
  }
  return NextResponse.json({ ok: true });
}
