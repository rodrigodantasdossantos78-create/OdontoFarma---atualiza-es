/**
 * Busca nos Dados Abertos oficiais da ANVISA (medicamentos registrados).
 *
 * A ANVISA declara no Portal de Dados Abertos que NÃO disponibiliza API.
 * A fonte oficial utilizável é o arquivo mensal de dados abertos
 * (DADOS_ABERTOS_MEDICAMENTOS.csv, em dados.anvisa.gov.br), extraído do
 * DATAVISA: nome do produto, princípio ativo, registro, empresa detentora,
 * vencimento, categoria regulatória, classe terapêutica e situação.
 * O arquivo NÃO traz apresentação/concentração nem posologia — por isso
 * resultado daqui nunca é usado para calcular dose. A ordenação usa apenas
 * sinais presentes nesses campos (nome, princípio, categoria e classe) e
 * rotula como "provável" o que o nome sugere, sem inventar apresentação.
 */
export const ANVISA_CSV_URL =
  "https://dados.anvisa.gov.br/dados/DADOS_ABERTOS_MEDICAMENTOS.csv";
export const ANVISA_FONTE =
  "ANVISA — Dados Abertos de Medicamentos Registrados (arquivo mensal, DATAVISA)";

export type GrupoRelevanciaAnvisa =
  | "apresentacao-pediatrica-provavel"
  | "verificar-apresentacao";

export interface ProdutoAnvisa {
  produto: string;
  principioAtivo: string;
  registro: string;
  empresa: string;
  vencimento: string;
  categoriaRegulatoria: string;
  classeTerapeutica: string;
  situacao: string;
  /** Princípio ativo consta do catálogo de referência do OdontoFarma. */
  noCatalogo: boolean;
  /** Relevante para odontopediatria (princípio/classe). */
  relevanteOdontopediatria: boolean;
  /** Grupo usado para ordenar e agrupar a lista na tela. */
  grupoRelevancia: GrupoRelevanciaAnvisa;
  /** Selo exibido na tela. */
  rotuloRelevancia:
    | "Apresentação pediátrica provável"
    | "Verificar apresentação na bula";
  /** Explicação curta do porquê da posição/selo, sem afirmar apresentação. */
  motivoRelevancia: string;
  /** Pontuação interna de ordenação (maior = mais relevante). */
  pontuacaoRelevancia: number;
}

export interface ResultadoBuscaAnvisa {
  total: number;
  resultados: ProdutoAnvisa[];
  offset: number;
  limite: number;
  proximoOffset: number | null;
  /** Termo após correção de digitação de princípios conhecidos. */
  termoInterpretado: string;
  correcaoAplicada: boolean;
}

export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function tokenizar(texto: string): string[] {
  return normalizar(texto).match(/[a-z0-9]+/g) ?? [];
}

/** Princípios ativos do catálogo de referência (chaves de casamento). */
const PRINCIPIOS_CATALOGO = [
  "paracetamol",
  "ibuprofeno",
  "dipirona",
  "metamizol",
  "amoxicilina",
  "azitromicina",
  "clindamicina",
  "dexametasona",
  "prednisolona",
  "nistatina",
  "clorexidina",
  "fluoreto de sodio",
  "lidocaina",
  "articaina",
  "mepivacaina",
  "prilocaina",
];

/** Outros princípios/classe com uso odontopediátrico reconhecido. */
const PRINCIPIOS_RELEVANTES = [
  ...PRINCIPIOS_CATALOGO,
  "benzocaina",
  "fluoreto",
  "diamino",
  "cefalexina",
  "metronidazol",
  "acido clavulanico",
  "clavulanato",
];

const CLASSES_RELEVANTES = [
  "anestesico local",
  "analgesico",
  "antiinflamatorio",
  "anti-inflamatorio",
  "antibiotico",
  "antimicrobiano",
  "antifungico",
  "antimicotico",
  "corticosteroide",
  "antisseptico",
  "anti-septico",
];

/** Componentes reconhecidos para distinguir associação de sal do mesmo princípio. */
const COMPONENTES_CONHECIDOS: Array<{ alias: string; canonico: string }> = [
  ...PRINCIPIOS_RELEVANTES.map((principio) => ({
    alias: principio,
    canonico:
      principio === "metamizol"
        ? "dipirona"
        : principio === "acido clavulanico"
          ? "clavulanato"
          : principio === "fluoreto de sodio"
            ? "fluoreto"
            : principio,
  })),
  { alias: "epinefrina", canonico: "epinefrina" },
  { alias: "felypressina", canonico: "felypressina" },
  { alias: "oxido de zinco", canonico: "oxido de zinco" },
].sort((a, b) => b.alias.length - a.alias.length);

