import type { Medicamento } from "./types";

/** Normaliza texto livre: minúsculas, sem acentos, espaços simples. */
export function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function contemAlgum(textoNormalizado: string, termos: string[]): string | null {
  const acolchoado = ` ${textoNormalizado} `;
  for (const termo of termos) {
    const t = normalizarTexto(termo);
    if (t && acolchoado.includes(` ${t} `)) return termo;
    // termos compostos também casam como substring com fronteira inicial
    if (t.includes(" ") && textoNormalizado.includes(t)) return termo;
  }
  return null;
}

export interface AvaliacaoSeguranca {
  /** Bloqueiam o cálculo (alergia à classe/princípio). */
  bloqueios: string[];
  /** Exigem revisão/confirmação profissional. */
  alertas: string[];
}

const AMIDAS = ["lidocaina", "articaina", "mepivacaina", "prilocaina", "bupivacaina"];
const PENICILINAS = ["penicilina", "penicilinas", "beta lactamico", "beta lactamicos", "betalactamico", "amoxicilina", "ampicilina"];
const AINES = ["aine", "aines", "anti inflamatorio", "antiinflamatorio", "aspirina", "aas", "acido acetilsalicilico", "ibuprofeno", "diclofenaco", "cetoprofeno", "naproxeno", "nimesulida"];
const MACROLIDEOS = ["macrolideo", "macrolideos", "azitromicina", "claritromicina", "eritromicina"];

/**
 * Alergia por classe/sinônimo, não só pela primeira palavra do nome:
 * "penicilina" bloqueia amoxicilina, "AINE/aspirina" bloqueia ibuprofeno,
 * "metamizol" bloqueia dipirona, "sulfito" alerta anestésico com
 * epinefrina e alergia a um amida alerta os outros amidas.
 */
export function avaliarAlergia(med: Medicamento, alergias: string): AvaliacaoSeguranca {
  const bloqueios: string[] = [];
  const alertas: string[] = [];
  const texto = normalizarTexto(alergias);
  if (!texto) return { bloqueios, alertas };

  const principio = normalizarTexto(med.principioAtivo);
  const nome = normalizarTexto(med.nome);

  // Princípio/nome direto (palavras significativas)
  const palavras = [...principio.split(" "), ...nome.split(" ")].filter(
    (p) => p.length > 4 && !["sodio", "acido", "clavulanico", "epinefrina", "felypressina"].includes(p)
  );
  const direto = contemAlgum(texto, palavras);
  if (direto) bloqueios.push(`Alergia registrada a ${med.nome} (${direto}). Cálculo bloqueado.`);

  if (["amoxicilina", "amoxicilina-clavulanato"].includes(med.id)) {
    const t = contemAlgum(texto, PENICILINAS);
    if (t && !direto) bloqueios.push(`Alergia a penicilina/beta-lactâmico (${t}): amoxicilina bloqueada por reação cruzada.`);
    if (contemAlgum(texto, ["cefalosporina", "cefalexina", "ceftriaxona"])) {
      alertas.push("Alergia a cefalosporina registrada: reação cruzada com penicilinas é incomum, mas exige revisão clínica antes de usar amoxicilina.");
    }
  }
  if (med.id === "ibuprofeno") {
    const t = contemAlgum(texto, AINES);
    if (t && !direto) bloqueios.push(`Alergia a AINE/aspirina (${t}): ibuprofeno bloqueado por reação cruzada entre AINEs.`);
  }
  if (med.id === "dipirona") {
    const t = contemAlgum(texto, ["metamizol", "pirazolona", "pirazolonas", "fenilbutazona"]);
    if (t && !direto) bloqueios.push(`Alergia a metamizol/pirazolona (${t}): dipirona é metamizol — cálculo bloqueado.`);
    if (contemAlgum(texto, AINES)) alertas.push("Alergia a AINE/aspirina registrada: dipirona pode desencadear reação em pacientes sensíveis a AINEs — revisão clínica obrigatória.");
  }
  if (med.id === "paracetamol" && contemAlgum(texto, ["acetaminofeno"])) {
    if (!direto) bloqueios.push("Alergia a acetaminofeno: paracetamol é acetaminofeno — cálculo bloqueado.");
  }
  if (med.id === "azitromicina") {
    const t = contemAlgum(texto, MACROLIDEOS);
    if (t && !direto) bloqueios.push(`Alergia a macrolídeo (${t}): azitromicina bloqueada.`);
  }
  if (med.id === "clindamicina" && contemAlgum(texto, ["lincomicina", "lincosamida"])) {
    bloqueios.push("Alergia a lincomicina/lincosamida: reação cruzada com clindamicina — cálculo bloqueado.");
  }
  if (med.categoria === "Anestésicos locais") {
    const outroAmida = AMIDAS.find((a) => contemAlgum(texto, [a]) && !principio.includes(a));
    if (outroAmida) {
      alertas.push(`Alergia a outro anestésico amida (${outroAmida}) registrada: alergia verdadeira a amidas é rara e a reação cruzada entre amidas é incomum, mas exige revisão clínica e registro do episódio antes de anestesiar.`);
    }
    if (contemAlgum(texto, ["sulfito", "sulfitos", "metabissulfito", "bissulfito"])) {
      if (med.vasoconstrictor?.nome.toLowerCase().includes("epinefrina")) {
        alertas.push("Alergia a sulfito registrada: tubetes com epinefrina contêm metabissulfito como conservante — considere anestésico sem vasoconstritor (sem sulfito) e revisão clínica.");
      } else {
        alertas.push("Alergia a sulfito registrada: esta apresentação sem epinefrina não usa metabissulfito como conservante; confirme a formulação do fabricante.");
      }
    }
    if (contemAlgum(texto, ["epinefrina", "adrenalina"]) && med.vasoconstrictor?.nome.toLowerCase().includes("epinefrina")) {
      alertas.push("Sensibilidade registrada a epinefrina/adrenalina: avalie anestésico sem vasoconstritor e revisão clínica.");
    }
  }
  if (med.id === "clorexidina" && contemAlgum(texto, ["clorexidina", "clorhexidina"])) {
    if (!direto) bloqueios.push("Alergia a clorexidina registrada: não usar.");
  }
  return { bloqueios, alertas };
}

