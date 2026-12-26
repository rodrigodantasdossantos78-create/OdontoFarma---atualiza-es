import type { Medicamento } from "./types";
import {
  avaliarAlergia,
  avaliarCondicoes,
  avaliarMedicamentosEmUso,
  contemTermoAfirmado,
  normalizarTexto,
} from "./seguranca";

/**
 * Perfil de segurança estruturado: chips tocáveis + texto livre
 * complementar. O mesmo perfil alimenta Calculadora e Receitas, e a
 * avaliação por produto já nasce classificada (bloqueio × alerta) —
 * nenhum fluxo depende de procurar palavra dentro da mensagem.
 */

export interface OpcaoChip {
  id: string;
  rotulo: string;
  /** Rótulo curto para badge ("Bloqueado: penicilina"). */
  curto: string;
  /** Texto canônico que entra nas regras clínicas. */
  termo: string;
  /** "Nenhuma/Nenhum": exclusivo dentro do grupo. */
  exclusiva?: boolean;
  /** "Outra (texto)": só vale com o texto livre preenchido. */
  pedeTexto?: boolean;
}

export const CHIPS_ALERGIAS: OpcaoChip[] = [
  { id: "penicilina", rotulo: "Penicilina / beta-lactâmico", curto: "penicilina", termo: "penicilina beta lactamico" },
  { id: "amoxicilina", rotulo: "Amoxicilina", curto: "amoxicilina", termo: "amoxicilina" },
  { id: "cefalosporina", rotulo: "Cefalosporina", curto: "cefalosporina", termo: "cefalosporina" },
  { id: "macrolideo", rotulo: "Macrolídeo", curto: "macrolídeo", termo: "macrolideo" },
  { id: "clindamicina", rotulo: "Clindamicina / lincomicina", curto: "clindamicina", termo: "clindamicina" },
  { id: "aine", rotulo: "AINE / aspirina (AAS)", curto: "AINE/aspirina", termo: "aine aspirina aas" },
  { id: "ibuprofeno", rotulo: "Ibuprofeno", curto: "ibuprofeno", termo: "ibuprofeno" },
  { id: "dipirona", rotulo: "Dipirona / metamizol", curto: "dipirona", termo: "dipirona metamizol" },
  { id: "paracetamol", rotulo: "Paracetamol", curto: "paracetamol", termo: "paracetamol acetaminofeno" },
  { id: "lidocaina", rotulo: "Lidocaína", curto: "lidocaína", termo: "lidocaina" },
  { id: "articaina", rotulo: "Articaína", curto: "articaína", termo: "articaina" },
  { id: "mepivacaina", rotulo: "Mepivacaína", curto: "mepivacaína", termo: "mepivacaina" },
  { id: "prilocaina", rotulo: "Prilocaína", curto: "prilocaína", termo: "prilocaina" },
  { id: "amida", rotulo: "Anestésico amida (classe)", curto: "anestésico amida", termo: "anestesico amida" },
  { id: "sulfito", rotulo: "Sulfito", curto: "sulfito", termo: "sulfito metabissulfito" },
  { id: "epinefrina", rotulo: "Epinefrina / adrenalina", curto: "epinefrina", termo: "epinefrina adrenalina" },
  { id: "clorexidina", rotulo: "Clorexidina", curto: "clorexidina", termo: "clorexidina" },
  { id: "nistatina", rotulo: "Nistatina", curto: "nistatina", termo: "nistatina" },
  { id: "fluoreto", rotulo: "Fluoreto", curto: "fluoreto", termo: "fluoreto" },
  { id: "corticoide", rotulo: "Corticoide", curto: "corticoide", termo: "corticoide" },
  { id: "nenhuma", rotulo: "Nenhuma conhecida", curto: "nenhuma", termo: "", exclusiva: true },
  { id: "outra", rotulo: "Outra (descrever no texto)", curto: "outra alergia", termo: "", pedeTexto: true },
];

