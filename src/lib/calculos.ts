import type { LimiteAnestesicoResultado, Medicamento, ResultadoCalculo } from "./types";

export interface ParametrosCalculo {
  medicamento: Medicamento;
  apresentacaoId: string;
  pesoKg: number;
  idadeMeses?: number;
  doseMgKg: number;
  dosesPorDia: number;
  duracaoDias: number;
  /** Profilaxia de endocardite (amoxicilina dose única 50 mg/kg, máx. 2 g). */
  profilaxiaEndocardite?: boolean;
  /** Cardiopata/ASA III-IV/hipertireoidismo: teto de epinefrina 0,04 mg. */
  riscoCardiovascular?: boolean;
  /** Data da última pesagem (aaaa-mm-dd): antiga gera alerta no resultado. */
  dataPesagem?: string;
  /** Alertas já confirmados na revisão clínica, para o selo do resultado. */
  alertasAdicionais?: string[];
}

const fmtPtBr = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3,
});

export function fmtNumero(n: number): string {
  return Number.isFinite(n) ? fmtPtBr.format(n) : "—";
}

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

export function pesagemDesatualizada(dataPesagem: string, hoje?: Date): boolean {
  if (!dataPesagem) return false;
  const data = new Date(`${dataPesagem}T00:00:00`);
  if (Number.isNaN(data.getTime())) return false;
  return (hoje?.getTime() ?? Date.now()) - data.getTime() > 90 * 24 * 60 * 60 * 1000;
}

/** Teto diário de dipirona por faixa de peso (bula, gotas 500 mg/mL). */
export function tetoDipironaMgDia(pesoKg: number): number {
  if (pesoKg <= 8) return 500;
  if (pesoKg <= 15) return 1000;
  if (pesoKg <= 23) return 1500;
  if (pesoKg <= 30) return 2000;
  if (pesoKg <= 45) return 3000;
  if (pesoKg <= 53) return 3500;
  return 4000;
}

