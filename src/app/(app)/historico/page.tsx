"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
import { medicamentos } from "@/lib/medicamentos";
import { descreverLimiteVasoconstrictor, fmtNumero } from "@/lib/calculos";
import { Trash2, Eye, History as HistoryIcon, Search, AlertTriangle, RotateCcw } from "lucide-react";
import { diaLocalISO, formatarDataHoraLocal } from "@/lib/datas";

export default function HistoricoPage() {
  const [busca, setBusca] = useState("");
  const [data, setData] = useState("");

  const [calculos, setCalculos] = useState<CalculoSalvo[]>([]);
  // Só o primeiro carregamento mostra skeleton; recargas seguintes
  // (subscribeStorage, ex.: após excluir) atualizam sem piscar a tela.
  const [carregando, setCarregando] = useState(true);
  // Erro de carregamento não é histórico vazio: estado separado, com
  // botão para tentar de novo sem recarregar a página.
  const [erro, setErro] = useState(false);
  const [tentando, setTentando] = useState(false);
  // Exclusão só acontece após confirmação no diálogo.
  const [paraExcluir, setParaExcluir] = useState<CalculoSalvo | null>(null);
  const [excluindo, setExcluindo] = useState(false);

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

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return calculos.filter((c) => {
      const nomeMed = medicamentos.find((m) => m.id === c.medicamentoId)?.nome ?? c.medicamentoId;
      const okBusca =
        !termo ||
        c.crianca.nome.toLowerCase().includes(termo) ||
        nomeMed.toLowerCase().includes(termo);
      const okData = !data || diaLocalISO(c.criadoEm) === data;
      return okBusca && okData;
    });
  }, [calculos, busca, data]);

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

  const nomeMedExcluir = paraExcluir
    ? medicamentos.find((m) => m.id === paraExcluir.medicamentoId)?.nome ?? paraExcluir.medicamentoId
    : "";

  return (
    <div className="flex min-h-full flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Histórico</h2>
          <p className="mt-1 text-sm text-muted-foreground">Consulte cálculos anteriores salvos na sua conta.</p>
        </div>
        {carregando ? (
          <Skeleton className="h-5 w-24 rounded-full" aria-label="Carregando registros" />
        ) : (
          <Badge variant="secondary">{erro ? "—" : filtrados.length} registros</Badge>
        )}
      </div>

      <Card className="surface-hover">
        <CardContent className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Pesquisar por paciente ou medicamento"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="pl-9"
            />
          </div>
          <Input type="date" value={data} onChange={(e) => setData(e.target.value)} className="md:w-48" />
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
              <Button type="button" variant="outline" className="mt-4" onClick={tentarDeNovo} disabled={tentando}>
                <RotateCcw data-icon="inline-start" />
                {tentando ? "Tentando…" : "Tentar de novo"}
              </Button>
            </div>
          ) : filtrados.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border p-10 text-center">
              <HistoryIcon className="mb-3 size-9 text-muted-foreground" />
              <p className="font-semibold">Nenhum cálculo encontrado</p>
              <p className="mt-1 text-sm text-muted-foreground">Realize cálculos na calculadora para preencher o histórico.</p>
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {filtrados.map((h) => {
                const nomeMed = medicamentos.find((m) => m.id === h.medicamentoId)?.nome ?? h.medicamentoId;
                return (
                  <li
                    key={h.id}
                    className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{h.crianca.nome || "Paciente"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {nomeMed} · {fmtNumero(h.resultado.mgPorDose)} mg/dose{h.resultado.comprimidosPorDose ? ` · ${fmtNumero(h.resultado.comprimidosPorDose)} comp/dose` : ` · ${fmtNumero(h.resultado.mlPorDose)} mL/dose`} · {formatarDataHoraLocal(h.criadoEm)}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Dialog>
                        <DialogTrigger render={<Button variant="outline" size="sm" />}>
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
                            <Detail label="Medicamento" value={nomeMed} />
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
                          </div>
                        </DialogContent>
                      </Dialog>
                      <Button variant="ghost" size="icon" aria-label="Excluir cálculo" onClick={() => setParaExcluir(h)}>
                        <Trash2 data-icon="inline-start" className="text-destructive" />
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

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
                  <span className="font-semibold text-foreground">{nomeMedExcluir}</span>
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
            <Button variant="outline" onClick={() => setParaExcluir(null)} disabled={excluindo}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              className="bg-destructive text-white hover:bg-destructive/90 dark:bg-destructive dark:hover:bg-destructive/90"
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
