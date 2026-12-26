import type { Apresentacao, Medicamento } from "./types";
import { medicamentos } from "./medicamentos";
import { fmtNumero } from "./calculos";
import { contemTermoAfirmado, normalizarTexto } from "./seguranca";
import {
  avaliarProduto,
  type PerfilSeguranca,
  type ProblemaSeguranca,
} from "./perfil-seguranca";

/**
 * Regras da receita guiada: opções de posologia derivadas do catálogo,
 * duplicação entre itens e avaliação estruturada (bloqueio × alerta)
 * de cada item — o PDF só sai sem bloqueio, sem depender de palavra
 * dentro da mensagem de alerta.
 */

export interface ItemReceitaAvaliavel {
  medicamentoId: string;
  medicamento: string;
  apresentacaoId?: string;
  indicacao?: string;
}

export interface OpcaoPosologia {
  rotulo: string;
  valor: string;
}

export function rotuloApresentacaoReceita(a: Apresentacao): string {
  const concentracao =
    a.observacao && /\d/.test(a.observacao)
      ? a.observacao
      : a.concentracaoMgMl > 0
        ? `${fmtNumero(a.concentracaoMgMl)} ${a.unidade}`
        : "";
  return concentracao && !a.nome.includes(concentracao) ? `${a.nome} ${concentracao}` : a.nome;
}

/** Dose em chips: faixa mg/kg do catálogo convertida p/ mg (e mL) pelo peso. */
export function opcoesDose(
  med: Medicamento,
  apresentacao: Apresentacao | undefined,
  pesoKg: number
): OpcaoPosologia[] {
  if (med.id === "nistatina") {
    return [
      { rotulo: "1 mL/dose (prematuro/baixo peso)", valor: "1 mL (100.000 UI) por dose" },
      { rotulo: "1–2 mL/dose (lactente)", valor: "1–2 mL por dose — ajustar à idade" },
      { rotulo: "1–6 mL/dose (criança)", valor: "1–6 mL por dose — ajustar à idade" },
    ];
  }
  if (med.regime === "azitromicina") {
    const dia1 = pesoKg > 0 ? Math.min(10 * pesoKg, 500) : 0;
    const seguintes = pesoKg > 0 ? Math.min(5 * pesoKg, 500) : 0;
    const ml = (mg: number) =>
      apresentacao && apresentacao.concentracaoMgMl > 0
        ? ` (${fmtNumero(Math.round((mg / apresentacao.concentracaoMgMl) * 10) / 10)} mL)`
        : "";
    return [
      {
        rotulo: "Esquema da bula: 10 + 5×4 mg/kg",
        valor:
          pesoKg > 0
            ? `Dia 1: ${fmtNumero(dia1)} mg${ml(dia1)}; dias 2 a 5: ${fmtNumero(seguintes)} mg${ml(seguintes)} por dia`
            : "Dia 1: 10 mg/kg; dias 2 a 5: 5 mg/kg/dia",
      },
    ];
  }
  const faixa = apresentacao?.doseMgKgPorDose ?? med.doseMgKgPorDose;
  const valores = faixa.min === faixa.max ? [faixa.max] : [faixa.min, faixa.max];
  return valores.map((mgKg) => {
    if (!(pesoKg > 0)) {
      return { rotulo: `${fmtNumero(mgKg)} mg/kg/dose`, valor: `${fmtNumero(mgKg)} mg/kg por dose` };
    }
    const mg = Math.round(mgKg * pesoKg * 10) / 10;
    if (apresentacao?.forma === "comprimido") {
      const comp = Math.round((mg / apresentacao.concentracaoMgMl) * 100) / 100;
      return {
        rotulo: `${fmtNumero(mgKg)} mg/kg = ${fmtNumero(mg)} mg (${fmtNumero(comp)} comp.)`,
        valor: `${fmtNumero(mg)} mg (${fmtNumero(comp)} comprimido(s)) por dose — ${fmtNumero(mgKg)} mg/kg`,
      };
    }
    const ml =
      apresentacao && apresentacao.concentracaoMgMl > 0
        ? Math.round((mg / apresentacao.concentracaoMgMl) * 10) / 10
        : null;
    const gotas =
      apresentacao?.forma === "gotas" && apresentacao.gotasPorMl && ml
        ? `, cerca de ${Math.round(ml * apresentacao.gotasPorMl)} gotas`
        : "";
    return {
      rotulo: `${fmtNumero(mgKg)} mg/kg = ${fmtNumero(mg)} mg${ml ? ` (${fmtNumero(ml)} mL)` : ""}`,
      valor: `${fmtNumero(mg)} mg${ml ? ` (${fmtNumero(ml)} mL${gotas})` : ""} por dose — ${fmtNumero(mgKg)} mg/kg`,
    };
  });
}

