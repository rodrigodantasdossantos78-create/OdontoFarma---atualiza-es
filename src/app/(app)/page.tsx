"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Calculator,
  Pill,
  History,
  Activity,
  ShieldAlert,
  AlertTriangle,
  RotateCcw,
  ArrowRight,
  Stethoscope,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { loadCalculos, loadPerfil, subscribeStorage } from "@/lib/storage";
import type { CalculoSalvo } from "@/lib/types";
import { medicamentos, catalogoConferidoEm } from "@/lib/medicamentos";
import {
  calculoParaConferir,
  checklistPrimeirosPassos,
  itensParaVoceAgora,
} from "@/lib/fase-c";
import {
  ETAPAS,
  carregarLicaoEmAndamento,
  carregarProgresso,
} from "@/lib/trilha";
import { CheckCircle2, Circle, Sparkles } from "lucide-react";
import { fmtNumero } from "@/lib/calculos";
import { formatarDataHoraLocal } from "@/lib/datas";

export default function DashboardPage() {
  const [calculos, setCalculos] = useState<CalculoSalvo[]>([]);
  // Só o primeiro carregamento mostra skeleton; recargas seguintes
  // (subscribeStorage) atualizam sem piscar a tela.
  const [carregando, setCarregando] = useState(true);
  // Erro de carregamento não é "nenhum cálculo": estados separados, com
  // botão para tentar de novo sem recarregar a página.
  const [erro, setErro] = useState(false);
  const [tentando, setTentando] = useState(false);

  const [tentativa, setTentativa] = useState(0);
  const [perfilIncompleto, setPerfilIncompleto] = useState(false);
  const [licaoEmAndamento, setLicaoEmAndamento] = useState<string | null>(null);
  const [licoesConcluidas, setLicoesConcluidas] = useState(0);
  const [visitouCatalogo, setVisitouCatalogo] = useState(false);

  useEffect(() => {
    loadPerfil()
      .then((perfil) =>
        setPerfilIncompleto(!(perfil.nome.trim() && perfil.cro.trim() && (perfil.clinica ?? "").trim()))
      )
      .catch(() => {});
    const emAndamento = carregarLicaoEmAndamento();
    setLicaoEmAndamento(
      emAndamento
        ? (ETAPAS.find((e) => e.id === emAndamento.etapaId)?.titulo ?? "lição em andamento")
        : null
    );
    setLicoesConcluidas(Object.keys(carregarProgresso().concluidas).length);
    try {
      setVisitouCatalogo(Boolean(window.localStorage.getItem("odontofarma:visitou-catalogo")));
    } catch {
      // sem armazenamento: checklist trata como não visitado
    }
  }, []);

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

  const blocoErro = (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-2xl border border-destructive/40 bg-destructive/5 p-8 text-center"
    >
      <AlertTriangle className="mb-3 size-8 text-destructive" />
      <p className="text-sm font-medium">Não foi possível carregar seus cálculos</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Isso não quer dizer que não há cálculos salvos — a busca falhou. Confira a conexão e
        tente de novo.
      </p>
      <Button type="button" variant="outline" size="sm" className="mt-4" onClick={tentarDeNovo} disabled={tentando}>
        <RotateCcw data-icon="inline-start" />
        {tentando ? "Tentando…" : "Tentar de novo"}
      </Button>
    </div>
  );

  const stats = useMemo(() => {
    const nomesCalculo = new Set(calculos.map((c) => c.crianca.nome.trim().toLowerCase()).filter(Boolean));
    return {
      calculos: calculos.length,
      nomesNosCalculos: nomesCalculo.size,
      medicamentos: medicamentos.length,
    };
  }, [calculos]);

  const recentes = calculos.slice(0, 4);

  const maisConsultados = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of calculos) {
      const nome = medicamentos.find((m) => m.id === c.medicamentoId)?.nome ?? c.medicamentoId;
      counts.set(nome, (counts.get(nome) ?? 0) + 1);
    }
    return [...counts.entries()]
      .map(([nome, count]) => ({ nome, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 12);
  }, [calculos]);

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-3xl bg-primary p-6 text-primary-foreground sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-primary-foreground/75">OdontoFarma</p>
            <h2 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">Painel clínico</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-primary-foreground/80 sm:text-base">
              Cálculos e atalhos de apoio à conferência de doses em odontopediatria. Ferramenta educacional: a decisão clínica continua sendo do profissional.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button render={<Link href="/calculadora" />} nativeButton={false} className="bg-primary-foreground text-primary hover:bg-primary-foreground/90">
              <Calculator data-icon="inline-start" />
              Nova calculadora
            </Button>
            <Button render={<Link href="/catalogo" />} nativeButton={false} variant="secondary" className="bg-primary-foreground/15 text-primary-foreground hover:bg-primary-foreground/25">
              <Pill data-icon="inline-start" />
              Catálogo
            </Button>
          </div>
        </div>
      </section>

      {!carregando && !erro && (() => {
        const paraVoce = itensParaVoceAgora({
          licaoEmAndamento,
          calculosParaConferir: calculos.filter((c) =>
            calculoParaConferir(c, catalogoConferidoEm)
          ).length,
          perfilIncompleto,
          temCalculos: calculos.length > 0,
          temLicoesConcluidas: licoesConcluidas > 0,
        });
        const checklist = checklistPrimeirosPassos({
          perfilCompleto: !perfilIncompleto,
          temCalculo: calculos.length > 0,
          temLicao: licoesConcluidas > 0,
          visitouCatalogo,
        });
        const mostrarChecklist = checklist.some((passo) => !passo.feito);
        return (
          <>
            <section aria-label="Para você agora" className="flex flex-col gap-3">
              <h3 className="flex items-center gap-2 text-base font-semibold">
                <Sparkles className="size-4 text-primary" /> Para você agora
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {paraVoce.map((item) => (
                  <Card key={item.id} className="surface-hover flex flex-col">
                    <CardContent className="flex flex-1 flex-col gap-2 p-4">
                      <p className="font-semibold leading-snug">{item.titulo}</p>
                      <p className="flex-1 text-xs leading-relaxed text-muted-foreground">
                        {item.descricao}
                      </p>
                      <Button
                        render={<Link href={item.href} />}
                        nativeButton={false}
                        variant="outline"
                        className="min-h-11 w-fit"
                      >
                        {item.rotuloAcao}
                        <ArrowRight data-icon="inline-end" />
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
            {mostrarChecklist && (
              <Card aria-label="Primeiros passos">
                <CardHeader>
                  <CardTitle className="text-base">Primeiros passos</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="flex flex-col gap-1">
                    {checklist.map((passo) => (
                      <li key={passo.id}>
                        <Link
                          href={passo.href}
                          className="flex min-h-11 items-center gap-2.5 rounded-xl px-2 py-1.5 text-sm transition-colors hover:bg-muted/60"
                        >
                          {passo.feito ? (
                            <CheckCircle2 className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="size-5 shrink-0 text-muted-foreground" />
                          )}
                          <span className={passo.feito ? "text-muted-foreground line-through" : "font-medium"}>
                            {passo.titulo}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}
          </>
        );
      })()}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { title: "Cálculos realizados", value: erro ? "—" : stats.calculos, description: erro ? "não foi possível carregar" : "salvos na sua conta", icon: Activity, carregando },
          { title: "Medicamentos", value: stats.medicamentos, description: "no catálogo de referência", icon: Pill, carregando: false },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="overflow-hidden">
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">{item.title}</p>
                    {item.carregando ? (
                      <Skeleton className="mt-2 h-9 w-14" aria-label="Carregando" />
                    ) : (
                      <p className="mt-2 text-3xl font-bold tracking-tight">{item.value}</p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>
                  </div>
                  <span className="flex size-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Icon className="size-5" />
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="surface-hover">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Últimos cálculos</CardTitle>
            {carregando ? (
              <Skeleton className="h-5 w-8 rounded-full" aria-label="Carregando" />
            ) : (
              <Badge variant="secondary">{erro ? "—" : calculos.length}</Badge>
            )}
          </CardHeader>
          <CardContent aria-busy={carregando}>
            {carregando ? (
              <ul className="flex flex-col gap-3" aria-label="Carregando últimos cálculos">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/30 p-3">
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-44" />
                    </div>
                    <Skeleton className="h-3 w-16 shrink-0" />
                  </li>
                ))}
              </ul>
            ) : erro ? (
              blocoErro
            ) : recentes.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border p-8 text-center">
                <Stethoscope className="mb-3 size-8 text-muted-foreground" />
                <p className="text-sm font-medium">Nenhum cálculo salvo ainda</p>
                <p className="mt-1 text-xs text-muted-foreground">Use a calculadora para começar.</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-3">
                {recentes.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-muted/30 p-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{c.crianca.nome || "Paciente"}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {medicamentos.find((m) => m.id === c.medicamentoId)?.nome ?? c.medicamentoId} ·{" "}
                        {fmtNumero(c.resultado.mgPorDose)} mg/dose
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">{formatarDataHoraLocal(c.criadoEm)}</span>
                  </li>
                ))}
                {calculos.length > 4 && (
                  <li>
                    <Link
                      href="/historico"
                      className="flex items-center justify-between gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-3 font-semibold text-primary transition-colors hover:bg-primary/10"
                    >
                      <span>Ver mais</span>
                      <span className="flex items-center gap-1 text-xs font-medium">
                        {calculos.length - 4} no histórico <ArrowRight className="size-4" />
                      </span>
                    </Link>
                  </li>
                )}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="surface-hover">
          <CardHeader>
            <CardTitle>Medicamentos mais calculados</CardTitle>
          </CardHeader>
          <CardContent aria-busy={carregando}>
            {carregando ? (
              <ul className="flex flex-col gap-3" aria-label="Carregando medicamentos mais calculados">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-7 rounded-full" />
                      <Skeleton className="h-4 w-36" />
                    </div>
                    <Skeleton className="h-6 w-8 rounded-full" />
                  </li>
                ))}
              </ul>
            ) : erro ? (
              blocoErro
            ) : maisConsultados.length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem dados suficientes.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {maisConsultados.map((m, index) => (
                  <li key={m.nome} className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                        {index + 1}
                      </span>
                      <span className="text-sm font-medium">{m.nome}</span>
                    </div>
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-semibold text-secondary-foreground">
                      {m.count}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="surface-hover lg:col-span-2">
          <CardHeader>
            <CardTitle>Atalhos rápidos</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-3">
            {[
              { href: "/calculadora", label: "Nova calculadora", icon: Calculator },
              { href: "/catalogo", label: "Consultar catálogo", icon: Pill },
              { href: "/historico", label: "Ver histórico", icon: History },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Button
                  key={item.href}
                  render={<Link href={item.href} />}
                  nativeButton={false}
                  variant="outline"
                  className="h-auto justify-start gap-3 rounded-2xl px-4 py-3"
                >
                  <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon data-icon="inline-start" />
                  </span>
                  <span className="flex-1 text-left">{item.label}</span>
                  <ArrowRight data-icon="inline-end" className="text-muted-foreground" />
                </Button>
              );
            })}
          </CardContent>
        </Card>

        <Card className="border-amber-300 bg-amber-50 dark:border-amber-900/40 dark:bg-amber-950/30">
          <CardContent className="flex gap-3 p-5">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-300" />
            <div className="text-sm text-amber-900 dark:text-amber-200">
              <p className="font-semibold">Aviso de segurança</p>
              <p className="mt-1 leading-relaxed">
                Dados de referência educacional, com fonte citada em cada medicamento. Confira dose, alergias e posologia na bula antes de prescrever.
              </p>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
