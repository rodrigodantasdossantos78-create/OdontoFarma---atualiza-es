"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { BookOpen, ExternalLink, Presentation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const PDFViewer = dynamic(() => import("@/components/pdf/pdf-viewer"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full min-h-0 flex-col gap-3 p-4" aria-label="Carregando o documento">
      <Skeleton className="h-12 w-full" />
      <Skeleton className="min-h-0 w-full flex-1" />
    </div>
  ),
});

const TITULO_TCC =
  "Segurança medicamentosa em odontopediatria: desafios do cálculo farmacológico, riscos de erros de dosagem e desenvolvimento de uma ferramenta digital de apoio à formação acadêmica";

const DOCUMENTOS = {
  tcc: {
    rotulo: "TCC",
    descricao: "26 páginas",
    icone: BookOpen,
    src: "/tcc-odonto.pdf?v=2026-12-26",
    fileName: "TCC_Odontopediatria_OdontoFarma.pdf",
  },
  cartaz: {
    rotulo: "Cartaz",
    descricao: "90×120 cm",
    icone: Presentation,
    src: "/cartaz-tcc.pdf?v=2026-12-26",
    fileName: "Cartaz_TCC_OdontoFarma.pdf",
  },
} as const;

type DocumentoId = keyof typeof DOCUMENTOS;

export default function TccPage() {
  const [documentoId, setDocumentoId] = useState<DocumentoId>("tcc");
  const documento = DOCUMENTOS[documentoId];
  // Documento maior aproveitando o espaço: no desktop o TCC abre a 150%;
  // no celular, ajustado à largura. O cartaz abre inteiro na tela.
  const [zoomTcc, setZoomTcc] = useState<number | "fit-width">("fit-width");

  useEffect(() => {
    const consulta = window.matchMedia("(min-width: 1024px)");
    const aplicar = () => setZoomTcc(consulta.matches ? 1.5 : "fit-width");
    aplicar();
    consulta.addEventListener("change", aplicar);
    return () => consulta.removeEventListener("change", aplicar);
  }, []);

  const zoomInicial = documentoId === "cartaz" ? "fit-page" : zoomTcc;

  return (
    // Altura travada na área visível do <main>: cabeçalho/controles fixos e
    // visualizador flex-1 com min-h-0. Assim a página nunca gera barra de
    // rolagem própria (nem sobra embaixo, nem passa do limite) — quem rola
    // é só o documento dentro do visualizador.
    <div className="flex h-full min-h-0 w-full flex-col gap-4 overflow-hidden">
      <header className="flex shrink-0 flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <BookOpen className="size-6 text-primary" />
            TCC
          </h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground [@media(max-height:640px)]:hidden">
            Trabalho de Conclusão de Curso de Ana Caroline Triana Salermo, Cauã Vasconcelos Nascimento e Rodrigo Dantas dos Santos Junior, orientado por Me. Ricardo Cardoso (Universidade Cruzeiro do Sul, Polo São Miguel, São Paulo – SP, 2026) — {TITULO_TCC}. Visualize o TCC completo (26 páginas) ou o cartaz de apresentação (90×120 cm).
          </p>
        </div>

        <div className="flex w-full shrink-0 flex-col gap-3 lg:w-80 xl:w-96">
        <div
          role="tablist"
          aria-label="Escolher documento"
          className="grid w-full grid-cols-2 gap-2 rounded-xl border border-border bg-muted/40 p-1.5"
        >
          {(Object.entries(DOCUMENTOS) as [DocumentoId, (typeof DOCUMENTOS)[DocumentoId]][]).map(
            ([id, item]) => {
              const Icone = item.icone;
              const selecionado = id === documentoId;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selecionado}
                  onClick={() => setDocumentoId(id)}
                  className={cn(
                    "flex min-h-12 items-center justify-center gap-2 rounded-lg px-4 py-2 text-base font-semibold transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    selecionado
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:bg-background hover:text-foreground",
                  )}
                >
                  <Icone className="size-5 shrink-0" />
                  <span>
                    {item.rotulo}
                    <span
                      className={cn(
                        "block text-xs font-normal",
                        selecionado ? "text-primary-foreground/80" : "text-muted-foreground",
                      )}
                    >
                      {item.descricao}
                    </span>
                  </span>
                </button>
              );
            },
          )}
        </div>

        <Button
          variant="outline"
          size="lg"
          className="h-auto min-h-12 w-full justify-center px-4 py-2 text-base"
          nativeButton={false}
          render={
            <a href={documento.src} target="_blank" rel="noopener noreferrer" />
          }
        >
          <ExternalLink className="size-5" />
          Abrir {documento.rotulo} em nova aba
        </Button>
        </div>
      </header>

      <section
        aria-label={`PDF do ${documento.rotulo}`}
        className="surface min-h-0 flex-1 overflow-hidden p-0"
      >
        <PDFViewer
          key={`${documentoId}-${zoomInicial}`}
          src={documento.src}
          defaultZoom={zoomInicial}
          fileName={documento.fileName}
          showDownload
          showUpload={false}
          showRotateControls={false}
        />
      </section>
    </div>
  );
}
