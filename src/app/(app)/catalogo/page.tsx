"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { medicamentos, categorias, catalogoConferidoEm } from "@/lib/medicamentos";
import { fmtNumero } from "@/lib/calculos";
import {
  avisoTermoForaDoCatalogo,
  correspondeBuscaCatalogo,
  fonteDesatualizada,
  selosRisco,
  textoDoseCatalogo,
  textoFrequenciaCatalogo,
} from "@/lib/fase-c";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Pill, Search, ShieldCheck, BookOpen, ExternalLink, Landmark, TriangleAlert, Calculator } from "lucide-react";
import type { ProdutoAnvisa } from "@/lib/anvisa";
import { toast } from "sonner";
import { loadCatalogo, saveCatalogo, subscribeStorage } from "@/lib/storage";

type ItemSalvo = {
  id: string;
  produto: string;
  substancia: string;
  apresentacao: string;
  laboratorio: string;
  tarja: string;
  url: string;
  salvoEm: string;
};

export default function CatalogoPage() {
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState<string>("Todas");
  const [salvos, setSalvos] = useState<ItemSalvo[]>([]);
  const [termoAnvisa, setTermoAnvisa] = useState("");
  const [soRelevantes, setSoRelevantes] = useState(true);
  const [buscandoAnvisa, setBuscandoAnvisa] = useState(false);
  const [buscandoMaisAnvisa, setBuscandoMaisAnvisa] = useState(false);
  const [resultadoAnvisa, setResultadoAnvisa] = useState<{
    total: number;
    resultados: ProdutoAnvisa[];
    consultadoEm: string;
    termoInterpretado?: string;
    correcaoAplicada?: boolean;
    proximoOffset: number | null;
    termoBuscado: string;
    somenteRelevantes: boolean;
    arquivoAtualizadoEm?: string | null;
    arquivoDesatualizado?: boolean;
  } | null>(null);
  // Erro da ANVISA não apaga o resultado anterior: aviso separado.
  const [erroAnvisa, setErroAnvisa] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem("odontofarma:visitou-catalogo", "1");
    } catch {
      // sem armazenamento: checklist do Dashboard só não marca o passo
    }
    // Pré-aquece o cache do arquivo da ANVISA enquanto a pessoa lê a
    // tela: a primeira busca não espera o download inteiro (~30 s).
    fetch("/api/anvisa?preaquecer=1", { cache: "no-store", keepalive: true }).catch(
      () => {}
    );
    let cancelado = false;
    const recarregar = () => {
      loadCatalogo()
        .then(({ salvos: atuais }) => {
          if (!cancelado) setSalvos(atuais);
        })
        .catch(() => {});
    };
    const unsubscribe = subscribeStorage(recarregar);

    recarregar();

    return () => {
      cancelado = true;
      unsubscribe();
    };
  }, []);

  async function buscarAnvisa(mostrarMais = false) {
    const termo = mostrarMais
      ? resultadoAnvisa?.termoBuscado ?? ""
      : termoAnvisa.trim();
    const somenteRelevantes = mostrarMais
      ? resultadoAnvisa?.somenteRelevantes ?? soRelevantes
      : soRelevantes;
    const offset = mostrarMais ? resultadoAnvisa?.proximoOffset : 0;
    if (termo.length < 3) {
      toast.error("Digite pelo menos 3 letras para buscar na ANVISA.");
      return;
    }
    if (mostrarMais && offset == null) return;

    if (mostrarMais) setBuscandoMaisAnvisa(true);
    else setBuscandoAnvisa(true);
    try {
      const resp = await fetch(
        `/api/anvisa?q=${encodeURIComponent(termo)}&relevantes=${
          somenteRelevantes ? "1" : "0"
        }&offset=${offset ?? 0}&limite=30`
      );
      const dados = await resp.json().catch(() => null);
      if (!resp.ok) {
        // Preserva o resultado anterior na tela; só avisa do erro.
        setErroAnvisa(
          dados?.error ?? "Não foi possível consultar a ANVISA agora."
        );
        return;
      }
      setErroAnvisa(null);
      setResultadoAnvisa((anterior) => {
        if (!mostrarMais || !anterior) {
          return {
            ...dados,
            termoBuscado: termo,
            somenteRelevantes,
          };
        }
        const registrosExistentes = new Set(
          anterior.resultados.map((r) => r.registro || r.produto)
        );
        return {
          ...dados,
          resultados: [
            ...anterior.resultados,
            ...dados.resultados.filter(
              (r: ProdutoAnvisa) =>
                !registrosExistentes.has(r.registro || r.produto)
            ),
          ],
          termoBuscado: termo,
          somenteRelevantes,
        };
      });
    } catch {
      setErroAnvisa("Não foi possível consultar a ANVISA agora.");
    } finally {
      setBuscandoAnvisa(false);
      setBuscandoMaisAnvisa(false);
    }
  }

  function removerSalvo(id: string) {
    const anterior = salvos;
    const next = salvos.filter((s) => s.id !== id);
    setSalvos(next);
    saveCatalogo(next).catch(() => {
      setSalvos(anterior);
      toast.error("Não foi possível remover o medicamento.");
    });
  }

  const filtrados = useMemo(
    () =>
      medicamentos.filter(
        (m) =>
          (categoria === "Todas" || m.categoria === categoria) &&
          correspondeBuscaCatalogo(m, busca)
      ),
    [busca, categoria]
  );
  const avisoForaDoCatalogo = avisoTermoForaDoCatalogo(busca);
  // "Hoje" só no cliente (prerender não pode congelar a data).
  const [hoje, setHoje] = useState<Date | null>(null);
  useEffect(() => setHoje(new Date()), []);
  const catalogoVelho = hoje ? fonteDesatualizada(catalogoConferidoEm, hoje) : null;

  return (
    <div className="flex min-h-full flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Catálogo de medicamentos</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
            Referência educacional: cada item cita a bula/diretriz conferida e a data. Confira a bula do produto antes de prescrever.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Catálogo conferido contra as fontes em {new Date(`${catalogoConferidoEm}T12:00:00`).toLocaleDateString("pt-BR")}. O link de cada item abre a busca do Bulário Eletrônico da ANVISA.
          </p>
          {catalogoVelho && (
            <p role="alert" className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
              A conferência do catálogo passou de {catalogoVelho} meses — reconfira dose e
              idade mínima na bula atual antes de prescrever.
            </p>
          )}
        </div>
        <Badge variant="secondary" className="w-fit">
          {filtrados.length} {filtrados.length === 1 ? "medicamento encontrado" : "medicamentos encontrados"}
        </Badge>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-4 xl:flex-row xl:items-center">
          <div className="relative w-full min-w-0 xl:flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome, princípio, marca ou sinônimo (ex.: Novalgina, metamizol)"
              className="w-full pl-9"
              aria-label="Buscar no catálogo"
            />
          </div>
          <div className="flex min-w-0 flex-wrap gap-2 xl:flex-1">
            <Button
              type="button"
              className="min-h-11"
              variant={categoria === "Todas" ? "default" : "outline"}
              onClick={() => setCategoria("Todas")}
            >
              Todas
            </Button>
            {categorias.map((cat) => (
              <Button
                key={cat}
                type="button"
                className="min-h-11"
                variant={categoria === cat ? "default" : "outline"}
                onClick={() => setCategoria(cat)}
              >
                {cat}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {salvos.length > 0 && busca.trim() === "" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Produtos salvos anteriormente (sem posologia pediátrica)</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col divide-y divide-border/60">
            <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
              Estes produtos foram salvos de uma busca externa antiga e <strong>não têm posologia pediátrica conferida — não usar para calcular</strong>. A busca antiga de terceiros foi removida; use o catálogo de referência e a busca oficial da ANVISA abaixo.
            </p>
            {salvos.map((s) => (
              <div key={s.id} className="flex flex-col gap-1 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words font-semibold">{s.produto}</p>
                  <p className="text-xs text-muted-foreground">
                    {s.substancia} · {s.apresentacao}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {s.laboratorio} · {s.tarja}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {s.url && (
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      Referência <ExternalLink className="size-3" />
                    </a>
                  )}
                  <a
                    href={`https://consultas.anvisa.gov.br/#/bulario/q/?nomeProduto=${encodeURIComponent(s.produto)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    Bula <ExternalLink className="size-3" />
                  </a>
                  <Button variant="outline" className="min-h-11" onClick={() => removerSalvo(s.id)}>
                    Remover
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Landmark className="size-4 text-primary" />
            Produtos registrados na ANVISA (dados abertos oficiais)
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            A ANVISA não oferece API pública: esta busca consulta o arquivo mensal oficial de
            medicamentos registrados (dados.anvisa.gov.br). Ele confirma registro, princípio ativo
            e empresa detentora — <strong>não traz apresentação nem posologia</strong>. Produto daqui
            sem posologia pediátrica conferida <strong>não deve ser usado para calcular</strong>;
            confira a bula no Bulário Eletrônico.
          </p>
          <p className="text-sm text-muted-foreground">
            Os resultados são as <strong>marcas e genéricos registrados na ANVISA</strong> para
            esse princípio ativo, ordenados primeiro pelos nomes que indicam apresentação
            pediátrica ou forma líquida oral.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full min-w-0 sm:flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={termoAnvisa}
                onChange={(e) => setTermoAnvisa(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && buscarAnvisa()}
                placeholder="Buscar produto ou princípio ativo registrado (ex.: nistatina)"
                className="w-full pl-9"
                aria-label="Buscar na ANVISA"
              />
            </div>
            <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={soRelevantes}
                onChange={(e) => setSoRelevantes(e.target.checked)}
                className="size-4 accent-primary"
              />
              Só relevantes para odontopediatria
            </label>
            <Button type="button" onClick={() => buscarAnvisa()} disabled={buscandoAnvisa || buscandoMaisAnvisa} className="min-h-11 shrink-0">
              {buscandoAnvisa ? "Consultando ANVISA…" : "Buscar na ANVISA"}
            </Button>
          </div>
          {erroAnvisa && (
            <p
              role="alert"
              className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
            >
              {erroAnvisa}
              {resultadoAnvisa
                ? " O resultado anterior continua abaixo, sem alteração."
                : ""}
            </p>
          )}
          {resultadoAnvisa && (
            <div className="flex flex-col gap-2">
              <p className="text-xs text-muted-foreground">
                {resultadoAnvisa.correcaoAplicada && resultadoAnvisa.termoInterpretado
                  ? `Mostrando resultados para “${resultadoAnvisa.termoInterpretado}”. `
                  : ""}
                {resultadoAnvisa.total} registro(s) ativo(s) encontrado(s) — mostrando{" "}
                {resultadoAnvisa.resultados.length} de {resultadoAnvisa.total}, do mais
                relevante para odontopediatria para o menos relevante. Fonte: ANVISA, dados
                abertos de medicamentos registrados (arquivo mensal
                {resultadoAnvisa.arquivoAtualizadoEm
                  ? ` atualizado em ${new Date(resultadoAnvisa.arquivoAtualizadoEm).toLocaleDateString("pt-BR")}`
                  : ""}
                ), consultado em{" "}
                {new Date(resultadoAnvisa.consultadoEm).toLocaleString("pt-BR")}.
                {resultadoAnvisa.arquivoDesatualizado
                  ? " A ANVISA não respondeu na renovação: mostrando a última cópia baixada."
                  : ""}
              </p>
              {resultadoAnvisa.resultados.length === 0 ? (
                <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                  Nenhum registro ativo encontrado com esse termo
                  {resultadoAnvisa.somenteRelevantes ? " entre os relevantes para odontopediatria — desmarque o filtro para ampliar" : ""}.
                </p>
              ) : (
                <>
                  <div className="flex flex-col divide-y divide-border/60">
                    {resultadoAnvisa.resultados.map((r, indice) => {
                      const grupoAnterior =
                        indice > 0
                          ? resultadoAnvisa.resultados[indice - 1].grupoRelevancia
                          : null;
                      const mostrarGrupo = grupoAnterior !== r.grupoRelevancia;
                      return (
                        <div key={r.registro || r.produto}>
                          {mostrarGrupo && (
                            <div className="bg-muted/40 px-3 py-2">
                              <p className="text-xs font-semibold uppercase tracking-wide">
                                {r.rotuloRelevancia}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {r.grupoRelevancia ===
                                "apresentacao-pediatrica-provavel"
                                  ? "O nome indica forma pediátrica ou líquida oral; a concentração continua precisando ser conferida na bula."
                                  : "Genéricos e outras marcas desse princípio; o arquivo oficial não informa a apresentação."}
                              </p>
                            </div>
                          )}
                          <div className="flex flex-col gap-1 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
                            <div className="min-w-0">
                              <p className="break-words font-semibold">{r.produto}</p>
                              <p className="text-xs text-muted-foreground">
                                {r.principioAtivo}
                                {r.classeTerapeutica ? ` · ${r.classeTerapeutica}` : ""}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                Registro {r.registro || "—"}
                                {r.categoriaRegulatoria ? ` · ${r.categoriaRegulatoria}` : ""}
                                {r.empresa ? ` · ${r.empresa}` : ""}
                                {r.vencimento ? ` · vence ${r.vencimento}` : ""}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                {r.motivoRelevancia}
                              </p>
                              <div className="mt-1 flex flex-wrap gap-1">
                                {r.grupoRelevancia ===
                                "apresentacao-pediatrica-provavel" ? (
                                  <Badge className="gap-1">
                                    <ShieldCheck className="size-3" /> {r.rotuloRelevancia}
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="gap-1">
                                    <TriangleAlert className="size-3" /> {r.rotuloRelevancia}
                                  </Badge>
                                )}
                                {r.noCatalogo ? (
                                  <Badge variant="secondary" className="gap-1">
                                    <ShieldCheck className="size-3" /> Princípio no catálogo de referência
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="gap-1 border-amber-400 text-amber-700 dark:text-amber-300">
                                    <TriangleAlert className="size-3" /> Sem posologia pediátrica conferida — não usar para calcular
                                  </Badge>
                                )}
                              </div>
                            </div>
                            <a
                              href={`https://consultas.anvisa.gov.br/#/bulario/q/?nomeProduto=${encodeURIComponent(r.produto)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
                            >
                              Bula no Bulário ANVISA <ExternalLink className="size-3" />
                            </a>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {resultadoAnvisa.proximoOffset != null && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => buscarAnvisa(true)}
                      disabled={buscandoAnvisa || buscandoMaisAnvisa}
                      className="mx-auto mt-2 min-h-11 w-fit"
                    >
                      {buscandoMaisAnvisa
                        ? "Consultando ANVISA…"
                        : `Mostrar mais (${resultadoAnvisa.total - resultadoAnvisa.resultados.length} restantes)`}
                    </Button>
                  )}
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {filtrados.length === 0 ? (
        <Card className="flex flex-1 flex-col border-dashed">
          <CardContent className="flex flex-1 flex-col items-center justify-center py-12 text-center">
            <BookOpen className="mx-auto mb-3 size-9 text-muted-foreground" />
            <p className="font-semibold">Nenhum medicamento encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">Ajuste a busca ou os filtros selecionados.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,21rem),1fr))] gap-4">
          {filtrados.map((m) => (
            <Card key={m.id} className="flex flex-col">
              <CardHeader className="flex flex-col gap-3">
                <div className="flex flex-col gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Pill className="size-4" />
                    </span>
                    <CardTitle className="min-w-0 break-words text-base leading-snug">{m.nome}</CardTitle>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {m.fonte && (
                      <Badge variant="secondary" className="gap-1">
                        <ShieldCheck className="size-3" />
                        Fonte conferida
                      </Badge>
                    )}
                    <Badge variant="outline">{m.categoria}</Badge>
                    {selosRisco(m).map((selo) => (
                      <Badge
                        key={selo.texto}
                        variant="outline"
                        className={
                          selo.nivel === "orientacao"
                            ? "gap-1 border-sky-400 text-sky-700 dark:text-sky-300"
                            : "gap-1 border-amber-400 text-amber-700 dark:text-amber-300"
                        }
                      >
                        <TriangleAlert className="size-3" />
                        {selo.texto}
                      </Badge>
                    ))}
                    {hoje && fonteDesatualizada(m.fonte.conferidoEm, hoje) && (
                      <Badge variant="outline" className="gap-1 border-amber-400 text-amber-700 dark:text-amber-300">
                        <TriangleAlert className="size-3" />
                        Fonte conferida há mais de {hoje ? fonteDesatualizada(m.fonte.conferidoEm, hoje) : ""} meses
                      </Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col gap-3 text-sm">
                <InfoRow label="Princípio ativo" value={m.principioAtivo} />
                <InfoRow label="Indicação" value={m.indicacao} />
                <InfoRow
                  label={m.topico ? "Uso" : m.categoria === "Anestésicos locais" ? "Teto" : "Dose"}
                  value={textoDoseCatalogo(m)}
                />
                {textoFrequenciaCatalogo(m) && (
                  <InfoRow label="Frequência" value={textoFrequenciaCatalogo(m)!} />
                )}
                {(m.idadeMinimaMeses !== undefined || m.pesoMinimoKg !== undefined) && (
                  <InfoRow
                    label="Idade/peso mínimo"
                    value={[
                      m.idadeMinimaMeses !== undefined
                        ? m.idadeMinimaMeses >= 12
                          ? `${fmtNumero(m.idadeMinimaMeses / 12)} anos`
                          : `${m.idadeMinimaMeses} meses`
                        : null,
                      m.pesoMinimoKg !== undefined ? `${fmtNumero(m.pesoMinimoKg)} kg` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  />
                )}
                {m.orientacaoTopica && (
                  <InfoRow label="Orientação tópica" value={m.orientacaoTopica.join(" ")} />
                )}
                <InfoRow
                  label="Apresentações"
                  value={m.apresentacoes.map((a) => a.nome + (a.observacao ? ` (${a.observacao})` : "")).join("; ")}
                />
                <InfoRow label="Contraindicações" value={m.contraindicacoes.join("; ")} />
                {m.observacoes.length > 0 && <InfoRow label="Observações" value={m.observacoes.join(" ")} />}
                <p className="mt-auto pt-2 text-xs text-muted-foreground">
                  {m.referencia}
                  <br />
                  Fonte: {m.fonte.descricao} · conferido em {new Date(`${m.fonte.conferidoEm}T12:00:00`).toLocaleDateString("pt-BR")}.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    render={
                      <Link href={`/calculadora?medicamento=${encodeURIComponent(m.id)}`} />
                    }
                    nativeButton={false}
                    className="min-h-11"
                  >
                    <Calculator data-icon="inline-start" />
                    {m.topico ? "Ver orientação na Calculadora" : "Calcular"}
                  </Button>
                  {m.bulaUrl && (
                    <a
                      href={m.bulaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-medium text-primary hover:underline"
                    >
                      Buscar bula no Bulário ANVISA <ExternalLink className="size-3" />
                    </a>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <p className="leading-relaxed">
      <span className="font-semibold text-foreground">{label}: </span>
      <span className="text-muted-foreground">{value}</span>
    </p>
  );
}
