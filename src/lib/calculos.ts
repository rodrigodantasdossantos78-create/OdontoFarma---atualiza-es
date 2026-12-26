import type { LimiteAnestesicoResultado, Medicamento, ResultadoCalculo } from "./types";

export interface ParametrosCalculo {
  medicamento: Medicamento;
  apresentacaoId: string;
  pesoKg: number;
  idadeMeses?: number;
  doseMgKg: number;
  dosesPorDia: number;
  duracaoDias: number;
}

/**
 * Formata número para exibição em pt-BR: vírgula decimal e sem zeros
 * desnecessários ("6,6", "36", "0,2", "15"). Só exibição — os valores
 * internos e os cálculos continuam números comuns.
 */
const fmtPtBr = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
});

export function fmtNumero(n: number): string {
  return Number.isFinite(n) ? fmtPtBr.format(n) : "—";
}

/**
 * Data da última pesagem é obrigatória na etapa Segurança da calculadora:
 * sem ela não avança para o cálculo. Retorna a mensagem de erro ou null
 * quando a data está informada e válida (não futura).
 */
export function validarDataPesagem(dataPesagem: string, hoje?: Date): string | null {
  if (!dataPesagem) return "Informe a data da última pesagem para continuar.";
  const data = new Date(`${dataPesagem}T00:00:00`);
  if (Number.isNaN(data.getTime())) return "Informe uma data de pesagem válida para continuar.";
  const fimDeHoje = new Date(hoje ?? Date.now());
  fimDeHoje.setHours(23, 59, 59, 999);
  if (data.getTime() > fimDeHoje.getTime()) {
    return "A data da última pesagem não pode ser uma data futura.";
  }
  return null;
}

/** Pesagem com mais de 90 dias: exige confirmação do peso atual. */
export function pesagemDesatualizada(dataPesagem: string, hoje?: Date): boolean {
  if (!dataPesagem) return false;
  const data = new Date(`${dataPesagem}T00:00:00`);
  if (Number.isNaN(data.getTime())) return false;
  return (hoje?.getTime() ?? Date.now()) - data.getTime() > 90 * 24 * 60 * 60 * 1000;
}

export function validarParametros(p: ParametrosCalculo): string[] {
  const erros: string[] = [];
  if (!p.medicamento) erros.push("Medicamento é obrigatório.");
  if (!p.apresentacaoId) erros.push("Apresentação é obrigatória.");
  if (!(p.pesoKg > 0)) erros.push("Peso deve ser maior que zero.");
  if (!(p.doseMgKg > 0)) erros.push("Dose (mg/kg) deve ser maior que zero.");
  if (!Number.isInteger(p.dosesPorDia) || p.dosesPorDia < 1) erros.push("Doses por dia deve ser inteiro ≥ 1.");
  if (!Number.isInteger(p.duracaoDias) || p.duracaoDias < 1) erros.push("Duração deve ser inteiro ≥ 1 dia.");
  const ap = p.medicamento?.apresentacoes.find((a) => a.id === p.apresentacaoId);
  if (!ap) erros.push("Apresentação inválida.");
  const { min, max } = p.medicamento?.doseMgKgPorDose ?? { min: 0, max: 0 };
  if (p.medicamento && (p.doseMgKg < min || p.doseMgKg > max)) {
    erros.push(`Dose mg/kg fora da faixa recomendada (${fmtNumero(min)}-${fmtNumero(max)}).`);
  }
  const { min: fmin, max: fmax } = p.medicamento?.frequenciaPorDia ?? { min: 0, max: 0 };
  if (p.medicamento && (p.dosesPorDia < fmin || p.dosesPorDia > fmax)) {
    erros.push(`Frequência fora da faixa recomendada (${fmtNumero(fmin)}-${fmtNumero(fmax)} doses/dia).`);
  }
  return erros;
}

export type LimiteAnestesico = LimiteAnestesicoResultado;

/**
 * Uso REAL da dose máxima do anestésico: mg dos tubetes inteiros que
 * serão aplicados (nº de tubetes × mg por tubete) sobre a dose máxima
 * do paciente. Não é a dose máxima teórica sobre ela mesma (que daria
 * sempre 100%): ex.: articaína, 2 tubetes × 72 mg = 144 mg de 210 mg
 * possíveis = ~69%.
 */
export function usoRealAnestesico(
  tubetes: number,
  mgPorTubete: number,
  mgMaximo: number
): { mgUso: number; percentual: number } {
  const mgUso = Math.max(0, tubetes) * Math.max(0, mgPorTubete);
  const percentual =
    mgMaximo > 0 ? Math.min(100, Math.round((mgUso / mgMaximo) * 100)) : 0;
  return { mgUso: round(mgUso), percentual };
}

/**
 * Limite de dose por procedimento para anestésicos locais.
 * Sempre arredonda a quantidade de tubetes para baixo.
 */
