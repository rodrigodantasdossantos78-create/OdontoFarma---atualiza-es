export type CategoriaMedicamento =
  | "Analgésicos"
  | "Antibióticos"
  | "Corticoides"
  | "Antifúngicos"
  | "Antissépticos e fluoretos"
  | "Anestésicos locais";

export interface Apresentacao {
  id: string;
  nome: string;
  /** mg por mL (líquidos/tubete) ou mg por comprimido (forma comprimido). */
  concentracaoMgMl: number;
  unidade: string;
  observacao?: string;
  forma?: "liquido" | "gotas" | "comprimido" | "tubete";
  /** Gotas por mL do frasco-gotas (quando forma = "gotas"). */
  gotasPorMl?: number;
  /** Volume usual do frasco em mL, para estimar embalagens. */
  volumeFrascoMl?: number;
  /** Frequência travada pela apresentação (ex.: amoxi+clavulanato). */
  frequenciaFixa?: number;
  /** Faixa mg/kg/dose específica desta apresentação. */
  doseMgKgPorDose?: { min: number; max: number };
  /** Teto de clavulanato (mg/kg/dia) quando aplicável. */
  tetoClavulanatoMgKgDia?: number;
  /** mg de clavulanato por mL, para conferir o teto. */
  clavulanatoMgMl?: number;
}

export interface Vasoconstrictor {
  nome: string;
  /** mg/mL (epinefrina) ou UI/mL (felypressina). */
  concentracaoMgMl: number;
  unidade?: string;
  /** Teto por procedimento em paciente saudável (mg). */
  doseMaxMg?: number;
  /** Teto por procedimento em cardiopata/ASA III-IV/hipertireoidismo (mg). */
  doseMaxMgRisco?: number;
}

export interface FonteMedicamento {
  /** Bula/documento conferido (produto, órgão ou diretriz). */
  descricao: string;
  url?: string;
  /** Data da conferência (AAAA-MM-DD). */
  conferidoEm: string;
}

export interface Medicamento {
  id: string;
  nome: string;
  categoria: CategoriaMedicamento;
  principioAtivo: string;
  indicacao: string;
  doseMgKgPorDose: { min: number; max: number };
  doseMaxMgKgPorDia: number;
  doseMinMgKgPorDia?: number;
  doseMaxMgPorDia?: number;
  /** Teto absoluto por administração (mg), ex.: ibuprofeno <12 anos. */
  doseMaxMgPorDose?: number;
  frequenciaPorDia: { min: number; max: number };
  apresentacoes: Apresentacao[];
  contraindicacoes: string[];
  observacoes: string[];
  referencia: string;
  fonte: FonteMedicamento;
  bulaUrl?: string;
  /** Idade mínima em meses (bula); abaixo disso o cálculo é bloqueado. */
  idadeMinimaMeses?: number;
  /** Abaixo desta idade gera alerta forte, sem bloquear (bula varia por produto). */
  idadeAlertaMeses?: number;
  /** Peso mínimo em kg (bula); abaixo disso o cálculo é bloqueado. */
  pesoMinimoKg?: number;
  /** Uso tópico: sem cálculo mg/kg, só orientação. */
  topico?: boolean;
  orientacaoTopica?: string[];
  /** Duração máxima do esquema na calculadora (dias), quando restringida. */
  duracaoMaximaDias?: number;
  /** Regime especial de cálculo. */
  regime?: "azitromicina" | "profilaxia-endocardite-opcional";
  vasoconstrictor?: Vasoconstrictor;
}

export interface DadosCrianca {
  nome: string;
  idadeMeses: number;
  pesoKg: number;
}

/** Limites do anestésico no momento do cálculo (sal + vasoconstritor). */
export interface LimiteAnestesicoResultado {
  mgMaximo: number;
  mlMaximo: number;
  /** Tubetes inteiros permitidos considerando sal e vasoconstritor. */
  tubetes: number;
  /** Tubetes inteiros permitidos só pelo limite do sal anestésico. */
  tubetesSalAnestesico: number;
  mgPorTubete: number;
  /** True quando o limite é menor que 1 tubete (usar volume parcial). */
  tubeteParcial: boolean;
  vasoconstrictor: {
    nome: string;
    /** Teto por procedimento (mg); null quando não há teto calculado. */
    mgMaximo: number | null;
    mgPorTubete: number;
    /** Tubetes inteiros pelo vasoconstritor; null sem teto calculado. */
    tubetes: number | null;
    unidade: string;
    /** True quando aplicado o teto reduzido (cardiopata/ASA III-IV). */
    riscoCardiovascular: boolean;
  } | null;
}

export interface ResultadoCalculo {
  medicamentoId: string;
  apresentacaoId: string;
  doseMgKg: number;
  mgPorDose: number;
  mgPorDia: number;
  mlPorDose: number;
  mlPorDia: number;
  dosesPorDia: number;
  duracaoDias: number;
  mgTotal: number;
  mlTotal: number;
  alertas: string[];
  dentroDoLimite: boolean;
  /** Gotas por dose (apresentações em gotas). */
  gotasPorDose?: number;
  /** Fração de comprimido por dose (apresentações em comprimido). */
  comprimidosPorDose?: number;
  /** Volume prático arredondado para seringa dosadora (mL). */
  mlPraticoPorDose?: number;
  /** Embalagens/frascos estimados para o tratamento. */
  frascosEstimados?: number;
  /** Esquema dia a dia (azitromicina/profilaxia), quando aplicável. */
  esquema?: { rotulo: string; mg: number; ml: number }[];
  limiteAnestesico?: LimiteAnestesicoResultado;
  /** Metadados do momento do cálculo (pesagem/segurança/catálogo). */
  metaCalculo?: MetaCalculo;
}

/** Contexto salvo junto do cálculo: pesagem, segurança e versão do catálogo. */
export interface MetaCalculo {
  dataPesagem?: string;
  alergias?: string;
  condicoes?: string;
  medicamentosEmUso?: string;
  /** Data da conferência do catálogo usada neste cálculo (aaaa-mm-dd). */
  catalogoConferidoEm?: string;
}

export interface CalculoSalvo {
  id: string;
  /** Instante ISO (UTC) vindo do servidor; formatar no aparelho (lib/datas). */
  criadoEm: string;
  crianca: DadosCrianca;
  medicamentoId: string;
  apresentacaoId: string;
  doseMgKg: number;
  dosesPorDia: number;
  duracaoDias: number;
  resultado: ResultadoCalculo;
  /** Data da pesagem informada no cálculo (aaaa-mm-dd), quando salva. */
  dataPesagem?: string;
  /** Alergias informadas na etapa de Segurança, quando salvas. */
  alergias?: string;
  condicoes?: string;
  medicamentosEmUso?: string;
  /** Conferência do catálogo vigente no cálculo; base p/ "regra mudou?". */
  catalogoConferidoEm?: string;
}
