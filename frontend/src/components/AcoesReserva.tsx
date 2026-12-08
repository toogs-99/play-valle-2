"use client";

import React, { useState } from "react";
import { useToast } from "@/lib/useToast";

interface Props {
  reserva: { id: string; nome: string; cidade: string; status: string; waitingDeadline: string };
  onChange: () => unknown;
}

// Alterar prazo / excluir. Reserva homologada ("active") não oferece nenhum dos dois.
export function AcoesReserva({ reserva, onChange }: Props) {
  const { toast } = useToast();
  const [prazo, setPrazo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (reserva.status === "active") return null;

  async function enviar(method: "PATCH" | "DELETE", okMsg: string) {
    setSaving(true);
    try {
      const res = await fetch(`/api/representantes/${reserva.id}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "PATCH" ? JSON.stringify({ prazo }) : undefined,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({ description: data.error || "Falha ao salvar a reserva." });
        return;
      }
      toast({ description: okMsg });
      setPrazo(null);
      await onChange();
    } catch {
      toast({ description: "Erro de rede." });
    } finally {
      setSaving(false);
    }
  }

  const link = "text-[10px] font-semibold hover:underline disabled:opacity-50";

  if (prazo !== null) {
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar("PATCH", "Prazo atualizado.");
        }}
        className="flex flex-wrap items-center justify-end gap-2"
      >
        <input
          type="date"
          aria-label="Novo prazo"
          required
          min={new Date().toLocaleDateString("en-CA")}
          value={prazo}
          onChange={(e) => setPrazo(e.target.value)}
          className="px-2 py-1 bg-background border border-border rounded-lg text-[11px] text-foreground"
        />
        <button disabled={saving} className={`${link} text-primary`}>Salvar</button>
        <button type="button" onClick={() => setPrazo(null)} className={`${link} text-muted-foreground`}>Cancelar</button>
      </form>
    );
  }

  return (
    <div className="flex items-center justify-end gap-3">
      <button
        type="button"
        onClick={() => setPrazo(new Date(reserva.waitingDeadline).toLocaleDateString("en-CA"))}
        className={`${link} text-primary`}
      >
        Alterar prazo
      </button>
      <button
        type="button"
        disabled={saving}
        onClick={() => {
          if (window.confirm(`Excluir a reserva de ${reserva.nome} em ${reserva.cidade}? Ofícios não homologados desta reserva também serão apagados.`)) {
            enviar("DELETE", "Reserva excluída.");
          }
        }}
        className={`${link} text-rose-600`}
      >
        Excluir
      </button>
    </div>
  );
}
