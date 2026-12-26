"use client";

import { AlertTriangle, Check } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  alternarChip,
  conflitoNenhuma,
  grupoRespondido,
  type GrupoSeguranca,
  type OpcaoChip,
} from "@/lib/perfil-seguranca";

interface Props {
  id: string;
  titulo: string;
  opcoes: OpcaoChip[];
  grupo: GrupoSeguranca;
  onChange: (grupo: GrupoSeguranca) => void;
  placeholderTexto: string;
  /** Mostra o aviso "vazio ≠ nenhuma" quando o grupo não foi respondido. */
  mostrarAvisoVazio?: boolean;
}

/**
 * Chips estruturados tocáveis + texto livre complementar.
 * Mesmo componente na Calculadora (Segurança) e em Receitas (Paciente).
 * "Nenhuma/Nenhum" é exclusivo; campo vazio não significa "nenhuma".
 */
export function GrupoChipsSeguranca({
  id,
  titulo,
  opcoes,
  grupo,
  onChange,
  placeholderTexto,
  mostrarAvisoVazio = true,
}: Props) {
  const respondido = grupoRespondido(opcoes, grupo);
  const conflito = conflitoNenhuma(opcoes, grupo);
  const outraSemTexto =
    grupo.chips.some((c) => opcoes.find((o) => o.id === c)?.pedeTexto) && !grupo.texto.trim();

  return (
    <div className="flex flex-col gap-2">
      <Label>
        {titulo} <span className="text-destructive" aria-hidden="true">*</span>
      </Label>
      <div className="flex flex-wrap gap-2" role="group" aria-label={titulo}>
        {opcoes.map((opcao) => {
          const selecionado = grupo.chips.includes(opcao.id);
          return (
            <button
              key={opcao.id}
              type="button"
              aria-pressed={selecionado}
              onClick={() => onChange({ ...grupo, chips: alternarChip(opcoes, grupo.chips, opcao.id) })}
              className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 px-3.5 py-2 text-sm font-semibold transition-all ${
                selecionado
                  ? opcao.exclusiva
                    ? "border-emerald-600 bg-emerald-600 text-white shadow"
                    : "border-primary bg-primary text-primary-foreground shadow"
                  : "border-border bg-card hover:border-primary/50 hover:bg-primary/5"
              }`}
            >
              {selecionado && <Check className="size-4 shrink-0" />}
              {opcao.rotulo}
            </button>
          );
        })}
      </div>
      <Textarea
        id={id}
        value={grupo.texto}
        onChange={(e) => onChange({ ...grupo, texto: e.target.value })}
        placeholder={placeholderTexto}
        aria-label={`${titulo} — texto livre complementar`}
        className="min-h-14 rounded-xl"
      />
      {mostrarAvisoVazio && !respondido && (
        <p className="flex items-start gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          {outraSemTexto
            ? "Descreva no texto qual é, para a conferência automática funcionar."
            : "Ainda não respondido: campo vazio não significa “nenhuma” — toque em uma opção ou descreva no texto."}
        </p>
      )}
      {conflito && (
        <p className="flex items-start gap-1.5 text-xs font-semibold text-destructive">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
          Conflito: “nenhuma” marcada, mas o texto livre registra algo. Vale o texto — desmarque
          “nenhuma” ou corrija o texto.
        </p>
      )}
    </div>
  );
}
