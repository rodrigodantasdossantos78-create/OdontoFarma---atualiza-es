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

const PALAVRAS_NEGACAO = new Set([
  "sem", "nao", "nega", "negam", "nenhuma", "nenhum", "ausencia", "livre",
  "descarta", "descartada", "descartado", "exclui", "excluida", "excluido",
]);
const PONTE_NEGACAO = /^(alerg|uso|usa|usando|historico|conhecid|tem|apresenta|refere|relata|condicao|doenca|medicamento)/;
const NEGACAO_POSTERIOR = new Set(["negada", "negado", "descartada", "descartado", "excluida", "excluido", "ausente"]);

/**
 * Termo presente E afirmado: "sem alergia a penicilina", "nega dengue",
 * "não usa anticoagulante" e "penicilina negada" NÃO contam. A negação
 * vale dentro da mesma oração (separada por vírgula/ponto/"mas").
 */
export function contemTermoAfirmado(texto: string, termo: string): boolean {
  const alvo = normalizarTexto(termo).split(" ").filter(Boolean);
  if (!alvo.length) return false;
  const clausulas = texto.split(/[,;.\n]|\bmas\b|\bporém\b|\bporem\b/i);
  for (const clausula of clausulas) {
    const tokens = normalizarTexto(clausula).split(" ").filter(Boolean);
    for (let i = 0; i + alvo.length <= tokens.length; i++) {
      if (!alvo.every((t, j) => tokens[i + j] === t)) continue;
      // negação depois: "penicilina negada/descartada"
      const depois = tokens.slice(i + alvo.length, i + alvo.length + 2);
      if (depois.some((t) => NEGACAO_POSTERIOR.has(t))) continue;
      // negação antes, na mesma oração
      let negado = false;
      for (let k = Math.max(0, i - 6); k < i; k++) {
        if (!PALAVRAS_NEGACAO.has(tokens[k])) continue;
        const entre = tokens.slice(k + 1, i);
        if (i - k <= 2 || entre.some((t) => PONTE_NEGACAO.test(t))) negado = true;
      }
      if (!negado) return true;
    }
  }
  return false;
}

function contemAlgum(texto: string, termos: string[]): string | null {
  for (const termo of termos) {
    if (contemTermoAfirmado(texto, termo)) return termo;
  }
  return null;
}

/** Marcas e sinônimos comuns → princípio/classe canônica. */
const SINONIMOS: [string, string][] = [
  ["novalgina", "dipirona metamizol"],
  ["anador", "dipirona metamizol"],
  ["dorflex", "dipirona metamizol"],
  ["metamizol", "dipirona"],
  ["benzetacil", "penicilina"],
  ["penicilina benzatina", "penicilina"],
  ["xylocaina", "lidocaina"],
  ["tylenol", "paracetamol acetaminofeno"],
  ["acetaminofeno", "paracetamol"],
  ["advil", "ibuprofeno aine"],
  ["alivium", "ibuprofeno aine"],
  ["voltaren", "diclofenaco aine"],
  ["cataflam", "diclofenaco aine"],
  ["profenid", "cetoprofeno aine"],
  ["clavulin", "amoxicilina clavulanato penicilina"],
  ["amoxil", "amoxicilina penicilina"],
  ["zitromax", "azitromicina macrolideo"],
  ["astro", "azitromicina macrolideo"],
  ["dalacin", "clindamicina"],
  ["keflex", "cefalexina cefalosporina"],
  ["decadron", "dexametasona corticoide"],
  ["predsim", "prednisolona corticoide"],
  ["prelone", "prednisolona corticoide"],
  ["marevan", "varfarina anticoagulante"],
  ["clexane", "anticoagulante"],
  ["xarelto", "anticoagulante"],
  ["eliquis", "anticoagulante"],
  ["adrenalina", "epinefrina"],
  ["clorhexidina", "clorexidina"],
  ["aas", "aspirina aine"],
];

/**
 * Acrescenta o princípio canônico quando a marca/sinônimo é afirmado
 * (negação respeitada: "sem alergia a Novalgina" não vira dipirona).
 */
