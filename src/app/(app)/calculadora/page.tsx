"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { medicamentos, catalogoConferidoEm } from "@/lib/medicamentos";
import {
  calcularDose,
  calcularLimiteAnestesico,
  descreverLimiteVasoconstrictor,
  fmtNumero,
  pesagemDesatualizada,
  usoDoTetoDiario,
  usoRealAnestesico,
  validarDataPesagem,
  validarParametros,
} from "@/lib/calculos";
import { plausibilidadePesoIdade, riscoCardiovascular } from "@/lib/seguranca";
import {
  CHIPS_ALERGIAS,
  CHIPS_CONDICOES,
  CHIPS_EM_USO,
  PERFIL_SEGURANCA_VAZIO,
  assinaturaPerfil,
  avaliarProduto,
  conflitoNenhuma,
  perguntasPendentes,
  resumoGrupo,
  textoCondicoes,
  type PerfilSeguranca,
} from "@/lib/perfil-seguranca";
import { GrupoChipsSeguranca } from "@/components/seguranca-chips";
import { ModalSeguranca, type ModalSegurancaEstado } from "@/components/modal-seguranca";
import type { LimiteAnestesico } from "@/lib/calculos";
import type { Apresentacao, Medicamento, ResultadoCalculo } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  RotateCcw,
  Calculator as CalculatorIcon,
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileText,
  Printer,
  Syringe,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
  Pill,
  Search,
  User,
  Scale,
} from "lucide-react";
import { saveCalculo, makeCalculoId } from "@/lib/storage";
import {
  RASCUNHO_CALCULADORA_KEY,
  correspondeBuscaCatalogo,
  lerRascunho,
  limparRascunho,
  salvarRascunho,
} from "@/lib/fase-c";

interface RascunhoCalculadora {
  nome: string;
  idadeValor: string;
  idadeUnidade: "meses" | "anos";
  peso: string;
  medId: string;
  apId: string;
  doseMgKg: string;
  dosesPorDia: string;
  duracao: string;
  modo: "medicamento" | "anestesico";
  modoEscolhido: boolean;
  tubetesProcedimento: string;
  perfil: PerfilSeguranca;
  dataPesagem: string;
  etapa: number;
  subEtapa: number;
}

