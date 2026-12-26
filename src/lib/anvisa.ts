/**
 * Busca nos Dados Abertos oficiais da ANVISA (medicamentos registrados).
 *
 * A ANVISA declara no Portal de Dados Abertos que NÃO disponibiliza API.
 * A fonte oficial utilizável é o arquivo mensal de dados abertos
 * (DADOS_ABERTOS_MEDICAMENTOS.csv, em dados.anvisa.gov.br), extraído do
 * DATAVISA: nome do produto, princípio ativo, registro, empresa detentora,
 * vencimento, categoria regulatória, classe terapêutica e situação.
 * O arquivo NÃO traz apresentação/concentração nem posologia — por isso
 * resultado daqui nunca é usado para calcular dose.
 */
export const ANVISA_CSV_URL =
  "https://dados.anvisa.gov.br/dados/DADOS_ABERTOS_MEDICAMENTOS.csv";
export const ANVISA_FONTE =
  "ANVISA — Dados Abertos de Medicamentos Registrados (arquivo mensal, DATAVISA)";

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
}

export function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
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

/** Vencimento vem como MMAAAA no arquivo oficial. */
function formatarVencimento(valor: string): string {
  const m = valor.match(/^(\d{2})(\d{4})$/);
  return m ? `${m[1]}/${m[2]}` : valor;
}

function contemAlgum(textoNormalizado: string, chaves: string[]): boolean {
  return chaves.some((c) => textoNormalizado.includes(c));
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

/**
 * Procura no CSV oficial. Só registros ATIVOS, sem repetir o mesmo
 * número de registro (o arquivo repete linhas por apresentação/processo).
 */
export function buscarNoCsvAnvisa(
  csv: string,
  termo: string,
  opcoes: { somenteRelevantes?: boolean; limite?: number } = {}
): { total: number; resultados: ProdutoAnvisa[] } {
  const limite = opcoes.limite ?? 30;
  const termoNorm = normalizar(termo);
  if (termoNorm.length < 3) return { total: 0, resultados: [] };

  const linhas = csv.split(/\r?\n/);
  if (linhas.length < 2) return { total: 0, resultados: [] };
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
  if (col.produto < 0 || col.principio < 0) return { total: 0, resultados: [] };

  const vistos = new Set<string>();
  const resultados: ProdutoAnvisa[] = [];
  let total = 0;

  for (let i = 1; i < linhas.length; i++) {
    const linha = linhas[i];
    if (!linha) continue;
    // Pré-filtro barato antes de dividir a linha inteira.
    if (!normalizar(linha).includes(termoNorm)) continue;
    const campos = dividirLinhaCsv(linha);
    const situacao = col.situacao >= 0 ? campos[col.situacao] ?? "" : "";
    if (situacao && normalizar(situacao) !== "ativo") continue;

    const produto = campos[col.produto] ?? "";
    const principioAtivo = campos[col.principio] ?? "";
    const registro = col.registro >= 0 ? campos[col.registro] ?? "" : "";
    const chave = registro || `${produto}|${principioAtivo}`;
    if (vistos.has(chave)) continue;

    const principioNorm = normalizar(principioAtivo);
    const classe = col.classe >= 0 ? campos[col.classe] ?? "" : "";
    const noCatalogo = contemAlgum(principioNorm, PRINCIPIOS_CATALOGO);
    const relevante =
      noCatalogo ||
      contemAlgum(principioNorm, PRINCIPIOS_RELEVANTES) ||
      contemAlgum(normalizar(classe), CLASSES_RELEVANTES);
    if (opcoes.somenteRelevantes !== false && !relevante) continue;

    vistos.add(chave);
    total++;
    if (resultados.length < limite) {
      resultados.push({
        produto,
        principioAtivo,
        registro,
        empresa: (col.empresa >= 0 ? campos[col.empresa] ?? "" : "").replace(/^\d{14}\s*-\s*/, ""),
        vencimento: formatarVencimento(col.vencimento >= 0 ? campos[col.vencimento] ?? "" : ""),
        categoriaRegulatoria: col.categoria >= 0 ? campos[col.categoria] ?? "" : "",
        classeTerapeutica: classe,
        situacao,
        noCatalogo,
        relevanteOdontopediatria: relevante,
      });
    }
  }

  resultados.sort((a, b) =>
    a.noCatalogo === b.noCatalogo
      ? a.produto.localeCompare(b.produto, "pt-BR")
      : a.noCatalogo
        ? -1
        : 1
  );
  return { total, resultados };
}
