import type { CalculoSalvo, Medicamento } from "./types";
import { fmtNumero } from "./calculos";
import { diaLocalISO } from "./datas";

/**
 * Fase C: regras puras (testáveis) das melhorias de uso diário —
 * busca sem acento/sinônimo, selos do catálogo, filtros do histórico,
 * faixa "Para você agora", rascunhos, XP honesto ao refazer e exportação.
 * Nada aqui calcula dose: dose continua só em lib/calculos.
 */

/** Minúsculas, sem acento, espaços colapsados. */
export function normalizarBusca(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Sinônimos e marcas comuns por medicamento do catálogo, para a busca
 * achar pelo nome que a pessoa realmente digita (AAS, metamizol, marcas).
 * Só nomes de referência de busca — nenhuma posologia nova entra aqui.
 */
export const SINONIMOS_CATALOGO: Record<string, string[]> = {
  paracetamol: ["acetaminofeno", "tylenol", "paracetamol gotas"],
  ibuprofeno: ["alivium", "buscofen", "ibuprofeno gotas"],
  dipirona: ["metamizol", "novalgina", "anador", "dipirona sodica"],
  amoxicilina: ["amoxil", "penicilina", "betalactamico"],
  "amoxicilina-clavulanato": ["clavulin", "augmentin", "clavulanato", "penicilina"],
  azitromicina: ["zitromax", "macrolideo"],
  clindamicina: ["dalacin"],
  dexametasona: ["decadron", "corticoide"],
  prednisolona: ["prelone", "predsim", "corticoide"],
  nistatina: ["micostatin", "candidiase", "sapinho"],
  clorexidina: ["periogard", "antisseptico bucal"],
  "fluoreto-sodio": ["fluor", "bochecho fluoretado"],
  "verniz-fluoretado": ["verniz de fluor", "naf 5%", "duraphat"],
  "diamino-fluoreto-prata": ["dfp", "cariostop", "cariestop", "sdf", "diamino"],
  "lidocaina-epi": ["xylocaina", "alphacaine", "anestesico com vasoconstritor"],
  "articaina-epi": ["articaine", "septanest"],
  mepivacaina: ["scandicaine", "mepivacaina sem vasoconstritor"],
  "prilocaína-felypressina": ["citocaina", "prilocaina", "felypressina"],
};

/**
 * Termos que NÃO estão no catálogo mas a pessoa procura: a busca explica
 * em vez de só dizer "nenhum encontrado" (ex.: AAS não é item calculável).
 */
export const TERMOS_FORA_DO_CATALOGO: Record<string, string> = {
  aas: "Ácido acetilsalicílico (AAS/aspirina) não está no catálogo de cálculo: em criança, AAS é evitado pelo risco de síndrome de Reye (salvo indicação médica específica). Para dor/febre odontopediátrica, veja paracetamol, ibuprofeno ou dipirona — conferindo idade mínima e alergias.",
  aspirina:
    "Aspirina (AAS) não está no catálogo de cálculo: em criança, é evitada pelo risco de síndrome de Reye (salvo indicação médica específica). Para dor/febre odontopediátrica, veja paracetamol, ibuprofeno ou dipirona — conferindo idade mínima e alergias.",
  "acido acetilsalicilico":
    "Ácido acetilsalicílico (AAS/aspirina) não está no catálogo de cálculo: em criança, é evitado pelo risco de síndrome de Reye (salvo indicação médica específica).",
};

export function avisoTermoForaDoCatalogo(busca: string): string | null {
  const termo = normalizarBusca(busca);
  return TERMOS_FORA_DO_CATALOGO[termo] ?? null;
}

/** Busca do catálogo: sem acento, por nome/princípio/indicação/sinônimo/marca. */
export function correspondeBuscaCatalogo(med: Medicamento, busca: string): boolean {
  const termo = normalizarBusca(busca);
  if (!termo) return true;
  const sinonimos = SINONIMOS_CATALOGO[med.id] ?? [];
  const campos = normalizarBusca(
    [med.nome, med.principioAtivo, med.indicacao, med.categoria, ...sinonimos].join(" ")
  );
  return termo.split(" ").every((palavra) => campos.includes(palavra));
}

export function rotuloIdadeMeses(meses: number): string {
  if (meses < 12) return `${meses} ${meses === 1 ? "mês" : "meses"}`;
  const anos = meses / 12;
  return `${fmtNumero(anos)} ${anos === 1 ? "ano" : "anos"}`;
}

export interface SeloRisco {
  texto: string;
  nivel: "orientacao" | "teto" | "idade";
}

/** Selos de risco do cartão do catálogo (leitura rápida, sem abrir o item). */
export function selosRisco(med: Medicamento): SeloRisco[] {
  const selos: SeloRisco[] = [];
  if (med.topico) {
    selos.push({ texto: "Orientação — não calcula mg/kg", nivel: "orientacao" });
  }
  if (med.categoria === "Anestésicos locais") {
    selos.push({
      texto: `Teto por procedimento: ${fmtNumero(med.doseMgKgPorDose.max)} mg/kg`,
      nivel: "teto",
    });
    if (med.vasoconstrictor?.doseMaxMg !== undefined) {
      selos.push({
        texto: `Vasoconstritor: máx. ${fmtNumero(med.vasoconstrictor.doseMaxMg)} ${med.vasoconstrictor.unidade ?? "mg"}/procedimento`,
        nivel: "teto",
      });
    }
  } else if (!med.topico && med.doseMaxMgPorDose !== undefined) {
    selos.push({ texto: `Teto ${fmtNumero(med.doseMaxMgPorDose)} mg/dose`, nivel: "teto" });
  }
  if (med.idadeMinimaMeses !== undefined) {
    selos.push({
      texto: `Evitar < ${rotuloIdadeMeses(med.idadeMinimaMeses)}`,
      nivel: "idade",
    });
  } else if (med.idadeAlertaMeses !== undefined) {
    selos.push({
      texto: `Cautela < ${rotuloIdadeMeses(med.idadeAlertaMeses)}`,
      nivel: "idade",
    });
  }
  if (med.pesoMinimoKg !== undefined) {
    selos.push({ texto: `Evitar < ${fmtNumero(med.pesoMinimoKg)} kg`, nivel: "idade" });
  }
  return selos;
}

/**
 * Linha de dose do cartão. Anestésico NÃO é "0–4,4 mg/kg · 1–1 doses/dia":
 * é teto por procedimento. Tópico não tem dose mg/kg.
 */
export function textoDoseCatalogo(med: Medicamento): string {
  if (med.topico) return "Orientação de uso — sem cálculo mg/kg";
  if (med.categoria === "Anestésicos locais") {
    const absoluto = med.doseMaxMgPorDia
      ? ` · máx. absoluto ${fmtNumero(med.doseMaxMgPorDia)} mg`
      : "";
    return `Teto por procedimento: ${fmtNumero(med.doseMgKgPorDose.max)} mg/kg${absoluto} (não é dose diária)`;
  }
  const faixa =
    med.doseMgKgPorDose.min === med.doseMgKgPorDose.max
      ? `${fmtNumero(med.doseMgKgPorDose.max)} mg/kg/dose`
      : `${fmtNumero(med.doseMgKgPorDose.min)}–${fmtNumero(med.doseMgKgPorDose.max)} mg/kg/dose`;
  const tetos = [
    `máx. ${fmtNumero(med.doseMaxMgKgPorDia)} mg/kg/dia`,
    med.doseMaxMgPorDia ? `máx. absoluto ${fmtNumero(med.doseMaxMgPorDia)} mg/dia` : null,
    med.doseMaxMgPorDose ? `máx. ${fmtNumero(med.doseMaxMgPorDose)} mg/dose` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return `${faixa} · ${tetos}`;
}

export function textoFrequenciaCatalogo(med: Medicamento): string | null {
  if (med.topico) return null;
  if (med.categoria === "Anestésicos locais") return "Limite do procedimento (tubetes de 1,8 mL)";
  const { min, max } = med.frequenciaPorDia;
  return min === max ? `${min} dose(s)/dia` : `${min}–${max} doses/dia`;
}

/**
 * Fonte conferida há mais de 6/12 meses pede reconferência.
 * Retorna null (recente), "6" (passou de 6 meses) ou "12" (passou de 12).
 */
export function fonteDesatualizada(
  conferidoEm: string,
  hoje: Date
): null | "6" | "12" {
  const data = new Date(`${conferidoEm}T12:00:00`);
  if (Number.isNaN(data.getTime())) return null;
  const meses =
    (hoje.getFullYear() - data.getFullYear()) * 12 + (hoje.getMonth() - data.getMonth()) +
    (hoje.getDate() >= data.getDate() ? 0 : -1);
  if (meses > 12) return "12";
  if (meses > 6) return "6";
  return null;
}

// ---------------------------------------------------------------- histórico

export type PeriodoHistorico = "todos" | "hoje" | "7d" | "30d" | "90d";

export interface FiltrosHistorico {
  busca: string;
  periodo: PeriodoHistorico;
  /** Categoria do medicamento ou "Todas". */
  categoria: string;
  somenteComAlerta: boolean;
  /** Dia específico (aaaa-mm-dd) do seletor de data; "" = sem filtro. */
  dia: string;
}

export function calculoTemAlerta(c: CalculoSalvo): boolean {
  return (
    !c.resultado.dentroDoLimite ||
    (c.resultado.alertas?.length ?? 0) > 0
  );
}

function dentroDoPeriodo(c: CalculoSalvo, periodo: PeriodoHistorico, hoje: Date): boolean {
  if (periodo === "todos") return true;
  const dia = diaLocalISO(c.criadoEm);
  if (!dia) return false;
  const hojeISO = diaLocalISO(hoje.toISOString());
  if (periodo === "hoje") return dia === hojeISO;
  const dias = periodo === "7d" ? 7 : periodo === "30d" ? 30 : 90;
  const limite = new Date(hoje);
  limite.setDate(limite.getDate() - (dias - 1));
  return dia >= diaLocalISO(limite.toISOString()) && dia <= hojeISO;
}

export function filtrarHistorico(
  calculos: CalculoSalvo[],
  filtros: FiltrosHistorico,
  medicamentos: Medicamento[],
  hoje?: Date
): CalculoSalvo[] {
  const termo = normalizarBusca(filtros.busca);
  return calculos.filter((c) => {
    const med = medicamentos.find((m) => m.id === c.medicamentoId);
    if (filtros.categoria !== "Todas" && med?.categoria !== filtros.categoria) return false;
    if (filtros.somenteComAlerta && !calculoTemAlerta(c)) return false;
    if (filtros.dia && diaLocalISO(c.criadoEm) !== filtros.dia) return false;
    if (filtros.periodo !== "todos" && !dentroDoPeriodo(c, filtros.periodo, hoje ?? new Date()))
      return false;
    if (!termo) return true;
    const campos = normalizarBusca(
      [c.crianca.nome, med?.nome ?? c.medicamentoId, med?.principioAtivo ?? ""].join(" ")
    );
    return termo.split(" ").every((palavra) => campos.includes(palavra));
  });
}

export function paginar<T>(itens: T[], pagina: number, porPagina: number) {
  const totalPaginas = Math.max(1, Math.ceil(itens.length / porPagina));
  const atual = Math.min(Math.max(1, pagina), totalPaginas);
  return {
    pagina: atual,
    totalPaginas,
    itens: itens.slice((atual - 1) * porPagina, atual * porPagina),
  };
}

/** Texto copiável de um cálculo do histórico (com alerta e pesagem, se houver). */
export function textoCalculoCopiavel(c: CalculoSalvo, nomeMedicamento: string): string {
  const linhas = [
    `Paciente: ${c.crianca.nome || "—"} · ${c.crianca.idadeMeses} meses · ${fmtNumero(c.crianca.pesoKg)} kg`,
    `Medicamento: ${nomeMedicamento}`,
    `Dose: ${fmtNumero(c.doseMgKg)} mg/kg · ${fmtNumero(c.resultado.mgPorDose)} mg/dose · ${fmtNumero(c.resultado.mlPorDose)} mL/dose`,
    `Frequência: ${c.dosesPorDia}x/dia por ${c.duracaoDias} dia(s)`,
    `Total: ${fmtNumero(c.resultado.mgTotal)} mg / ${fmtNumero(c.resultado.mlTotal)} mL`,
  ];
  if (c.dataPesagem) linhas.push(`Pesagem: ${c.dataPesagem}`);
  if (c.alergias) linhas.push(`Alergias informadas: ${c.alergias}`);
  if (c.resultado.alertas?.length) {
    linhas.push("Alertas:", ...c.resultado.alertas.map((a) => `- ${a}`));
  }
  linhas.push("Documento auxiliar do OdontoFarma — confira na bula antes de prescrever.");
  return linhas.join("\n");
}

function celulaCsv(valor: string | number): string {
  const texto = String(valor).replace(/"/g, '""');
  return /[";\n]/.test(texto) ? `"${texto}"` : texto;
}

/** CSV (separador ;, padrão de planilha no Brasil) dos cálculos filtrados. */
export function csvHistorico(
  calculos: CalculoSalvo[],
  nomeMedicamento: (c: CalculoSalvo) => string
): string {
  const cabecalho = [
    "criado_em",
    "paciente",
    "idade_meses",
    "peso_kg",
    "data_pesagem",
    "alergias",
    "medicamento",
    "dose_mg_kg",
    "mg_por_dose",
    "ml_por_dose",
    "doses_por_dia",
    "duracao_dias",
    "com_alerta",
    "alertas",
  ];
  const linhas = calculos.map((c) =>
    [
      c.criadoEm,
      c.crianca.nome,
      c.crianca.idadeMeses,
      fmtNumero(c.crianca.pesoKg),
      c.dataPesagem ?? "",
      c.alergias ?? "",
      nomeMedicamento(c),
      fmtNumero(c.doseMgKg),
      fmtNumero(c.resultado.mgPorDose),
      fmtNumero(c.resultado.mlPorDose),
      c.dosesPorDia,
      c.duracaoDias,
      calculoTemAlerta(c) ? "sim" : "não",
      (c.resultado.alertas ?? []).join(" | "),
    ]
      .map(celulaCsv)
      .join(";")
  );
  return [cabecalho.join(";"), ...linhas].join("\n");
}

/**
 * Cálculo antigo para conferir: feito antes da última conferência do
 * catálogo (a regra pode ter mudado depois dele). Sem a data salva
 * (cálculos antigos), usa a data de criação.
 */
export function calculoParaConferir(
  c: CalculoSalvo,
  catalogoConferidoEm: string
): boolean {
  const base = c.catalogoConferidoEm ?? diaLocalISO(c.criadoEm);
  return Boolean(base) && base < catalogoConferidoEm;
}

// ------------------------------------------------------- dashboard / começo

export interface ItemParaVoce {
  id: string;
  titulo: string;
  descricao: string;
  href: string;
  rotuloAcao: string;
}

export interface ContextoParaVoce {
  /** Lição em andamento neste aparelho (título), se houver. */
  licaoEmAndamento: string | null;
  /** Cálculos feitos antes da conferência atual do catálogo. */
  calculosParaConferir: number;
  /** Perfil profissional/clínica incompleto (nome/CRO/clínica faltando). */
  perfilIncompleto: boolean;
  temCalculos: boolean;
  temLicoesConcluidas: boolean;
}

/**
 * Faixa "Para você agora": nunca vazia — sem pendência, mostra novidade/
 * próximo passo útil em vez de fileira em branco.
 */
export function itensParaVoceAgora(ctx: ContextoParaVoce): ItemParaVoce[] {
  const itens: ItemParaVoce[] = [];
  if (ctx.licaoEmAndamento) {
    itens.push({
      id: "licao",
      titulo: "Continuar a lição",
      descricao: `Você parou em “${ctx.licaoEmAndamento}”. Retome de onde estava.`,
      href: "/aprender",
      rotuloAcao: "Continuar lição",
    });
  }
  if (ctx.calculosParaConferir > 0) {
    itens.push({
      id: "conferir",
      titulo: "Cálculo antigo para conferir",
      descricao:
        ctx.calculosParaConferir === 1
          ? "1 cálculo foi feito antes da última conferência do catálogo — a regra pode ter mudado. Repita com o peso de hoje antes de reusar."
          : `${ctx.calculosParaConferir} cálculos foram feitos antes da última conferência do catálogo — a regra pode ter mudado. Repita com o peso de hoje antes de reusar.`,
      href: "/historico",
      rotuloAcao: "Ver histórico",
    });
  }
  if (ctx.perfilIncompleto) {
    itens.push({
      id: "perfil",
      titulo: "Complete seu perfil e a clínica",
      descricao:
        "Nome, CRO e clínica aparecem no cabeçalho da receita. Preencha uma vez e reuse.",
      href: "/receitas",
      rotuloAcao: "Completar nas Receitas",
    });
  }
  if (!ctx.temCalculos) {
    itens.push({
      id: "primeiro-calculo",
      titulo: "Faça seu primeiro cálculo",
      descricao: "Fluxo guiado: paciente, segurança, produto, dose e resultado com limites.",
      href: "/calculadora",
      rotuloAcao: "Abrir calculadora",
    });
  }
  if (!ctx.temLicoesConcluidas && !ctx.licaoEmAndamento) {
    itens.push({
      id: "aprender",
      titulo: "Comece a trilha Aprender",
      descricao: "Explicações curtas e exercícios de dose e anestésico, com XP.",
      href: "/aprender",
      rotuloAcao: "Começar trilha",
    });
  }
  itens.push({
    id: "novidades",
    titulo: "Novidades desta versão",
    descricao:
      "Histórico com filtros e “Repetir cálculo” pedindo o peso de hoje, catálogo com selos de risco e busca por marca/sinônimo, e rascunho que sobrevive ao recarregar.",
    href: "/catalogo",
    rotuloAcao: "Ver catálogo",
  });
  return itens.slice(0, 4);
}

export interface PassoChecklist {
  id: string;
  titulo: string;
  feito: boolean;
  href: string;
}

/** Checklist de primeiros passos (usuário novo); some quando tudo feito. */
export function checklistPrimeirosPassos(ctx: {
  perfilCompleto: boolean;
  temCalculo: boolean;
  temLicao: boolean;
  visitouCatalogo: boolean;
}): PassoChecklist[] {
  return [
    {
      id: "perfil",
      titulo: "Preencher perfil profissional e clínica (cabeçalho da receita)",
      feito: ctx.perfilCompleto,
      href: "/receitas",
    },
    {
      id: "calculo",
      titulo: "Fazer o primeiro cálculo na Calculadora",
      feito: ctx.temCalculo,
      href: "/calculadora",
    },
    {
      id: "catalogo",
      titulo: "Conhecer o Catálogo e os selos de risco",
      feito: ctx.visitouCatalogo,
      href: "/catalogo",
    },
    {
      id: "licao",
      titulo: "Concluir a primeira lição do Aprender",
      feito: ctx.temLicao,
      href: "/aprender",
    },
  ];
}

// ------------------------------------------------------------------ rascunho

export const RASCUNHO_CALCULADORA_KEY = "odontofarma:rascunho-calculadora:v1";
export const RASCUNHO_RECEITA_KEY = "odontofarma:rascunho-receita:v1";
const RASCUNHO_VALIDADE_MS = 7 * 24 * 60 * 60 * 1000;

export interface Rascunho<T> {
  versao: 1;
  salvoEm: string;
  dados: T;
}

/** Valida um rascunho lido do aparelho: versão certa e no máximo 7 dias. */
export function validarRascunho<T>(bruto: unknown, agora: Date = new Date()): Rascunho<T> | null {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return null;
  const r = bruto as Partial<Rascunho<T>>;
  if (r.versao !== 1 || typeof r.salvoEm !== "string" || !r.dados || typeof r.dados !== "object") {
    return null;
  }
  const salvo = new Date(r.salvoEm).getTime();
  if (Number.isNaN(salvo) || agora.getTime() - salvo > RASCUNHO_VALIDADE_MS) return null;
  return r as Rascunho<T>;
}

export function salvarRascunho<T>(chave: string, dados: T) {
  if (typeof window === "undefined") return;
  try {
    const rascunho: Rascunho<T> = { versao: 1, salvoEm: new Date().toISOString(), dados };
    window.localStorage.setItem(chave, JSON.stringify(rascunho));
  } catch {
    // armazenamento indisponível: o fluxo continua sem rascunho
  }
}

export function lerRascunho<T>(chave: string): Rascunho<T> | null {
  if (typeof window === "undefined") return null;
  try {
    const bruto = window.localStorage.getItem(chave);
    if (!bruto) return null;
    const rascunho = validarRascunho<T>(JSON.parse(bruto));
    if (!rascunho) limparRascunho(chave);
    return rascunho;
  } catch {
    return null;
  }
}

export function limparRascunho(chave: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(chave);
  } catch {
    // nada a limpar
  }
}

// ------------------------------------------------------------------- aprender

/**
 * XP honesto ao refazer: só entra a diferença para o melhor resultado
 * anterior. Refazer igual ou pior ganha 0 — a tela diz isso, sem "+XP"
 * que não entrou.
 */
export function xpGanhoAoConcluir(xpNovo: number, xpAnterior: number | undefined): number {
  if (xpAnterior === undefined) return xpNovo;
  return Math.max(0, xpNovo - xpAnterior);
}

export function textoXpConclusao(xpNovo: number, xpAnterior: number | undefined): string {
  const ganho = xpGanhoAoConcluir(xpNovo, xpAnterior);
  if (xpAnterior === undefined) return `+${ganho} XP`;
  if (ganho === 0) {
    return `0 XP novo — seu melhor resultado (${xpAnterior} XP) já estava registrado. Refazer vale pela revisão.`;
  }
  return `+${ganho} XP (melhorou de ${xpAnterior} para ${xpNovo} XP)`;
}

// -------------------------------------------------------------------- perfil

/** Pacote de exportação "meus dados" (JSON baixável pelo usuário). */
export function montarExportacao(dados: Record<string, unknown>, agora: Date = new Date()) {
  return {
    aplicativo: "OdontoFarma",
    exportadoEm: agora.toISOString(),
    aviso:
      "Cópia dos seus dados no OdontoFarma. Contém dados de pacientes dos cálculos salvos — guarde em local seguro.",
    dados,
  };
}

/** Nome de arquivo da exportação com a data local. */
export function nomeArquivoExportacao(agora: Date = new Date()): string {
  return `odontofarma-meus-dados-${diaLocalISO(agora.toISOString())}.json`;
}
