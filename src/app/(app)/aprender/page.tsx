"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ETAPAS,
  FRASES_COMEMORACAO,
  FRASES_SAIR,
  PROGRESSO_VAZIO,
  TRILHA,
  XP_EXPLICACAO,
  carregarProgresso,
  etapaLiberada,
  salvarProgresso,
  sortearFrase,
  xpDaLicao,
  type Etapa,
  type ProgressoTrilha,
} from "@/lib/trilha";
import { fmtNumero } from "@/lib/calculos";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Lightbulb,
  ListChecks,
  Lock,
  PencilLine,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  X,
} from "lucide-react";

/** Confetes que caem uma vez (~3,5 s) e param. */
function Confetes() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const cores = ["#38bdf8", "#2563eb", "#f59e0b", "#ffffff", "#34d399"];
    const pecas = Array.from({ length: 160 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.4,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      vy: 2 + Math.random() * 3,
      vx: -1 + Math.random() * 2,
      rot: Math.random() * Math.PI,
      vr: -0.1 + Math.random() * 0.2,
      cor: cores[Math.floor(Math.random() * cores.length)],
    }));
    let raf = 0;
    const inicio = performance.now();
    const desenhar = (agora: number) => {
      const decorrido = agora - inicio;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of pecas) {
        p.y += p.vy;
        p.x += p.vx;
        p.rot += p.vr;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.cor;
        ctx.globalAlpha = decorrido > 2800 ? Math.max(0, 1 - (decorrido - 2800) / 700) : 1;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (decorrido < 3500) raf = requestAnimationFrame(desenhar);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
    raf = requestAnimationFrame(desenhar);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60]"
    />
  );
}