/** Intervalo em chips a partir da frequência do catálogo/apresentação. */
export function opcoesIntervalo(
  med: Medicamento,
  apresentacao: Apresentacao | undefined
): OpcaoPosologia[] {
  if (med.regime === "azitromicina") {
    return [{ rotulo: "1 vez ao dia (esquema)", valor: "1 vez ao dia (esquema de 5 dias)" }];
  }
  if (med.id === "nistatina") {
    return [{ rotulo: "a cada 6h (4×/dia)", valor: "a cada 6h (4×/dia), manter na boca o máximo possível" }];
  }
  const frequencias = apresentacao?.frequenciaFixa
    ? [apresentacao.frequenciaFixa]
    : Array.from(
        { length: med.frequenciaPorDia.max - med.frequenciaPorDia.min + 1 },
        (_, i) => med.frequenciaPorDia.min + i
      );
  return frequencias.map((f) =>
    f === 1
      ? { rotulo: "1 vez ao dia", valor: "1 vez ao dia" }
      : { rotulo: `a cada ${24 / f}h (${f}×/dia)`, valor: `a cada ${24 / f}h` }
  );
}

/** Duração em chips conforme a categoria/regime do catálogo. */
export function opcoesDuracao(med: Medicamento): OpcaoPosologia[] {
  if (med.regime === "azitromicina") return [{ rotulo: "5 dias (esquema)", valor: "5 dias (esquema)" }];
  if (med.id === "nistatina")
    return [{ rotulo: "até 48 h após sumirem as lesões", valor: "manter até 48 h após o desaparecimento das lesões" }];
  if (med.duracaoMaximaDias !== undefined) {
    return Array.from({ length: med.duracaoMaximaDias }, (_, i) => i + 1).map((d) => ({
      rotulo: d === 1 ? "1 dia (dose única)" : `${d} dias`,
      valor: d === 1 ? "dose única (1 dia)" : `${d} dias`,
    }));
  }
  if (med.categoria === "Antibióticos") {
    return [5, 7].map((d) => ({
      rotulo: `${d} dias (reavaliar 48–72 h)`,
      valor: `${d} dias — reavaliar em 48–72 h e encurtar/encerrar conforme resolução`,
    }));
  }
  return [2, 3, 5].map((d) => ({
    rotulo: `${d} dias`,
    valor: `${d} dias (se dor/febre; reavaliar se persistir)`,
  }));
}

/** Classes p/ duplicação entre itens (mesmo princípio ou mesma classe). */
const CLASSE_DUPLICACAO: Record<string, string> = {
  paracetamol: "paracetamol",
  ibuprofeno: "aine",
  dipirona: "dipirona",
  amoxicilina: "penicilina",
  "amoxicilina-clavulanato": "penicilina",
  azitromicina: "macrolideo",
  clindamicina: "clindamicina",
  dexametasona: "corticoide",
  prednisolona: "corticoide",
  nistatina: "nistatina",
};

/** Princípio detectado num item digitado à mão (nome/marca), se houver. */
export function principioDoTextoLivre(nome: string): string | null {
  const termos: [string, string][] = [
    ["paracetamol", "paracetamol"], ["tylenol", "paracetamol"], ["acetaminofeno", "paracetamol"],
    ["ibuprofeno", "aine"], ["advil", "aine"], ["diclofenaco", "aine"], ["voltaren", "aine"],
    ["dipirona", "dipirona"], ["metamizol", "dipirona"], ["novalgina", "dipirona"], ["dorflex", "dipirona"],
    ["amoxicilina", "penicilina"], ["clavulin", "penicilina"], ["benzetacil", "penicilina"],
    ["azitromicina", "macrolideo"], ["zitromax", "macrolideo"],
    ["clindamicina", "clindamicina"], ["dalacin", "clindamicina"],
    ["dexametasona", "corticoide"], ["decadron", "corticoide"],
    ["prednisolona", "corticoide"], ["predsim", "corticoide"], ["prednisona", "corticoide"],
    ["nistatina", "nistatina"],
  ];
  for (const [termo, classe] of termos) {
    if (contemTermoAfirmado(nome, termo)) return classe;
  }
  return null;
}

export interface AvaliacaoReceita {
  bloqueios: ProblemaSeguranca[];
  alertas: ProblemaSeguranca[];
}

/**
 * Avaliação estruturada de todos os itens: alergia/condição/em uso/
 * idade/peso por item do catálogo, indicação obrigatória de antibiótico,
 * apresentação incompatível com a idade e duplicação entre itens.
 * Item digitado à mão não tem conferência automática (selo na tela).
 */
