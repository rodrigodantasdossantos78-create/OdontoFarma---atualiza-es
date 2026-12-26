"use client";

import { AlertTriangle, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ProblemaSeguranca } from "@/lib/perfil-seguranca";

export interface ModalSegurancaEstado {
  tipo: "bloqueio" | "alerta";
  produtoNome: string;
  problemas: ProblemaSeguranca[];
  /** Só no alerta: confirma "revisei o risco" e segue com o produto. */
  onConfirmarRisco?: () => void;
}

interface Props {
  estado: ModalSegurancaEstado | null;
  onFechar: () => void;
  /** Volta para a etapa de segurança/paciente para revisar os dados. */
  onRevisarSeguranca: () => void;
  rotuloRevisar?: string;
}

/**
 * Modal único de segurança ao tocar num produto:
 * - bloqueio: não seleciona, sem "continuar mesmo assim" — só trocar
 *   de produto ou revisar os dados de segurança;
 * - alerta relevante: lista todos os alertas de uma vez e só segue
 *   com "Revisei o risco".
 */
export function ModalSeguranca({ estado, onFechar, onRevisarSeguranca, rotuloRevisar }: Props) {
  const bloqueio = estado?.tipo === "bloqueio";
  return (
    <Dialog open={!!estado} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent
        className={`sm:max-w-lg ${bloqueio ? "ring-2 ring-destructive/60" : "ring-2 ring-amber-400/70"}`}
        showCloseButton={false}
      >
        <DialogHeader>
          <DialogTitle className={`flex items-center gap-2 text-lg ${bloqueio ? "text-destructive" : "text-amber-700 dark:text-amber-300"}`}>
            {bloqueio ? <ShieldAlert className="size-6 shrink-0" /> : <AlertTriangle className="size-6 shrink-0" />}
            {bloqueio
              ? `${estado?.produtoNome} bloqueado para este paciente`
              : `Revisar antes de usar: ${estado?.produtoNome}`}
          </DialogTitle>
          <DialogDescription>
            {bloqueio
              ? "Este produto não foi selecionado. Troque de produto ou revise os dados de segurança — não há como continuar com ele assim."
              : "Confira os alertas abaixo. Só continue se tiver revisado o risco para este paciente."}
          </DialogDescription>
        </DialogHeader>
        <ul className="flex max-h-[40vh] flex-col gap-2 overflow-y-auto">
          {estado?.problemas.map((p) => (
            <li
              key={`${p.rotulo}-${p.mensagem}`}
              className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${
                bloqueio
                  ? "border-destructive/50 bg-destructive/10 text-destructive"
                  : "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
              }`}
            >
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{p.mensagem}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {!bloqueio && estado?.onConfirmarRisco && (
            <Button
              className="h-12 flex-1 rounded-2xl text-base font-bold"
              onClick={() => {
                estado.onConfirmarRisco?.();
                onFechar();
              }}
            >
              Revisei o risco, continuar
            </Button>
          )}
          <Button
            variant={bloqueio ? "default" : "outline"}
            className="h-12 flex-1 rounded-2xl text-base font-semibold"
            onClick={onFechar}
          >
            Trocar de produto
          </Button>
          <Button
            variant="outline"
            className="h-12 flex-1 rounded-2xl text-base font-semibold"
            onClick={() => {
              onFechar();
              onRevisarSeguranca();
            }}
          >
            {rotuloRevisar ?? "Revisar segurança"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