export default function AprenderPage() {
  const router = useRouter();
  const [progresso, setProgresso] = useState<ProgressoTrilha>(PROGRESSO_VAZIO);
  const [carregado, setCarregado] = useState(false);
  const [etapaAtual, setEtapaAtual] = useState<Etapa | null>(null);
  const [indice, setIndice] = useState(0);
  const [selecionada, setSelecionada] = useState<number | null>(null);
  const [respostaTexto, setRespostaTexto] = useState("");
  const [verificado, setVerificado] = useState<null | boolean>(null);
  const [acertos, setAcertos] = useState(0);
  const [concluida, setConcluida] = useState<null | {
    frase: string;
    xp: number;
    acertos: number;
    total: number;
    explicacao: boolean;
  }>(null);
  const [querSair, setQuerSair] = useState<null | { frase: string; destino?: string }>(null);

  useEffect(() => {
    setProgresso(carregarProgresso());
    setCarregado(true);
  }, []);

  const persistir = useCallback((p: ProgressoTrilha) => {
    setProgresso(p);
    salvarProgresso(p);
  }, []);

  const totalConcluidas = ETAPAS.filter((e) => progresso.concluidas[e.id]).length;
  const exercicio =
    etapaAtual?.tipo === "exercicios" ? etapaAtual.exercicios?.[indice] : undefined;
  const pagina =
    etapaAtual?.tipo === "explicacao" ? etapaAtual.paginas?.[indice] : undefined;
  const totalPassos =
    etapaAtual?.tipo === "explicacao"
      ? (etapaAtual.paginas?.length ?? 0)
      : (etapaAtual?.exercicios?.length ?? 0);

  const iniciarEtapa = (etapa: Etapa) => {
    setEtapaAtual(etapa);
    setIndice(0);
    setSelecionada(null);
    setRespostaTexto("");
    setVerificado(null);
    setAcertos(0);
    setConcluida(null);
  };

  const pedirSair = useCallback(
    (destino?: string) => {
      const frase = sortearFrase(FRASES_SAIR, progresso.ultimaFraseSair);
      persistir({ ...progresso, ultimaFraseSair: frase });
      setQuerSair({ frase, destino });
    },
    [persistir, progresso]
  );

  // Intercepta cliques em links internos durante a etapa (menu lateral etc.).
  useEffect(() => {
    if (!etapaAtual || concluida) return;
    const aoClicar = (e: MouseEvent) => {
      const alvo = (e.target as HTMLElement).closest("a[href]");
      if (!alvo) return;
      const href = alvo.getAttribute("href");
      if (!href || !href.startsWith("/") || href === "/aprender") return;
      e.preventDefault();
      e.stopPropagation();
      pedirSair(href);
    };
    document.addEventListener("click", aoClicar, true);
    return () => document.removeEventListener("click", aoClicar, true);
  }, [etapaAtual, concluida, pedirSair]);

  const concluirEtapa = (xp: number, acertosFinais: number, total: number) => {
    if (!etapaAtual) return;
    const anterior = progresso.concluidas[etapaAtual.id];
    const frase = sortearFrase(FRASES_COMEMORACAO, progresso.ultimaFrase);
    persistir({
      ...progresso,
      xp: progresso.xp + (anterior ? Math.max(0, xp - anterior.xp) : xp),
      concluidas: {
        ...progresso.concluidas,
        [etapaAtual.id]: {
          acertos: Math.max(acertosFinais, anterior?.acertos ?? 0),
          total,
          xp: Math.max(xp, anterior?.xp ?? 0),
          em: new Date().toLocaleDateString("en-CA"),
        },
      },
      ultimaFrase: frase,
    });
    setConcluida({
      frase,
      xp,
      acertos: acertosFinais,
      total,
      explicacao: etapaAtual.tipo === "explicacao",
    });
  };

  const verificar = () => {
    if (!exercicio || verificado !== null) return;
    let certo = false;
    if (exercicio.tipo === "completar") {
      const valor = Number(respostaTexto.replace(",", "."));
      certo =
        respostaTexto.trim() !== "" &&
        Number.isFinite(valor) &&
        Math.abs(valor - (exercicio.respostaNumero ?? 0)) <= (exercicio.tolerancia ?? 0.01);
    } else {
      certo = selecionada === exercicio.respostaIndice;
    }
    setVerificado(certo);
    if (certo) setAcertos((a) => a + 1);
  };

  const avancarExercicio = () => {
    if (!etapaAtual?.exercicios) return;
    if (indice + 1 < etapaAtual.exercicios.length) {
      setIndice(indice + 1);
      setSelecionada(null);
      setRespostaTexto("");
      setVerificado(null);
      return;
    }
    const total = etapaAtual.exercicios.length;
    concluirEtapa(xpDaLicao(acertos, total), acertos, total);
  };

  const avancarPagina = () => {
    if (!etapaAtual?.paginas) return;
    if (indice + 1 < etapaAtual.paginas.length) {
      setIndice(indice + 1);
      return;
    }
    concluirEtapa(XP_EXPLICACAO, etapaAtual.paginas.length, etapaAtual.paginas.length);
  };

  const sairMesmoAssim = () => {
    const destino = querSair?.destino;
    setQuerSair(null);
    setEtapaAtual(null);
    setConcluida(null);
    if (destino) router.push(destino);
  };

  const podeVerificar = useMemo(() => {
    if (!exercicio) return false;
    return exercicio.tipo === "completar"
      ? respostaTexto.trim() !== ""
      : selecionada !== null;
  }, [exercicio, respostaTexto, selecionada]);

  // Janelas compartilhadas: conclusão (confete/frases) e sair no meio.
  const janelas = etapaAtual && (
    <>
      {/* Janela de conclusão com comemoração */}
      <Dialog open={!!concluida} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trophy className="size-6 text-amber-400" />
              {concluida?.explicacao ? "Explicação concluída!" : "Lição concluída!"}
            </DialogTitle>
          </DialogHeader>
          {concluida && (
            <div className="flex flex-col gap-4">
              <p className="text-lg font-medium leading-snug">{concluida.frase}</p>
              <div className={`grid gap-3 ${concluida.explicacao ? "grid-cols-1" : "grid-cols-2"}`}>
                <div className="rounded-2xl border border-primary/30 bg-primary/10 p-4 text-center">
                  <p className="flex items-center justify-center gap-1 text-2xl font-bold">
                    <Star className="size-5 text-primary" /> +{concluida.xp}
                  </p>
                  <p className="text-xs text-muted-foreground">XP ganho</p>
                </div>
                {!concluida.explicacao && (
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                    <p className="text-2xl font-bold">
                      {concluida.acertos}/{concluida.total}
                    </p>
                    <p className="text-xs text-muted-foreground">acertos</p>
                  </div>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => iniciarEtapa(etapaAtual)}
                >
                  <RotateCcw data-icon="inline-start" />
                  {concluida.explicacao ? "Reler" : "Refazer"}
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    setConcluida(null);
                    setEtapaAtual(null);
                  }}
                >
                  Voltar à trilha
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Janela ao tentar sair no meio */}
      <Dialog open={!!querSair} onOpenChange={(aberto) => !aberto && setQuerSair(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Heart className="size-6 text-rose-400" />
              Já vai sair?
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <p className="leading-relaxed">{querSair?.frase}</p>
            <p className="text-sm text-muted-foreground">
              {etapaAtual.tipo === "explicacao"
                ? `Você está na página ${indice + 1} de ${totalPassos} da explicação. Se sair agora, ela não conta como concluída.`
                : `Você está no exercício ${indice + 1} de ${totalPassos} e já garantiu ${acertos * 10} XP nesta lição. Se sair agora, esse progresso se perde.`}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={sairMesmoAssim}>
                Sair mesmo assim
              </Button>
              <Button className="flex-1" onClick={() => setQuerSair(null)}>
                Continuar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );

  const cabecalhoEtapa = (rotulo: string, progressoPct: number, xpAoVivo?: number) => (
    <div className="flex items-center gap-3">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Sair da lição"
        onClick={() => pedirSair()}
      >
        <X className="size-5" />
      </Button>
      <div
        className="h-3 flex-1 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={Math.round(progressoPct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={rotulo}
      >
        <div
          className="h-full rounded-full bg-primary transition-all duration-500"
          style={{ width: `${progressoPct}%` }}
        />
      </div>
      {xpAoVivo !== undefined && (
        <Badge variant="secondary" className="gap-1">
          <Star className="size-3" /> {xpAoVivo} XP
        </Badge>
      )}
    </div>
  );

  // ---------- Tela só de explicação (leitura paginada) ----------
  if (etapaAtual?.tipo === "explicacao" && pagina) {
    const progressoPct = ((indice + 1) / totalPassos) * 100;
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        {concluida && <Confetes />}
        {cabecalhoEtapa("Progresso da explicação", progressoPct)}

        <div>
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <BookOpen className="size-4 text-primary" />
            Explicação · {etapaAtual.titulo} · Página {indice + 1} de {totalPassos}
          </p>
          <h1 className="mt-2 text-xl font-semibold leading-snug">{pagina.titulo}</h1>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-4 p-5">
            {pagina.paragrafos.map((paragrafo, i) => (
              <p key={i} className="leading-relaxed text-muted-foreground">
                {paragrafo}
              </p>
            ))}
            {pagina.itens && (
              <ul className="flex flex-col gap-2">
                {pagina.itens.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 leading-relaxed">
                    <ListChecks className="mt-0.5 size-5 shrink-0 text-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
            {pagina.destaque && (
              <div className="flex items-start gap-2 rounded-2xl border border-primary/30 bg-primary/10 p-4">
                <Lightbulb className="mt-0.5 size-5 shrink-0 text-primary" />
                <p className="font-medium leading-relaxed">{pagina.destaque}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="flex items-center justify-between">
          <Button
            variant="outline"
            disabled={indice === 0}
            onClick={() => setIndice(indice - 1)}
          >
            <ChevronLeft data-icon="inline-start" />
            Voltar
          </Button>
          <Button size="lg" onClick={avancarPagina}>
            {indice + 1 < totalPassos ? "Continuar" : "Concluir explicação"}
            <ChevronRight data-icon="inline-end" />
          </Button>
        </div>

        {janelas}
      </div>
    );
  }

  // ---------- Tela só de exercícios ----------
  if (etapaAtual?.tipo === "exercicios" && exercicio) {
    const progressoPct =
      ((indice + (verificado !== null ? 1 : 0)) / totalPassos) * 100;
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        {concluida && <Confetes />}
        {cabecalhoEtapa("Progresso da lição", progressoPct, acertos * 10)}

        <div>
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <PencilLine className="size-4 text-primary" />
            Exercícios · {etapaAtual.titulo} · Exercício {indice + 1} de {totalPassos}
          </p>
          <h1 className="mt-2 text-xl font-semibold leading-snug">{exercicio.pergunta}</h1>
        </div>

        {exercicio.tipo === "completar" ? (
          <div className="flex items-center gap-2">
            <Input
              inputMode="decimal"
              value={respostaTexto}
              disabled={verificado !== null}
              onChange={(e) => setRespostaTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && podeVerificar && verificado === null) verificar();
              }}
              placeholder="Sua resposta"
              aria-label="Sua resposta"
              className="max-w-48 text-lg"
            />
            {exercicio.unidade && (
              <span className="text-muted-foreground">{exercicio.unidade}</span>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {exercicio.opcoes?.map((opcao, i) => {
              const escolhida = selecionada === i;
              const correta = exercicio.respostaIndice === i;
              const estilo =
                verificado === null
                  ? escolhida
                    ? "border-primary bg-primary/10"
                    : "border-border hover:border-primary/50"
                  : correta
                    ? "border-emerald-500/60 bg-emerald-500/10"
                    : escolhida
                      ? "border-destructive/60 bg-destructive/10"
                      : "border-border opacity-60";
              return (
                <button
                  key={i}
                  type="button"
                  disabled={verificado !== null}
                  onClick={() => setSelecionada(i)}
                  className={`flex items-center justify-between rounded-2xl border-2 px-4 py-3 text-left font-medium transition ${estilo}`}
                >
                  {opcao}
                  {verificado !== null && correta && <Check className="size-5 text-emerald-400" />}
                  {verificado !== null && escolhida && !correta && (
                    <X className="size-5 text-destructive" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {verificado !== null && (
          <div
            className={`rounded-2xl border p-4 ${
              verificado
                ? "border-emerald-500/40 bg-emerald-500/10"
                : "border-amber-500/40 bg-amber-500/10"
            }`}
            role="status"
          >
            <p className="font-semibold">
              {verificado ? "Isso aí, acertou! 🎉" : "Quase! Olha só:"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
              {exercicio.tipo === "completar" && !verificado
                ? `Resposta: ${fmtNumero(exercicio.respostaNumero ?? 0)} ${exercicio.unidade ?? ""}. `
                : ""}
              {exercicio.explicacao}
            </p>
          </div>
        )}

        <div className="flex justify-end">
          {verificado === null ? (
            <Button size="lg" disabled={!podeVerificar} onClick={verificar}>
              Verificar
            </Button>
          ) : (
            <Button size="lg" onClick={avancarExercicio}>
              {indice + 1 < totalPassos ? "Continuar" : "Concluir lição"}
              <ChevronRight data-icon="inline-end" />
            </Button>
          )}
        </div>

        {janelas}
      </div>
    );
  }

  // ---------- Mapa da trilha ----------
  let indiceGlobal = -1;
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Sparkles className="size-6 text-primary" />
          Aprender
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Por que a conta certa importa em odontopediatria, como fazer a conta de
          medicamento e de anestésico e o checklist antes, durante e depois. Cada unidade
          tem uma parte só de explicação e partes só de exercícios — conclua uma etapa para
          liberar a próxima. Seu progresso fica salvo neste dispositivo.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="surface-hover">
          <CardContent className="p-4 text-center">
            <p className="flex items-center justify-center gap-1 text-xl font-bold">
              <Star className="size-5 text-primary" />
              {carregado ? progresso.xp : "—"}
            </p>
            <p className="text-xs text-muted-foreground">XP total</p>
          </CardContent>
        </Card>
        <Card className="surface-hover">
          <CardContent className="p-4 text-center">
            <p className="flex items-center justify-center gap-1 text-xl font-bold">
              <Trophy className="size-5 text-emerald-400" />
              {carregado ? `${totalConcluidas}/${ETAPAS.length}` : "—"}
            </p>
            <p className="text-xs text-muted-foreground">lições concluídas</p>
          </CardContent>
        </Card>
      </div>

      {TRILHA.map((unidade) => (
        <section key={unidade.id} className="flex flex-col gap-3">
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{unidade.titulo}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-sm text-muted-foreground">
              {unidade.descricao}
            </CardContent>
          </Card>
          <ol className="flex flex-col items-center gap-3 py-2">
            {unidade.etapas.map((etapa, i) => {
              indiceGlobal += 1;
              const indiceDaEtapa = indiceGlobal;
              const feita = !!progresso.concluidas[etapa.id];
              const liberada = carregado && etapaLiberada(progresso, indiceDaEtapa);
              const deslocamento = [0, 56, 0, -56][i % 4];
              const explicacao = etapa.tipo === "explicacao";
              return (
                <li
                  key={etapa.id}
                  className="flex w-full max-w-sm items-center gap-3"
                  style={{ transform: `translateX(${deslocamento}px)` }}
                >
                  <button
                    type="button"
                    disabled={!liberada}
                    onClick={() => iniciarEtapa(etapa)}
                    aria-label={
                      feita
                        ? `${explicacao ? "Reler explicação" : "Refazer lição"} ${etapa.titulo}`
                        : liberada
                          ? `Começar ${explicacao ? "explicação" : "lição"} ${etapa.titulo}`
                          : `Etapa bloqueada: ${etapa.titulo}`
                    }
                    className={`flex size-16 shrink-0 items-center justify-center rounded-full border-b-4 transition ${
                      feita
                        ? "border-emerald-700 bg-emerald-500 text-white hover:bg-emerald-400"
                        : liberada
                          ? explicacao
                            ? "border-sky-800 bg-sky-500 text-white hover:brightness-110"
                            : "border-blue-800 bg-primary text-primary-foreground hover:brightness-110"
                          : "cursor-not-allowed border-border bg-muted text-muted-foreground"
                    }`}
                  >
                    {feita ? (
                      <Check className="size-7" />
                    ) : !liberada ? (
                      <Lock className="size-6" />
                    ) : explicacao ? (
                      <BookOpen className="size-7" />
                    ) : (
                      <PencilLine className="size-7" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <Badge variant={explicacao ? "secondary" : "outline"} className="mb-1 gap-1">
                      {explicacao ? (
                        <BookOpen className="size-3" />
                      ) : (
                        <PencilLine className="size-3" />
                      )}
                      {explicacao ? "Explicação" : "Exercícios"}
                    </Badge>
                    <p className="font-semibold leading-tight">{etapa.titulo}</p>
                    <p className="text-xs leading-snug text-muted-foreground">
                      {etapa.descricao}
                    </p>
                    {feita && (
                      <Badge variant="secondary" className="mt-1">
                        {explicacao
                          ? `Concluída · ${progresso.concluidas[etapa.id].xp} XP`
                          : `${progresso.concluidas[etapa.id].acertos}/${progresso.concluidas[etapa.id].total} acertos · ${progresso.concluidas[etapa.id].xp} XP`}
                      </Badge>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <p className="text-center text-xs text-muted-foreground">
        Conteúdo educacional, coerente com o catálogo do OdontoFarma. Não substitui a
        conferência profissional nem as bulas oficiais.
      </p>
    </div>
  );
}