export function validarParametros(p: ParametrosCalculo): string[] {
  const erros: string[] = [];
  const med = p.medicamento;
  if (!med) erros.push("Medicamento é obrigatório.");
  if (!p.apresentacaoId) erros.push("Apresentação é obrigatória.");
  if (!(p.pesoKg > 0)) erros.push("Peso deve ser maior que zero.");
  if (p.idadeMeses === undefined || !(p.idadeMeses >= 0)) {
    erros.push("Idade é obrigatória para conferir idade mínima e tetos por idade.");
  }
  if (!Number.isInteger(p.dosesPorDia) || p.dosesPorDia < 1) erros.push("Doses por dia deve ser inteiro ≥ 1.");
  if (!Number.isInteger(p.duracaoDias) || p.duracaoDias < 1) erros.push("Duração deve ser inteiro ≥ 1 dia.");
  const ap = med?.apresentacoes.find((a) => a.id === p.apresentacaoId);
  if (med && !ap) erros.push("Apresentação inválida.");
  if (!med) return erros;

  if (med.topico) {
    erros.push(`${med.nome} é de uso tópico: não há cálculo mg/kg. Siga a orientação tópica.`);
    return erros;
  }
  // Idade/peso mínimos de bula
  if (med.idadeMinimaMeses !== undefined && p.idadeMeses !== undefined && p.idadeMeses < med.idadeMinimaMeses) {
    const anos = med.idadeMinimaMeses >= 12 ? `${fmtNumero(med.idadeMinimaMeses / 12)} anos` : `${med.idadeMinimaMeses} meses`;
    erros.push(`${med.nome}: não usar abaixo de ${anos} (bula). Cálculo bloqueado.`);
  }
  if (med.pesoMinimoKg !== undefined && p.pesoKg > 0 && p.pesoKg < med.pesoMinimoKg) {
    erros.push(`${med.nome}: contraindicado abaixo de ${fmtNumero(med.pesoMinimoKg)} kg (bula). Cálculo bloqueado.`);
  }
  if (ap?.forma === "comprimido" && med.id === "paracetamol" && p.idadeMeses !== undefined && p.idadeMeses < 144) {
    erros.push("Paracetamol comprimido é contraindicado abaixo de 12 anos (bula). Use apresentação líquida.");
  }
  if (med.duracaoMaximaDias !== undefined && p.duracaoDias > med.duracaoMaximaDias) {
    erros.push(`${med.nome}: calculadora restringe a ${med.duracaoMaximaDias} dia(s). Esquema mais longo exige indicação específica fora deste fluxo.`);
  }

  if (p.profilaxiaEndocardite) {
    if (med.id !== "amoxicilina") erros.push("Profilaxia de endocardite neste fluxo é só com amoxicilina.");
    if (p.doseMgKg !== 50) erros.push("Profilaxia de endocardite (AHA): dose única de 50 mg/kg.");
    if (p.dosesPorDia !== 1 || p.duracaoDias !== 1) erros.push("Profilaxia de endocardite é dose única, 30–60 min antes do procedimento.");
    return erros;
  }

  if (!(p.doseMgKg > 0)) erros.push("Dose (mg/kg) deve ser maior que zero.");

  // Azitromicina: esquema travado
  if (med.regime === "azitromicina") {
    if (p.doseMgKg !== 10) erros.push("Azitromicina: esquema é 10 mg/kg no 1º dia + 5 mg/kg nos dias 2–5. Não calcule 10 mg/kg por vários dias.");
    if (p.dosesPorDia !== 1) erros.push("Azitromicina: 1 dose por dia.");
    if (p.duracaoDias !== 5) erros.push("Azitromicina: esquema de 5 dias (10 mg/kg + 5 mg/kg × 4).");
    return erros;
  }

  const faixa = ap?.doseMgKgPorDose ?? med.doseMgKgPorDose;
  if (p.doseMgKg < faixa.min || p.doseMgKg > faixa.max) {
    erros.push(`Dose mg/kg fora da faixa recomendada (${fmtNumero(faixa.min)}-${fmtNumero(faixa.max)}).`);
  }
  if (ap?.frequenciaFixa !== undefined && p.dosesPorDia !== ap.frequenciaFixa) {
    erros.push(
      `Apresentação ${ap.observacao ?? ap.nome} é a cada ${24 / ap.frequenciaFixa} h (${ap.frequenciaFixa} doses/dia). Trocar o intervalo estoura o clavulanato.`
    );
  }
  const { min: fmin, max: fmax } = med.frequenciaPorDia;
  if (p.dosesPorDia < fmin || p.dosesPorDia > fmax) {
    erros.push(`Frequência fora da faixa recomendada (${fmtNumero(fmin)}-${fmtNumero(fmax)} doses/dia).`);
  }
  // Tetos diários e por dose
  const mgKgDia = p.doseMgKg * p.dosesPorDia;
  if (med.doseMaxMgKgPorDia > 0 && mgKgDia > med.doseMaxMgKgPorDia + 1e-9) {
    erros.push(`Dose diária acima do máximo permitido (${fmtNumero(med.doseMaxMgKgPorDia)} mg/kg/dia).`);
  }
  if (med.doseMinMgKgPorDia !== undefined && mgKgDia < med.doseMinMgKgPorDia - 0.2) {
    erros.push(
      `Dose diária abaixo da faixa para infecção odontogênica (${fmtNumero(med.doseMinMgKgPorDia)}-${fmtNumero(med.doseMaxMgKgPorDia)} mg/kg/dia): risco de subdose.`
    );
  }
  const mgDose = p.doseMgKg * p.pesoKg;
  if (med.doseMaxMgPorDose !== undefined && mgDose > med.doseMaxMgPorDose + 1e-9) {
    erros.push(`Dose por administração acima do teto para a idade (${fmtNumero(med.doseMaxMgPorDose)} mg/dose).`);
  }
  const mgDia = mgDose * p.dosesPorDia;
  const tetoAbsoluto = med.id === "dipirona" ? tetoDipironaMgDia(p.pesoKg) : med.doseMaxMgPorDia;
  if (tetoAbsoluto !== undefined && mgDia > tetoAbsoluto + 1e-9 && med.categoria !== "Anestésicos locais") {
    erros.push(`Dose diária acima do teto absoluto (${fmtNumero(tetoAbsoluto)} mg/dia${med.id === "dipirona" ? " para esta faixa de peso, conforme bula" : ""}).`);
  }
  // Clavulanato
  if (ap?.clavulanatoMgMl && ap.tetoClavulanatoMgKgDia && p.pesoKg > 0) {
    const mlDose = mgDose / ap.concentracaoMgMl;
    const clavKgDia = (mlDose * ap.clavulanatoMgMl * p.dosesPorDia) / p.pesoKg;
    if (clavKgDia > ap.tetoClavulanatoMgKgDia + 1e-9) {
      erros.push(`Clavulanato acima do teto da apresentação (${fmtNumero(ap.tetoClavulanatoMgKgDia)} mg/kg/dia).`);
    }
  }
  return erros;
}