/** Associações que fazem parte do catálogo/fluxo odontopediátrico. */
const ASSOCIACOES_CATALOGO: string[][] = [
  ["amoxicilina", "clavulanato"],
  ["lidocaina", "epinefrina"],
  ["articaina", "epinefrina"],
  ["prilocaina", "felypressina"],
];

const SINAIS_PEDIATRICOS = [
  "pediatrico",
  "pediatrica",
  "infantil",
  "kids",
  "baby",
  "bebe",
  "junior",
];

const SINAIS_FORMA_LIQUIDA_ORAL = [
  "gotas",
  "suspensao oral",
  "suspensao",
  "susp",
  "xarope",
  "solucao oral",
  "elixir",
  "po para suspensao",
];

const SINAIS_ADULTOS = [
  "adulto",
  "adult",
  "caps",
  "capsula",
  "capsulas",
  "comprimido",
  "comprimidos",
  "dragea",
  "drageas",
  "12h",
  "mulher",
  "girls",
  "fem",
];

const SINAIS_OUTRO_USO = [
  "ginecologico",
  "ginecologicos",
  "vaginal",
  "emolientes",
  "protetores da pele",
  "pomada",
  "creme",
  "colirio",
  "otologico",
  "nasal",
];

/** Vencimento vem como MMAAAA no arquivo oficial. */
function formatarVencimento(valor: string): string {
  const m = valor.match(/^(\d{2})(\d{4})$/);
  return m ? `${m[1]}/${m[2]}` : valor;
}

function contemAlgum(textoNormalizado: string, chaves: string[]): boolean {
  return chaves.some((c) => textoNormalizado.includes(c));
}

function primeiroSinal(textoNormalizado: string, sinais: string[]): string | null {
  const tokens = new Set(tokenizar(textoNormalizado));
  for (const sinal of sinais) {
    if (sinal.includes(" ")) {
      if (textoNormalizado.includes(sinal)) return sinal;
    } else if (tokens.has(sinal)) {
      return sinal;
    }
  }
  return null;
}