export function avaliarItensReceita(
  itens: ItemReceitaAvaliavel[],
  perfil: PerfilSeguranca,
  idadeMeses?: number,
  pesoKg?: number
): AvaliacaoReceita {
  const bloqueios: ProblemaSeguranca[] = [];
  const alertas: ProblemaSeguranca[] = [];
  const vistos = new Set<string>();
  const adicionar = (p: ProblemaSeguranca) => {
    const chave = `${p.nivel}|${p.mensagem}`;
    if (vistos.has(chave)) return;
    vistos.add(chave);
    (p.nivel === "bloqueio" ? bloqueios : alertas).push(p);
  };

  for (const item of itens) {
    const med = medicamentos.find((m) => m.id === item.medicamentoId);
    if (!med) continue;
    if (med.categoria === "Anestésicos locais" || (med.topico && med.id !== "nistatina")) {
      adicionar({
        nivel: "bloqueio",
        rotulo: med.nome,
        mensagem: `${med.nome} não é item de receita neste fluxo (anestésico/tópico).`,
        origem: "idade",
      });
      continue;
    }
    const avaliacao = avaliarProduto(med, perfil, idadeMeses, pesoKg);
    avaliacao.bloqueios.forEach(adicionar);
    avaliacao.alertas.forEach(adicionar);

    const ap = med.apresentacoes.find((a) => a.id === item.apresentacaoId);
    if (
      med.id === "paracetamol" &&
      ap?.forma === "comprimido" &&
      idadeMeses !== undefined &&
      idadeMeses < 144
    ) {
      adicionar({
        nivel: "bloqueio",
        rotulo: "idade < 12 anos",
        mensagem: "Paracetamol comprimido é contraindicado abaixo de 12 anos (bula). Use apresentação líquida.",
        origem: "idade",
      });
    }
    if (med.categoria === "Antibióticos" && !item.indicacao?.trim()) {
      adicionar({
        nivel: "bloqueio",
        rotulo: "indicação do antibiótico",
        mensagem: `${med.nome}: informe a indicação do antibiótico (obrigatória) antes de gerar a receita.`,
        origem: "condicao",
      });
    }
  }

  // Duplicação entre itens (catálogo × catálogo e manual × catálogo).
  const classes = itens
    .map((item) => {
      const med = medicamentos.find((m) => m.id === item.medicamentoId);
      const classe = med
        ? CLASSE_DUPLICACAO[med.id]
        : item.medicamento.trim()
          ? principioDoTextoLivre(item.medicamento)
          : null;
      return classe ? { classe, nome: med?.nome ?? item.medicamento.trim(), id: med?.id ?? "" } : null;
    })
    .filter((x): x is { classe: string; nome: string; id: string } => !!x);
  for (let i = 0; i < classes.length; i++) {
    for (let j = i + 1; j < classes.length; j++) {
      const a = classes[i];
      const b = classes[j];
      if (a.classe !== b.classe) continue;
      const mesmoProduto = a.id && a.id === b.id;
      adicionar({
        nivel: mesmoProduto ? "bloqueio" : "alerta",
        rotulo: `duplicação: ${a.classe}`,
        mensagem: mesmoProduto
          ? `Duplicação na receita: ${a.nome} aparece duas vezes. Remova um dos itens.`
          : `Possível duplicação na receita: ${a.nome} + ${b.nome} são da mesma classe (${a.classe}). Confirme se é associação indicada ou duplicação.`,
        origem: "em-uso",
      });
    }
  }
  // Dois antibióticos de classes diferentes também pedem revisão.
  const antibioticos = itens.filter(
    (item) => medicamentos.find((m) => m.id === item.medicamentoId)?.categoria === "Antibióticos"
  );
  if (antibioticos.length > 1 && !alertas.some((a) => a.rotulo.startsWith("duplicação")) && !bloqueios.some((b) => b.rotulo.startsWith("duplicação"))) {
    adicionar({
      nivel: "alerta",
      rotulo: "dois antibióticos",
      mensagem: "Dois antibióticos na mesma receita: confirme se a associação é indicada ou se é duplicação.",
      origem: "em-uso",
    });
  }

  return { bloqueios, alertas };
}

/** Item digitado à mão: sem conferência automática de alergia/dose. */
export function itemManual(item: ItemReceitaAvaliavel): boolean {
  return !item.medicamentoId && !!normalizarTexto(item.medicamento);
}

/** Faixa de referência mg/dose pelo peso (informação, não alerta). */
export function faixaReferencia(med: Medicamento, pesoKg: number): string | null {
  if (!(pesoKg > 0) || !(med.doseMgKgPorDose.max > 0)) return null;
  return `${med.nome}: faixa de referência para ${fmtNumero(pesoKg)} kg = ${fmtNumero(med.doseMgKgPorDose.min * pesoKg)}–${fmtNumero(med.doseMgKgPorDose.max * pesoKg)} mg/dose. Confira a dose escrita.`;
}