export function expandirSinonimos(texto: string): string {
  if (!normalizarTexto(texto)) return texto;
  const extras: string[] = [];
  for (const [marca, canonico] of SINONIMOS) {
    if (contemTermoAfirmado(texto, marca)) extras.push(canonico);
  }
  return extras.length ? `${texto}; ${extras.join("; ")}` : texto;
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
  const texto = expandirSinonimos(alergias);
  if (!normalizarTexto(texto)) return { bloqueios, alertas };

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
  if (med.id === "paracetamol" && contemAlgum(texto, AINES)) {
    alertas.push("Alergia a AINE/aspirina registrada: paracetamol costuma ser tolerado, mas em dose alta pode desencadear reação em sensíveis a AINEs — revisão clínica.");
  }
  if (med.id === "ibuprofeno" && contemAlgum(texto, ["dipirona", "metamizol"])) {
    alertas.push("Alergia a dipirona/metamizol registrada: reação cruzada com AINEs é descrita em sensíveis — revisão clínica antes de usar ibuprofeno.");
  }
  if (["dexametasona", "prednisolona"].includes(med.id) && contemAlgum(texto, ["corticoide", "corticosteroide", "glicocorticoide"])) {
    bloqueios.push(`Alergia a corticoide registrada: ${med.nome} bloqueada até esclarecer qual corticoide causou a reação (há grupos com reação cruzada).`);
  }
  if (med.categoria === "Anestésicos locais" && contemAlgum(texto, ["amida", "amidas"])) {
    bloqueios.push("Alergia registrada a anestésicos do tipo amida (classe): não anestesiar com amida até esclarecer o episódio e a alternativa segura.");
  }
  return { bloqueios, alertas };
}

/** Condições que reduzem o teto de epinefrina para 0,04 mg/procedimento. */
export function riscoCardiovascular(condicoes: string): boolean {
  const texto = expandirSinonimos(condicoes);
  return !!contemAlgum(texto, [
    "cardiopatia", "cardiopata", "doenca cardiaca", "insuficiencia cardiaca",
    "hipertensao nao controlada", "hipertensao grave", "arritmia",
    "hipertireoidismo", "tireotoxicose", "asa iii", "asa iv", "asa 3", "asa 4",
    "angina", "infarto", "feocromocitoma",
  ]);
}

export function gestante(condicoes: string): boolean {
  return !!contemAlgum(condicoes, ["gravidez", "gestante", "gravida", "gestacao"]);
}

interface RegraCondicao {
  termos: string[];
  mensagem: string;
  bloqueio?: boolean;
}

