"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { loadCalculos, subscribeStorage, removeCalculo } from "@/lib/storage";
import type { CalculoSalvo } from "@/lib/types";
import { medicamentos, categorias } from "@/lib/medicamentos";
import { descreverLimiteVasoconstrictor, fmtNumero } from "@/lib/calculos";
import {
  calculoTemAlerta,
  csvHistorico,
  filtrarHistorico,
  paginar,
  textoCalculoCopiavel,
  type PeriodoHistorico,
} from "@/lib/fase-c";
import {
  Trash2,
  Eye,
  History as HistoryIcon,
  Search,
  AlertTriangle,
  RotateCcw,
  Copy,
  Download,
  Repeat,
} from "lucide-react";
import { formatarDataHoraLocal } from "@/lib/datas";

const POR_PAGINA = 20;
const PERIODOS: { id: PeriodoHistorico; rotulo: string }[] = [
  { id: "todos", rotulo: "Todos" },
  { id: "hoje", rotulo: "Hoje" },
  { id: "7d", rotulo: "7 dias" },
  { id: "30d", rotulo: "30 dias" },
  { id: "90d", rotulo: "90 dias" },
];

export default function HistoricoPage() {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [data, setData] = useState("");
  const [periodo, setPeriodo] = useState<PeriodoHistorico>("todos");
  const [categoria, setCategoria] = useState("Todas");
  const [soAlerta, setSoAlerta] = useState(false);
  const [pagina, setPagina] = useState(1);

  const [calculos, setCalculos] = useState<CalculoSalvo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(false);
  const [tentando, setTentando] = useState(false);
  const [paraExcluir, setParaExcluir] = useState<CalculoSalvo | null>(null);
  const [excluindo, setExcluindo] = useState(false);
  // Repetir cálculo: modal pede o peso de hoje — nunca reusa o peso velho
  // em silêncio.
  const [paraRepetir, setParaRepetir] = useState<CalculoSalvo | null>(null);
  const [pesoHoje, setPesoHoje] = useState("");

  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const carregar = () => {
      loadCalculos()
        .then((lista) => {
          setCalculos(lista);
          setErro(false);
        })
        .catch(() => setErro(true))
        .finally(() => {
          setCarregando(false);
          setTentando(false);
        });
    };
    carregar();
    return subscribeStorage(carregar);
  }, [tentativa]);

  const tentarDeNovo = () => {
    setTentando(true);
    setTentativa((t) => t + 1);
  };

  const filtrados = useMemo(
    () =>
      filtrarHistorico(
        calculos,
        { busca, periodo, categoria, somenteComAlerta: soAlerta, dia: data },
        medicamentos
      ),
    [calculos, busca, periodo, categoria, soAlerta, data]
  );
  const { itens: daPagina, totalPaginas, pagina: paginaAtual } = paginar(
    filtrados,
    pagina,
    POR_PAGINA
  );

  const nomeMed = (c: CalculoSalvo) =>
    medicamentos.find((m) => m.id === c.medicamentoId)?.nome ?? c.medicamentoId;

  async function confirmarExclusao() {
    if (!paraExcluir || excluindo) return;
    setExcluindo(true);
    try {
      await removeCalculo(paraExcluir.id);
      setParaExcluir(null);
      toast.success("Cálculo excluído do histórico.");
    } catch {
      toast.error("Não foi possível excluir o cálculo. Tente de novo.");
    } finally {
      setExcluindo(false);
    }
  }

  async function copiarCalculo(c: CalculoSalvo) {
    try {
      await navigator.clipboard.writeText(textoCalculoCopiavel(c, nomeMed(c)));
      toast.success("Cálculo copiado.");
    } catch {
      toast.error("Não foi possível copiar. Tente de novo.");
    }
  }

  function exportarCsv() {
    const csv = csvHistorico(filtrados, nomeMed);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "odontofarma-historico.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${filtrados.length} cálculo(s) exportado(s) em CSV.`);
  }

  function confirmarRepetir() {
    if (!paraRepetir) return;
    const peso = Number(pesoHoje.replace(",", "."));
    if (!(peso > 0)) {
      toast.error("Informe o peso de hoje para repetir o cálculo.");
      return;
    }
    const params = new URLSearchParams({
      repetir: paraRepetir.medicamentoId,
      apresentacao: paraRepetir.apresentacaoId,
      nome: paraRepetir.crianca.nome,
      idadeMeses: String(paraRepetir.crianca.idadeMeses),
      pesoKg: String(peso),
      doseMgKg: String(paraRepetir.doseMgKg),
      dosesPorDia: String(paraRepetir.dosesPorDia),
      duracaoDias: String(paraRepetir.duracaoDias),
    });
    setParaRepetir(null);
    setPesoHoje("");
    router.push(`/calculadora?${params.toString()}`);
  }

  const chip = (ativo: boolean) =>
    `min-h-11 rounded-full border-2 px-3.5 py-2 text-sm font-semibold transition-all ${
      ativo
        ? "border-primary bg-primary text-primary-foreground"
        : "border-border bg-card hover:border-primary/50"
    }`;

  return (
    <div className="flex min-h-full flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Histórico</h2>
          <p className="mt-1 text-sm text-muted-foreground">Consulte cálculos anteriores salvos na sua conta.</p>
        </div>
        <div className="flex items-center gap-2">
          {carregando ? (
            <Skeleton className="h-5 w-24 rounded-full" aria-label="Carregando registros" />
          ) : (
            <Badge variant="secondary">{erro ? "—" : filtrados.length} registros</Badge>
          )}
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={exportarCsv}
            disabled={carregando || erro || filtrados.length === 0}
          >
            <Download data-icon="inline-start" />
            Exportar CSV
          </Button>
        </div>
      </div>

      <Card className="surface-hover">
        <CardContent className="flex flex-col gap-3 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Pesquisar por paciente ou medicamento (sem acento também acha)"
                value={busca}
                onChange={(e) => { setBusca(e.target.value); setPagina(1); }}
                className="pl-9"
                aria-label="Pesquisar no histórico"
              />
            </div>
            <Input
              type="date"
              value={data}
              onChange={(e) => { setData(e.target.value); setPagina(1); }}
              className="md:w-48"
              aria-label="Filtrar por dia"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por período">
            {PERIODOS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={periodo === p.id}
                onClick={() => { setPeriodo(p.id); setPagina(1); }}
                className={chip(periodo === p.id)}
              >
                {p.rotulo}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={soAlerta}
              onClick={() => { setSoAlerta((v) => !v); setPagina(1); }}
              className={chip(soAlerta)}
            >
              <AlertTriangle className="mr-1 inline size-4" />
              Só com alerta
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por categoria">
            {["Todas", ...categorias].map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={categoria === cat}
                onClick={() => { setCategoria(cat); setPagina(1); }}
                className={chip(categoria === cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="flex flex-1 flex-col">
        <CardHeader>
          <CardTitle>Cálculos salvos</CardTitle>
        </CardHeader>
        <CardContent aria-busy={carregando} className="flex flex-1 flex-col">
          {carregando ? (
            <ul className="flex flex-col gap-3" aria-label="Carregando cálculos salvos">
              {[0, 1, 2, 3].map((i) => (
                <li
                  key={i}
                  className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <Skeleton className="h-4 w-36" />
                    <Skeleton className="h-3 w-64 max-w-full" />
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Skeleton className="h-8 w-16" />
                    <Skeleton className="size-8" />
                  </div>
                </li>
              ))}
            </ul>
          ) : erro ? (
            <div
              role="alert"
              className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-destructive/40 bg-destructive/5 p-10 text-center"
            >
              <AlertTriangle className="mb-3 size-9 text-destructive" />
              <p className="font-semibold">Não foi possível carregar o histórico</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Isso não quer dizer que o histórico está vazio — a busca falhou. Confira a
                conexão e tente de novo.
              </p>
              <Button type="button" variant="outline" className="mt-4 min-h-11" onClick={tentarDeNovo} disabled={tentando}>
                <RotateCcw data-icon="inline-start" />
                {tentando ? "Tentando…" : "Tentar de novo"}
              </Button>
            </div>
          ) : filtrados.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border p-10 text-center">
              <HistoryIcon className="mb-3 size-9 text-muted-foreground" />
              <p className="font-semibold">Nenhum cálculo encontrado</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {calculos.length === 0
                  ? "Realize cálculos na calculadora para preencher o histórico."
                  : "Nenhum cálculo passa nos filtros atuais — ajuste período, categoria ou busca."}
              </p>
            </div>
          ) : (
            <>
              <ul className="flex flex-col gap-3">
                {daPagina.map((h) => (
                  <li
                    key={h.id}
                    className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-semibold">
                        <span className="truncate">{h.crianca.nome || "Paciente"}</span>
                        {calculoTemAlerta(h) && (
                          <Badge variant="outline" className="gap-1 border-amber-400 text-amber-700 dark:text-amber-300">
                            <AlertTriangle className="size-3" /> Com alerta
                          </Badge>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {nomeMed(h)} · {fmtNumero(h.resultado.mgPorDose)} mg/dose{h.resultado.comprimidosPorDose ? ` · ${fmtNumero(h.resultado.comprimidosPorDose)} comp/dose` : ` · ${fmtNumero(h.resultado.mlPorDose)} mL/dose`} · {formatarDataHoraLocal(h.criadoEm)}
                        {h.dataPesagem ? ` · pesagem ${new Date(`${h.dataPesagem}T12:00:00`).toLocaleDateString("pt-BR")}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => {
                          setParaRepetir(h);
                          setPesoHoje("");
                        }}
                      >
                        <Repeat data-icon="inline-start" />
                        Repetir cálculo
                      </Button>
                      <Button
                        variant="ghost"
                        className="min-h-11 min-w-11"
                        aria-label="Copiar cálculo"
                        onClick={() => copiarCalculo(h)}
                      >
                        <Copy className="size-4" />
                      </Button>
                      <Dialog>
                        <DialogTrigger render={<Button variant="outline" className="min-h-11" />}>
                          <Eye data-icon="inline-start" />
                          Ver
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>Detalhes do cálculo</DialogTitle>
                          </DialogHeader>
                          <div className="grid gap-2 text-sm sm:grid-cols-2">
                            <Detail label="Paciente" value={h.crianca.nome || "—"} />
                            <Detail label="Idade" value={`${h.crianca.idadeMeses} meses`} />
                            <Detail label="Peso" value={`${fmtNumero(h.crianca.pesoKg)} kg`} />
                            {h.dataPesagem && (
                              <Detail
                                label="Data da pesagem"
                                value={new Date(`${h.dataPesagem}T12:00:00`).toLocaleDateString("pt-BR")}
                              />
                            )}
                            {h.alergias && <Detail label="Alergias informadas" value={h.alergias} />}
                            {h.condicoes && <Detail label="Condições informadas" value={h.condicoes} />}
                            {h.medicamentosEmUso && (
                              <Detail label="Medicamentos em uso" value={h.medicamentosEmUso} />
                            )}
                            <Detail label="Medicamento" value={nomeMed(h)} />
                            <Detail label="Dose" value={`${fmtNumero(h.doseMgKg)} mg/kg`} />
                            <Detail label="Frequência" value={`${h.dosesPorDia}x/dia`} />
                            <Detail label="Duração" value={`${h.duracaoDias} dia(s)`} />
                            <Detail label="mg/dose" value={`${fmtNumero(h.resultado.mgPorDose)} mg`} />
                            {h.resultado.comprimidosPorDose ? (
                              <Detail label="Comprimidos/dose" value={`${fmtNumero(h.resultado.comprimidosPorDose)}`} />
                            ) : (
                              <Detail label="mL/dose" value={`${fmtNumero(h.resultado.mlPorDose)} mL`} />
                            )}
                            {h.resultado.esquema && (
                              <div className="sm:col-span-2">
                                <Detail label="Esquema" value={h.resultado.esquema.map((e) => `${e.rotulo}: ${fmtNumero(e.mg)} mg (${fmtNumero(e.ml)} mL)`).join("; ")} />
                              </div>
                            )}
                            <Detail label="Total" value={`${fmtNumero(h.resultado.mgTotal)} mg / ${fmtNumero(h.resultado.mlTotal)} mL`} />
                            {descreverLimiteVasoconstrictor(h.resultado.limiteAnestesico) && (
                              <div className="sm:col-span-2">
                                <Detail label="Vasoconstritor" value={descreverLimiteVasoconstrictor(h.resultado.limiteAnestesico)!} />
                              </div>
                            )}
                            {(h.resultado.alertas?.length ?? 0) > 0 && (
                              <div className="sm:col-span-2">
                                <Detail label="Alertas" value={h.resultado.alertas.join(" ")} />
                              </div>
                            )}
                          </div>
                        </DialogContent>
                      </Dialog>
                      <Button
                        variant="ghost"
                        className="min-h-11 min-w-11"
                        aria-label="Excluir cálculo"
                        onClick={() => setParaExcluir(h)}
                      >
                        <Trash2 data-icon="inline-start" className="text-destructive" />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              {totalPaginas > 1 && (
                <nav
                  className="mt-4 flex items-center justify-between gap-3"
                  aria-label="Páginas do histórico"
                >
                  <Button
                    variant="outline"
                    className="min-h-11"
                    disabled={paginaAtual <= 1}
                    onClick={() => setPagina(paginaAtual - 1)}
                  >
                    Anterior
                  </Button>
                  <p className="text-sm text-muted-foreground" aria-live="polite">
                    Página {paginaAtual} de {totalPaginas} · {filtrados.length} registros
                  </p>
                  <Button
                    variant="outline"
                    className="min-h-11"
                    disabled={paginaAtual >= totalPaginas}
                    onClick={() => setPagina(paginaAtual + 1)}
                  >
                    Próxima
                  </Button>
                </nav>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={paraRepetir !== null}
        onOpenChange={(open) => {
          if (!open) setParaRepetir(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Repetir cálculo com o peso de hoje</DialogTitle>
            <DialogDescription>
              {paraRepetir && (
                <>
                  {nomeMed(paraRepetir)} para {paraRepetir.crianca.nome || "o paciente"} foi
                  calculado com {fmtNumero(paraRepetir.crianca.pesoKg)} kg em{" "}
                  {formatarDataHoraLocal(paraRepetir.criadoEm)}. Criança cresce: informe o
                  peso de hoje — o peso antigo não é reusado.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="peso-hoje">Peso de hoje (kg) *</Label>
            <Input
              id="peso-hoje"
              type="number"
              inputMode="decimal"
              step="0.1"
              min={0}
              value={pesoHoje}
              onChange={(e) => setPesoHoje(e.target.value)}
              placeholder="Ex.: 18,5"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setParaRepetir(null)}>
              Cancelar
            </Button>
            <Button className="min-h-11" onClick={confirmarRepetir}>
              Abrir na calculadora
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={paraExcluir !== null}
        onOpenChange={(open) => {
          if (!open && !excluindo) setParaExcluir(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tem certeza que quer excluir este cálculo?</DialogTitle>
            <DialogDescription>
              {paraExcluir && (
                <>
                  <span className="font-semibold text-foreground">{nomeMed(paraExcluir)}</span>
                  {" · "}
                  {paraExcluir.crianca.nome || "Paciente"}
                  {" · "}
                  {fmtNumero(paraExcluir.resultado.mgPorDose)} mg/dose
                  {" · "}
                  {formatarDataHoraLocal(paraExcluir.criadoEm)}
                  <br />
                  Depois de excluir, não dá para recuperar.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="min-h-11" onClick={() => setParaExcluir(null)} disabled={excluindo}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              className="min-h-11 bg-destructive text-white hover:bg-destructive/90 dark:bg-destructive dark:hover:bg-destructive/90"
              onClick={confirmarExclusao}
              disabled={excluindo}
            >
              <Trash2 data-icon="inline-start" />
              {excluindo ? "Excluindo…" : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <p className="rounded-xl bg-muted/40 px-3 py-2">
      <span className="font-semibold">{label}: </span>
      <span className="text-muted-foreground">{value}</span>
    </p>
  );
}