export const CHIPS_CONDICOES: OpcaoChip[] = [
  { id: "cardiopatia", rotulo: "Cardiopatia", curto: "cardiopatia", termo: "cardiopatia" },
  { id: "hipertensao", rotulo: "Hipertensão não controlada", curto: "hipertensão não controlada", termo: "hipertensao nao controlada" },
  { id: "arritmia-qt", rotulo: "Arritmia / QT longo", curto: "arritmia/QT longo", termo: "arritmia qt longo" },
  { id: "hipertireoidismo", rotulo: "Hipertireoidismo", curto: "hipertireoidismo", termo: "hipertireoidismo" },
  { id: "asa", rotulo: "ASA III / IV", curto: "ASA III/IV", termo: "asa iii" },
  { id: "asma", rotulo: "Asma", curto: "asma", termo: "asma" },
  { id: "dengue", rotulo: "Dengue", curto: "dengue", termo: "dengue" },
  { id: "varicela", rotulo: "Varicela (catapora)", curto: "varicela", termo: "varicela" },
  { id: "diabetes", rotulo: "Diabetes", curto: "diabetes", termo: "diabetes" },
  { id: "gravidez", rotulo: "Gravidez", curto: "gravidez", termo: "gravidez gestante" },
  { id: "hepatica", rotulo: "Doença hepática", curto: "doença hepática", termo: "doenca hepatica" },
  { id: "renal", rotulo: "Doença renal", curto: "doença renal", termo: "doenca renal" },
  { id: "ulcera-gi", rotulo: "Úlcera / sangramento GI", curto: "úlcera/sangramento GI", termo: "ulcera sangramento gastrointestinal" },
  { id: "g6pd", rotulo: "Deficiência de G6PD", curto: "G6PD", termo: "g6pd" },
  { id: "anemia", rotulo: "Anemia", curto: "anemia", termo: "anemia" },
  { id: "mononucleose", rotulo: "Mononucleose", curto: "mononucleose", termo: "mononucleose" },
  { id: "colite", rotulo: "Colite / doença intestinal", curto: "colite", termo: "colite" },
  { id: "ictericia", rotulo: "Icterícia / colestase", curto: "icterícia", termo: "ictericia colestase" },
  { id: "porfiria", rotulo: "Porfiria", curto: "porfiria", termo: "porfiria" },
  { id: "nenhuma", rotulo: "Nenhuma", curto: "nenhuma", termo: "", exclusiva: true },
];

export const CHIPS_EM_USO: OpcaoChip[] = [
  { id: "paracetamol", rotulo: "Paracetamol", curto: "paracetamol em uso", termo: "paracetamol" },
  { id: "aine", rotulo: "AINE (ibuprofeno etc.)", curto: "AINE em uso", termo: "aine ibuprofeno" },
  { id: "dipirona", rotulo: "Dipirona", curto: "dipirona em uso", termo: "dipirona metamizol" },
  { id: "corticoide", rotulo: "Corticoide", curto: "corticoide em uso", termo: "corticoide" },
  { id: "antibiotico", rotulo: "Antibiótico", curto: "antibiótico em uso", termo: "antibiotico" },
  { id: "anticoagulante", rotulo: "Anticoagulante", curto: "anticoagulante", termo: "anticoagulante varfarina" },
  { id: "metotrexato", rotulo: "Metotrexato", curto: "metotrexato", termo: "metotrexato" },
  { id: "betabloqueador", rotulo: "Betabloqueador", curto: "betabloqueador", termo: "betabloqueador" },
  { id: "triciclico", rotulo: "Antidepressivo tricíclico", curto: "tricíclico", termo: "antidepressivo triciclico" },
  { id: "nenhum", rotulo: "Nenhum", curto: "nenhum", termo: "", exclusiva: true },
];

export interface GrupoSeguranca {
  chips: string[];
  texto: string;
}

export interface PerfilSeguranca {
  alergias: GrupoSeguranca;
  condicoes: GrupoSeguranca;
  emUso: GrupoSeguranca;
}

export const PERFIL_SEGURANCA_VAZIO: PerfilSeguranca = {
  alergias: { chips: [], texto: "" },
  condicoes: { chips: [], texto: "" },
  emUso: { chips: [], texto: "" },
};

