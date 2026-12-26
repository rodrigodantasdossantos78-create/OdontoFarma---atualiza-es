"use client";

import Image from "next/image";
import { usePathname } from "next/navigation";

/**
 * Selo da Faculdade Cruzeiro do Sul no canto inferior direito.
 * Some durante fluxos com rodapé de ação (calculadora, lições do
 * Aprender e receitas) e na aba TCC, onde sobrepunha o visualizador
 * do documento, para nunca cobrir botões nem conteúdo.
 */
export function CruzeiroBadge() {
  const pathname = usePathname();
  if (
    pathname?.startsWith("/calculadora") ||
    pathname?.startsWith("/aprender") ||
    pathname?.startsWith("/receitas") ||
    pathname?.startsWith("/tcc")
  ) {
    return null;
  }
  return (
    <>
      <a
        href="https://cursos.cruzeirodosul.edu.br/grad-odontologia-cruzeiro-do-sul/p"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Faculdade Cruzeiro do Sul - Odontologia"
        className="cruzeiro-badge fixed bottom-4 right-4 z-40 flex cursor-default items-center gap-0 rounded-2xl border border-border/70 bg-card/95 p-2 shadow-lg backdrop-blur-xl select-none"
      >
        <Image
          src="/cruzeiro-do-sul.png"
          alt="Universidade Cruzeiro do Sul"
          width={48}
          height={48}
          className="size-12 rounded-xl object-contain"
        />
        <span className="cruzeiro-text text-xs font-bold text-foreground">
          Faculdade Cruzeiro do Sul
        </span>
      </a>
      <style>{`
        .cruzeiro-badge .cruzeiro-text {
          max-width: 0;
          opacity: 0;
          overflow: hidden;
          white-space: nowrap;
          padding-left: 0;
          padding-right: 0;
          cursor: default;
          user-select: none;
          transition: max-width 500ms ease, opacity 500ms ease, padding-left 500ms ease, padding-right 500ms ease;
        }
        .cruzeiro-badge {
          cursor: default;
          transition: background-color 300ms ease, border-color 300ms ease;
        }
        .cruzeiro-badge:hover {
          background-color: rgba(59, 130, 246, 0.12);
          border-color: rgba(59, 130, 246, 0.35);
        }
        .cruzeiro-badge:hover .cruzeiro-text {
          max-width: 12rem;
          opacity: 1;
          padding-left: 0.5rem;
          padding-right: 0.25rem;
        }
      `}</style>
    </>
  );
}
