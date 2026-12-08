"use client";

import React, { useState } from "react";
import { Paperclip } from "lucide-react";
import { useToast } from "@/lib/useToast";

interface Props {
  url: string;
  arquivoNome: string | null;
  rotulo: string;
  podeEscrever: boolean;
  onChange: () => unknown;
}

// Ver o PDF anexado e anexar (ou trocar) um.
export function AnexoPdf({ url, arquivoNome, rotulo, podeEscrever, onChange }: Props) {
  const { toast } = useToast();
  const [enviando, setEnviando] = useState(false);

  function anexar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.type !== "application/pdf" || file.size > 8_000_000) {
      toast({ description: "Envie um PDF de até 8MB." });
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      setEnviando(true);
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ arquivoNome: file.name, arquivoBase64: String(reader.result).split(",")[1] }),
        });
        const data = await res.json().catch(() => ({}));
        toast({ description: res.ok ? "PDF anexado." : data.error || "Falha ao anexar." });
        if (res.ok) await onChange();
      } catch {
        toast({ description: "Erro de rede ao anexar." });
      } finally {
        setEnviando(false);
      }
    };
    reader.readAsDataURL(file);
  }

  return (
    <span className="inline-flex items-center gap-3 text-[11px] font-semibold font-text">
      {arquivoNome && (
        <a href={url} target="_blank" rel="noreferrer" title={arquivoNome} className="inline-flex items-center gap-1 text-primary hover:underline">
          <Paperclip size={12} /> Ver {rotulo}
        </a>
      )}
      {podeEscrever && (
        <label className="cursor-pointer text-muted-foreground hover:text-foreground focus-within:ring-1 focus-within:ring-primary/50 rounded">
          <input type="file" accept="application/pdf" onChange={anexar} disabled={enviando} className="sr-only" />
          {enviando ? "Enviando..." : arquivoNome ? "Trocar" : `+ Anexar ${rotulo}`}
        </label>
      )}
    </span>
  );
}