/** Alterna um chip respeitando a exclusividade de "Nenhuma/Nenhum". */
export function alternarChip(opcoes: OpcaoChip[], selecionados: string[], id: string): string[] {
  const opcao = opcoes.find((o) => o.id === id);
  if (!opcao) return selecionados;
  if (selecionados.includes(id)) return selecionados.filter((s) => s !== id);
  if (opcao.exclusiva) return [id];
  const exclusivas = new Set(opcoes.filter((o) => o.exclusiva).map((o) => o.id));
  return [...selecionados.filter((s) => !exclusivas.has(s)), id];
}

/**
 * Grupo respondido = algum chip (inclusive "Nenhuma") ou texto livre.
 * Campo vazio NÃO é "nenhuma": quem não respondeu precisa ser perguntado.
 * "Outra" sem texto também não conta como respondido.
 */
export function grupoRespondido(opcoes: OpcaoChip[], grupo: GrupoSeguranca): boolean {
  if (grupo.texto.trim()) return true;
  return grupo.chips.some((id) => {
    const o = opcoes.find((x) => x.id === id);
    return o && !o.pedeTexto;
  });
}

export function perfilCompleto(perfil: PerfilSeguranca): boolean {
  return (
    grupoRespondido(CHIPS_ALERGIAS, perfil.alergias) &&
    grupoRespondido(CHIPS_CONDICOES, perfil.condicoes) &&
    grupoRespondido(CHIPS_EM_USO, perfil.emUso)
  );
}

/** Perguntas que faltam responder, para avisar/perguntar na Segurança. */
export function perguntasPendentes(perfil: PerfilSeguranca): string[] {
  const pendentes: string[] = [];
  if (!grupoRespondido(CHIPS_ALERGIAS, perfil.alergias))
    pendentes.push("Alergias: toque em uma opção (ou “Nenhuma conhecida”) ou descreva no texto — campo vazio não significa “nenhuma”.");
  if (!grupoRespondido(CHIPS_CONDICOES, perfil.condicoes))
    pendentes.push("Condições clínicas: toque em uma opção (ou “Nenhuma”) ou descreva no texto — campo vazio não significa “nenhuma”.");
  if (!grupoRespondido(CHIPS_EM_USO, perfil.emUso))
    pendentes.push("Medicamentos em uso: toque em uma opção (ou “Nenhum”) ou descreva no texto — campo vazio não significa “nenhum”.");
  return pendentes;
}

function termosDosChips(opcoes: OpcaoChip[], grupo: GrupoSeguranca): string {
  const termos = grupo.chips
    .map((id) => opcoes.find((o) => o.id === id)?.termo ?? "")
    .filter(Boolean);
  return [...termos, grupo.texto.trim()].filter(Boolean).join("; ");
}

/** Texto consolidado de cada grupo (chips + texto livre), p/ regras legadas. */
export function textoAlergias(perfil: PerfilSeguranca): string {
  return termosDosChips(CHIPS_ALERGIAS, perfil.alergias);
}
export function textoCondicoes(perfil: PerfilSeguranca): string {
  return termosDosChips(CHIPS_CONDICOES, perfil.condicoes);
}
export function textoEmUso(perfil: PerfilSeguranca): string {
  return termosDosChips(CHIPS_EM_USO, perfil.emUso);
}

/** Resumo legível ("Penicilina; texto livre") para telas e orientação. */
export function resumoGrupo(opcoes: OpcaoChip[], grupo: GrupoSeguranca): string {
  const rotulos = grupo.chips
    .map((id) => opcoes.find((o) => o.id === id)?.rotulo ?? "")
    .filter(Boolean);
  return [...rotulos, grupo.texto.trim()].filter(Boolean).join("; ");
}

/** "Nenhuma" marcada mas texto livre afirma algo conhecido: conflito. */
export function conflitoNenhuma(opcoes: OpcaoChip[], grupo: GrupoSeguranca): boolean {
  const temExclusiva = grupo.chips.some((id) => opcoes.find((o) => o.id === id)?.exclusiva);
  if (!temExclusiva || !grupo.texto.trim()) return false;
  return opcoes.some(
    (o) => o.termo && o.termo.split(" ").some((t) => t.length > 3 && contemTermoAfirmado(grupo.texto, t))
  );
}

export interface ProblemaSeguranca {
  nivel: "bloqueio" | "alerta";
  /** Rótulo curto do gatilho, para badge: "penicilina", "asma"… */
  rotulo: string;
  mensagem: string;
  origem: "alergia" | "condicao" | "em-uso" | "idade" | "peso";
}