export type LimiteAnestesico = LimiteAnestesicoResultado;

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

export interface OpcoesLimiteAnestesico {
  riscoCardiovascular?: boolean;
}

/**
 * Limite por procedimento. Epinefrina: 0,2 mg saudável, 0,04 mg em
 * cardiopata/ASA III-IV/hipertireoidismo — teto absoluto por
 * procedimento, nunca mg/kg. Tubetes inteiros arredondam para baixo;
 * limite menor que 1 tubete vira volume parcial utilizável.
 */
export function calcularLimiteAnestesico(
  med: Medicamento,
  pesoKg: number,
  apresentacaoId?: string,
  opcoes?: OpcoesLimiteAnestesico
): LimiteAnestesico | null {
  const ap = apresentacaoId
    ? med.apresentacoes.find((a) => a.id === apresentacaoId)
    : med.apresentacoes[0];
  if (!ap || !(pesoKg > 0) || !(ap.concentracaoMgMl > 0)) return null;

  const porPeso = med.doseMgKgPorDose.max * pesoKg;
  const mgMaximo = med.doseMaxMgPorDia ? Math.min(porPeso, med.doseMaxMgPorDia) : porPeso;
  const mlMaximo = mgMaximo / ap.concentracaoMgMl;
  const mgPorTubete = ap.concentracaoMgMl * 1.8;
  const tubetesSal = Math.floor(mlMaximo / 1.8);

  let vasoconstrictor: LimiteAnestesico["vasoconstrictor"] = null;
  const v = med.vasoconstrictor;
  if (v && v.concentracaoMgMl > 0) {
    const risco = !!opcoes?.riscoCardiovascular;
    const teto = risco && v.doseMaxMgRisco !== undefined ? v.doseMaxMgRisco : v.doseMaxMg;
    const porTubete = v.concentracaoMgMl * 1.8;
    vasoconstrictor = {
      nome: v.nome,
      mgMaximo: teto !== undefined ? round(teto) : null,
      mgPorTubete: round(porTubete),
      tubetes: teto !== undefined ? Math.floor(teto / porTubete) : null,
      unidade: v.unidade ?? "mg",
      riscoCardiovascular: risco && v.doseMaxMgRisco !== undefined,
    };
  }

  const tubetes =
    vasoconstrictor?.tubetes !== null && vasoconstrictor?.tubetes !== undefined
      ? Math.min(tubetesSal, vasoconstrictor.tubetes)
      : tubetesSal;

  return {
    mgMaximo: round(mgMaximo),
    mlMaximo: round(mlMaximo),
    tubetes,
    tubetesSalAnestesico: tubetesSal,
    mgPorTubete: round(mgPorTubete),
    tubeteParcial: tubetesSal === 0,
    vasoconstrictor,
  };
}

export function descreverLimiteVasoconstrictor(
  limite: LimiteAnestesicoResultado | null | undefined
): string | null {
  const v = limite?.vasoconstrictor;
  if (!limite || !v) return null;
  if (v.mgMaximo === null || v.tubetes === null) {
    return `${v.nome}: ${fmtNumero(v.mgPorTubete)} ${v.unidade} por tubete; sem teto calculado para paciente saudável — quem manda é o limite do sal anestésico. Em ASA III–IV/insuficiência cardiovascular, máx. 0,27 UI (5 tubetes).`;
  }
  const manda =
    v.tubetes > limite.tubetesSalAnestesico
      ? "o limite que manda é o do sal anestésico"
      : v.tubetes < limite.tubetesSalAnestesico
        ? "o limite que manda é o do vasoconstritor"
        : "os limites do sal anestésico e do vasoconstritor coincidem";
  const risco = v.riscoCardiovascular
    ? " (teto reduzido por cardiopatia/ASA III–IV/hipertireoidismo)"
    : "";
  return `${v.nome}: limite ${fmtNumero(v.mgMaximo)} ${v.unidade} por procedimento${risco} — equivale a ${v.tubetes} tubete(s) só pelo vasoconstritor, mas o total permitido é o menor limite: ${manda}.`;
}