export default function CalculadoraPage() {
  const [nome, setNome] = useState("");
  const [idadeValor, setIdadeValor] = useState("");
  const [idadeUnidade, setIdadeUnidade] = useState<"meses" | "anos">("anos");
  const idadeMeses = idadeUnidade === "anos" ? (Number(idadeValor) || 0) * 12 : (Number(idadeValor) || 0);
  const [peso, setPeso] = useState("");
  const [medId, setMedId] = useState("");
  const [apId, setApId] = useState("");
  const [doseMgKg, setDoseMgKg] = useState("");
  const [dosesPorDia, setDosesPorDia] = useState("");
  const [duracao, setDuracao] = useState("");
  const [resultado, setResultado] = useState<ResultadoCalculo | null>(null);
  const [erros, setErros] = useState<string[]>([]);
  const [modo, setModo] = useState<"medicamento" | "anestesico">("medicamento");
  const [tubetesProcedimento, setTubetesProcedimento] = useState("");
  const [orientacaoAberta, setOrientacaoAberta] = useState(false);
  const [etapa, setEtapa] = useState(0);
  // Subetapas do cálculo: 0 = tipo (medicamento/anestésico),
  // 1 = produto + apresentação, 2 = dose. Uma decisão por vez.
  const [subEtapa, setSubEtapa] = useState(0);
  const [modoEscolhido, setModoEscolhido] = useState(false);
  const [buscaProduto, setBuscaProduto] = useState("");
  const [erroEtapa, setErroEtapa] = useState<string | null>(null);
  const [perfil, setPerfil] = useState<PerfilSeguranca>(PERFIL_SEGURANCA_VAZIO);
  const [modalSeguranca, setModalSeguranca] = useState<ModalSegurancaEstado | null>(null);
  const [dataPesagem, setDataPesagem] = useState("");
  const [erroPesagem, setErroPesagem] = useState<string | null>(null);
  // "Hoje" só no cliente (evita valor instável no prerender do Next).
  const [maxDataPesagem, setMaxDataPesagem] = useState<string | undefined>(undefined);
  useEffect(() => {
    setMaxDataPesagem(new Date().toLocaleDateString("en-CA"));
  }, []);
  const [pesoConfirmado, setPesoConfirmado] = useState(false);
  const [plausibilidadeConfirmada, setPlausibilidadeConfirmada] = useState(false);
  const [profilaxia, setProfilaxia] = useState(false);
  // "Revisei o risco" vale só para a assinatura confirmada: trocar de
  // produto/apresentação ou editar alergias/condições/em uso/dose muda
  // a assinatura e a confirmação cai sozinha.
  const [assinaturaConfirmada, setAssinaturaConfirmada] = useState<string | null>(null);
  // "Salvo" só depois que o servidor confirma: salvando → salvo/erro.
  const [salvamento, setSalvamento] = useState<"salvando" | "salvo" | "erro" | null>(null);
  const [ofertaRascunho, setOfertaRascunho] = useState<RascunhoCalculadora | null>(null);
  const [rascunhoVerificado, setRascunhoVerificado] = useState(false);
  const tituloEtapaRef = useRef<HTMLHeadingElement>(null);
  const primeiraEtapaRef = useRef(true);

  // Corrigiu qualquer campo do fluxo, o banner de erro some na hora
  // (sem esperar tocar em Continuar de novo).
  useEffect(() => {
    setErroEtapa(null);
    setErros([]);
  }, [peso, dataPesagem, pesoConfirmado, modoEscolhido, medId, apId, doseMgKg, dosesPorDia, duracao, tubetesProcedimento, perfil]);


  const medicamentosFiltrados = useMemo(
    () =>
      medicamentos.filter((m) =>
        modo === "anestesico" ? m.categoria === "Anestésicos locais" : m.categoria !== "Anestésicos locais"
      ),
    [modo]
  );
  const produtosVisiveis = useMemo(
    () => medicamentosFiltrados.filter((m) => correspondeBuscaCatalogo(m, buscaProduto)),
    [medicamentosFiltrados, buscaProduto]
  );
  const med = useMemo(() => medicamentos.find((m) => m.id === medId), [medId]);
  const topico = !!med?.topico;
  const riscoCardio = riscoCardiovascular(textoCondicoes(perfil));
  const plausibilidade =
    idadeValor.trim() !== "" && Number(peso) > 0
      ? plausibilidadePesoIdade(Number(peso), idadeMeses)
      : null;
  const anestesico = modo === "anestesico";
  const apresentacao = med?.apresentacoes.find((a) => a.id === apId);

  const limiteAnestesico = useMemo(
    () =>
      med && apId
        ? calcularLimiteAnestesico(med, Number(peso), apId, { riscoCardiovascular: riscoCardio })
        : null,
    [med, apId, peso, riscoCardio]
  );
  // Show limits based on current state (computed inline)
  const limitesVisiveis = anestesico && Number(peso) > 0 && apresentacao;

  const doseNumero = Number(doseMgKg) || 0;
  const pesoNumero = Number(peso) || 0;
  const mgDoseAtual = doseNumero * pesoNumero;
  const excedePorKg = !!(anestesico && med && doseNumero > med.doseMgKgPorDose.max);
  const excedeAbsoluto = !!(
    anestesico &&
    med?.doseMaxMgPorDia &&
    mgDoseAtual > med.doseMaxMgPorDia
  );
  const bloqueado = excedePorKg || excedeAbsoluto;
  const tubetesCalculados = resultado
    ? Math.min(
        Math.floor(resultado.mlPorDose / 1.8),
        limiteAnestesico?.tubetes ?? Number.POSITIVE_INFINITY
      )
    : 0;
  const tubetesProcedimentoNumero = Number(tubetesProcedimento) || 0;
  // Uso real da dose máxima: tubetes inteiros (previstos, se menores que
  // o máximo) × mg por tubete, sobre a dose máxima — não sempre 100%.
  const tubetesUso =
    tubetesProcedimentoNumero > 0 && tubetesProcedimentoNumero < tubetesCalculados
      ? tubetesProcedimentoNumero
      : tubetesCalculados;
  const usoDose =
    anestesico && limiteAnestesico && apresentacao
      ? usoRealAnestesico(
          tubetesUso,
          apresentacao.concentracaoMgMl * 1.8,
          limiteAnestesico.mgMaximo
        )
      : { mgUso: 0, percentual: 0 };
  const percentualDose = usoDose.percentual;
  const excedeProcedimento = !!(
    anestesico &&
    limiteAnestesico &&
    tubetesProcedimentoNumero > limiteAnestesico.tubetes
  );

  // Limite do vasoconstritor (epinefrina) do resultado final: vem salvo no
  // próprio resultado (e no histórico); o cálculo ao vivo é só reserva.
  const textoVasoconstritor = descreverLimiteVasoconstrictor(
    resultado?.limiteAnestesico ?? limiteAnestesico
  );
  // Volume por dose alto (medicamento): alerta visual, sem bloquear.
  const volumeAlto = !anestesico && !!resultado && resultado.mlPorDose >= 10;
  const mlPreviaPorDose =
    !anestesico && apresentacao && apresentacao.concentracaoMgMl > 0 && doseNumero > 0 && pesoNumero > 0
      ? (doseNumero * pesoNumero) / apresentacao.concentracaoMgMl
      : 0;

  // Dose ao vivo: percentual do teto diário enquanto digita (medicamento).
  const usoTetoAoVivo =
    !anestesico && med && !profilaxia
      ? usoDoTetoDiario({
          medicamento: med,
          pesoKg: pesoNumero,
          doseMgKg: doseNumero,
          dosesPorDia: Number(dosesPorDia) || 0,
        })
      : null;
  const duracaoNumero = Number(duracao) || 0;
  const antibioticoLongo =
    !anestesico && med?.categoria === "Antibióticos" && !profilaxia &&
    med.regime !== "azitromicina" && duracaoNumero > 7;
  // Anestésico ao vivo: tubetes previstos sobre o limite do procedimento.
  const percentualTubetesPrevistos =
    anestesico && limiteAnestesico && tubetesProcedimentoNumero > 0
      ? Math.round(
          ((tubetesProcedimentoNumero * (apresentacao?.concentracaoMgMl ?? 0) * 1.8) /
            limiteAnestesico.mgMaximo) *
            100
        )
      : null;

  const pesoDesatualizado = useMemo(() => pesagemDesatualizada(dataPesagem), [dataPesagem]);
  const pesoBloqueado = pesoDesatualizado && !pesoConfirmado;

  const avaliacaoMed = useMemo(
    () => (med ? avaliarProduto(med, perfil, idadeMeses, pesoNumero) : null),
    [med, perfil, idadeMeses, pesoNumero]
  );
  const bloqueiosSeguranca = avaliacaoMed?.bloqueios.map((b) => b.mensagem) ?? [];
  const alertasSeguranca = avaliacaoMed?.alertas.map((a) => a.mensagem) ?? [];
  const alergiaCritica = bloqueiosSeguranca.length > 0;
  const usoTetoResultado =
    resultado && med && !anestesico && !profilaxia
      ? usoDoTetoDiario({
          medicamento: med,
          pesoKg: pesoNumero,
          doseMgKg: resultado.doseMgKg,
          dosesPorDia: resultado.dosesPorDia,
        })
      : null;
  // Selo honesto: verde só sem nenhum alerta (resultado, volume alto,
  // pesagem antiga, segurança confirmada ou dose perto do teto).
  const resultadoComAlerta =
    !!resultado &&
    (!resultado.dentroDoLimite ||
      resultado.alertas.length > 0 ||
      volumeAlto ||
      pesoDesatualizado ||
      alertasSeguranca.length > 0 ||
      (!!usoTetoResultado?.pertoDoTeto && med?.regime !== "azitromicina"));
  // Badge pré-calculado de cada cartão da etapa Produto.
  const avaliacoesProduto = useMemo(() => {
    const mapa = new Map<string, ReturnType<typeof avaliarProduto>>();
    for (const m of produtosVisiveis) mapa.set(m.id, avaliarProduto(m, perfil, idadeMeses, pesoNumero));
    return mapa;
  }, [produtosVisiveis, perfil, idadeMeses, pesoNumero]);
  const montarAssinatura = (partes: {
    medId: string; apId: string; doseMgKg: string; dosesPorDia: string;
    duracao: string; profilaxia: boolean;
  }) =>
    [
      assinaturaPerfil(perfil),
      partes.medId, partes.apId, partes.doseMgKg, partes.dosesPorDia,
      partes.duracao, tubetesProcedimento, partes.profilaxia ? "profilaxia" : "",
    ].join("§");
  const assinaturaAtual = montarAssinatura({ medId, apId, doseMgKg, dosesPorDia, duracao, profilaxia });
  const riscoConfirmado = assinaturaConfirmada !== null && assinaturaConfirmada === assinaturaAtual;

  const limitesAnestesicos = useMemo(() => {
    if (!anestesico || !(Number(peso) > 0)) return [] as {
      med: Medicamento;
      limite: LimiteAnestesico;
    }[];
    return medicamentos
      .filter((m) => m.categoria === "Anestésicos locais")
      .map((m) => ({
        med: m,
        limite: calcularLimiteAnestesico(m, Number(peso), undefined, {
          riscoCardiovascular: riscoCardio,
        }),
      }))
      .filter((x): x is { med: Medicamento; limite: LimiteAnestesico } => x.limite !== null);
  }, [anestesico, peso, riscoCardio]);


  const textoOrientacao = useMemo(() => {
    if (!resultado || !med) return "";
    const ap = med.apresentacoes.find((a) => a.id === apId);
    const linhas = [
      `ORIENTAÇÃO — ${nome.trim() || "Paciente"}`,
      `Data: ${new Date().toLocaleDateString("pt-BR")}`,
      "",
      `Anestésico/medicamento: ${med.nome}`,
      `Peso: ${fmtNumero(Number(peso))} kg${idadeValor ? ` · Idade: ${fmtNumero(Number(idadeValor))} ${idadeUnidade}` : ""}`,
    ];
    if (anestesico) {
      linhas.push(
        `Dose máxima por procedimento: ${fmtNumero(resultado.mgPorDose)} mg (${fmtNumero(resultado.mlPorDose)} mL)`,
        `Cada tubete (1,8 mL): ${ap ? fmtNumero(ap.concentracaoMgMl * 1.8) : "-"} mg`,
        `Tubetes que podem ser aplicados: ${tubetesCalculados}`,
        `Uso da dose máxima: ${fmtNumero(usoDose.mgUso)} mg de ${limiteAnestesico ? fmtNumero(limiteAnestesico.mgMaximo) : "-"} mg (${percentualDose}%)`,
        ...(textoVasoconstritor ? [textoVasoconstritor] : []),
        "",
        "Limite por procedimento, não diário. Aspiração obrigatória antes da injeção."
      );
    } else {
      linhas.push(
        `Dose: ${fmtNumero(resultado.mgPorDose)} mg (${fmtNumero(resultado.mlPorDose)} mL) por administração`,
        ...(resultado.mlPorDose >= 10
          ? [
              `Atenção: volume por dose alto (${fmtNumero(resultado.mlPorDose)} mL). Confira se há apresentação mais concentrada.`,
            ]
          : []),
        `Frequência: ${resultado.dosesPorDia}x/dia por ${resultado.duracaoDias} dia(s)`,
        `Total: ${fmtNumero(resultado.mgTotal)} mg / ${fmtNumero(resultado.mlTotal)} mL`
      );
    }
    if (resultado.esquema) {
      linhas.push("", "Esquema:", ...resultado.esquema.map((e) => `- ${e.rotulo}: ${fmtNumero(e.mg)} mg (${fmtNumero(e.ml)} mL)`));
    }
    if (resultado.gotasPorDose) linhas.push(`Gotas por dose: cerca de ${resultado.gotasPorDose} gotas (confirme o gotejador do produto).`);
    if (resultado.comprimidosPorDose) linhas.push(`Comprimidos por dose: ${fmtNumero(resultado.comprimidosPorDose)}`);
    if (resultado.mlPraticoPorDose && !anestesico) linhas.push(`Volume prático na seringa dosadora: ${fmtNumero(resultado.mlPraticoPorDose)} mL por dose.`);
    if (resultado.frascosEstimados) linhas.push(`Embalagens estimadas: ${resultado.frascosEstimados} (confirme o volume do frasco).`);
    if (resultado.alertas.length) linhas.push("", "Alertas:", ...resultado.alertas.map((a) => `- ${a}`));
    linhas.push("", "Documento auxiliar. Não substitui a avaliação clínica.");
    return linhas.join("\n");
  }, [resultado, med, apId, nome, peso, idadeValor, idadeUnidade, anestesico, textoVasoconstritor, tubetesCalculados, usoDose.mgUso, percentualDose, limiteAnestesico]);

  async function copiarOrientacao() {
    if (!textoOrientacao) return;
    await navigator.clipboard.writeText(textoOrientacao);
    toast.success("Orientação copiada.");
  }

  function imprimirOrientacao() {
    const janela = window.open("", "_blank", "width=640,height=720");
    if (!janela) {
      toast.error("Permita pop-ups para imprimir a orientação.");
      return;
    }
    const texto = textoOrientacao.replace(/</g, "&lt;");
    janela.document.write(
      `<pre style="font-family: system-ui, sans-serif; white-space: pre-wrap; padding: 24px; font-size: 14px; line-height: 1.5;">${texto}</pre>`
    );
    janela.document.close();
    janela.focus();
    janela.print();
  }

  async function copiarResultado() {
    if (!resultado || !med) return;
    const ap = med.apresentacoes.find((a) => a.id === apId);
    const texto = anestesico
      ? [
          `Paciente: ${nome || "-"}`,
          `Anestésico: ${med.nome}`,
          `Dose máxima: ${fmtNumero(resultado.mgPorDose)} mg (${fmtNumero(resultado.mlPorDose)} mL)`,
          `Cada tubete (1,8 mL): ${ap ? fmtNumero(ap.concentracaoMgMl * 1.8) : "-"} mg`,
          `Tubetes que podem ser aplicados: ${tubetesCalculados}`,
        `Uso da dose máxima: ${fmtNumero(usoDose.mgUso)} mg de ${limiteAnestesico ? fmtNumero(limiteAnestesico.mgMaximo) : "-"} mg (${percentualDose}%)`,
          ...(textoVasoconstritor ? [textoVasoconstritor] : []),
        ].join("\n")
      : [
          `Paciente: ${nome || "-"}`,
          `Medicamento: ${med.nome}`,
          `Dose: ${fmtNumero(resultado.mgPorDose)} mg (${fmtNumero(resultado.mlPorDose)} mL) por administração`,
          ...(resultado.mlPorDose >= 10
            ? [
                `Atenção: volume por dose alto (${fmtNumero(resultado.mlPorDose)} mL). Confira se há apresentação mais concentrada.`,
              ]
            : []),
          `Frequência: ${resultado.dosesPorDia}x/dia`,
          `Duração: ${resultado.duracaoDias} dia(s)`,
          `Total: ${fmtNumero(resultado.mgTotal)} mg / ${fmtNumero(resultado.mlTotal)} mL`,
          ...(resultado.esquema ? resultado.esquema.map((e) => `${e.rotulo}: ${fmtNumero(e.mg)} mg (${fmtNumero(e.ml)} mL)`) : []),
          ...(resultado.gotasPorDose ? [`Gotas por dose: cerca de ${resultado.gotasPorDose}`] : []),
          ...(resultado.comprimidosPorDose ? [`Comprimidos por dose: ${fmtNumero(resultado.comprimidosPorDose)}`] : []),
          ...(resultado.frascosEstimados ? [`Embalagens estimadas: ${resultado.frascosEstimados}`] : []),
          ...(resultado.alertas.length ? ["Alertas:", ...resultado.alertas.map((a) => `- ${a}`)] : []),
        ].join("\n");
    await navigator.clipboard.writeText(texto);
    toast.success("Resultado copiado.");
  }

  function resetar() {
    limparRascunho(RASCUNHO_CALCULADORA_KEY);
    setOfertaRascunho(null);
    setModo("medicamento");
    setNome("");
    setIdadeValor("");
    setIdadeUnidade("anos");
    setPeso("");
    setMedId("");
    setApId("");
    setDoseMgKg("");
    setDosesPorDia("");
    setDuracao("");
    setTubetesProcedimento("");
    setOrientacaoAberta(false);
    setPerfil(PERFIL_SEGURANCA_VAZIO);
    setModalSeguranca(null);
    setDataPesagem("");
    setErroPesagem(null);
    setPesoConfirmado(false);
    setPlausibilidadeConfirmada(false);
    setProfilaxia(false);
    setAssinaturaConfirmada(null);
    setEtapa(0);
    setSubEtapa(0);
    setModoEscolhido(false);
    setBuscaProduto("");
    setErroEtapa(null);
    setResultado(null);
    setSalvamento(null);
    setErros([]);
  }

  function handleCalcular() {
    setErros([]);
    setResultado(null);
    setSalvamento(null);
    const erroDataPesagem = validarDataPesagem(dataPesagem);
    if (erroDataPesagem) {
      setErroPesagem(erroDataPesagem);
      setErros([erroDataPesagem]);
      toast.error(erroDataPesagem);
      setEtapa(1);
      setSubEtapa(0);
      return;
    }
    if (pesoBloqueado) {
      setErros(["Confirme o peso atual antes de calcular."]);
      toast.error("Peso desatualizado: confirme o peso atual.");
      return;
    }
    const pendentes = perguntasPendentes(perfil);
    if (pendentes.length) {
      setErros(pendentes);
      toast.error("Responda a etapa de Segurança para continuar.");
      setEtapa(1);
      return;
    }
    if (bloqueiosSeguranca.length) {
      setErros(bloqueiosSeguranca);
      toast.error("Cálculo bloqueado por segurança.");
      return;
    }
    if (alertasSeguranca.length && !riscoConfirmado) {
      setErros(alertasSeguranca.map((a) => `${a} Confirme a revisão clínica para continuar.`));
      toast.error("Revisão clínica obrigatória antes do cálculo.");
      return;
    }
    if (!med) {
      setErros([anestesico ? "Selecione um anestésico." : "Selecione um medicamento."]);
      return;
    }
    if (topico) {
      setErros(["Medicamento de uso tópico: siga a orientação tópica, sem cálculo mg/kg."]);
      return;
    }
    const frequencia = anestesico ? 1 : profilaxia ? 1 : Number(dosesPorDia);
    const dias = anestesico ? 1 : profilaxia ? 1 : Number(duracao);
    const params = {
      medicamento: med,
      apresentacaoId: apId,
      pesoKg: Number(peso),
      idadeMeses,
      doseMgKg: profilaxia ? 50 : Number(doseMgKg),
      dosesPorDia: frequencia,
      duracaoDias: dias,
      profilaxiaEndocardite: profilaxia,
      riscoCardiovascular: riscoCardio,
      dataPesagem,
      alertasAdicionais: alertasSeguranca,
    };
    const errosValidacao = validarParametros(params);
    if (anestesico && limiteAnestesico && Number(tubetesProcedimento) > limiteAnestesico.tubetes) {
      errosValidacao.push(
        limiteAnestesico.tubeteParcial
          ? `O limite é menor que 1 tubete: volume máximo utilizável de ${fmtNumero(limiteAnestesico.mlMaximo)} mL. Não aplicar tubete inteiro.`
          : `O procedimento previsto (${fmtNumero(Number(tubetesProcedimento))} tubete(s)) excede o máximo de ${limiteAnestesico.tubetes} tubete(s) para este paciente.`
      );
    }
    if (errosValidacao.length) {
      setErros(errosValidacao);
      toast.error("Verifique os campos: cálculo bloqueado.");
      return;
    }
    try {
      const r = calcularDose(params);
      limparRascunho(RASCUNHO_CALCULADORA_KEY);
      setResultado(r);
      setEtapa(3);
      setSalvamento("salvando");
      saveCalculo({
        id: makeCalculoId(),
        criadoEm: new Date().toISOString(),
        crianca: { nome: nome.trim(), idadeMeses, pesoKg: Number(peso) },
        medicamentoId: med.id,
        apresentacaoId: apId,
        doseMgKg: params.doseMgKg,
        dosesPorDia: frequencia,
        duracaoDias: dias,
        resultado: r,
        dataPesagem,
        alergias: resumoGrupo(CHIPS_ALERGIAS, perfil.alergias) || undefined,
        condicoes: resumoGrupo(CHIPS_CONDICOES, perfil.condicoes) || undefined,
        medicamentosEmUso: resumoGrupo(CHIPS_EM_USO, perfil.emUso) || undefined,
        catalogoConferidoEm,
      })
        .then(() => {
          setSalvamento("salvo");
          toast.success("Cálculo realizado e salvo no histórico.");
        })
        .catch(() => {
          setSalvamento("erro");
          toast.error("Cálculo realizado, mas não foi possível salvar no histórico.");
        });
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erro no cálculo.";
      setErros([msg]);
      toast.error("Verifique os campos informados.");
    }
  }

  function selecionarModo(novoModo: "medicamento" | "anestesico") {
    if (novoModo !== modo) {
      setMedId("");
      setApId("");
      setDoseMgKg("");
      setDosesPorDia("");
      setDuracao("");
      setTubetesProcedimento("");
      setResultado(null);
      setErros([]);
    }
    setModo(novoModo);
    setModoEscolhido(true);
    setBuscaProduto("");
    setErroEtapa(null);
  }

  function selecionarProduto(m: Medicamento) {
    const avaliacao = avaliarProduto(m, perfil, idadeMeses, pesoNumero);
    if (avaliacao.bloqueios.length) {
      // Bloqueado: não seleciona e não oferece "continuar mesmo assim".
      setModalSeguranca({ tipo: "bloqueio", produtoNome: m.nome, problemas: avaliacao.bloqueios });
      return;
    }
    const padroes = {
      medId: m.id,
      apId: m.apresentacoes[0]?.id ?? "",
      doseMgKg:
        modo === "anestesico" ? String(m.doseMgKgPorDose.max) : m.regime === "azitromicina" ? "10" : "",
      dosesPorDia:
        m.regime === "azitromicina" ? "1" : m.apresentacoes[0]?.frequenciaFixa ? String(m.apresentacoes[0].frequenciaFixa) : m.id === "amoxicilina" ? "2" : "",
      duracao: m.regime === "azitromicina" ? "5" : "",
      profilaxia: false,
    };
    const aplicar = () => {
      setMedId(padroes.medId);
      setProfilaxia(false);
      setDoseMgKg(padroes.doseMgKg);
      setDosesPorDia(padroes.dosesPorDia);
      setDuracao(padroes.duracao);
      setApId(padroes.apId);
      setResultado(null);
      setErros([]);
      setErroEtapa(null);
    };
    if (avaliacao.alertas.length && m.id !== medId) {
      // Modal único com todos os alertas relevantes (sulfito, cardiopata,
      // duplicação…): só seleciona depois do "Revisei o risco".
      setModalSeguranca({
        tipo: "alerta",
        produtoNome: m.nome,
        problemas: avaliacao.alertas,
        onConfirmarRisco: () => {
          aplicar();
          setAssinaturaConfirmada(montarAssinatura(padroes));
        },
      });
      return;
    }
    aplicar();
  }

  function falharEtapa(mensagem: string, focoId?: string) {
    setErroEtapa(mensagem);
    toast.error(mensagem);
    if (focoId) document.getElementById(focoId)?.focus();
  }

  function avancar() {
    setErroEtapa(null);
    if (etapa === 0) {
      if (idadeValor.trim() === "" || !(Number(idadeValor) >= 0))
        return falharEtapa("Informe a idade da criança para continuar (ela confere idade mínima e tetos por idade).", "idade");
      if (!(Number(peso) > 0)) return falharEtapa("Informe o peso da criança para continuar.", "peso");
      if (plausibilidade && !plausibilidadeConfirmada)
        return falharEtapa(plausibilidade);
      setEtapa(1);
      return;
    }
    if (etapa === 1) {
      const erro = validarDataPesagem(dataPesagem);
      if (erro) {
        setErroPesagem(erro);
        return falharEtapa(erro, "dataPesagem");
      }
      setErroPesagem(null);
      if (pesoBloqueado) {
        return falharEtapa("Pesagem com mais de 90 dias: confirme o peso atual para continuar.");
      }
      const pendentes = perguntasPendentes(perfil);
      if (pendentes.length) return falharEtapa(pendentes[0]);
      if (
        conflitoNenhuma(CHIPS_ALERGIAS, perfil.alergias) ||
        conflitoNenhuma(CHIPS_CONDICOES, perfil.condicoes) ||
        conflitoNenhuma(CHIPS_EM_USO, perfil.emUso)
      ) {
        return falharEtapa("Há conflito entre “nenhuma/nenhum” marcado e o texto livre. Corrija antes de continuar.");
      }
      setEtapa(2);
      setSubEtapa(0);
      return;
    }
    if (etapa === 2 && subEtapa === 0) {
      if (!modoEscolhido) return falharEtapa("Escolha Medicamento ou Anestésico para continuar.");
      setSubEtapa(1);
      return;
    }
    if (etapa === 2 && subEtapa === 1) {
      if (!med) return falharEtapa(anestesico ? "Toque em um anestésico para selecionar." : "Toque em um medicamento para selecionar.");
      if (avaliacaoMed?.bloqueios.length) {
        setModalSeguranca({ tipo: "bloqueio", produtoNome: med.nome, problemas: avaliacaoMed.bloqueios });
        return;
      }
      if (topico) {
        if (med.idadeMinimaMeses !== undefined && idadeMeses < med.idadeMinimaMeses)
          return falharEtapa(`${med.nome}: não usar abaixo de ${fmtNumero(med.idadeMinimaMeses / 12)} anos.`);
        if (bloqueiosSeguranca.length) return falharEtapa(bloqueiosSeguranca[0]);
        toast.success("Orientação tópica conferida. Sem cálculo mg/kg para este produto.");
        resetar();
        return;
      }
      if (!apId) return falharEtapa("Escolha a apresentação para continuar.");
      setSubEtapa(2);
      return;
    }
    if (etapa === 2 && subEtapa === 2) {
      if (!(Number(doseMgKg) > 0)) return falharEtapa("Informe a dose em mg/kg para calcular.");
      if (!anestesico && !(Number(dosesPorDia) > 0)) return falharEtapa("Informe quantas doses por dia.");
      if (!anestesico && !(Number(duracao) > 0)) return falharEtapa("Informe a duração em dias.");
      handleCalcular();
    }
  }

  function voltar() {
    setErroEtapa(null);
    setErros([]);
    if (etapa === 3) {
      setEtapa(2);
      setSubEtapa(2);
    } else if (etapa === 2 && subEtapa > 0) {
      setSubEtapa(subEtapa - 1);
    } else if (etapa === 2) {
      setEtapa(1);
    } else if (etapa === 1) {
      setEtapa(0);
    }
  }

  // Ao trocar de etapa, volta ao topo e move o foco para o título da
  // etapa (teclado/leitor de tela acompanham a troca).
  useEffect(() => {
    document.querySelector("[data-app-main]")?.scrollTo({ top: 0 });
    document.querySelector("[data-calculadora-etapa]")?.scrollTo({ top: 0 });
    if (primeiraEtapaRef.current) {
      primeiraEtapaRef.current = false;
      return;
    }
    tituloEtapaRef.current?.focus({ preventScroll: true });
  }, [etapa, subEtapa]);

  // Entrada por link: "Repetir cálculo" do Histórico (peso de hoje já
  // confirmado no modal) ou "Calcular" direto do cartão do Catálogo.
  // Sem link, oferece retomar o rascunho salvo neste aparelho.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const medLink = medicamentos.find(
      (m) => m.id === (params.get("repetir") ?? params.get("medicamento") ?? "")
    );
    if (medLink) {
      const repetindo = params.has("repetir");
      setModo(medLink.categoria === "Anestésicos locais" ? "anestesico" : "medicamento");
      setModoEscolhido(true);
      setMedId(medLink.id);
      setApId(
        medLink.apresentacoes.find((a) => a.id === params.get("apresentacao"))?.id ??
          medLink.apresentacoes[0]?.id ??
          ""
      );
      if (params.get("nome")) setNome(params.get("nome") ?? "");
      const idadeMesesLink = Number(params.get("idadeMeses"));
      if (idadeMesesLink > 0) {
        setIdadeUnidade("meses");
        setIdadeValor(String(idadeMesesLink));
      }
      if (params.get("pesoKg")) setPeso(params.get("pesoKg") ?? "");
      if (params.get("doseMgKg")) setDoseMgKg(params.get("doseMgKg") ?? "");
      if (params.get("dosesPorDia")) setDosesPorDia(params.get("dosesPorDia") ?? "");
      if (params.get("duracaoDias")) setDuracao(params.get("duracaoDias") ?? "");
      if (repetindo) {
        // Peso confirmado hoje no modal do Histórico.
        setDataPesagem(new Date().toLocaleDateString("en-CA"));
        setEtapa(1);
        toast.info("Cálculo repetido com o peso de hoje. Confira a etapa de Segurança.");
      }
      setRascunhoVerificado(true);
      return;
    }
    const rascunho = lerRascunho<RascunhoCalculadora>(RASCUNHO_CALCULADORA_KEY);
    if (rascunho && (rascunho.dados.nome || rascunho.dados.peso || rascunho.dados.medId)) {
      setOfertaRascunho(rascunho.dados);
    }
    setRascunhoVerificado(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Rascunho: salva enquanto preenche (recarregar não perde o fluxo);
  // limpa ao concluir o cálculo ou ao limpar a tela.
  useEffect(() => {
    if (!rascunhoVerificado || ofertaRascunho || etapa === 3) return;
    if (!nome && !peso && !medId && !idadeValor) return;
    salvarRascunho<RascunhoCalculadora>(RASCUNHO_CALCULADORA_KEY, {
      nome, idadeValor, idadeUnidade, peso, medId, apId, doseMgKg,
      dosesPorDia, duracao, modo, modoEscolhido, tubetesProcedimento,
      perfil, dataPesagem, etapa, subEtapa,
    });
  }, [rascunhoVerificado, ofertaRascunho, etapa, subEtapa, nome, idadeValor,
      idadeUnidade, peso, medId, apId, doseMgKg, dosesPorDia, duracao, modo,
      modoEscolhido, tubetesProcedimento, perfil, dataPesagem]);

  function retomarRascunho() {
    if (!ofertaRascunho) return;
    const d = ofertaRascunho;
    setNome(d.nome ?? "");
    setIdadeValor(d.idadeValor ?? "");
    setIdadeUnidade(d.idadeUnidade === "meses" ? "meses" : "anos");
    setPeso(d.peso ?? "");
    setMedId(d.medId ?? "");
    setApId(d.apId ?? "");
    setDoseMgKg(d.doseMgKg ?? "");
    setDosesPorDia(d.dosesPorDia ?? "");
    setDuracao(d.duracao ?? "");
    setModo(d.modo === "anestesico" ? "anestesico" : "medicamento");
    setModoEscolhido(Boolean(d.modoEscolhido));
    setTubetesProcedimento(d.tubetesProcedimento ?? "");
    if (d.perfil) setPerfil(d.perfil);
    setDataPesagem(d.dataPesagem ?? "");
    setEtapa(Math.min(2, Math.max(0, d.etapa ?? 0)));
    setSubEtapa(Math.min(2, Math.max(0, d.subEtapa ?? 0)));
    setOfertaRascunho(null);
    toast.success("Rascunho retomado de onde você parou.");
  }

  function descartarRascunho() {
    limparRascunho(RASCUNHO_CALCULADORA_KEY);
    setOfertaRascunho(null);
  }

  /** Novo cálculo para o mesmo paciente, sem redigitar segurança. */
  function novoCalculoMesmoPaciente() {
    setMedId("");
    setApId("");
    setDoseMgKg("");
    setDosesPorDia("");
    setDuracao("");
    setTubetesProcedimento("");
    setProfilaxia(false);
    setAssinaturaConfirmada(null);
    setResultado(null);
    setSalvamento(null);
    setErros([]);
    setErroEtapa(null);
    setModoEscolhido(false);
    setBuscaProduto("");
    setEtapa(2);
    setSubEtapa(0);
    toast.info("Mesmo paciente e mesma segurança — escolha o próximo produto.");
  }

  const passosFluxo = [
    { titulo: "Paciente", pergunta: "Quem é o paciente?", ajuda: "Nome, idade e peso atual da criança." },
    { titulo: "Segurança", pergunta: "Confira a segurança", ajuda: "Data da última pesagem, alergias e condições clínicas." },
    { titulo: "Tipo", pergunta: "O que você vai calcular?", ajuda: "Escolha uma das duas opções para continuar." },
    {
      titulo: "Produto",
      pergunta: anestesico ? "Qual anestésico?" : "Qual medicamento?",
      ajuda: "Toque em um cartão para selecionar e confira a apresentação.",
    },
    { titulo: "Dose", pergunta: "Qual a dose?", ajuda: "Confira os limites — o app bloqueia acima do permitido." },
    { titulo: "Resultado", pergunta: "Resultado do cálculo", ajuda: "Confira o passo a passo antes de administrar." },
  ];
  const passoAtual = etapa === 0 ? 0 : etapa === 1 ? 1 : etapa === 2 ? 2 + subEtapa : 5;
  const passo = passosFluxo[passoAtual];

  return (
    <div className="-my-4 grid h-[calc(100%+2rem)] min-h-0 w-full grid-rows-[auto_minmax(0,1fr)_auto] gap-4 py-4 sm:gap-5">
      {/* Cabeçalho fixo do fluxo: progresso + resumo do paciente */}
      <div className="flex shrink-0 flex-col gap-4">
      {ofertaRascunho && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-4 sm:flex-row sm:items-center"
        >
          <p className="flex-1 text-sm">
            <strong>Você tinha um cálculo em andamento</strong>
            {ofertaRascunho.nome ? ` para ${ofertaRascunho.nome}` : ""} neste aparelho.
            Quer retomar de onde parou?
          </p>
          <div className="flex shrink-0 gap-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={descartarRascunho}>
              Descartar
            </Button>
            <Button type="button" className="min-h-11" onClick={retomarRascunho}>
              Retomar rascunho
            </Button>
          </div>
        </div>
      )}
      {/* Progresso do fluxo */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Calculadora · Etapa {passoAtual + 1} de {passosFluxo.length} · {passo.titulo}
          </p>
          <Button variant="ghost" onClick={resetar} className="min-h-11 shrink-0">
            <RotateCcw data-icon="inline-start" />
            Limpar
          </Button>
        </div>
        <div
          className="flex gap-1.5"
          role="progressbar"
          aria-label="Progresso do cálculo"
          aria-valuemin={1}
          aria-valuemax={passosFluxo.length}
          aria-valuenow={passoAtual + 1}
        >
          {passosFluxo.map((p, i) => (
            <span
              key={p.titulo}
              className={`h-2.5 flex-1 rounded-full transition-all duration-500 ${
                i <= passoAtual ? "bg-primary" : "bg-muted"
              }`}
            />
          ))}
        </div>
        <div className="hidden justify-between text-xs text-muted-foreground sm:flex">
          {passosFluxo.map((p, i) => (
            <span key={p.titulo} className={i === passoAtual ? "font-bold text-primary" : i < passoAtual ? "font-medium text-foreground" : ""}>
              {i < passoAtual ? "✓ " : ""}
              {p.titulo}
            </span>
          ))}
        </div>
      </div>

      {/* Resumo do paciente sempre visível depois da primeira etapa */}
      {etapa > 0 && Number(peso) > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 font-medium">
            <User className="size-4 text-primary" />
            {nome.trim() || "Paciente"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 font-medium">
            <Scale className="size-4 text-primary" />
            {fmtNumero(Number(peso))} kg
          </span>
          {idadeValor && (
            <span className="rounded-full border border-border bg-card px-3 py-1.5 font-medium">
              {fmtNumero(Number(idadeValor))} {idadeUnidade}
            </span>
          )}
          {dataPesagem && (
            <span className="rounded-full border border-border bg-card px-3 py-1.5 font-medium">
              Pesagem: {new Date(`${dataPesagem}T12:00:00`).toLocaleDateString("pt-BR")}
            </span>
          )}
          {etapa === 2 && modoEscolhido && (
            <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1.5 font-semibold text-primary">
              {anestesico ? "Anestésico" : "Medicamento"}
              {med ? ` · ${med.nome}` : ""}
            </span>
          )}
        </div>
      )}
      </div>

      {/*
        Área da etapa entre o cabeçalho e o rodapé: o conteúdo fica
        centralizado verticalmente nesse espaço (respiro equilibrado em
        cima e embaixo). Se a etapa for maior que o espaço (Dose/Resultado),
        esta área rola a partir do topo, sem cortar e sem o rodapé cobrir
        o fim do conteúdo.
      */}
      <div data-calculadora-etapa className="min-h-0 overflow-y-auto overscroll-contain">
      <div
        key={`${etapa}-${subEtapa}`}
        className="animate-fade-in mx-auto flex min-h-full w-full max-w-6xl flex-col justify-center gap-4 py-2 sm:py-3"
      >
        <div>
          <h2 ref={tituloEtapaRef} tabIndex={-1} className="text-xl font-bold tracking-tight outline-none sm:text-2xl lg:text-3xl">{passo.pergunta}</h2>
          <p className="mt-1 text-muted-foreground lg:text-lg">{passo.ajuda}</p>
        </div>

        {erroEtapa && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-destructive/50 bg-destructive/10 p-4 font-medium text-destructive"
          >
            <AlertTriangle className="mt-0.5 size-5 shrink-0" />
            <span>{erroEtapa}</span>
          </div>
        )}

        {(etapa === 0 || etapa === 1) && (
          <Card>
            <CardContent className="flex flex-col gap-4 p-4 sm:p-5 lg:p-6 [&_input]:h-12 [&_input]:rounded-xl [&_input]:text-base [&_textarea]:min-h-16 [&_textarea]:rounded-xl [&_label]:text-base">
            {etapa === 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2 sm:col-span-2">
                <Label htmlFor="nome">Nome do paciente</Label>
                <Input
                  id="nome"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Nome do paciente"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="idade">Idade <span className="text-destructive" aria-hidden="true">*</span></Label>
                <div className="flex gap-2">
                  <Input id="idade" type="number" min={0} value={idadeValor} onChange={(e) => { setIdadeValor(e.target.value); setPlausibilidadeConfirmada(false); }} className="flex-1" />
                  <div className="flex shrink-0 gap-1 rounded-xl border border-border bg-card p-1" role="radiogroup" aria-label="Unidade da idade">
                    {(["anos", "meses"] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        role="radio"
                        aria-checked={idadeUnidade === u}
                        onClick={() => setIdadeUnidade(u)}
                        className={`h-12 rounded-lg px-4 text-base font-semibold capitalize transition-all ${
                          idadeUnidade === u
                            ? "bg-primary text-primary-foreground shadow"
                            : "text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="peso">Peso (kg) <span className="text-destructive" aria-hidden="true">*</span></Label>
                <Input id="peso" type="number" step="0.1" min={0} value={peso} onChange={(e) => { setPeso(e.target.value); setPlausibilidadeConfirmada(false); setPesoConfirmado(false); }} />
              </div>
              {plausibilidade && (
                <div className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200 sm:col-span-2">
                  <span className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <span>{plausibilidade}</span>
                  </span>
                  <label className="flex items-center gap-2 text-xs">
                    <Checkbox checked={plausibilidadeConfirmada} onCheckedChange={(v) => setPlausibilidadeConfirmada(!!v)} />
                    Conferi peso, idade e unidade — os dados estão certos
                  </label>
                </div>
              )}
            </div>
            )}
            {etapa === 1 && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="dataPesagem">
                    Data da última pesagem{" "}
                    <span className="text-destructive" aria-hidden="true">
                      *
                    </span>
                  </Label>
                  <Input
                    id="dataPesagem"
                    type="date"
                    required
                    aria-required="true"
                    aria-invalid={!!erroPesagem}
                    aria-describedby={erroPesagem ? "dataPesagem-erro" : undefined}
                    max={maxDataPesagem}
                    value={dataPesagem}
                    onChange={(e) => {
                      setDataPesagem(e.target.value);
                      setErroPesagem(null);
                      setPesoConfirmado(false);
                    }}
                  />
                  {erroPesagem ? (
                    <p id="dataPesagem-erro" className="text-xs font-medium text-destructive">
                      {erroPesagem}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Campo obrigatório: a dose é calculada pelo peso, então é preciso saber de
                      quando ele é.
                    </p>
                  )}
                </div>
                {pesoDesatualizado && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <div className="flex flex-col gap-2">
                      <span>
                        Pesagem com mais de 90 dias. Confirme o peso atual antes de calcular.
                      </span>
                      <label className="flex items-center gap-2 text-xs">
                        <Checkbox
                          checked={pesoConfirmado}
                          onCheckedChange={(v) => setPesoConfirmado(!!v)}
                        />
                        Confirmo o peso atual de {peso ? fmtNumero(Number(peso)) : "—"} kg
                      </label>
                    </div>
                  </div>
                )}
                <GrupoChipsSeguranca
                  id="alergias"
                  titulo="Alergias conhecidas"
                  opcoes={CHIPS_ALERGIAS}
                  grupo={perfil.alergias}
                  onChange={(alergias) => setPerfil((p) => ({ ...p, alergias }))}
                  placeholderTexto="Texto livre complementar (marcas valem: Novalgina, Benzetacil, Xylocaína…). Ex.: alergia a penicilina na infância"
                />
                <GrupoChipsSeguranca
                  id="condicoes"
                  titulo="Condições clínicas relevantes"
                  opcoes={CHIPS_CONDICOES}
                  grupo={perfil.condicoes}
                  onChange={(condicoes) => setPerfil((p) => ({ ...p, condicoes }))}
                  placeholderTexto="Texto livre complementar. Ex.: cardiopatia congênita corrigida"
                />
                <GrupoChipsSeguranca
                  id="medicamentosUso"
                  titulo="Medicamentos em uso"
                  opcoes={CHIPS_EM_USO}
                  grupo={perfil.emUso}
                  onChange={(emUso) => setPerfil((p) => ({ ...p, emUso }))}
                  placeholderTexto="Texto livre complementar (marcas valem: Tylenol, Advil, Marevan…). Ex.: Tylenol quando tem febre"
                />
                {bloqueiosSeguranca.map((b) => (
                  <div key={b} className="flex items-start gap-2 rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <span>{b}</span>
                  </div>
                ))}
                {alertasSeguranca.length > 0 && (
                  <div className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                    {alertasSeguranca.map((a) => (
                      <span key={a} className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                        <span>{a}</span>
                      </span>
                    ))}
                    <label className="flex items-center gap-2 text-xs">
                      <Checkbox checked={riscoConfirmado} onCheckedChange={(v) => setAssinaturaConfirmada(v ? assinaturaAtual : null)} />
                      Revisei os alertas e confirmo o cálculo
                    </label>
                  </div>
                )}
                <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 text-xs text-muted-foreground">
                  <p className="flex items-center gap-1.5 font-medium text-foreground">
                    <ShieldCheck className="size-4 text-primary" />
                    Dados de segurança
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Estas informações ficam apenas neste dispositivo e servem para orientar a conferência
                    profissional. Elas não substituem a avaliação clínica.
                  </p>
                </div>
              </div>
            )}
            </CardContent>
          </Card>
        )}

        {etapa === 2 && subEtapa === 0 && (
          <div className="grid gap-4 sm:grid-cols-2" role="radiogroup" aria-label="Tipo de cálculo">
            {(
              [
                {
                  valor: "medicamento" as const,
                  titulo: "Medicamento",
                  descricao: "Analgésicos, antibióticos e outros: dose em mg e volume em mL por administração.",
                  Icone: Pill,
                },
                {
                  valor: "anestesico" as const,
                  titulo: "Anestésico",
                  descricao: "Anestésicos locais: dose máxima e quantos tubetes podem ser aplicados.",
                  Icone: Syringe,
                },
              ]
            ).map(({ valor, titulo, descricao, Icone }) => {
              const selecionado = modoEscolhido && modo === valor;
              return (
                <button
                  key={valor}
                  type="button"
                  role="radio"
                  aria-checked={selecionado}
                  onClick={() => selecionarModo(valor)}
                  className={`relative flex min-h-36 flex-col items-start gap-3 rounded-3xl border-2 p-5 text-left transition-all sm:min-h-44 lg:p-6 ${
                    selecionado
                      ? "border-primary bg-primary/10 shadow-lg ring-4 ring-primary/20"
                      : "border-border bg-card hover:border-primary/50 hover:bg-primary/5"
                  }`}
                >
                  {selecionado && (
                    <span className="absolute right-4 top-4 flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <CheckCircle2 className="size-5" />
                    </span>
                  )}
                  <span
                    className={`flex size-16 items-center justify-center rounded-2xl ${
                      selecionado ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
                    }`}
                  >
                    <Icone className="size-8" />
                  </span>
                  <span className="text-2xl font-bold lg:text-3xl">{titulo}</span>
                  <span className="leading-relaxed text-muted-foreground">{descricao}</span>
                </button>
              );
            })}
          </div>
        )}

        {etapa === 2 && subEtapa === 1 && (
          <div className="flex flex-col gap-5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={buscaProduto}
                onChange={(e) => setBuscaProduto(e.target.value)}
                placeholder={anestesico ? "Buscar anestésico…" : "Buscar medicamento…"}
                aria-label="Buscar produto"
                className="h-14 rounded-2xl pl-12 text-lg"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" role="radiogroup" aria-label={anestesico ? "Anestésicos" : "Medicamentos"}>
              {produtosVisiveis.map((m) => {
                const selecionado = m.id === medId;
                const limiteCard = anestesico
                  ? limitesAnestesicos.find((x) => x.med.id === m.id)?.limite
                  : undefined;
                const badgeSeguranca = avaliacoesProduto.get(m.id)?.badge;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={selecionado}
                    onClick={() => selecionarProduto(m)}
                    aria-label={badgeSeguranca ? `${m.nome} — ${badgeSeguranca.texto}` : m.nome}
                    className={`relative flex min-h-20 flex-col items-start gap-1 rounded-2xl border-2 p-3.5 text-left transition-all lg:p-4 ${
                      selecionado
                        ? "border-primary bg-primary/10 shadow-md ring-4 ring-primary/20"
                        : badgeSeguranca?.nivel === "bloqueio"
                          ? "border-destructive/60 bg-destructive/5 hover:border-destructive"
                          : badgeSeguranca?.nivel === "alerta"
                            ? "border-amber-400/70 bg-amber-50/60 hover:border-amber-500 dark:bg-amber-500/5"
                            : "border-border bg-card hover:border-primary/50 hover:bg-primary/5"
                    }`}
                  >
                    {selecionado && (
                      <span className="absolute right-3 top-3 flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <CheckCircle2 className="size-4" />
                      </span>
                    )}
                    <span className="pr-8 text-lg font-bold leading-snug">{m.nome}</span>
                    <span className="text-sm text-muted-foreground">{m.categoria}</span>
                    {limiteCard ? (
                      <span className="mt-1 rounded-full bg-primary/10 px-2.5 py-1 text-sm font-semibold text-primary">
                        Até {limiteCard.tubetes} tubete(s) · {fmtNumero(limiteCard.mgMaximo)} mg
                      </span>
                    ) : m.doseMgKgPorDose.max > 0 ? (
                      <span className="mt-1 text-sm text-muted-foreground">
                        {fmtNumero(m.doseMgKgPorDose.min)}–{fmtNumero(m.doseMgKgPorDose.max)} mg/kg/dose
                      </span>
                    ) : (
                      <span className="mt-1 text-sm text-muted-foreground">Uso tópico — orientação, sem cálculo</span>
                    )}
                    {badgeSeguranca && (
                      <span
                        className={`mt-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                          badgeSeguranca.nivel === "bloqueio"
                            ? "bg-destructive text-white"
                            : "bg-amber-400 text-amber-950"
                        }`}
                      >
                        <AlertTriangle className="size-3.5" />
                        {badgeSeguranca.texto}
                      </span>
                    )}
                  </button>
                );
              })}
              {produtosVisiveis.length === 0 && (
                <p className="rounded-2xl border border-dashed border-border p-6 text-center text-muted-foreground sm:col-span-2">
                  Nenhum produto encontrado para “{buscaProduto}”.
                </p>
              )}
            </div>

            {med && (
              <div className="animate-fade-in flex flex-col gap-3">
                <h3 className="text-lg font-bold">Apresentação</h3>
                {med.id === "prednisolona" && (
                  <p className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    Confira o frasco: prednisolona <strong>3 mg/mL</strong> e <strong>1 mg/mL</strong> coexistem
                    no Brasil — trocar uma pela outra erra a dose em 3×.
                  </p>
                )}
                {topico ? (
                  <div className="flex flex-col gap-2 rounded-2xl border border-primary/30 bg-primary/5 p-4">
                    <p className="font-semibold">Orientação tópica — {med.nome}</p>
                    <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
                      {(med.orientacaoTopica ?? []).map((o) => (
                        <li key={o}>{o}</li>
                      ))}
                    </ul>
                    <p className="text-xs text-muted-foreground">Fonte: {med.fonte.descricao} · conferido em {new Date(`${med.fonte.conferidoEm}T12:00:00`).toLocaleDateString("pt-BR")}.</p>
                    {med.idadeMinimaMeses !== undefined && idadeMeses < med.idadeMinimaMeses && (
                      <p className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm font-medium text-destructive">
                        Não usar nesta idade: abaixo de {fmtNumero(med.idadeMinimaMeses / 12)} anos.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Apresentação">
                    {med.apresentacoes.map((a) => {
                      const selecionada = a.id === apId;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          role="radio"
                          aria-checked={selecionada}
                          onClick={() => {
                            setApId(a.id);
                            if (a.frequenciaFixa) setDosesPorDia(String(a.frequenciaFixa));
                            setErroEtapa(null);
                          }}
                          className={`min-h-14 rounded-2xl border-2 px-5 py-3 text-base font-semibold transition-all ${
                            selecionada
                              ? "border-primary bg-primary text-primary-foreground shadow-md"
                              : "border-border bg-card hover:border-primary/50 hover:bg-primary/5"
                          }`}
                        >
                          {rotuloApresentacao(a)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {etapa === 2 && subEtapa === 2 && (
          <div className="flex flex-col gap-5 [&_input]:h-14 [&_input]:rounded-xl [&_input]:text-lg [&_label]:text-base">
            {med && (
              <div className="flex flex-col gap-4 rounded-2xl border border-border/70 bg-muted/30 p-4">
                {topico ? (
                  <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">
                    Medicamento de uso tópico. Não há cálculo sistêmico aplicável; confirme a posologia na bula.
                  </div>
                ) : (
                  <>
                    {med.id === "amoxicilina" && (
                      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Indicação">
                        {[
                          { valor: false, titulo: "Infecção odontogênica", desc: "40–50 mg/kg/dia em 2 doses, com controle da fonte." },
                          { valor: true, titulo: "Profilaxia de endocardite", desc: "Dose única de 50 mg/kg (máx. 2 g), 30–60 min antes. Só alto risco (AHA)." },
                        ].map((op) => (
                          <button
                            key={op.titulo}
                            type="button"
                            role="radio"
                            aria-checked={profilaxia === op.valor}
                            onClick={() => {
                              setProfilaxia(op.valor);
                              if (op.valor) { setDoseMgKg("50"); setDosesPorDia("1"); setDuracao("1"); }
                              else { setDoseMgKg(""); setDosesPorDia("2"); setDuracao(""); }
                            }}
                            className={`rounded-2xl border-2 p-4 text-left transition-all ${profilaxia === op.valor ? "border-primary bg-primary/10 ring-2 ring-primary/30" : "border-border bg-card hover:border-primary/50"}`}
                          >
                            <span className="font-bold">{op.titulo}</span>
                            <span className="mt-1 block text-sm text-muted-foreground">{op.desc}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {med.regime === "azitromicina" && (
                      <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm leading-relaxed">
                        <p className="font-semibold">Esquema travado (bula)</p>
                        <p className="text-muted-foreground">Dia 1: 10 mg/kg · Dias 2–5: 5 mg/kg/dia · Total 30 mg/kg, máx. 500 mg/dia. Não é 10 mg/kg por 5–7 dias.</p>
                      </div>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-2">
                        <Label htmlFor="dose-mgkg">{profilaxia ? "Dose única (mg/kg)" : "Dose (mg/kg)"}</Label>
                        <Input id="dose-mgkg"
                          type="number"
                          step="0.1"
                          min={med.doseMgKgPorDose.min > 0 ? med.doseMgKgPorDose.min : 0.1}
                          max={med.doseMgKgPorDose.max}
                          value={doseMgKg}
                          disabled={profilaxia || med.regime === "azitromicina"}
                          onChange={(e) => setDoseMgKg(e.target.value)}
                          placeholder={`${fmtNumero(apresentacao?.doseMgKgPorDose?.min ?? med.doseMgKgPorDose.min)}-${fmtNumero(apresentacao?.doseMgKgPorDose?.max ?? med.doseMgKgPorDose.max)}`}
                          className={bloqueado ? "border-destructive focus-visible:ring-destructive" : ""}
                        />
                        {!anestesico && !profilaxia && med.regime !== "azitromicina" && (apresentacao?.doseMgKgPorDose?.min ?? med.doseMgKgPorDose.min) < (apresentacao?.doseMgKgPorDose?.max ?? med.doseMgKgPorDose.max) && (
                          <div className="flex flex-wrap gap-2">
                            {[apresentacao?.doseMgKgPorDose?.min ?? med.doseMgKgPorDose.min, apresentacao?.doseMgKgPorDose?.max ?? med.doseMgKgPorDose.max].map((v) => (
                              <button
                                key={v}
                                type="button"
                                onClick={() => setDoseMgKg(String(v))}
                                className={`min-h-11 rounded-xl border-2 px-4 font-semibold transition-all ${
                                  Number(doseMgKg) === v
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-card hover:border-primary/50"
                                }`}
                              >
                                {fmtNumero(v)} mg/kg
                              </button>
                            ))}
                          </div>
                        )}
                        {anestesico && (
                          <p className={bloqueado ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
                            {bloqueado
                              ? `Acima do máximo (${fmtNumero(med.doseMgKgPorDose.max)} mg/kg${med.doseMaxMgPorDia ? ` · ${fmtNumero(med.doseMaxMgPorDia)} mg absoluto` : ""}).`
                              : `Máximo: ${fmtNumero(med.doseMgKgPorDose.max)} mg/kg`}
                          </p>
                        )}
                      </div>
                      {anestesico ? (
                        <div className="flex flex-col gap-2">
                          <Label htmlFor="tubetes-previstos">Tubetes previstos no procedimento</Label>
                          <Input id="tubetes-previstos"
                            type="number"
                            min={0}
                            step={1}
                            value={tubetesProcedimento}
                            onChange={(e) => setTubetesProcedimento(e.target.value)}
                            placeholder="Ex.: 2"
                            className={excedeProcedimento ? "border-destructive focus-visible:ring-destructive" : ""}
                          />
                          {excedeProcedimento ? (
                            <p className="text-xs text-destructive">
                              Máximo para este paciente: {limiteAnestesico?.tubetes} tubete(s).
                            </p>
                          ) : (
                            <p className="text-xs text-muted-foreground">Serve para conferir se o procedimento cabe no limite.</p>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-2">
                          <Label htmlFor="doses-por-dia">Doses por dia</Label>
                          <Input id="doses-por-dia"
                            type="number"
                            min={med.frequenciaPorDia.min}
                            max={med.frequenciaPorDia.max}
                            value={dosesPorDia}
                            disabled={profilaxia || med.regime === "azitromicina" || apresentacao?.frequenciaFixa !== undefined}
                            onChange={(e) => setDosesPorDia(e.target.value)}
                            placeholder={`${fmtNumero(med.frequenciaPorDia.min)}-${fmtNumero(med.frequenciaPorDia.max)}`}
                          />
                        </div>
                      )}
                    </div>

                    {!anestesico && (
                      <div className="flex flex-col gap-2">
                        <Label htmlFor="duracao-dias">Duração (dias)</Label>
                        <Input id="duracao-dias" type="number" min={1} max={med.duracaoMaximaDias} value={duracao} disabled={profilaxia || med.regime === "azitromicina"} onChange={(e) => setDuracao(e.target.value)} placeholder="Ex.: 5" />
                        {med.duracaoMaximaDias !== undefined && !profilaxia && (
                          <p className="text-xs text-muted-foreground">Calculadora restringe a {med.duracaoMaximaDias} dia(s) neste fluxo.</p>
                        )}
                      </div>
                    )}

                    {anestesico && med && (
                      <div className="grid gap-4 sm:grid-cols-2 rounded-xl border border-primary/30 bg-primary/5 p-4">
                        <div className="flex flex-col gap-2">
                          <Label htmlFor="dose-max-recomendada">Dose máx. recomendada (mg/kg)</Label>
                          <Input id="dose-max-recomendada" value={fmtNumero(med.doseMgKgPorDose.max)} readOnly className="bg-muted/50" />
                        </div>
                        <div className="flex flex-col gap-2">
                          <Label htmlFor="dose-max-absoluta">Dose máx. absoluta (mg)</Label>
                          <Input id="dose-max-absoluta" value={med.doseMaxMgPorDia ? fmtNumero(med.doseMaxMgPorDia) : "—"} readOnly className="bg-muted/50" />
                        </div>
                        {med.vasoconstrictor && (
                          <div className="sm:col-span-2 rounded-lg bg-background/60 p-3 text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {med.vasoconstrictor.nome}
                            </span>
                            {limiteAnestesico?.vasoconstrictor ? (
                              limiteAnestesico.vasoconstrictor.mgMaximo !== null ? (
                                <>
                                  {" "}· limite {fmtNumero(limiteAnestesico.vasoconstrictor.mgMaximo)}{" "}
                                  {limiteAnestesico.vasoconstrictor.unidade} por procedimento
                                  {limiteAnestesico.vasoconstrictor.riscoCardiovascular ? " (teto reduzido: cardiopatia/ASA III–IV)" : ""}
                                </>
                              ) : (
                                <> · {fmtNumero(limiteAnestesico.vasoconstrictor.mgPorTubete)} {limiteAnestesico.vasoconstrictor.unidade}/tubete; teto só em ASA III–IV (0,27 UI)</>
                              )
                            ) : (
                              <> · informe o peso para ver o limite por procedimento</>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {anestesico && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-500/30 dark:bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
                        <p className="font-semibold text-amber-900 dark:text-amber-100">Limite para este paciente</p>
                        {limitesVisiveis && limiteAnestesico ? (
                          <div className="mt-2 space-y-1">
                            <p className="text-xs text-amber-700 dark:text-amber-300">Máximo por procedimento:</p>
                            <p className="tabular-nums font-medium text-amber-900 dark:text-amber-100">{fmtNumero(limiteAnestesico.mgMaximo)} mg</p>
                            <p className="text-xs text-amber-700 dark:text-amber-300">({fmtNumero(limiteAnestesico.mlMaximo)} mL)</p>
                            <p className="text-xs text-amber-900 dark:text-amber-200">Cada tubete (1,8 mL) contém {apresentacao ? fmtNumero(apresentacao.concentracaoMgMl * 1.8) : "-"} mg</p>
                            <p className="text-xs text-amber-900 dark:text-amber-100 font-semibold">Tubetes que podem ser aplicados: até {limiteAnestesico.tubetes}</p>
                            {descreverLimiteVasoconstrictor(limiteAnestesico) && (
                              <p className="text-xs text-amber-900 dark:text-amber-200">
                                {descreverLimiteVasoconstrictor(limiteAnestesico)}
                              </p>
                            )}
                            {excedeProcedimento && (
                              <p className="text-xs font-semibold text-destructive">
                                O procedimento previsto ({fmtNumero(Number(tubetesProcedimento))} tubete(s)) excede o limite.
                              </p>
                            )}
                            <p className="text-xs text-amber-700 dark:text-amber-400/80">Dose máxima por procedimento, não diária</p>
                          </div>
                        ) : limitesVisiveis && !limiteAnestesico ? (
                          <p className="mt-1 text-amber-800 dark:text-amber-200/80">Informe o peso e a apresentação para ver o volume máximo permitido.</p>
                        ) : (
                          <p className="mt-1 text-amber-800 dark:text-amber-200/80">Defina peso e apresentação acima</p>
                        )}
                      </div>
                    )}

                    <div className="rounded-xl bg-card p-3 text-xs text-muted-foreground">
                      {anestesico ? (
                        <>
                          Teto por procedimento: {fmtNumero(med.doseMgKgPorDose.max)} mg/kg
                          {med.doseMaxMgPorDia ? ` · máximo absoluto ${fmtNumero(med.doseMaxMgPorDia)} mg` : ""}
                        </>
                      ) : (
                        <>
                          Faixa recomendada: {fmtNumero(apresentacao?.doseMgKgPorDose?.min ?? med.doseMgKgPorDose.min)}-
                          {fmtNumero(apresentacao?.doseMgKgPorDose?.max ?? med.doseMgKgPorDose.max)} mg/kg/dose · máx.{" "}
                          {fmtNumero(med.doseMaxMgKgPorDia)} mg/kg/dia
                          {med.doseMaxMgPorDia ? ` · máx. absoluto ${fmtNumero(med.doseMaxMgPorDia)} mg/dia` : ""}
                        </>
                      )}
                      <br />
                      Contraindicações: {med.contraindicacoes.join("; ")}
                      <br />
                      Fonte: {med.fonte.descricao} · conferido em {new Date(`${med.fonte.conferidoEm}T12:00:00`).toLocaleDateString("pt-BR")}
                    </div>
                  </>
                )}
              </div>
            )}
            {(resumoGrupo(CHIPS_ALERGIAS, perfil.alergias) || resumoGrupo(CHIPS_CONDICOES, perfil.condicoes) || resumoGrupo(CHIPS_EM_USO, perfil.emUso)) && (
              <div className="rounded-xl border border-border/70 bg-muted/30 p-3 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">Dados de segurança informados</p>
                {resumoGrupo(CHIPS_ALERGIAS, perfil.alergias) && <p className="mt-1">Alergias: {resumoGrupo(CHIPS_ALERGIAS, perfil.alergias)}</p>}
                {resumoGrupo(CHIPS_CONDICOES, perfil.condicoes) && <p>Condições: {resumoGrupo(CHIPS_CONDICOES, perfil.condicoes)}</p>}
                {resumoGrupo(CHIPS_EM_USO, perfil.emUso) && <p>Em uso: {resumoGrupo(CHIPS_EM_USO, perfil.emUso)}</p>}
              </div>
            )}
            {bloqueiosSeguranca.map((b) => (
              <div key={b} className="flex items-start gap-2 rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>{b}</span>
              </div>
            ))}
            {alertasSeguranca.length > 0 && (
              <div className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                {alertasSeguranca.map((a) => (
                  <span key={a} className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                    <span>{a}</span>
                  </span>
                ))}
                <label className="flex items-center gap-2 text-xs">
                  <Checkbox checked={riscoConfirmado} onCheckedChange={(v) => setAssinaturaConfirmada(v ? assinaturaAtual : null)} />
                  Revisei os alertas e confirmo o cálculo
                </label>
              </div>
            )}
            {anestesico && bloqueado && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>
                  Dose acima do máximo permitido
                  {excedeAbsoluto && med?.doseMaxMgPorDia ? ` (${fmtNumero(med.doseMaxMgPorDia)} mg absoluto)` : ""}. Reduza a dose para
                  liberar o cálculo.
                </span>
              </div>
            )}
            {anestesico && excedeProcedimento && !bloqueado && (
              <div className="flex items-start gap-2 rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>
                  O procedimento previsto excede o máximo de {limiteAnestesico?.tubetes} tubete(s) para
                  este paciente.
                </span>
              </div>
            )}
            {mlPreviaPorDose >= 10 && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>
                  Volume por dose alto: cerca de {fmtNumero(Math.round(mlPreviaPorDose * 10) / 10)} mL
                  por administração. Confira se há uma apresentação mais concentrada antes de
                  prescrever.
                </span>
              </div>
            )}
            {usoTetoAoVivo && (
              <div
                className={`rounded-2xl border p-4 ${
                  usoTetoAoVivo.acimaDoTeto
                    ? "border-destructive/50 bg-destructive/10"
                    : usoTetoAoVivo.pertoDoTeto && med?.regime !== "azitromicina"
                      ? "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10"
                      : "border-border/70 bg-muted/30"
                }`}
                aria-live="polite"
              >
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-semibold">Dose diária × teto</span>
                  <span className="tabular-nums font-bold">{usoTetoAoVivo.percentual}% do teto</span>
                </div>
                <div
                  className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                  aria-label="Percentual do teto diário"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(100, usoTetoAoVivo.percentual)}
                >
                  <div
                    className={cnBar(usoTetoAoVivo.percentual)}
                    style={{ width: `${Math.min(100, usoTetoAoVivo.percentual)}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {fmtNumero(usoTetoAoVivo.mgPorDia)} mg/dia de um teto de{" "}
                  {fmtNumero(usoTetoAoVivo.tetoMgPorDia)} mg/dia para este peso.
                  {usoTetoAoVivo.acimaDoTeto
                    ? " Acima do teto: o cálculo será bloqueado."
                    : usoTetoAoVivo.pertoDoTeto && med?.regime !== "azitromicina"
                      ? " Acima de 90% do teto: pouca margem — confira dose, frequência e arredondamentos antes de calcular."
                      : ""}
                </p>
              </div>
            )}
            {antibioticoLongo && (
              <div className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>
                  Antibiótico por {duracaoNumero} dias (mais de 7): planeje reavaliar a criança em
                  48–72 h e o controle da fonte da infecção antes de prolongar o esquema.
                </span>
              </div>
            )}
            {percentualTubetesPrevistos !== null && (
              <div
                className={`rounded-2xl border p-4 ${
                  percentualTubetesPrevistos > 90
                    ? "border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10"
                    : "border-border/70 bg-muted/30"
                }`}
                aria-live="polite"
              >
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-semibold">Tubetes previstos × limite</span>
                  <span className="tabular-nums font-bold">{percentualTubetesPrevistos}% do limite</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cnBar(percentualTubetesPrevistos)}
                    style={{ width: `${Math.min(100, percentualTubetesPrevistos)}%` }}
                  />
                </div>
                {percentualTubetesPrevistos > 90 && percentualTubetesPrevistos <= 100 && (
                  <p className="mt-2 text-xs text-amber-900 dark:text-amber-200">
                    Acima de 90% do limite por procedimento: quase sem margem para tubete extra.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {etapa === 3 && resultado && (
          <div className="flex flex-col gap-5">
            <div className="rounded-3xl border border-primary/25 bg-primary/5 p-5 lg:p-6">
              <p
                className={`flex items-center gap-2 font-semibold ${
                  salvamento === "erro" ? "text-destructive" : "text-primary"
                }`}
                aria-live="polite"
              >
                {salvamento === "erro" ? (
                  <>
                    <AlertTriangle className="size-5" /> Cálculo concluído, mas NÃO foi salvo no
                    histórico — confira a conexão e refaça para salvar.
                  </>
                ) : salvamento === "salvo" ? (
                  <>
                    <CheckCircle2 className="size-5" /> Cálculo concluído e salvo no histórico
                  </>
                ) : (
                  <>
                    <CalculatorIcon className="size-5" /> Cálculo concluído — salvando no
                    histórico…
                  </>
                )}
              </p>
              <p className="mt-2 text-lg" role="status" aria-live="polite">
                <strong>{nome.trim() || "Paciente"}</strong> · {med?.nome} · {fmtNumero(resultado.mgPorDose)} mg
                {resultado.comprimidosPorDose
                  ? ` · ${fmtNumero(resultado.comprimidosPorDose)} comprimido(s)`
                  : ` · ${fmtNumero(resultado.mlPorDose)} mL`}
                {anestesico
                  ? limiteAnestesico?.tubeteParcial
                    ? ` · menos de 1 tubete (máx. ${fmtNumero(limiteAnestesico.mlMaximo)} mL)`
                    : ` · até ${tubetesCalculados} tubete(s)`
                  : ""}
              </p>
              <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                <strong>Conferência profissional obrigatória:</strong> verifique a condição clínica, a dose
                acumulada e a formulação antes de administrar. O resultado não é uma autorização automática.
              </div>
            </div>
            <Card className="overflow-hidden">
              <CardHeader className="bg-muted/40">
                <CardTitle className="flex flex-wrap items-center gap-2">
                  Resultado do cálculo
                  {!resultadoComAlerta ? (
                    <Badge
                      variant="secondary"
                      className="gap-1 bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200"
                    >
                      <CheckCircle2 className="size-3" />
                      Dentro do limite, sem alertas
                    </Badge>
                  ) : (
                    <Badge
                      variant="outline"
                      className="gap-1 border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-amber-200"
                    >
                      <AlertTriangle className="size-3" />
                      Atenção — confira os alertas
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-5">
                {anestesico ? (
                  <>
                    <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
                      <p className="text-xs font-medium text-muted-foreground">
                        {limiteAnestesico?.tubeteParcial ? "Volume máximo utilizável (menos de 1 tubete)" : "Tubetes que podem ser aplicados"}
                      </p>
                      <p className="mt-1 text-4xl font-bold tabular-nums">
                        {limiteAnestesico?.tubeteParcial ? `${fmtNumero(limiteAnestesico.mlMaximo)} mL` : tubetesCalculados}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {limiteAnestesico?.tubeteParcial
                          ? `Não aplicar tubete inteiro: o limite é ${fmtNumero(limiteAnestesico.mgMaximo)} mg.`
                          : `tubete(s) de 1,8 mL · cada tubete contém ${apresentacao ? fmtNumero(apresentacao.concentracaoMgMl * 1.8) : "-"} mg`}
                      </p>
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      {[
                        ["Dose máxima (mg)", `${fmtNumero(resultado.mgPorDose)} mg`],
                        ["Volume máximo (mL)", `${fmtNumero(resultado.mlPorDose)} mL`],
                      ].map(([label, value]) => (
                        <div key={label} className="rounded-2xl border border-border/70 bg-muted/30 p-3">
                          <p className="text-xs text-muted-foreground">{label}</p>
                          <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
                        </div>
                      ))}
                    </div>
                    {textoVasoconstritor ? (
                      <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">
                        <p className="flex items-start gap-2">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                          <span>{textoVasoconstritor}</span>
                        </p>
                      </div>
                    ) : med?.vasoconstrictor ? (
                      <p className="mt-3 text-xs text-muted-foreground">
                        {med.vasoconstrictor.nome}: limite de vasoconstritor não calculado.
                      </p>
                    ) : null}
                  </>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[
                      ["mg por dose", `${fmtNumero(resultado.mgPorDose)} mg`],
                      ["mL por dose", `${fmtNumero(resultado.mlPorDose)} mL`],
                      ["mg por dia", `${fmtNumero(resultado.mgPorDia)} mg`],
                      ["mL por dia", `${fmtNumero(resultado.mlPorDia)} mL`],
                      ["Total (mg)", `${fmtNumero(resultado.mgTotal)} mg`],
                      ["Total (mL)", `${fmtNumero(resultado.mlTotal)} mL`],
                      ["Doses/dia", `${resultado.dosesPorDia}`],
                      ["Duração", `${resultado.duracaoDias} dia(s)`],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-2xl border border-border/70 bg-muted/30 p-3">
                        <p className="text-xs text-muted-foreground">{label}</p>
                        <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
                      </div>
                    ))}
                  </div>
                )}

                {!anestesico && (resultado.esquema || resultado.gotasPorDose || resultado.comprimidosPorDose || resultado.mlPraticoPorDose || resultado.frascosEstimados) && (
                  <div className="mt-3 flex flex-col gap-2 rounded-2xl border border-primary/25 bg-primary/5 p-4 text-sm">
                    {resultado.esquema?.map((e) => (
                      <p key={e.rotulo}><strong>{e.rotulo}:</strong> {fmtNumero(e.mg)} mg ({fmtNumero(e.ml)} mL)</p>
                    ))}
                    {resultado.gotasPorDose ? <p><strong>Gotas por dose:</strong> cerca de {resultado.gotasPorDose} gotas — confira o gotejador do produto (varia por fabricante).</p> : null}
                    {resultado.comprimidosPorDose ? <p><strong>Comprimidos por dose:</strong> {fmtNumero(resultado.comprimidosPorDose)} — fração só se o comprimido for sulcado e a bula permitir partir.</p> : null}
                    {resultado.mlPraticoPorDose ? <p><strong>Volume prático:</strong> {fmtNumero(resultado.mlPraticoPorDose)} mL na seringa dosadora (não usar colher de cozinha).</p> : null}
                    {resultado.frascosEstimados ? <p><strong>Embalagens estimadas:</strong> {resultado.frascosEstimados} frasco(s) — confirme o volume da embalagem.</p> : null}
                  </div>
                )}
                {resultado.alertas.length > 0 && (
                  <div className="mt-3 flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                    {resultado.alertas.map((a) => (
                      <p key={a} className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                        <span>{a}</span>
                      </p>
                    ))}
                  </div>
                )}
                {anestesico && limiteAnestesico && (
                  <div className="mt-4">
                    <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                      <span>Uso da dose máxima</span>
                      <span className="tabular-nums">{percentualDose}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cnBar(percentualDose)}
                        style={{ width: `${percentualDose}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {fmtNumero(usoDose.mgUso)} mg de {fmtNumero(limiteAnestesico.mgMaximo)} mg possíveis ({tubetesUso} tubete(s) inteiro(s))
                    </p>
                  </div>
                )}

                {!anestesico && usoTetoResultado && (
                  <div className="mt-4">
                    <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                      <span>Uso do teto diário</span>
                      <span className="tabular-nums">{usoTetoResultado.percentual}% do teto</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cnBar(usoTetoResultado.percentual)}
                        style={{ width: `${Math.min(100, usoTetoResultado.percentual)}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {fmtNumero(usoTetoResultado.mgPorDia)} mg/dia de um teto de{" "}
                      {fmtNumero(usoTetoResultado.tetoMgPorDia)} mg/dia para este peso.
                      {usoTetoResultado.pertoDoTeto && med?.regime !== "azitromicina"
                        ? " Acima de 90% do teto: pouca margem para arredondar para cima."
                        : ""}
                    </p>
                  </div>
                )}

                <div className="mt-4 rounded-2xl border border-border/70 bg-muted/30 p-4 text-xs text-muted-foreground">
                  <p className="mb-1 font-semibold text-foreground">Como foi calculado</p>
                  <p>1. mg = {fmtNumero(Number(doseMgKg))} mg/kg × {fmtNumero(Number(peso))} kg = {fmtNumero(resultado.mgPorDose)} mg</p>
                  {resultado.comprimidosPorDose ? (
                    <p>2. Comprimidos = {fmtNumero(resultado.mgPorDose)} mg ÷ {apresentacao ? fmtNumero(apresentacao.concentracaoMgMl) : "—"} mg/comp = {fmtNumero(resultado.comprimidosPorDose)} comprimido(s)</p>
                  ) : (
                    <p>2. mL = {fmtNumero(resultado.mgPorDose)} mg ÷ {apresentacao ? fmtNumero(apresentacao.concentracaoMgMl) : "—"} mg/mL = {fmtNumero(resultado.mlPorDose)} mL</p>
                  )}
                  {anestesico ? (
                    <>
                      <p>
                        3. Tubetes = {fmtNumero(resultado.mlPorDose)} mL ÷ 1,8 mL ={" "}
                        {limiteAnestesico?.tubeteParcial
                          ? `menos de 1 tubete inteiro — usar no máximo ${fmtNumero(limiteAnestesico.mlMaximo)} mL`
                          : `${tubetesCalculados} (arredondado para baixo)`}
                      </p>
                      {textoVasoconstritor && <p>4. {textoVasoconstritor}</p>}
                    </>
                  ) : (
                    <>
                      <p>3. mg/dia = {fmtNumero(resultado.mgPorDose)} mg × {resultado.dosesPorDia} = {fmtNumero(resultado.mgPorDia)} mg</p>
                      <p>4. Total = {fmtNumero(resultado.mgPorDia)} mg × {resultado.duracaoDias} dia(s) = {fmtNumero(resultado.mgTotal)} mg</p>
                      <p>5. Total mL = {fmtNumero(resultado.mlTotal)} mL</p>
                    </>
                  )}
                </div>

                {anestesico && (
                  <p className="mt-3 text-xs text-amber-800 dark:text-amber-300/90">
                    ⚠ Limite por procedimento (não diário). Aspiração obrigatória antes da injeção.
                  </p>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button variant="outline" className="min-h-11" onClick={copiarResultado}>
                    <Copy data-icon="inline-start" />
                    Copiar resultado
                  </Button>
                  <Button variant="outline" className="min-h-11" onClick={() => setOrientacaoAberta(true)}>
                    <FileText data-icon="inline-start" />
                    Gerar orientação
                  </Button>
                </div>

                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  Confirme a prescrição com a bula e fontes oficiais. Este cálculo é auxiliar e não substitui
                  avaliação clínica.
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {erros.length > 0 && etapa !== 3 && (
          <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-destructive">
            <p className="mb-1 flex items-center gap-2 font-semibold">
              <AlertTriangle className="size-5" /> Verifique os dados
            </p>
            <ul className="list-disc pl-6">
              {erros.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
      </div>

      {/* Rodapé de navegação do fluxo (linha própria, nunca cobre a etapa) */}
      <div className="flex shrink-0 items-center gap-3 rounded-3xl border border-border bg-card/95 p-3 shadow-xl backdrop-blur">
        {passoAtual > 0 ? (
          <Button variant="outline" onClick={voltar} className="h-14 shrink-0 rounded-2xl px-5 text-base font-semibold sm:px-7">
            <ChevronLeft data-icon="inline-start" />
            Voltar
          </Button>
        ) : (
          <span className="hidden sm:block" />
        )}
        {etapa === 3 ? (
          <>
            <Button
              variant="outline"
              onClick={novoCalculoMesmoPaciente}
              className="ml-auto h-14 flex-1 rounded-2xl text-base font-semibold sm:max-w-xs"
            >
              Novo cálculo, mesmo paciente
            </Button>
            <Button onClick={resetar} className="h-14 flex-1 rounded-2xl text-base font-bold sm:max-w-xs">
              <RotateCcw data-icon="inline-start" />
              Novo cálculo
            </Button>
          </>
        ) : (
          <Button
            onClick={avancar}
            disabled={etapa === 2 && subEtapa === 2 && (bloqueado || excedeProcedimento || pesoBloqueado || alergiaCritica || topico)}
            className="ml-auto h-14 flex-1 rounded-2xl text-base font-bold sm:max-w-xs"
          >
            {etapa === 2 && subEtapa === 1 && topico ? (
              <>Concluir orientação</>
            ) : etapa === 2 && subEtapa === 2 ? (
              <>
                <CalculatorIcon data-icon="inline-start" />
                Calcular e salvar
              </>
            ) : (
              <>
                Continuar
                <ChevronRight data-icon="inline-end" />
              </>
            )}
          </Button>
        )}
      </div>

      <ModalSeguranca
        estado={modalSeguranca}
        onFechar={() => setModalSeguranca(null)}
        onRevisarSeguranca={() => {
          setEtapa(1);
          setSubEtapa(0);
        }}
      />

      <Dialog open={orientacaoAberta} onOpenChange={setOrientacaoAberta}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Orientação / resumo do cálculo</DialogTitle>
          </DialogHeader>
          <pre className="max-h-[45vh] overflow-auto whitespace-pre-wrap rounded-xl bg-muted/40 p-4 font-sans text-sm">
            {textoOrientacao}
          </pre>
          <div className="flex flex-wrap gap-2">
            <Button onClick={copiarOrientacao}>
              <Copy data-icon="inline-start" />
              Copiar
            </Button>
            <Button variant="outline" onClick={imprimirOrientacao}>
              <Printer data-icon="inline-start" />
              Imprimir
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
/**
 * Rótulo da apresentação com a concentração quando houver:
 * "Suspensão oral 100 mg/5 mL", "Comprimido 500 mg/comp".
 * Observação sem número (ex.: "Uso tópico") não entra no rótulo.
 */
function rotuloApresentacao(a: Apresentacao): string {
  const concentracao =
    a.observacao && /\d/.test(a.observacao)
      ? a.observacao
      : a.concentracaoMgMl > 0
        ? `${fmtNumero(a.concentracaoMgMl)} ${a.unidade}`
        : "";
  return concentracao && !a.nome.includes(concentracao)
    ? `${a.nome} ${concentracao}`
    : a.nome;
}

function cnBar(percentual: number) {
  return `h-full rounded-full transition-all duration-500 ${
    percentual >= 90
      ? "bg-destructive"
      : percentual >= 70
        ? "bg-amber-500"
        : "bg-emerald-500"
  }`;
}