export interface AvaliacaoProduto {
  bloqueios: ProblemaSeguranca[];
  alertas: ProblemaSeguranca[];
  /** Texto do badge do cartão, ou null quando nada a sinalizar. */
  badge: { nivel: "bloqueio" | "alerta"; texto: string } | null;
}

/** Termos conhecidos p/ rotular o gatilho vindo do texto livre. */
const ROTULOS_TEXTO_LIVRE: [string, string][] = [
  ["penicilina", "penicilina"], ["benzetacil", "penicilina"], ["amoxicilina", "amoxicilina"],
  ["cefalosporina", "cefalosporina"], ["cefalexina", "cefalosporina"],
  ["macrolideo", "macrolídeo"], ["azitromicina", "azitromicina"], ["clindamicina", "clindamicina"],
  ["lincomicina", "lincomicina"], ["aspirina", "AINE/aspirina"], ["aas", "AINE/aspirina"],
  ["aine", "AINE/aspirina"], ["ibuprofeno", "ibuprofeno"], ["diclofenaco", "AINE/aspirina"],
  ["dipirona", "dipirona"], ["metamizol", "dipirona"], ["novalgina", "dipirona"],
  ["paracetamol", "paracetamol"], ["tylenol", "paracetamol"],
  ["lidocaina", "lidocaína"], ["xylocaina", "lidocaína"], ["articaina", "articaína"],
  ["mepivacaina", "mepivacaína"], ["prilocaina", "prilocaína"], ["amida", "anestésico amida"],
  ["sulfito", "sulfito"], ["metabissulfito", "sulfito"], ["epinefrina", "epinefrina"],
  ["adrenalina", "epinefrina"], ["clorexidina", "clorexidina"], ["nistatina", "nistatina"],
  ["fluoreto", "fluoreto"], ["corticoide", "corticoide"],
  ["cardiopatia", "cardiopatia"], ["cardiopata", "cardiopatia"],
  ["hipertensao nao controlada", "hipertensão não controlada"],
  ["arritmia", "arritmia/QT longo"], ["qt longo", "arritmia/QT longo"],
  ["hipertireoidismo", "hipertireoidismo"], ["asa iii", "ASA III/IV"], ["asa iv", "ASA III/IV"],
  ["asma", "asma"], ["dengue", "dengue"], ["varicela", "varicela"], ["diabetes", "diabetes"],
  ["gravidez", "gravidez"], ["gestante", "gravidez"], ["doenca hepatica", "doença hepática"],
  ["doenca renal", "doença renal"], ["ulcera", "úlcera/sangramento GI"], ["g6pd", "G6PD"],
  ["anemia", "anemia"], ["mononucleose", "mononucleose"], ["colite", "colite"],
  ["ictericia", "icterícia"], ["porfiria", "porfiria"],
  ["anticoagulante", "anticoagulante"], ["varfarina", "anticoagulante"],
  ["metotrexato", "metotrexato"], ["betabloqueador", "betabloqueador"],
  ["triciclico", "tricíclico"], ["antibiotico", "antibiótico em uso"],
];

function rotuloDoTextoLivre(texto: string, padrao: string): string {
  for (const [termo, rotulo] of ROTULOS_TEXTO_LIVRE) {
    if (contemTermoAfirmado(texto, termo)) return rotulo;
  }
  return padrao;
}

function fmtIdade(meses: number): string {
  return meses >= 12 ? `${meses / 12} anos` : `${meses} meses`;
}

/**
 * Avaliação pré-calculada de um produto contra o perfil: alergias,
 * condições, medicamentos em uso, idade mínima/de alerta e peso mínimo.
 * Cada chip é avaliado separadamente para o badge dizer o gatilho.
 */