/** Volume prático para seringa dosadora: 0,1 mL abaixo de 5 mL; 0,5 mL acima. */
export function volumePraticoMl(ml: number): number {
  if (!(ml > 0)) return 0;
  const passo = ml < 5 ? 0.1 : 0.5;
  return round(Math.round(ml / passo) * passo);
}

export interface UsoDoTetoDiario {
  mgPorDia: number;
  /** Menor teto diário aplicável (mg/kg/dia, absoluto, faixa de peso…). */
  tetoMgPorDia: number;
  /** Percentual do teto (pode passar de 100 enquanto digita). */
  percentual: number;
  /** Acima de 90% do teto: avisar antes de calcular. */
  pertoDoTeto: boolean;
  acimaDoTeto: boolean;
}

/**
 * Quanto da dose diária está usando do teto — ao vivo, enquanto digita.
 * Considera todos os tetos: mg/kg/dia, absoluto mg/dia, faixa de peso da
 * dipirona e teto por administração × doses/dia. Null sem dados completos
 * ou para anestésico/tópico (teto é por procedimento, não diário).
 */
export function usoDoTetoDiario(p: {
  medicamento: Medicamento;
  pesoKg: number;
  doseMgKg: number;
  dosesPorDia: number;
}): UsoDoTetoDiario | null {
  const med = p.medicamento;
  if (!med || med.topico || med.categoria === "Anestésicos locais") return null;
  if (!(p.pesoKg > 0) || !(p.doseMgKg > 0) || !(p.dosesPorDia >= 1)) return null;
  const mgPorDia = p.doseMgKg * p.pesoKg * p.dosesPorDia;
  const tetos: number[] = [];
  if (med.doseMaxMgKgPorDia > 0) tetos.push(med.doseMaxMgKgPorDia * p.pesoKg);
  if (med.id === "dipirona") tetos.push(tetoDipironaMgDia(p.pesoKg));
  else if (med.doseMaxMgPorDia !== undefined) tetos.push(med.doseMaxMgPorDia);
  if (med.doseMaxMgPorDose !== undefined) tetos.push(med.doseMaxMgPorDose * p.dosesPorDia);
  if (tetos.length === 0) return null;
  const tetoMgPorDia = Math.min(...tetos);
  const percentual = (mgPorDia / tetoMgPorDia) * 100;
  return {
    mgPorDia: round(mgPorDia),
    tetoMgPorDia: round(tetoMgPorDia),
    percentual: Math.round(percentual),
    pertoDoTeto: percentual > 90,
    acimaDoTeto: percentual > 100 + 1e-9,
  };
}