/** Regras condição × medicamento (casamento por termo clínico, não palavra solta). */
const REGRAS: Record<string, RegraCondicao[]> = {
  paracetamol: [
    { termos: ["insuficiencia hepatica", "doenca hepatica", "hepatopatia", "cirrose", "ictericia"], mensagem: "Doença hepática/icterícia registrada: paracetamol exige revisão (risco de hepatotoxicidade)." },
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
    { termos: ["anemia"], mensagem: "Anemia registrada: dipirona exige revisão (discrasias sanguíneas são contraindicação de bula)." },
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
    { termos: ["ulcera", "sangramento gastrointestinal"], mensagem: "Úlcera/sangramento gastrointestinal registrado: corticoide aumenta o risco gastrointestinal — revisão clínica." },
    { termos: ["varicela", "catapora"], mensagem: "Varicela registrada: corticoide pode agravar a infecção — revisão clínica." },
  ],
  prednisolona: [
    { termos: ["diabetes", "hiperglicemia"], mensagem: "Diabetes registrado: corticoide pode elevar a glicemia — revisão clínica." },
    { termos: ["infeccao fungica", "tuberculose", "herpes ocular"], mensagem: "Infecção registrada: corticoide pode mascarar/agravá-la — revisão clínica." },
    { termos: ["gravidez", "gestante", "gravida"], mensagem: "Gravidez registrada: corticoide só com indicação clara — revisão clínica." },
    { termos: ["ulcera", "sangramento gastrointestinal"], mensagem: "Úlcera/sangramento gastrointestinal registrado: corticoide aumenta o risco gastrointestinal — revisão clínica." },
    { termos: ["varicela", "catapora"], mensagem: "Varicela registrada: corticoide pode agravar a infecção — revisão clínica." },
  ],
  "lidocaina-epi": [
    { termos: ["cardiopatia", "hipertireoidismo", "hipertensao nao controlada", "arritmia", "qt longo", "asa iii", "asa iv"], mensagem: "Condição cardiovascular/tireoidiana registrada: teto de epinefrina reduzido para 0,04 mg por procedimento." },
    { termos: ["doenca hepatica", "insuficiencia hepatica"], mensagem: "Doença hepática registrada: amidas são metabolizados no fígado — revisão clínica e menor volume eficaz." },
  ],
  "articaina-epi": [
    { termos: ["cardiopatia", "hipertireoidismo", "hipertensao nao controlada", "arritmia", "qt longo", "asa iii", "asa iv"], mensagem: "Condição cardiovascular/tireoidiana registrada: teto de epinefrina reduzido para 0,04 mg por procedimento." },
    { termos: ["metemoglobinemia", "g6pd", "anemia"], mensagem: "Anemia/G6PD/metemoglobinemia registrada: articaína exige revisão." },
    { termos: ["doenca hepatica", "insuficiencia hepatica"], mensagem: "Doença hepática registrada: amidas são metabolizados no fígado — revisão clínica e menor volume eficaz." },
  ],
  mepivacaina: [
    { termos: ["doenca hepatica", "insuficiencia hepatica"], mensagem: "Doença hepática registrada: amidas são metabolizados no fígado — revisão clínica." },
  ],
  "prilocaína-felypressina": [
    { termos: ["metemoglobinemia", "g6pd", "anemia"], mensagem: "Anemia/G6PD/metemoglobinemia registrada: prilocaína pode induzir metemoglobinemia dose-dependente — revisão clínica, sobretudo em lactentes." },
    { termos: ["gravidez", "gestante", "gravida"], mensagem: "Gravidez registrada: felypressina tem ação ocitócica — evitar; considere outro anestésico." },
    { termos: ["cardiopatia", "hipertensao", "arritmia", "asa iii", "asa iv"], mensagem: "Cardiopatia/hipertensão/ASA III–IV registrada: felypressina também exige cautela cardiovascular (máx. 0,27 UI em ASA III–IV) — revisão clínica." },
    { termos: ["doenca hepatica", "insuficiencia hepatica"], mensagem: "Doença hepática registrada: amidas são metabolizados no fígado — revisão clínica e menor volume eficaz." },
  ],
};

export function avaliarCondicoes(med: Medicamento, condicoes: string): AvaliacaoSeguranca {
  const bloqueios: string[] = [];
  const alertas: string[] = [];
  const texto = expandirSinonimos(condicoes);
  if (!normalizarTexto(texto)) return { bloqueios, alertas };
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
  const texto = expandirSinonimos(emUso);
  if (!normalizarTexto(texto)) return alertas;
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
  if (usa(["metotrexato"]) && med.id === "paracetamol") {
    alertas.push("Uso de metotrexato registrado: somar o risco hepático antes de usar paracetamol — revisão clínica.");
  }
  if (usa(["metotrexato"]) && ["amoxicilina", "amoxicilina-clavulanato"].includes(med.id)) {
    alertas.push("Uso de metotrexato registrado: penicilinas podem reduzir a eliminação do metotrexato — revisão clínica.");
  }
  if (["dexametasona", "prednisolona"].includes(med.id) && usa(AINES)) {
    alertas.push("Paciente já usa AINE: corticoide + AINE aumenta o risco gastrointestinal — revisão clínica.");
  }
  if (med.categoria === "Anestésicos locais" && usa(["propranolol", "beta bloqueador", "betabloqueador"]) && med.vasoconstrictor?.nome.toLowerCase().includes("epinefrina")) {
    alertas.push("Uso de betabloqueador não seletivo registrado: epinefrina pode causar hipertensão/bradicardia reflexa — revisão clínica.");
  }
  if (med.categoria === "Anestésicos locais" && usa(["antidepressivo triciclico", "triciclico", "amitriptilina", "imipramina"]) && med.vasoconstrictor?.nome.toLowerCase().includes("epinefrina")) {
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
