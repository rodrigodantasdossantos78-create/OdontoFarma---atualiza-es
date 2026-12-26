"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
  carregarLicaoEmAndamento,
  carregarProgresso,
  carregarProgressoRemoto,
  enviarProgressoRemoto,
  mesclarProgressos,
  progressoTemConteudo,
  etapaLiberada,
  limparLicaoEmAndamento,
  linksDaEtapa,
  motivoEtapaBloqueada,
  proximaEtapa,
  registrarResultadoExercicio,
  salvarLicaoEmAndamento,
  salvarProgresso,
  sortearFrase,
  xpDaLicao,
  type Etapa,
  type ProgressoTrilha,
} from "@/lib/trilha";
import { fmtNumero } from "@/lib/calculos";
import { textoXpConclusao } from "@/lib/fase-c";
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
    xpAnterior: number | undefined;
    acertos: number;
    total: number;
    explicacao: boolean;
  }>(null);
  const [avisoBloqueio, setAvisoBloqueio] = useState<string | null>(null);
  const [querSair, setQuerSair] = useState<null | { frase: string; destino?: string }>(null);
  // Progresso mais recente e fila de envio à conta: envios em sequência,
  // nunca em paralelo, para um PUT antigo não sobrescrever um novo.
  const progressoRef = useRef<ProgressoTrilha>(PROGRESSO_VAZIO);
  const filaEnvioRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const sincronizarComConta = useCallback((p: ProgressoTrilha) => {
    filaEnvioRef.current = filaEnvioRef.current.then(() => enviarProgressoRemoto(p));
    return filaEnvioRef.current;
  }, []);

  useEffect(() => {
    const progressoSalvo = carregarProgresso();
    progressoRef.current = progressoSalvo;
    setProgresso(progressoSalvo);

    // Progresso da conta: mescla com o do aparelho sem perder nada dos
    // dois lados e devolve o resultado mesclado. Sem a tabela no Supabase
    // (migration pendente) ou sem rede, fica só no aparelho, sem quebrar.
    let cancelado = false;
    void (async () => {
      const remoto = await carregarProgressoRemoto();
      if (cancelado || remoto.indisponivel) return;
      const atual = progressoRef.current;
      if (!remoto.progresso) {
        // Primeira vez na conta: sobe o que já existia neste aparelho.
        if (progressoTemConteudo(atual)) void sincronizarComConta(atual);
        return;
      }
      const mesclado = mesclarProgressos(atual, remoto.progresso);
      progressoRef.current = mesclado;
      setProgresso(mesclado);
      salvarProgresso(mesclado);
      if (JSON.stringify(mesclado) !== JSON.stringify(remoto.progresso)) {
        void sincronizarComConta(mesclado);
      }
    })();

    // Recarregar a página não sai da lição: restaura etapa, página/exercício,
    // resposta, feedback e acertos (XP parcial) exatamente como estavam.
    const emAndamento = carregarLicaoEmAndamento();
    if (emAndamento) {
      const indiceEtapa = ETAPAS.findIndex((e) => e.id === emAndamento.etapaId);
      const etapa = ETAPAS[indiceEtapa];
      if (etapa && etapaLiberada(progressoSalvo, indiceEtapa)) {
        setEtapaAtual(etapa);
        setIndice(emAndamento.indice);
        setSelecionada(emAndamento.selecionada);
        setRespostaTexto(emAndamento.respostaTexto);
        setVerificado(emAndamento.verificado);
        setAcertos(emAndamento.acertos);
      } else {
        limparLicaoEmAndamento();
      }
    }
    setCarregado(true);
    return () => {
      cancelado = true;
    };
  }, [sincronizarComConta]);

  // Salva cada mudança da lição aberta. Antes de `carregado`, o estado ainda
  // é o inicial e não pode apagar a lição que será restaurada.
  useEffect(() => {
    if (!carregado || !etapaAtual) return;
    if (concluida) {
      limparLicaoEmAndamento();
      return;
    }
    salvarLicaoEmAndamento({
      etapaId: etapaAtual.id,
      indice,
      selecionada,
      respostaTexto,
      verificado,
      acertos,
    });
  }, [acertos, carregado, concluida, etapaAtual, indice, respostaTexto, selecionada, verificado]);

  const persistir = useCallback(
    (p: ProgressoTrilha) => {
      progressoRef.current = p;
      setProgresso(p);
      salvarProgresso(p);
      // Salva também na conta (outro aparelho continua de onde parou).
      void sincronizarComConta(p);
    },
    [sincronizarComConta]
  );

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
    limparLicaoEmAndamento();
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
      xpAnterior: anterior?.xp,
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
    // Erro guardado para "Revisar meus erros"; acertar depois remove.
    if (etapaAtual) {
      const atualizado = registrarResultadoExercicio(progresso, etapaAtual, exercicio, certo);
      if (atualizado !== progresso) persistir(atualizado);
    }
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
    limparLicaoEmAndamento();
    setQuerSair(null);
    setEtapaAtual(null);
    setConcluida(null);
    if (destino) router.push(destino);
  };

  // Pausar mantém a lição em andamento salva neste aparelho: ao voltar
  // ao Aprender, ela reabre exatamente neste ponto.
  const pausarEContinuarDepois = () => {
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
        <DialogContent className="sm:max-w-lg" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trophy className="size-6 text-amber-500 dark:text-amber-400" />
              {concluida?.explicacao ? "Explicação concluída!" : "Lição concluída!"}
            </DialogTitle>
          </DialogHeader>
          {concluida && (
            <div className="flex flex-col gap-4">
              <p className="text-lg font-medium leading-snug">{concluida.frase}</p>
              <div className={`grid gap-3 ${concluida.explicacao ? "grid-cols-1" : "grid-cols-2"}`}>
                <div className="rounded-2xl border border-primary/30 bg-primary/10 p-4 text-center">
                  <p className="flex items-center justify-center gap-1 text-lg font-bold leading-snug">
                    <Star className="size-5 shrink-0 text-primary" />
                    {textoXpConclusao(concluida.xp, concluida.xpAnterior)}
                  </p>
                  <p className="text-xs text-muted-foreground">XP desta conclusão</p>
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
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  className="min-h-11 flex-1"
                  onClick={() => iniciarEtapa(etapaAtual)}
                >
                  <RotateCcw data-icon="inline-start" />
                  {concluida.explicacao ? "Reler" : "Refazer"}
                </Button>
                {proximaEtapa(etapaAtual.id) ? (
                  <Button
                    className="min-h-11 flex-1"
                    onClick={() => {
                      const proxima = proximaEtapa(etapaAtual.id);
                      if (proxima) iniciarEtapa(proxima);
                    }}
                  >
                    Próxima lição
                    <ChevronRight data-icon="inline-end" />
                  </Button>
                ) : (
                  <p className="flex min-h-11 flex-1 items-center justify-center text-sm font-semibold">
                    Fim da trilha — parabéns!
                  </p>
                )}
                <Button
                  variant="ghost"
                  className="min-h-11 flex-1"
                  onClick={() => {
                    limparLicaoEmAndamento();
                    setConcluida(null);
                    setEtapaAtual(null);
                  }}
                >
                  Voltar à trilha
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {linksDaEtapa(etapaAtual).map((link) => (
                  <Button
                    key={link.href + link.rotulo}
                    render={<Link href={link.href} />}
                    nativeButton={false}
                    variant="outline"
                    className="min-h-11"
                  >
                    {link.rotulo}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Janela ao tentar sair no meio */}
      <Dialog open={!!querSair} onOpenChange={(aberto) => !aberto && setQuerSair(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Heart className="size-6 text-rose-500 dark:text-rose-400" />
              Já vai sair?
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <p className="leading-relaxed">{querSair?.frase}</p>
            <p className="text-sm text-muted-foreground">
              {etapaAtual.tipo === "explicacao"
                ? `Você está na página ${indice + 1} de ${totalPassos} da explicação. Pausando, você volta exatamente aqui neste aparelho; ela só conta como concluída ao terminar.`
                : `Você está no exercício ${indice + 1} de ${totalPassos}, com ${acertos} acerto(s) até aqui. Pausando, você volta exatamente aqui neste aparelho.`}
            </p>
            <div className="flex flex-col gap-2">
              <Button className="min-h-11 w-full" onClick={pausarEContinuarDepois}>
                Pausar e continuar depois
              </Button>
              <div className="flex gap-2">
                <Button variant="outline" className="min-h-11 flex-1" onClick={() => setQuerSair(null)}>
                  Continuar agora
                </Button>
                <Button variant="ghost" className="min-h-11 flex-1" onClick={sairMesmoAssim}>
                  Sair e descartar
                </Button>
              </div>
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
        className="size-11 shrink-0"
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

  // Tela da lição em grade de altura fixa (cabeçalho / centro rolável /
  // barra de ações): a barra Voltar/Continuar fica sempre travada no mesmo
  // lugar, encostada embaixo, e só o centro rola. O -my-4 + altura extra
  // ocupam também o padding vertical do <main>, senão ele rolaria e a
  // barra mudaria de posição a cada página. O conteúdo do centro fica
  // centralizado entre o cabeçalho e a barra.
  const classeTelaLicao =
    "-my-4 grid h-[calc(100%+2rem)] min-h-0 w-full grid-rows-[auto_minmax(0,1fr)_auto] gap-4 py-4 sm:gap-5";
  const classeCentroLicao =
    "mx-auto flex min-h-full w-full max-w-6xl flex-col justify-center gap-5 py-2 lg:gap-6";
  const classeBarraLicao =
    "flex shrink-0 items-center gap-3 rounded-3xl border border-border bg-card/95 p-3 shadow-xl backdrop-blur";

  // ---------- Tela só de explicação (leitura paginada) ----------
  if (etapaAtual?.tipo === "explicacao" && pagina) {
    const progressoPct = ((indice + 1) / totalPassos) * 100;
    return (
      <div className={classeTelaLicao}>
        {concluida && <Confetes />}
        {cabecalhoEtapa("Progresso da explicação", progressoPct)}

        <div key={`explicacao-${indice}`} className="min-h-0 overflow-y-auto overscroll-contain">
        <div className={classeCentroLicao}>
        <div>
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <BookOpen className="size-4 text-primary" />
            Explicação · {etapaAtual.titulo} · Página {indice + 1} de {totalPassos}
          </p>
          <h1 className="mt-2 text-xl font-semibold leading-snug sm:text-2xl lg:text-3xl">{pagina.titulo}</h1>
        </div>

        <Card>
          <CardContent className="flex flex-col gap-3.5 p-4 sm:p-5 lg:gap-4 lg:p-6 [&>*]:max-w-5xl">
            {pagina.paragrafos.map((paragrafo, i) => (
              <p key={i} className="leading-relaxed text-muted-foreground lg:text-lg lg:leading-8">
                {paragrafo}
              </p>
            ))}
            {pagina.itens && (
              <ul className="flex flex-col gap-2">
                {pagina.itens.map((item, i) => (
                  <li key={i} className="flex items-start gap-2 leading-relaxed lg:text-lg lg:leading-8">
                    <ListChecks className="mt-0.5 size-5 shrink-0 text-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
            {pagina.destaque && (
              <div className="flex items-start gap-2 rounded-2xl border border-primary/30 bg-primary/10 p-4">
                <Lightbulb className="mt-0.5 size-5 shrink-0 text-primary" />
                <p className="font-medium leading-relaxed lg:text-lg">{pagina.destaque}</p>
              </div>
            )}
          </CardContent>
        </Card>
        </div>
        </div>

        <div className={classeBarraLicao}>
          <Button
            variant="outline"
            disabled={indice === 0}
            onClick={() => setIndice(indice - 1)}
            className="h-14 shrink-0 rounded-2xl px-5 text-base font-semibold sm:px-7"
          >
            <ChevronLeft data-icon="inline-start" />
            Voltar
          </Button>
          <Button
            size="lg"
            onClick={avancarPagina}
            className="ml-auto h-14 flex-1 rounded-2xl text-base font-bold sm:max-w-xs"
          >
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
      <div className={classeTelaLicao}>
        {concluida && <Confetes />}
        {cabecalhoEtapa("Progresso da lição", progressoPct, acertos * 10)}

        <div key={`exercicio-${indice}`} className="min-h-0 overflow-y-auto overscroll-contain">
        <div className={classeCentroLicao}>
        <div>
          <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <PencilLine className="size-4 text-primary" />
            Exercícios · {etapaAtual.titulo} · Exercício {indice + 1} de {totalPassos}
          </p>
          <h1 className="mt-2 text-xl font-semibold leading-snug sm:text-2xl lg:text-3xl">{exercicio.pergunta}</h1>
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
              className="h-14 w-full max-w-xs text-xl"
            />
            {exercicio.unidade && (
              <span className="text-muted-foreground">{exercicio.unidade}</span>
            )}
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2 lg:gap-4">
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
                  className={`flex min-h-14 items-center justify-between gap-3 rounded-2xl border-2 px-4 py-3 text-left font-medium transition sm:px-5 lg:px-6 lg:py-5 lg:text-lg ${estilo}`}
                >
                  {opcao}
                  {verificado !== null && correta && <Check className="size-5 text-emerald-600 dark:text-emerald-400" />}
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
            className={`rounded-2xl border p-4 sm:p-5 lg:p-6 ${
              verificado
                ? "border-emerald-500/40 bg-emerald-500/10"
                : "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10"
            }`}
            role="status"
          >
            <p className="font-semibold">
              {verificado ? "Isso aí, acertou! 🎉" : "Quase! Olha só:"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted-foreground lg:text-base">
              {exercicio.tipo === "completar" && !verificado
                ? `Resposta: ${fmtNumero(exercicio.respostaNumero ?? 0)} ${exercicio.unidade ?? ""}. `
                : ""}
              {exercicio.explicacao}
            </p>
          </div>
        )}

        </div>
        </div>

        <div className={classeBarraLicao}>
          {verificado === null ? (
            <Button
              size="lg"
              disabled={!podeVerificar}
              onClick={verificar}
              className="ml-auto h-14 flex-1 rounded-2xl text-base font-bold sm:max-w-xs"
            >
              Verificar
            </Button>
          ) : (
            <Button
              size="lg"
              onClick={avancarExercicio}
              className="ml-auto h-14 flex-1 rounded-2xl text-base font-bold sm:max-w-xs"
            >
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
    <div className="flex w-full flex-col gap-6 lg:gap-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl lg:text-4xl">
          <Sparkles className="size-6 text-primary lg:size-8" />
          Aprender
        </h1>
        <p className="mt-2 max-w-4xl text-sm leading-relaxed text-muted-foreground sm:text-base lg:text-lg">
          Por que a conta certa importa em odontopediatria, como fazer a conta de
          medicamento e de anestésico e o checklist antes, durante e depois. Cada unidade
          tem uma parte só de explicação e partes só de exercícios — conclua uma etapa para
          liberar a próxima. Seu progresso fica salvo na sua conta e neste aparelho.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:gap-6">
        <Card className="surface-hover">
          <CardContent className="p-4 text-center sm:p-6 lg:p-8">
            <p className="flex items-center justify-center gap-2 text-2xl font-bold sm:text-3xl lg:text-4xl">
              <Star className="size-5 text-primary" />
              {carregado ? progresso.xp : "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">XP total</p>
          </CardContent>
        </Card>
        <Card className="surface-hover">
          <CardContent className="p-4 text-center sm:p-6 lg:p-8">
            <p className="flex items-center justify-center gap-2 text-2xl font-bold sm:text-3xl lg:text-4xl">
              <Trophy className="size-5 text-emerald-600 dark:text-emerald-400" />
              {carregado ? `${totalConcluidas}/${ETAPAS.length}` : "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">lições concluídas</p>
          </CardContent>
        </Card>
      </div>

      {avisoBloqueio && (
        <p
          role="status"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200"
        >
          {avisoBloqueio}
        </p>
      )}

      {Object.keys(progresso.erros ?? {}).length > 0 && (
        <section aria-label="Revisar meus erros" className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Revisar meus erros</h2>
          <p className="-mt-2 text-sm text-muted-foreground">
            Exercícios que você errou. Ao acertar o mesmo exercício de novo, ele sai daqui.
          </p>
          <ul className="flex flex-col gap-3">
            {Object.entries(progresso.erros ?? {}).map(([id, erro]) => {
              const etapaDoErro = ETAPAS.find((e) => e.id === erro.etapaId);
              return (
                <li key={id}>
                  <Card>
                    <CardContent className="flex flex-col gap-2 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {erro.etapaTitulo}
                      </p>
                      <p className="font-medium">{erro.pergunta}</p>
                      <p className="text-sm">
                        <strong>Resposta certa:</strong> {erro.respostaCerta}
                      </p>
                      <p className="text-sm text-muted-foreground">{erro.explicacao}</p>
                      {etapaDoErro && (
                        <Button
                          type="button"
                          variant="outline"
                          className="min-h-11 w-fit"
                          onClick={() => iniciarEtapa(etapaDoErro)}
                        >
                          Refazer esta lição
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {TRILHA.map((unidade) => (
        <section key={unidade.id} className="flex flex-col gap-3 lg:gap-5">
          <Card className="border-primary/30 bg-primary/5">
            <CardHeader className="pb-2 sm:px-6 lg:px-8 lg:pt-6">
              <CardTitle className="text-base sm:text-lg lg:text-xl">{unidade.titulo}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0 text-sm text-muted-foreground sm:px-6 lg:px-8 lg:pb-6 lg:text-base">
              {unidade.descricao}
            </CardContent>
          </Card>
          <ol className="flex flex-col items-center gap-3 py-2 lg:gap-5 lg:py-4">
            {unidade.etapas.map((etapa, i) => {
              indiceGlobal += 1;
              const indiceDaEtapa = indiceGlobal;
              const feita = !!progresso.concluidas[etapa.id];
              const liberada = carregado && etapaLiberada(progresso, indiceDaEtapa);
              const deslocamento = ["translate-x-0", "translate-x-8 sm:translate-x-14 lg:translate-x-28", "translate-x-0", "-translate-x-8 sm:-translate-x-14 lg:-translate-x-28"][i % 4];
              const explicacao = etapa.tipo === "explicacao";
              return (
                <li
                  key={etapa.id}
                  className={`flex w-full max-w-[calc(100%-4rem)] items-center gap-3 sm:max-w-md sm:gap-4 lg:max-w-2xl ${deslocamento}`}
                >
                  <button
                    type="button"
                    aria-disabled={!liberada}
                    onClick={() => {
                      if (!liberada) {
                        setAvisoBloqueio(
                          motivoEtapaBloqueada(progresso, indiceDaEtapa) ??
                            "Conclua a etapa anterior para liberar esta."
                        );
                        return;
                      }
                      setAvisoBloqueio(null);
                      iniciarEtapa(etapa);
                    }}
                    aria-label={
                      feita
                        ? `${explicacao ? "Reler explicação" : "Refazer lição"} ${etapa.titulo}`
                        : liberada
                          ? `Começar ${explicacao ? "explicação" : "lição"} ${etapa.titulo}`
                          : `Etapa bloqueada: ${etapa.titulo}`
                    }
                    className={`flex size-16 shrink-0 items-center justify-center rounded-full border-b-4 transition sm:size-[4.5rem] lg:size-20 ${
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
                      <Check className="size-7 lg:size-9" />
                    ) : !liberada ? (
                      <Lock className="size-6 lg:size-8" />
                    ) : explicacao ? (
                      <BookOpen className="size-7 lg:size-9" />
                    ) : (
                      <PencilLine className="size-7 lg:size-9" />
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
                    <p className="font-semibold leading-tight sm:text-lg lg:text-xl">{etapa.titulo}</p>
                    <p className="text-xs leading-snug text-muted-foreground sm:text-sm lg:text-base">
                      {etapa.descricao}
                    </p>
                    {!liberada && (
                      <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-300 sm:text-sm">
                        {motivoEtapaBloqueada(progresso, indiceDaEtapa)}
                      </p>
                    )}
                    {liberada && (
                      <span className="mt-1 flex flex-wrap gap-x-3">
                        {linksDaEtapa(etapa).map((link) => (
                          <Link
                            key={link.href + link.rotulo}
                            href={link.href}
                            className="inline-flex min-h-11 items-center text-xs font-medium text-primary hover:underline sm:text-sm"
                          >
                            {link.rotulo}
                          </Link>
                        ))}
                      </span>
                    )}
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