/** Condições que reduzem o teto de epinefrina para 0,04 mg/procedimento. */
export function riscoCardiovascular(condicoes: string): boolean {
  const texto = normalizarTexto(condicoes);
  return !!contemAlgum(texto, [
    "cardiopatia", "cardiopata", "doenca cardiaca", "insuficiencia cardiaca",
    "hipertensao nao controlada", "hipertensao grave", "arritmia",
    "hipertireoidismo", "tireotoxicose", "asa iii", "asa iv", "asa 3", "asa 4",
    "angina", "infarto", "feocromocitoma",
  ]);
}

export function gestante(condicoes: string): boolean {
  return !!contemAlgum(normalizarTexto(condicoes), ["gravidez", "gestante", "gravida", "gestacao"]);
}

interface RegraCondicao {
  termos: string[];
  mensagem: string;
  bloqueio?: boolean;
}

/** Regras condição × medicamento (casamento por termo clínico, não palavra solta). */
const REGRAS: Record<string, RegraCondicao[]> = {
  paracetamol: [
    { termos: ["insuficiencia hepatica", "doenca hepatica grave", "hepatopatia grave", "cirrose"], mensagem: "Doença hepática registrada: paracetamol exige revisão (risco de hepatotoxicidade)." },
  ],
  ibuprofeno: [
    { termos: ["dengue"], mensagem: "Dengue registrada: AINEs como ibuprofeno são contraindicados pelo risco de sangramento — não usar.", bloqueio: true },
    { termos: ["asma"], mensagem: "Asma registrada: ibuprofeno pode desencadear broncoespasmo em pacientes sensíveis a AINEs — revisão clínica." },
    { termos: ["ulcera", "sangramento gastrointestinal", "hemorragia digestiva"], mensagem: "Úlcera/sangramento gastrointestinal registrado: ibuprofeno exige revisão." },
    { termos: ["insuficiencia renal", "doenca renal", "desidratacao"], mensagem: "Doença renal/desidratação registrada: ibuprofeno pode piorar a função renal — revisão clínica." },
    { termos: ["varicela", "catapora"], mensagem: "Varicela registrada: bula alerta para complicações infecciosas graves com ibuprofeno — revisão clínica." },
    { termos: ["gravidez", "gestante", "gravida"], mensagem: "Gravidez registrada: AINEs devem ser evitados, sobretudo no 3º trimestre — revisão clínica." },
  ],
  dipirona: [
    { termos: ["agranulocitose", "neutropenia", "discrasia", "aplasia medular"], mensagem: "Distúrbio sanguíneo registrado: dipirona contraindicada (risco de agranulocitose) — não usar.", bloqueio: true },
    { termos: ["g6pd", "deficiencia de g6pd", "porfiria"], mensagem: "G6PD/porfiria registrada: dipirona exige revisão (hemólise/porfiria)." },
    { termos: ["asma"], mensagem: "Asma registrada: dipirona pode desencadear broncoespasmo em sensíveis a AINEs — revisão clínica." },
    { termos: ["gravidez", "gestante", "gravida"], mensagem: "Gravidez registrada: dipirona deve ser evitada, sobretudo no 3º trimestre — revisão clínica." },
  ],
  amoxicilina: [
    { termos: ["mononucleose"], mensagem: "Mononucleose registrada: amoxicilina pode causar exantema — revisão clínica." },
    { termos: ["insuficiencia renal", "doenca renal"], mensagem: "Doença renal registrada: ajuste de dose/intervalo pode ser necessário." },
  ],
  "amoxicilina-clavulanato": [
    { termos: ["ictericia", "colestase", "doenca hepatica", "insuficiencia hepatica"], mensagem: "Doença hepática/icterícia registrada: clavulanato exige revisão (hepatotoxicidade)." },
    { termos: ["mononucleose"], mensagem: "Mononucleose registrada: amoxicilina pode causar exantema — revisão clínica." },
    { termos: ["insuficiencia renal", "doenca renal"], mensagem: "Doença renal registrada: ajuste de dose/intervalo pode ser necessário." },
  ],
  azitromicina: [
    { termos: ["doenca hepatica", "insuficiencia hepatica"], mensagem: "Doença hepática registrada: azitromicina exige revisão." },
    { termos: ["qt longo", "arritmia", "cardiopatia"], mensagem: "Cardiopatia/QT longo registrado: macrolídeos podem prolongar o QT — revisão clínica." },
  ],
  clindamicina: [
    { termos: ["colite", "diarreia cronica", "doenca inflamatoria intestinal", "crohn", "retocolite"], mensagem: "Colite/doença intestinal registrada: clindamicina aumenta o risco de colite por C. difficile — revisão clínica." },
  ],
  dexametasona: [
    { termos: ["diabetes", "hiperglicemia"], mensagem: "Diabetes registrado: corticoide pode elevar a glicemia — revisão clínica." },
    { termos: ["infeccao fungica", "tuberculose", "herpes ocular"], mensagem: "Infecção registrada: corticoide pode mascarar/agravá-la — revisão clínica." },
    { termos: ["gravidez", "gestante", "gravida"], mensagem: "Gravidez registrada: corticoide só com indicação clara — revisão clínica." },
  ],
  prednisolona: [
    { termos: ["diabetes", "hiperglicemia"], mensagem: "Diabetes registrado: corticoide pode elevar a glicemia — revisão clínica." },
    { termos: ["infeccao fungica", "tuberculose", "herpes ocular"], mensagem: "Infecção registrada: corticoide pode mascarar/agravá-la — revisão clínica." },
    { termos: ["gravidez", "gestante", "gravida"], mensagem: "Gravidez registrada: corticoide só com indicação clara — revisão clínica." },
  ],
  "lidocaina-epi": [
    { termos: ["cardiopatia", "hipertireoidismo", "hipertensao nao controlada"], mensagem: "Condição cardiovascular/tireoidiana registrada: teto de epinefrina reduzido para 0,04 mg por procedimento." },
  ],
  "articaina-epi": [
    { termos: ["cardiopatia", "hipertireoidismo", "hipertensao nao controlada"], mensagem: "Condição cardiovascular/tireoidiana registrada: teto de epinefrina reduzido para 0,04 mg por procedimento." },
    { termos: ["metemoglobinemia", "g6pd", "anemia"], mensagem: "Anemia/G6PD/metemoglobinemia registrada: articaína exige revisão." },
  ],
  mepivacaina: [
    { termos: ["doenca hepatica", "insuficiencia hepatica"], mensagem: "Doença hepática registrada: amidas são metabolizados no fígado — revisão clínica." },
  ],
  "prilocaína-felypressina": [
    { termos: ["metemoglobinemia", "g6pd", "anemia"], mensagem: "Anemia/G6PD/metemoglobinemia registrada: prilocaína pode induzir metemoglobinemia dose-dependente — revisão clínica, sobretudo em lactentes." },
    { termos: ["gravidez", "gestante", "gravida"], mensagem: "Gravidez registrada: felypressina tem ação ocitócica — evitar; considere outro anestésico." },
    { termos: ["cardiopatia", "hipertensao"], mensagem: "Cardiopatia/hipertensão registrada: felypressina também exige cautela cardiovascular — revisão clínica." },
  ],
};