/** Distância de Damerau-Levenshtein (troca de letras vizinhas conta 1). */
function distanciaEdicao(a: string, b: string): number {
  const linhas = a.length + 1;
  const colunas = b.length + 1;
  const d: number[][] = Array.from({ length: linhas }, (_, i) =>
    Array.from({ length: colunas }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i < linhas; i++) {
    for (let j = 1; j < colunas; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + custo
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

function limiteDistancia(tamanho: number): number {
  if (tamanho < 4) return 0;
  if (tamanho < 8) return 1;
  return 2;
}

function palavraParecida(token: string, candidato: string): boolean {
  if (token === candidato) return true;
  const limite = limiteDistancia(Math.max(token.length, candidato.length));
  if (limite === 0) return false;
  if (Math.abs(token.length - candidato.length) > limite) return false;
  // Erro simples de digitação costuma manter a primeira letra.
  if (token[0] !== candidato[0]) return false;
  return distanciaEdicao(token, candidato) <= limite;
}

const VOCABULARIO_CORRECAO = Array.from(
  new Set([
    ...PRINCIPIOS_RELEVANTES.flatMap((p) => tokenizar(p)),
    "gotas",
    "suspensao",
    "infantil",
    "pediatrico",
    "pediatrica",
  ])
);

/**
 * Corrige erro simples em princípio conhecido ("iburpofeno" ->
 * "ibuprofeno"). Só corrige com um candidato claramente mais próximo.
 */
function interpretarTermo(termo: string): { termo: string; correcaoAplicada: boolean } {
  const tokens = tokenizar(termo);
  let correcaoAplicada = false;
  const corrigidos = tokens.map((token) => {
    if (token.length < 6 || VOCABULARIO_CORRECAO.includes(token)) return token;
    const limite = token.length >= 10 ? 2 : 1;
    const candidatos = VOCABULARIO_CORRECAO
      .filter(
        (candidato) =>
          candidato[0] === token[0] &&
          Math.abs(candidato.length - token.length) <= limite
      )
      .map((candidato) => ({
        candidato,
        distancia: distanciaEdicao(token, candidato),
      }))
      .filter(({ distancia }) => distancia <= limite)
      .sort((a, b) => a.distancia - b.distancia);
    if (
      candidatos.length > 0 &&
      (candidatos.length === 1 ||
        candidatos[0].distancia < candidatos[1].distancia)
    ) {
      correcaoAplicada = true;
      return candidatos[0].candidato;
    }
    return token;
  });
  return {
    termo: corrigidos.join(" ") || normalizar(termo),
    correcaoAplicada,
  };
}

/** Divide uma linha CSV separada por ";" respeitando aspas. */
export function dividirLinhaCsv(linha: string): string[] {
  const campos: string[] = [];
  let atual = "";
  let emAspas = false;
  for (let i = 0; i < linha.length; i++) {
    const ch = linha[i];
    if (emAspas) {
      if (ch === '"') {
        if (linha[i + 1] === '"') {
          atual += '"';
          i++;
        } else {
          emAspas = false;
        }
      } else {
        atual += ch;
      }
    } else if (ch === '"') {
      emAspas = true;
    } else if (ch === ";") {
      campos.push(atual.trim());
      atual = "";
    } else {
      atual += ch;
    }
  }
  campos.push(atual.trim());
  return campos;
}

function indiceColuna(cabecalho: string[], ...fragmentos: string[]): number {
  const normalizado = cabecalho.map((c) => normalizar(c).replace(/[^a-z0-9]/g, ""));
  for (const f of fragmentos) {
    const alvo = f.replace(/[^a-z0-9]/g, "");
    const idx = normalizado.findIndex((c) => c.includes(alvo));
    if (idx >= 0) return idx;
  }
  return -1;
}

interface RegistroAnvisa {
  produto: string;
  principioAtivo: string;
  registro: string;
  empresa: string;
  vencimento: string;
  categoriaRegulatoria: string;
  classeTerapeutica: string;
  situacao: string;
  produtoNorm: string;
  principioNorm: string;
  classeNorm: string;
  haystackNorm: string;
  tokensBusca: string[];
}

let ultimoCsvParseado: { csv: string; registros: RegistroAnvisa[] } | null = null;

function parsearCsvAnvisa(csv: string): RegistroAnvisa[] {
  // A rota mantém o CSV em cache; reusar o parse acelera a paginação.
  if (ultimoCsvParseado?.csv === csv) return ultimoCsvParseado.registros;

  const linhas = csv.split(/\r?\n/);
  if (linhas.length < 2) return [];
  const cabecalho = dividirLinhaCsv(linhas[0].replace(/^\uFEFF/, ""));
  const col = {
    produto: indiceColuna(cabecalho, "nomeproduto", "produto"),
    principio: indiceColuna(cabecalho, "principioativo"),
    registro: indiceColuna(cabecalho, "numeroregistroproduto", "registroproduto", "numeroregistro"),
    empresa: indiceColuna(cabecalho, "empresadetentoraregistro", "detentora"),
    vencimento: indiceColuna(cabecalho, "datavencimentoregistro", "vencimento"),
    categoria: indiceColuna(cabecalho, "categoriaregulatoria"),
    classe: indiceColuna(cabecalho, "classeterapeutica"),
    situacao: indiceColuna(cabecalho, "situacaoregistro", "situacao"),
  };
  if (col.produto < 0 || col.principio < 0) return [];

  const registros: RegistroAnvisa[] = [];
  for (let i = 1; i < linhas.length; i++) {
    const linha = linhas[i];
    if (!linha) continue;
    const campos = dividirLinhaCsv(linha);
    const situacao = col.situacao >= 0 ? campos[col.situacao] ?? "" : "";
    if (situacao && normalizar(situacao) !== "ativo") continue;

    const produto = campos[col.produto] ?? "";
    const principioAtivo = campos[col.principio] ?? "";
    const classeTerapeutica = col.classe >= 0 ? campos[col.classe] ?? "" : "";
    const categoriaRegulatoria =
      col.categoria >= 0 ? campos[col.categoria] ?? "" : "";
    const empresa = (col.empresa >= 0 ? campos[col.empresa] ?? "" : "").replace(
      /^\d{14}\s*-\s*/,
      ""
    );
    const registro = col.registro >= 0 ? campos[col.registro] ?? "" : "";
    const produtoNorm = normalizar(produto);
    const principioNorm = normalizar(principioAtivo);
    const classeNorm = normalizar(classeTerapeutica);

    registros.push({
      produto,
      principioAtivo,
      registro,
      empresa,
      vencimento: formatarVencimento(
        col.vencimento >= 0 ? campos[col.vencimento] ?? "" : ""
      ),
      categoriaRegulatoria,
      classeTerapeutica,
      situacao,
      produtoNorm,
      principioNorm,
      classeNorm,
      haystackNorm: normalizar(
        [produto, principioAtivo, classeTerapeutica, categoriaRegulatoria, empresa, registro].join(" ")
      ),
      tokensBusca: Array.from(
        new Set([...tokenizar(produto), ...tokenizar(principioAtivo)])
      ),
    });
  }

  ultimoCsvParseado = { csv, registros };
  return registros;
}

function correspondeBusca(
  registro: RegistroAnvisa,
  termoNorm: string,
  tokensTermo: string[]
): { corresponde: boolean; exato: boolean } {
  if (registro.haystackNorm.includes(termoNorm)) {
    return { corresponde: true, exato: true };
  }
  if (tokensTermo.every((token) => registro.haystackNorm.includes(token))) {
    return { corresponde: true, exato: true };
  }
  const fuzzy = tokensTermo.every(
    (token) =>
      registro.haystackNorm.includes(token) ||
      registro.tokensBusca.some((candidato) => palavraParecida(token, candidato))
  );
  return { corresponde: fuzzy, exato: false };
}

function componentesPrincipio(principioNorm: string): {
  conhecidos: Set<string>;
  segmentos: number;
  associacao: boolean;
  associacaoCatalogo: boolean;
} {
  const segmentosTexto = principioNorm
    .split(/[,+]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const conhecidos = new Set<string>();
  let segmentosDesconhecidos = 0;

  for (const segmento of segmentosTexto) {
    const conhecido = COMPONENTES_CONHECIDOS.find((componente) =>
      segmento.includes(componente.alias)
    );
    if (conhecido) conhecidos.add(conhecido.canonico);
    else segmentosDesconhecidos++;
  }

  const associacaoCatalogo =
    segmentosDesconhecidos === 0 &&
    ASSOCIACOES_CATALOGO.some(
      (associacao) =>
        associacao.every((componente) => conhecidos.has(componente)) &&
        conhecidos.size === associacao.length
    );
  const associacao =
    !associacaoCatalogo &&
    (conhecidos.size > 1 || segmentosDesconhecidos > 0 && conhecidos.size >= 1 && segmentosTexto.length > 1);

  return {
    conhecidos,
    segmentos: segmentosTexto.length,
    associacao,
    associacaoCatalogo,
  };
}

function classificarRelevancia(
  registro: RegistroAnvisa,
  termoNorm: string,
  tokensTermo: string[],
  noCatalogo: boolean,
  relevante: boolean,
  exato: boolean
): Pick<
  ProdutoAnvisa,
  "grupoRelevancia" | "rotuloRelevancia" | "motivoRelevancia" | "pontuacaoRelevancia"
> {
  const produtoTokens = tokenizar(registro.produtoNorm);
  const produtoCompacto = produtoTokens.join(" ");
  const categoriaNorm = normalizar(registro.categoriaRegulatoria);
  const componentes = componentesPrincipio(registro.principioNorm);

  const sinalPediatrico = primeiroSinal(registro.produtoNorm, SINAIS_PEDIATRICOS);
  const sinalLiquido = primeiroSinal(
    registro.produtoNorm,
    SINAIS_FORMA_LIQUIDA_ORAL
  );
  const sinalAdulto = primeiroSinal(registro.produtoNorm, SINAIS_ADULTOS);
  const sinalOutroUso =
    primeiroSinal(registro.produtoNorm, SINAIS_OUTRO_USO) ??
    primeiroSinal(registro.classeNorm, SINAIS_OUTRO_USO);

  const principioBuscado = PRINCIPIOS_RELEVANTES.find((principio) =>
    termoNorm.includes(principio)
  );
  const produtoEhGenericoDoPrincipio =
    categoriaNorm.includes("generico") &&
    PRINCIPIOS_RELEVANTES.some(
      (principio) =>
        produtoCompacto === principio ||
        produtoCompacto.startsWith(`${principio} `) ||
        produtoCompacto.startsWith(`${principio} +`)
    );
  const produtoContemTermo = tokensTermo.some((token) =>
    registro.produtoNorm.includes(token)
  );
  const principioContemTermo = tokensTermo.some((token) =>
    registro.principioNorm.includes(token)
  );
  const buscaPorMarcaExata =
    !principioBuscado &&
    (produtoCompacto === termoNorm ||
      (tokensTermo.length === 1 && produtoTokens.includes(tokensTermo[0])));

  const anestesico = contemAlgum(registro.principioNorm, [
    "lidocaina",
    "articaina",
    "mepivacaina",
    "prilocaina",
    "benzocaina",
  ]);
  const topicoEsperado = contemAlgum(registro.principioNorm, [
    "clorexidina",
    "fluoreto",
    "diamino",
    "benzocaina",
  ]);
  const outroUsoPenaliza = Boolean(sinalOutroUso) && !topicoEsperado;

  let pontuacao = 0;
  if (buscaPorMarcaExata) pontuacao += 260;
  if (produtoContemTermo) pontuacao += 70;
  if (principioContemTermo) pontuacao += 55;
  if (exato) pontuacao += 15;
  if (noCatalogo) pontuacao += 25;
  if (relevante) pontuacao += 10;
  if (categoriaNorm.includes("generico")) pontuacao += 15;
  if (produtoEhGenericoDoPrincipio) pontuacao += 75;
  const principioBuscadoCanonico =
    principioBuscado === "metamizol"
      ? "dipirona"
      : principioBuscado === "acido clavulanico"
        ? "clavulanato"
        : principioBuscado === "fluoreto de sodio"
          ? "fluoreto"
          : principioBuscado;
  if (
    principioBuscadoCanonico &&
    componentes.conhecidos.size === 1 &&
    componentes.conhecidos.has(principioBuscadoCanonico) &&
    !componentes.associacao
  ) {
    pontuacao += 45;
  }
  if (componentes.associacaoCatalogo) pontuacao += 30;
  if (!componentes.associacao && componentes.segmentos <= 2) pontuacao += 35;
  if (sinalPediatrico) pontuacao += 190;
  if (sinalLiquido) pontuacao += 180;
  if (sinalAdulto) pontuacao -= 110;
  if (
    primeiroSinal(registro.produtoNorm, [
      "caps",
      "capsula",
      "capsulas",
      "comprimido",
      "comprimidos",
      "dragea",
      "drageas",
    ])
  ) {
    pontuacao -= 35;
  }
  if (componentes.associacao) pontuacao -= 160;
  if (outroUsoPenaliza) pontuacao -= 85;
  if (
    !anestesico &&
    contemAlgum(registro.produtoNorm, ["injetavel", "injecao", "ampola"])
  ) {
    pontuacao -= 45;
  }
  // "BD" em antibiótico costuma indicar esquema 2x/dia, mas o arquivo não
  // informa a forma farmacêutica: só desempata, não vira selo pediátrico.
  if (produtoTokens.includes("bd")) pontuacao += 12;

  const apresentacaoPediatricaProvavel =
    Boolean(sinalPediatrico || sinalLiquido) &&
    !sinalAdulto &&
    !componentes.associacao &&
    !outroUsoPenaliza &&
    (noCatalogo || relevante);

  let motivoRelevancia: string;
  if (apresentacaoPediatricaProvavel && sinalLiquido) {
    motivoRelevancia = `O nome indica ${sinalLiquido}; confira concentração e idade na bula.`;
  } else if (apresentacaoPediatricaProvavel && sinalPediatrico) {
    motivoRelevancia = `O nome indica uso ${sinalPediatrico}; confira concentração e idade na bula.`;
  } else if (componentes.associacao) {
    motivoRelevancia =
      "Associação ou outro uso provável; confira a apresentação e a bula antes de considerar.";
  } else if (sinalAdulto) {
    motivoRelevancia =
      "O nome sugere apresentação adulta; confira a apresentação e a bula.";
  } else if (produtoEhGenericoDoPrincipio) {
    motivoRelevancia =
      "Genérico do princípio buscado; o arquivo oficial não informa a apresentação.";
  } else if (principioBuscado) {
    motivoRelevancia =
      "Marca registrada desse princípio ativo; a apresentação não consta no arquivo oficial.";
  } else {
    motivoRelevancia =
      "Registro encontrado na ANVISA; a apresentação não consta no arquivo oficial.";
  }

  return {
    grupoRelevancia: apresentacaoPediatricaProvavel
      ? "apresentacao-pediatrica-provavel"
      : "verificar-apresentacao",
    rotuloRelevancia: apresentacaoPediatricaProvavel
      ? "Apresentação pediátrica provável"
      : "Verificar apresentação na bula",
    motivoRelevancia,
    pontuacaoRelevancia: pontuacao,
  };
}

/**
 * Procura no CSV oficial. Só registros ATIVOS, sem repetir o mesmo
 * número de registro (o arquivo repete linhas por apresentação/processo).
 * Todos os resultados são ordenados por relevância odontopediátrica antes
 * da paginação — não apenas os primeiros do arquivo.
 */
export function buscarNoCsvAnvisa(
  csv: string,
  termo: string,
  opcoes: { somenteRelevantes?: boolean; limite?: number; offset?: number } = {}
): ResultadoBuscaAnvisa {
  const limite = Math.min(100, Math.max(1, Math.floor(opcoes.limite ?? 30)));
  const offset = Math.max(0, Math.floor(opcoes.offset ?? 0));
  const { termo: termoInterpretado, correcaoAplicada } = interpretarTermo(termo);
  const termoNorm = normalizar(termoInterpretado);
  const tokensTermo = tokenizar(termoNorm);

  if (termoNorm.length < 3 || tokensTermo.length === 0) {
    return {
      total: 0,
      resultados: [],
      offset,
      limite,
      proximoOffset: null,
      termoInterpretado,
      correcaoAplicada,
    };
  }

  const registros = parsearCsvAnvisa(csv);
  const vistosExatos = new Set<string>();
  const vistosAproximados = new Set<string>();
  const exatos: ProdutoAnvisa[] = [];
  const aproximados: ProdutoAnvisa[] = [];

  for (const registro of registros) {
    const correspondencia = correspondeBusca(registro, termoNorm, tokensTermo);
    if (!correspondencia.corresponde) continue;

    const chave = registro.registro || `${registro.produto}|${registro.principioAtivo}`;
    const vistos = correspondencia.exato ? vistosExatos : vistosAproximados;
    if (vistos.has(chave)) continue;

    const noCatalogo = contemAlgum(registro.principioNorm, PRINCIPIOS_CATALOGO);
    const relevante =
      noCatalogo ||
      contemAlgum(registro.principioNorm, PRINCIPIOS_RELEVANTES) ||
      contemAlgum(registro.classeNorm, CLASSES_RELEVANTES);
    if (opcoes.somenteRelevantes !== false && !relevante) continue;

    vistos.add(chave);
    const produto: ProdutoAnvisa = {
      produto: registro.produto,
      principioAtivo: registro.principioAtivo,
      registro: registro.registro,
      empresa: registro.empresa,
      vencimento: registro.vencimento,
      categoriaRegulatoria: registro.categoriaRegulatoria,
      classeTerapeutica: registro.classeTerapeutica,
      situacao: registro.situacao,
      noCatalogo,
      relevanteOdontopediatria: relevante,
      ...classificarRelevancia(
        registro,
        termoNorm,
        tokensTermo,
        noCatalogo,
        relevante,
        correspondencia.exato
      ),
    };
    if (correspondencia.exato) exatos.push(produto);
    else aproximados.push(produto);
  }

  // Aproximação por digitação só entra se não houver resultado exato
  // relevante. Sem isso, "amoxicilina" também traria "ampicilina".
  const encontrados = exatos.length > 0 ? exatos : aproximados;

  encontrados.sort((a, b) => {
    if (b.pontuacaoRelevancia !== a.pontuacaoRelevancia) {
      return b.pontuacaoRelevancia - a.pontuacaoRelevancia;
    }
    if (a.noCatalogo !== b.noCatalogo) return a.noCatalogo ? -1 : 1;
    const porProduto = a.produto.localeCompare(b.produto, "pt-BR");
    if (porProduto !== 0) return porProduto;
    return a.registro.localeCompare(b.registro, "pt-BR");
  });

  const resultados = encontrados.slice(offset, offset + limite);
  const proximoOffset =
    offset + resultados.length < encontrados.length
      ? offset + resultados.length
      : null;

  return {
    total: encontrados.length,
    resultados,
    offset,
    limite,
    proximoOffset,
    termoInterpretado,
    correcaoAplicada,
  };
}