export function calcularLimiteAnestesico(
  med: Medicamento,
  pesoKg: number,
  apresentacaoId?: string
): LimiteAnestesico | null {
  const ap = apresentacaoId
    ? med.apresentacoes.find((a) => a.id === apresentacaoId)
    : med.apresentacoes[0];
  if (!ap || !(pesoKg > 0) || !(ap.concentracaoMgMl > 0)) return null;

  const porPeso = med.doseMgKgPorDose.max * pesoKg;
  const mgMaximo = med.doseMaxMgPorDia ? Math.min(porPeso, med.doseMaxMgPorDia) : porPeso;
  const mlMaximo = mgMaximo / ap.concentracaoMgMl;
  const mgPorTubete = ap.concentracaoMgMl * 1.8;

  let vasoconstrictor: LimiteAnestesico["vasoconstrictor"] = null;
  const v = med.vasoconstrictor;
  if (v && v.doseMaxMg && v.doseMaxMg > 0 && v.concentracaoMgMl > 0) {
    const porPesoV = v.doseMaxMgKg ? v.doseMaxMgKg * pesoKg : Number.POSITIVE_INFINITY;
    const mgMaxV = Math.min(porPesoV, v.doseMaxMg);
    const mgPorTubeteV = v.concentracaoMgMl * 1.8;
    vasoconstrictor = {
      nome: v.nome,
      mgMaximo: round(mgMaxV),
      mgPorTubete: round(mgPorTubeteV),
      tubetes: Math.floor(mgMaxV / mgPorTubeteV),
    };
  }

  const tubetesAnestesico = Math.floor(mlMaximo / 1.8);
  const tubetes = vasoconstrictor
    ? Math.min(tubetesAnestesico, vasoconstrictor.tubetes)
    : tubetesAnestesico;

  return {
    mgMaximo: round(mgMaximo),
    mlMaximo: round(mlMaximo),
    tubetes,
    tubetesSalAnestesico: tubetesAnestesico,
    mgPorTubete: round(mgPorTubete),
    vasoconstrictor,
  };
}

/**
 * Frase do limite do vasoconstritor (ex.: epinefrina) dizendo qual limite
 * manda: o do sal anestésico ou o do vasoconstritor. Null quando não há
 * vasoconstritor com limite calculável. Usada na prévia, no resultado
 * final e nos resumos copiados, sempre com o mesmo texto.
 */
export function descreverLimiteVasoconstrictor(
  limite: LimiteAnestesicoResultado | null | undefined
): string | null {
  const v = limite?.vasoconstrictor;
  if (!limite || !v) return null;
  const manda =
    v.tubetes > limite.tubetesSalAnestesico
      ? "o limite que manda é o do sal anestésico"
      : v.tubetes < limite.tubetesSalAnestesico
        ? "o limite que manda é o do vasoconstritor"
        : "os limites do sal anestésico e do vasoconstritor coincidem";
  return `${v.nome}: limite ${fmtNumero(v.mgMaximo)} mg (${v.tubetes} tubete(s)) — ${manda}.`;
}

export function calcularDose(p: ParametrosCalculo): ResultadoCalculo {
  const erros = validarParametros(p);
  if (erros.length) {
    throw new Error(erros.join(" "));
  }
  const ap = p.medicamento.apresentacoes.find((a) => a.id === p.apresentacaoId)!;
  const mgPorDose = round(p.doseMgKg * p.pesoKg);
  const mgPorDia = round(mgPorDose * p.dosesPorDia);
  const mlPorDose = round(mgPorDose / ap.concentracaoMgMl);
  const mlPorDia = round(mlPorDose * p.dosesPorDia);
  const mgTotal = round(mgPorDia * p.duracaoDias);
  const mlTotal = round(mlPorDia * p.duracaoDias);

  const alertas: string[] = [];
  // alertas clínicos por idade
  if (p.idadeMeses !== undefined) {
    if (p.idadeMeses < 3) {
      alertas.push("Paciente com menos de 3 meses: confirmar posologia específica com fonte oficial.");
    }
    if (p.idadeMeses > 216) {
      alertas.push("Paciente maior de 18 anos: posologia pediátrica pode não ser adequada.");
    }
  }
  // verificação de dose máxima por dose (mg/kg)
  if (p.doseMgKg > p.medicamento.doseMgKgPorDose.max) {
    alertas.push("Dose por administração acima do máximo recomendado (mg/kg).");
  }
  // verificação de dose máxima diária (mg/kg/dia)
  const mgKgPorDia = (mgPorDia / p.pesoKg);
  if (mgKgPorDia > p.medicamento.doseMaxMgKgPorDia && p.medicamento.doseMaxMgKgPorDia > 0) {
    alertas.push("Dose diária (mg/kg) acima da dose máxima recomendada.");
  }
  if (p.medicamento.doseMaxMgPorDia && mgPorDia > p.medicamento.doseMaxMgPorDia) {
    alertas.push("Dose diária (mg) acima da dose máxima absoluta recomendada.");
  }
  if (p.duracaoDias > 14) {
    alertas.push("Duração prolongada: reavaliar necessidade e fonte oficial.");
  }
  if (p.pesoKg > 100) {
    alertas.push("Peso acima de 100 kg: confirmar se a posologia pediátrica é adequada.");
  }
  const dentroDoLimite = alertas.length === 0;
  // Anestésico: guarda os limites (sal + vasoconstritor/epinefrina) junto
  // do resultado, para o resultado final, o resumo copiado e o histórico
  // mostrarem o mesmo que a prévia da etapa de cálculo.
  const limiteAnestesico =
    p.medicamento.categoria === "Anestésicos locais"
      ? (calcularLimiteAnestesico(p.medicamento, p.pesoKg, p.apresentacaoId) ?? undefined)
      : undefined;

  return {
    medicamentoId: p.medicamento.id,
    apresentacaoId: p.apresentacaoId,
    doseMgKg: p.doseMgKg,
    mgPorDose,
    mgPorDia,
    mlPorDose,
    mlPorDia,
    dosesPorDia: p.dosesPorDia,
    duracaoDias: p.duracaoDias,
    mgTotal,
    mlTotal,
    alertas,
    dentroDoLimite,
    ...(limiteAnestesico ? { limiteAnestesico } : {}),
  };
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function formatMl(n: number): string {
  return fmtNumero(n);
}

export function formatMg(n: number): string {
  return fmtNumero(n);
}