export function avaliarCondicoes(med: Medicamento, condicoes: string): AvaliacaoSeguranca {
  const bloqueios: string[] = [];
  const alertas: string[] = [];
  const texto = normalizarTexto(condicoes);
  if (!texto) return { bloqueios, alertas };
  for (const regra of REGRAS[med.id] ?? []) {
    if (contemAlgum(texto, regra.termos)) {
      (regra.bloqueio ? bloqueios : alertas).push(regra.mensagem);
    }
  }
  return { bloqueios, alertas };
}

/** Duplicações/interações simples a partir de "medicamentos em uso". */
export function avaliarMedicamentosEmUso(med: Medicamento, emUso: string): string[] {
  const alertas: string[] = [];
  const texto = normalizarTexto(emUso);
  if (!texto) return alertas;
  const usa = (termos: string[]) => !!contemAlgum(texto, termos);

  if (med.id === "paracetamol" && usa(["paracetamol", "acetaminofeno", "tylenol"])) {
    alertas.push("Paciente já usa paracetamol: somar todas as fontes para não passar do teto diário (duplicação).");
  }
  if (med.id === "ibuprofeno" && usa(AINES)) {
    alertas.push("Paciente já usa AINE: não associar dois AINEs (duplicação e risco gastrointestinal/renal).");
  }
  if (med.id === "dipirona" && usa(["dipirona", "metamizol"])) {
    alertas.push("Paciente já usa dipirona/metamizol: somar as doses para não passar do teto diário (duplicação).");
  }
  if (["dexametasona", "prednisolona"].includes(med.id) && usa(["corticoide", "prednisona", "prednisolona", "dexametasona", "betametasona", "hidrocortisona"])) {
    alertas.push("Paciente já usa corticoide: somar o efeito e reavaliar necessidade/duração.");
  }
  if (["amoxicilina", "amoxicilina-clavulanato", "azitromicina", "clindamicina"].includes(med.id) &&
      usa(["amoxicilina", "azitromicina", "clindamicina", "cefalexina", "antibiotico"])) {
    alertas.push("Paciente já usa antibiótico: confirmar se é troca, associação indicada ou duplicação antes de prescrever outro.");
  }
  if (usa(["varfarina", "anticoagulante"]) && ["ibuprofeno", "amoxicilina", "amoxicilina-clavulanato", "azitromicina", "clindamicina"].includes(med.id)) {
    alertas.push("Uso de anticoagulante registrado: este medicamento pode aumentar o risco de sangramento/INR — revisão clínica.");
  }
  if (usa(["metotrexato"]) && med.id === "ibuprofeno") {
    alertas.push("Uso de metotrexato registrado: AINE aumenta a toxicidade do metotrexato — revisão clínica.");
  }
  if (med.categoria === "Anestésicos locais" && usa(["propranolol", "beta bloqueador", "betabloqueador"]) && med.vasoconstrictor?.nome.toLowerCase().includes("epinefrina")) {
    alertas.push("Uso de betabloqueador não seletivo registrado: epinefrina pode causar hipertensão/bradicardia reflexa — revisão clínica.");
  }
  if (med.categoria === "Anestésicos locais" && usa(["antidepressivo triciclico", "amitriptilina", "imipramina"]) && med.vasoconstrictor?.nome.toLowerCase().includes("epinefrina")) {
    alertas.push("Uso de antidepressivo tricíclico registrado: potencializa a epinefrina — revisão clínica e menor dose eficaz.");
  }
  return alertas;
}

/** Plausibilidade peso × idade: alerta, não bloqueio. */
export function plausibilidadePesoIdade(pesoKg: number, idadeMeses: number): string | null {
  if (!(pesoKg > 0) || !(idadeMeses >= 0)) return null;
  const anos = idadeMeses / 12;
  // Faixas bem largas, só para pegar erro grosseiro de digitação.
  const esperadoMin = idadeMeses < 12 ? 2.5 : 7 + anos * 1.2;
  const esperadoMax = idadeMeses < 12 ? 13 : 16 + anos * 6;
  if (pesoKg < esperadoMin || pesoKg > esperadoMax) {
    return `Peso (${pesoKg} kg) bem fora do esperado para a idade informada: confira peso, idade e unidade (anos/meses) antes de calcular.`;
  }
  return null;
}