export function calcularDose(p: ParametrosCalculo): ResultadoCalculo {
  const erros = validarParametros(p);
  if (erros.length) throw new Error(erros.join(" "));
  const med = p.medicamento;
  const ap = med.apresentacoes.find((a) => a.id === p.apresentacaoId)!;
  const alertas: string[] = [];

  if (p.idadeMeses !== undefined) {
    if (med.idadeAlertaMeses !== undefined && p.idadeMeses < med.idadeAlertaMeses) {
      alertas.push(
        `${med.nome}: abaixo de ${med.idadeAlertaMeses >= 12 ? `${fmtNumero(med.idadeAlertaMeses / 12)} anos` : `${med.idadeAlertaMeses} meses`} a bula pede cautela/confirmação — revisão clínica obrigatória.`
      );
    }
    if (p.idadeMeses > 216) alertas.push("Paciente maior de 18 anos: posologia pediátrica pode não ser adequada.");
  }
  if (p.pesoKg > 100) alertas.push("Peso acima de 100 kg: confirmar se a posologia pediátrica é adequada.");
  if (p.dataPesagem && pesagemDesatualizada(p.dataPesagem)) {
    alertas.push(
      "Pesagem com mais de 90 dias (confirmada na etapa de Segurança): a dose depende do peso atual — pese a criança de novo assim que possível."
    );
  }
  for (const alerta of p.alertasAdicionais ?? []) {
    if (alerta && !alertas.includes(alerta)) alertas.push(alerta);
  }
  if (
    med.categoria === "Antibióticos" &&
    !p.profilaxiaEndocardite &&
    med.regime !== "azitromicina" &&
    p.duracaoDias > 7
  ) {
    alertas.push(
      `Antibiótico por ${p.duracaoDias} dias (mais de 7): reavaliar a criança em 48–72 h e o controle da fonte da infecção antes de prolongar — duração longa sem reavaliação não substitui drenagem/tratamento do dente.`
    );
  }

  let mgPorDose: number;
  let mgPorDia: number;
  let mgTotal: number;
  let esquema: ResultadoCalculo["esquema"];

  if (p.profilaxiaEndocardite) {
    mgPorDose = Math.min(round(50 * p.pesoKg), 2000);
    mgPorDia = mgPorDose;
    mgTotal = mgPorDose;
    esquema = [{ rotulo: "Dose única 30–60 min antes do procedimento", mg: mgPorDose, ml: round(mgPorDose / ap.concentracaoMgMl) }];
    alertas.push("Profilaxia de endocardite só para pacientes de alto risco (AHA): confirmar indicação cardiológica. Clindamicina não é mais recomendada para profilaxia.");
  } else if (med.regime === "azitromicina") {
    const dia1 = Math.min(round(10 * p.pesoKg), 500);
    const diasSeguintes = Math.min(round(5 * p.pesoKg), 500);
    mgPorDose = dia1;
    mgPorDia = dia1;
    mgTotal = round(dia1 + diasSeguintes * 4);
    esquema = [
      { rotulo: "Dia 1", mg: dia1, ml: round(dia1 / ap.concentracaoMgMl) },
      { rotulo: "Dias 2 a 5 (cada dia)", mg: diasSeguintes, ml: round(diasSeguintes / ap.concentracaoMgMl) },
    ];
  } else {
    mgPorDose = round(p.doseMgKg * p.pesoKg);
    mgPorDia = round(mgPorDose * p.dosesPorDia);
    mgTotal = round(mgPorDia * p.duracaoDias);
  }

  const ehComprimido = ap.forma === "comprimido";
  const mlPorDose = ehComprimido ? 0 : round(mgPorDose / ap.concentracaoMgMl);
  const mlTotal = ehComprimido
    ? 0
    : esquema
      ? round(esquema.reduce((s, e) => s + e.ml * (e.rotulo.startsWith("Dias") ? 4 : 1), 0))
      : round(mlPorDose * p.dosesPorDia * p.duracaoDias);
  const mlPorDia = ehComprimido ? 0 : round(mlPorDose * p.dosesPorDia);

  const limiteAnestesico =
    med.categoria === "Anestésicos locais"
      ? (calcularLimiteAnestesico(med, p.pesoKg, p.apresentacaoId, {
          riscoCardiovascular: p.riscoCardiovascular,
        }) ?? undefined)
      : undefined;
  if (limiteAnestesico?.tubeteParcial) {
    alertas.push(
      `Limite menor que 1 tubete: volume máximo utilizável de ${fmtNumero(limiteAnestesico.mlMaximo)} mL (${fmtNumero(limiteAnestesico.mgMaximo)} mg) — não aplicar tubete inteiro.`
    );
  }
  if (med.categoria === "Anestésicos locais") {
    alertas.push("Se usar outro anestésico no mesmo procedimento, a toxicidade dos sais se soma: some as frações dos limites antes de aplicar mais.");
  }

  // Volume alto, arredondamento prático, gotas e fração de comprimido:
  // o que a pessoa realmente mede pode diferir da conta exata — avisar
  // com o equivalente em mg e o desvio, nunca esconder atrás do selo.
  if (!ehComprimido && med.categoria !== "Anestésicos locais" && mlPorDose >= 10) {
    alertas.push(
      `Volume por dose alto: ${fmtNumero(mlPorDose)} mL por administração. Confira se há apresentação mais concentrada antes de prescrever.`
    );
  }
  const usoTeto = usoDoTetoDiario({
    medicamento: med,
    pesoKg: p.pesoKg,
    doseMgKg: p.profilaxiaEndocardite ? 0 : p.doseMgKg,
    dosesPorDia: p.dosesPorDia,
  });
  if (usoTeto?.pertoDoTeto && !usoTeto.acimaDoTeto && med.regime !== "azitromicina") {
    alertas.push(
      `Dose diária em ${usoTeto.percentual}% do teto (${fmtNumero(usoTeto.mgPorDia)} de ${fmtNumero(usoTeto.tetoMgPorDia)} mg/dia): pouca margem para arredondar para cima ou repetir dose.`
    );
  }
  const mlPratico =
    !ehComprimido && ap.forma !== "gotas" && med.categoria !== "Anestésicos locais"
      ? volumePraticoMl(mlPorDose)
      : undefined;
  if (mlPratico !== undefined && mlPorDose > 0) {
    if (mlPratico === 0) {
      alertas.push(
        `Volume exato muito pequeno (${fmtNumero(mlPorDose)} mL): arredondar para a seringa dosadora zeraria a dose. Use apresentação menos concentrada ou seringa de precisão.`
      );
    } else {
      const mgPratico = mlPratico * ap.concentracaoMgMl;
      const desvioPct = ((mgPratico - mgPorDose) / mgPorDose) * 100;
      if (Math.abs(desvioPct) >= 5) {
        const mgDiaPratico = mgPratico * p.dosesPorDia;
        const estouraTeto = usoTeto !== null && mgDiaPratico > usoTeto.tetoMgPorDia + 1e-9;
        alertas.push(
          `Volume prático de ${fmtNumero(mlPratico)} mL equivale a ${fmtNumero(round(mgPratico))} mg/dose (${desvioPct > 0 ? "+" : ""}${fmtNumero(Math.round(desvioPct))}% sobre os ${fmtNumero(mgPorDose)} mg calculados).` +
            (estouraTeto
              ? ` Arredondado assim, o dia passa do teto de ${fmtNumero(usoTeto.tetoMgPorDia)} mg — não use o volume arredondado para cima.`
              : " Confira se esse desvio é aceitável ou meça o volume exato.")
        );
      }
    }
  }
  if (ap.forma === "gotas" && ap.gotasPorMl && mlPorDose > 0) {
    const gotasExatas = mlPorDose * ap.gotasPorMl;
    const gotas = Math.round(gotasExatas);
    const mgGotas = (gotas / ap.gotasPorMl) * ap.concentracaoMgMl;
    const desvioPct = mgPorDose > 0 ? ((mgGotas - mgPorDose) / mgPorDose) * 100 : 0;
    if (Math.abs(desvioPct) >= 5) {
      alertas.push(
        `${gotas} gotas equivalem a ${fmtNumero(round(mgGotas))} mg/dose (${desvioPct > 0 ? "+" : ""}${fmtNumero(Math.round(desvioPct))}% sobre os ${fmtNumero(mgPorDose)} mg calculados; a conta exata seria ${fmtNumero(round(gotasExatas))} gotas). Confira o gotejador do produto.`
      );
    }
    if (gotas > 30) {
      alertas.push(
        `São ${gotas} gotas por dose: contar tanta gota erra fácil. Prefira medir o volume em mL com seringa dosadora, se a bula permitir.`
      );
    }
  }
  if (ehComprimido) {
    const comprimidos = mgPorDose / ap.concentracaoMgMl;
    const fracao = comprimidos - Math.floor(comprimidos);
    if (fracao > 0.02 && fracao < 0.98) {
      const fracaoSimples =
        Math.abs(fracao - 0.5) <= 0.02 || Math.abs(fracao - 0.25) <= 0.02 || Math.abs(fracao - 0.75) <= 0.02;
      alertas.push(
        fracaoSimples
          ? `Fração de comprimido: ${fmtNumero(round(comprimidos))} comprimido(s) por dose. Só parta se o comprimido for sulcado e a bula permitir; fração mal cortada muda a dose.`
          : `Fração de comprimido difícil de obter com precisão: ${fmtNumero(round(comprimidos))} comprimido(s) por dose não é metade nem quarto. Prefira apresentação líquida ou outra concentração.`
      );
    }
  }

  return {
    medicamentoId: med.id,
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
    dentroDoLimite: alertas.length === 0,
    ...(ap.forma === "gotas" && ap.gotasPorMl
      ? { gotasPorDose: Math.round(mlPorDose * ap.gotasPorMl) }
      : {}),
    ...(ehComprimido ? { comprimidosPorDose: round(mgPorDose / ap.concentracaoMgMl) } : {}),
    ...(mlPratico !== undefined ? { mlPraticoPorDose: mlPratico } : {}),
    ...(ap.volumeFrascoMl && mlTotal > 0
      ? { frascosEstimados: Math.ceil(mlTotal / ap.volumeFrascoMl) }
      : {}),
    ...(esquema ? { esquema } : {}),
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