export function avaliarProduto(
  med: Medicamento,
  perfil: PerfilSeguranca,
  idadeMeses?: number,
  pesoKg?: number
): AvaliacaoProduto {
  const bloqueios: ProblemaSeguranca[] = [];
  const alertas: ProblemaSeguranca[] = [];
  const vistos = new Set<string>();
  const adicionar = (
    nivel: "bloqueio" | "alerta",
    rotulo: string,
    mensagem: string,
    origem: ProblemaSeguranca["origem"]
  ) => {
    const chave = `${nivel}|${mensagem}`;
    if (vistos.has(chave)) return;
    vistos.add(chave);
    (nivel === "bloqueio" ? bloqueios : alertas).push({ nivel, rotulo, mensagem, origem });
  };

  const avaliarGrupo = (
    opcoes: OpcaoChip[],
    grupo: GrupoSeguranca,
    origem: ProblemaSeguranca["origem"],
    avaliar: (texto: string) => { bloqueios: string[]; alertas: string[] },
    rotuloPadraoTexto: string
  ) => {
    for (const id of grupo.chips) {
      const opcao = opcoes.find((o) => o.id === id);
      if (!opcao?.termo) continue;
      const r = avaliar(opcao.termo);
      r.bloqueios.forEach((m) => adicionar("bloqueio", opcao.curto, m, origem));
      r.alertas.forEach((m) => adicionar("alerta", opcao.curto, m, origem));
    }
    if (grupo.texto.trim()) {
      const r = avaliar(grupo.texto);
      const rotulo = rotuloDoTextoLivre(grupo.texto, rotuloPadraoTexto);
      r.bloqueios.forEach((m) => adicionar("bloqueio", rotulo, m, origem));
      r.alertas.forEach((m) => adicionar("alerta", rotulo, m, origem));
    }
  };

  avaliarGrupo(CHIPS_ALERGIAS, perfil.alergias, "alergia", (t) => avaliarAlergia(med, t), "alergia registrada");
  avaliarGrupo(CHIPS_CONDICOES, perfil.condicoes, "condicao", (t) => avaliarCondicoes(med, t), "condição registrada");
  avaliarGrupo(
    CHIPS_EM_USO,
    perfil.emUso,
    "em-uso",
    (t) => ({ bloqueios: [], alertas: avaliarMedicamentosEmUso(med, t) }),
    "medicamento em uso"
  );

  if (idadeMeses !== undefined && Number.isFinite(idadeMeses)) {
    if (med.idadeMinimaMeses !== undefined && idadeMeses < med.idadeMinimaMeses) {
      adicionar(
        "bloqueio",
        `idade < ${fmtIdade(med.idadeMinimaMeses)}`,
        `${med.nome}: não usar abaixo de ${fmtIdade(med.idadeMinimaMeses)} (bula).`,
        "idade"
      );
    } else if (med.idadeAlertaMeses !== undefined && idadeMeses < med.idadeAlertaMeses) {
      adicionar(
        "alerta",
        `idade < ${fmtIdade(med.idadeAlertaMeses)}`,
        `${med.nome}: abaixo de ${fmtIdade(med.idadeAlertaMeses)} a bula pede cautela/confirmação — revisão clínica obrigatória.`,
        "idade"
      );
    }
  }
  if (pesoKg !== undefined && pesoKg > 0 && med.pesoMinimoKg !== undefined && pesoKg < med.pesoMinimoKg) {
    adicionar(
      "bloqueio",
      `peso < ${med.pesoMinimoKg} kg`,
      `${med.nome}: contraindicado abaixo de ${med.pesoMinimoKg} kg (bula).`,
      "peso"
    );
  }

  const badge = bloqueios.length
    ? {
        nivel: "bloqueio" as const,
        texto: `Bloqueado: ${bloqueios[0].rotulo}${bloqueios.length > 1 ? ` +${bloqueios.length - 1}` : ""}`,
      }
    : alertas.length
      ? {
          nivel: "alerta" as const,
          texto: `Revisar: ${alertas[0].rotulo}${alertas.length > 1 ? ` +${alertas.length - 1}` : ""}`,
        }
      : null;

  return { bloqueios, alertas, badge };
}

/** Assinatura do perfil: mudou qualquer chip/texto, a confirmação cai. */
export function assinaturaPerfil(perfil: PerfilSeguranca): string {
  const grupo = (g: GrupoSeguranca) => `${[...g.chips].sort().join(",")}|${normalizarTexto(g.texto)}`;
  return [grupo(perfil.alergias), grupo(perfil.condicoes), grupo(perfil.emUso)].join("§");
}
