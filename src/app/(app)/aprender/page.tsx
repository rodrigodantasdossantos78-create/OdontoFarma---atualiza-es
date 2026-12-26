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
  FRASES_COMEMORACAO,
  FRASES_SAIR,
  LICOES,
  PROGRESSO_VAZIO,
  TRILHA,
  atualizarStreak,
  carregarProgresso,
  licaoLiberada,
  salvarProgresso,
  sortearFrase,
  xpDaLicao,
  type Licao,
  type ProgressoTrilha,
} from "@/lib/trilha";
import { fmtNumero } from "@/lib/calculos";
import {
  Check,
  ChevronRight,
  Flame,
  Heart,
  Lock,
  Play,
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
  const [licaoAtual, setLicaoAtual] = useState<Licao | null>(null);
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

  const totalConcluidas = Object.keys(progresso.concluidas).length;
  const exercicio = licaoAtual?.exercicios[indice];

  const iniciarLicao = (licao: Licao) => {
    setLicaoAtual(licao);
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

  // Intercepta cliques em links internos durante a lição (menu lateral etc.).
  useEffect(() => {
    if (!licaoAtual || concluida) return;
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
  }, [licaoAtual, concluida, pedirSair]);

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

  const avancar = () => {
    if (!licaoAtual) return;
    if (indice + 1 < licaoAtual.exercicios.length) {
      setIndice(indice + 1);
      setSelecionada(null);
      setRespostaTexto("");
      setVerificado(null);
      return;
    }
    // Fim da lição: salva progresso, XP e streak; comemora com confetes.
    const total = licaoAtual.exercicios.length;
    const xp = xpDaLicao(acertos, total);
    const anterior = progresso.concluidas[licaoAtual.id];
    const frase = sortearFrase(FRASES_COMEMORACAO, progresso.ultimaFrase);
    persistir({
      ...progresso,
      xp: progresso.xp + (anterior ? Math.max(0, xp - anterior.xp) : xp),
      concluidas: {
        ...progresso.concluidas,
        [licaoAtual.id]: {
          acertos: Math.max(acertos, anterior?.acertos ?? 0),
          total,
          xp: Math.max(xp, anterior?.xp ?? 0),
          em: new Date().toLocaleDateString("en-CA"),
        },
      },
      streak: atualizarStreak(progresso.streak),
      ultimaFrase: frase,
    });
    setConcluida({ frase, xp, acertos, total });
  };

  const sairMesmoAssim = () => {
    const destino = querSair?.destino;
    setQuerSair(null);
    setLicaoAtual(null);
    setConcluida(null);
    if (destino) router.push(destino);
  };

  const podeVerificar = useMemo(() => {
    if (!exercicio) return false;
    return exercicio.tipo === "completar"
      ? respostaTexto.trim() !== ""
      : selecionada !== null;
  }, [exercicio, respostaTexto, selecionada]);

  // ---------- Tela da lição ----------
  if (licaoAtual && exercicio) {
    const progressoLicao = ((indice + (verificado !== null ? 1 : 0)) /
      licaoAtual.exercicios.length) * 100;
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        {concluida && <Confetes />}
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
            aria-valuenow={Math.round(progressoLicao)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progresso da lição"
          >
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${progressoLicao}%` }}
            />
          </div>
          <Badge variant="secondary" className="gap-1">
            <Star className="size-3" /> {acertos * 10} XP
          </Badge>
        </div>

        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {licaoAtual.titulo} · Exercício {indice + 1} de {licaoAtual.exercicios.length}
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
            <Button size="lg" onClick={avancar}>
              {indice + 1 < licaoAtual.exercicios.length ? "Continuar" : "Concluir lição"}
              <ChevronRight data-icon="inline-end" />
            </Button>
          )}
        </div>

        {/* Janela de conclusão com comemoração */}
        <Dialog open={!!concluida} onOpenChange={() => {}}>
          <DialogContent className="sm:max-w-md" showCloseButton={false}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Trophy className="size-6 text-amber-400" />
                Lição concluída!
              </DialogTitle>
            </DialogHeader>
            {concluida && (
              <div className="flex flex-col gap-4">
                <p className="text-lg font-medium leading-snug">{concluida.frase}</p>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl border border-primary/30 bg-primary/10 p-4 text-center">
                    <p className="flex items-center justify-center gap-1 text-2xl font-bold">
                      <Star className="size-5 text-primary" /> +{concluida.xp}
                    </p>
                    <p className="text-xs text-muted-foreground">XP ganho</p>
                  </div>
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center">
                    <p className="text-2xl font-bold">
                      {concluida.acertos}/{concluida.total}
                    </p>
                    <p className="text-xs text-muted-foreground">acertos</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={() => iniciarLicao(licaoAtual)}
                  >
                    <RotateCcw data-icon="inline-start" />
                    Refazer
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={() => {
                      setConcluida(null);
                      setLicaoAtual(null);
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
                Você está no exercício {indice + 1} de {licaoAtual.exercicios.length} e já
                garantiu {acertos * 10} XP nesta lição. Se sair agora, esse progresso se perde.
              </p>
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={sairMesmoAssim}>
                  Sair mesmo assim
                </Button>
                <Button className="flex-1" onClick={() => setQuerSair(null)}>
                  Continuar a lição
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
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
          Trilha de lições curtas de cálculo de doses pediátricas. Conclua uma lição para
          liberar a próxima — seu progresso fica salvo neste dispositivo.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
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
              <Flame className="size-5 text-amber-400" />
              {carregado ? progresso.streak.dias : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              {progresso.streak.dias === 1 ? "dia de sequência" : "dias de sequência"}
            </p>
          </CardContent>
        </Card>
        <Card className="surface-hover">
          <CardContent className="p-4 text-center">
            <p className="flex items-center justify-center gap-1 text-xl font-bold">
              <Trophy className="size-5 text-emerald-400" />
              {carregado ? `${totalConcluidas}/${LICOES.length}` : "—"}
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
            {unidade.licoes.map((licao, i) => {
              indiceGlobal += 1;
              const indiceDaLicao = indiceGlobal;
              const feita = !!progresso.concluidas[licao.id];
              const liberada = carregado && licaoLiberada(progresso, indiceDaLicao);
              const deslocamento = [0, 56, 0, -56][i % 4];
              return (
                <li
                  key={licao.id}
                  className="flex w-full max-w-sm items-center gap-3"
                  style={{ transform: `translateX(${deslocamento}px)` }}
                >
                  <button
                    type="button"
                    disabled={!liberada}
                    onClick={() => iniciarLicao(licao)}
                    aria-label={
                      feita
                        ? `Refazer lição ${licao.titulo}`
                        : liberada
                          ? `Começar lição ${licao.titulo}`
                          : `Lição bloqueada: ${licao.titulo}`
                    }
                    className={`flex size-16 shrink-0 items-center justify-center rounded-full border-b-4 transition ${
                      feita
                        ? "border-emerald-700 bg-emerald-500 text-white hover:bg-emerald-400"
                        : liberada
                          ? "border-blue-800 bg-primary text-primary-foreground hover:brightness-110"
                          : "cursor-not-allowed border-border bg-muted text-muted-foreground"
                    }`}
                  >
                    {feita ? (
                      <Check className="size-7" />
                    ) : liberada ? (
                      <Play className="size-7" />
                    ) : (
                      <Lock className="size-6" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <p className="font-semibold leading-tight">{licao.titulo}</p>
                    <p className="text-xs leading-snug text-muted-foreground">
                      {licao.descricao}
                    </p>
                    {feita && (
                      <Badge variant="secondary" className="mt-1">
                        {progresso.concluidas[licao.id].acertos}/
                        {progresso.concluidas[licao.id].total} acertos ·{" "}
                        {progresso.concluidas[licao.id].xp} XP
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
