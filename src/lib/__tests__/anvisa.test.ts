import { describe, it, expect } from "vitest";
import { buscarNoCsvAnvisa, dividirLinhaCsv } from "../anvisa";

const CABECALHO =
  "NOME_PRODUTO;PRINCIPIO_ATIVO;NUMERO_REGISTRO_PRODUTO;NUMERO_PROCESSO;EMPRESA_DETENTORA_REGISTRO;DATA_VENCIMENTO_REGISTRO;TIPO_PRODUTO;DATA_FINALIZACAO_PROCESSO;CATEGORIA_REGULATORIA;CLASSE_TERAPEUTICA;SITUACAO_REGISTRO";

function linha(
  produto: string,
  principio: string,
  registro: string,
  categoria = "SIMILAR",
  classe = "ANALGESICOS NAO NARCOTICOS",
  situacao = "ATIVO"
) {
  return `${produto};${principio};${registro};25351.000001/2020-01;12345678000199 - EMS S/A;122030;MED;01/01/2020;${categoria};${classe};${situacao}`;
}

const CSV = [
  CABECALHO,
  linha("NISTATINA", "NISTATINA", "102350505", "GENERICO", "ANTIMICOTICOS"),
  linha("NISTATINA", "NISTATINA", "102350505", "GENERICO", "ANTIMICOTICOS"),
  linha("PRODUTO VELHO", "NISTATINA", "100000001", "SIMILAR", "ANTIMICOTICOS", "INATIVO"),
  linha(
    "DORFLEX",
    "DIPIRONA MONOIDRATADA + CITRATO DE ORFENADRINA + CAFEINA",
    "186200001",
    "SIMILAR",
    "ANALGESICOS"
  ),
  linha("LOSARTANA POTASSICA", "LOSARTANA POTASSICA", "100430911", "GENERICO", "ANTI-HIPERTENSIVOS"),
  // Ordem propositalmente alfabética/de arquivo, como no CSV oficial.
  linha("ADVIL", "IBUPROFENO", "200000001"),
  linha("ALGY GOTAS", "IBUPROFENO", "200000002"),
  linha("ALGY-FLANDERIL CAPS", "IBUPROFENO", "200000003", "SIMILAR", "ANTINFLAMATORIOS ANTIREUMATICOS"),
  linha("ALIVIUM", "IBUPROFENO", "200000004", "NOVO"),
  linha("BUSCOFEM GIRLS", "IBUPROFENO", "200000005", "NOVO"),
  linha("DUALGI", "IBUPROFENO, PARACETAMOL", "200000006"),
  linha("IBUPROFENO", "IBUPROFENO", "200000007", "GENERICO"),
  linha("IBUPROFENO", "IBUPROFENO", "200000008", "GENERICO"),
  linha("AMOXICILINA", "AMOXICILINA TRI-HIDRATADA", "300000001", "GENERICO", "PENICILINA DE AMPLO ESPECTRO"),
  linha("AMOXICILINA + CLARITROMICINA + ESOMEPRAZOL", "AMOXICILINA TRI-HIDRATADA, CLARITROMICINA, ESOMEPRAZOL", "300000002", "GENERICO", "ANTIACIDOS E ANTIULCEROSOS"),
  linha("AXEMY SUSP", "AMOXICILINA TRI-HIDRATADA, CLAVULANATO DE POTASSIO", "300000003", "SIMILAR", "ANTIBIOTICOS SISTEMICOS-ASSOCIACOES MEDICAMENTOSAS"),
  linha("VELAMOX BD", "AMOXICILINA TRI-HIDRATADA", "300000004", "SIMILAR", "PENICILINA DE AMPLO ESPECTRO"),
  linha("ALIVBABY", "NISTATINA, OXIDO DE ZINCO", "400000001", "SIMILAR", "ANTIMICOTICOS PARA USO TOPICO"),
  linha("COLPISTATIN", "BENZOILMETRONIDAZOL, NISTATINA, CLORETO DE BENZALCONIO", "400000002", "SIMILAR", "PRODUTOS GINECOLOGICOS TOPICOS"),
  linha("MICOSTALAB", "NISTATINA", "400000003", "SIMILAR", "ANTIMICOTICO"),
  linha("AMPICILINA", "AMPICILINA", "500000001", "GENERICO", "PENICILINA DE AMPLO ESPECTRO"),
].join("\n");

describe("busca nos dados abertos da ANVISA", () => {
  it("divide linha CSV respeitando aspas", () => {
    expect(dividirLinhaCsv('a;"b;c";d')).toEqual(["a", "b;c", "d"]);
  });

  it("acha ativo, deduplica registro e marca princípio do catálogo", () => {
    const { total, resultados } = buscarNoCsvAnvisa(CSV, "nistatina");
    expect(total).toBe(4);
    expect(resultados[0].produto).toBe("NISTATINA");
    expect(resultados[0].registro).toBe("102350505");
    expect(resultados[0].noCatalogo).toBe(true);
    expect(resultados[0].relevanteOdontopediatria).toBe(true);
  });

  it("filtro de relevância exclui classe sem uso odontopediátrico", () => {
    expect(buscarNoCsvAnvisa(CSV, "losartana").total).toBe(0);
    const semFiltro = buscarNoCsvAnvisa(CSV, "losartana", {
      somenteRelevantes: false,
    });
    expect(semFiltro.total).toBe(1);
    expect(semFiltro.resultados[0].noCatalogo).toBe(false);
  });

  it("termo curto não busca", () => {
    expect(buscarNoCsvAnvisa(CSV, "ni").total).toBe(0);
  });

  it("ordena ibuprofeno por relevância pediátrica, não por ordem alfabética", () => {
    const { total, resultados } = buscarNoCsvAnvisa(CSV, "ibuprofeno");
    expect(total).toBe(8);
    expect(resultados.map((r) => r.produto)).toEqual([
      "ALGY GOTAS",
      "IBUPROFENO",
      "IBUPROFENO",
      "ADVIL",
      "ALIVIUM",
      "BUSCOFEM GIRLS",
      "ALGY-FLANDERIL CAPS",
      "DUALGI",
    ]);
    expect(resultados[0].grupoRelevancia).toBe(
      "apresentacao-pediatrica-provavel"
    );
    expect(resultados[0].rotuloRelevancia).toBe(
      "Apresentação pediátrica provável"
    );
    expect(resultados[1].rotuloRelevancia).toBe(
      "Verificar apresentação na bula"
    );
    expect(resultados[1].motivoRelevancia).toContain("Genérico");
  });

  it("tolera erro simples, caixa e acento", () => {
    const typo = buscarNoCsvAnvisa(CSV, "IBURPOFENO");
    expect(typo.total).toBe(8);
    expect(typo.termoInterpretado).toBe("ibuprofeno");
    expect(typo.correcaoAplicada).toBe(true);
    expect(typo.resultados[0].produto).toBe("ALGY GOTAS");

    const acento = buscarNoCsvAnvisa(CSV, "ÁMOXICILINA");
    expect(acento.total).toBeGreaterThan(0);
    expect(acento.resultados[0].produto).toBe("AXEMY SUSP");
    expect(
      acento.resultados.some((r) => r.principioAtivo.includes("AMPICILINA"))
    ).toBe(false);

    const marcaComErro = buscarNoCsvAnvisa(CSV, "advl");
    expect(marcaComErro.resultados.map((r) => r.produto)).toContain("ADVIL");
  });

  it("amoxicilina: suspensão primeiro e associação não odontológica por último", () => {
    const { resultados } = buscarNoCsvAnvisa(CSV, "amoxicilina", {
      somenteRelevantes: false,
    });
    expect(resultados[0].produto).toBe("AXEMY SUSP");
    expect(resultados[0].grupoRelevancia).toBe(
      "apresentacao-pediatrica-provavel"
    );
    expect(resultados.at(-1)?.produto).toContain("CLARITROMICINA");
  });

  it("nistatina: genérico oral antes de baby com óxido de zinco e ginecológico", () => {
    const { resultados } = buscarNoCsvAnvisa(CSV, "nistatina");
    expect(resultados.map((r) => r.produto)).toEqual([
      "NISTATINA",
      "MICOSTALAB",
      "ALIVBABY",
      "COLPISTATIN",
    ]);
    const baby = resultados.find((r) => r.produto === "ALIVBABY");
    expect(baby?.grupoRelevancia).toBe("verificar-apresentacao");
    expect(baby?.motivoRelevancia).toContain("Associação");
  });

  it("pagina depois de ordenar todos os resultados", () => {
    const primeira = buscarNoCsvAnvisa(CSV, "ibuprofeno", { limite: 3 });
    expect(primeira.total).toBe(8);
    expect(primeira.resultados.map((r) => r.produto)).toEqual([
      "ALGY GOTAS",
      "IBUPROFENO",
      "IBUPROFENO",
    ]);
    expect(primeira.proximoOffset).toBe(3);

    const segunda = buscarNoCsvAnvisa(CSV, "ibuprofeno", {
      limite: 3,
      offset: primeira.proximoOffset ?? 0,
    });
    expect(segunda.resultados.map((r) => r.produto)).toEqual([
      "ADVIL",
      "ALIVIUM",
      "BUSCOFEM GIRLS",
    ]);
    expect(segunda.proximoOffset).toBe(6);

    const ultima = buscarNoCsvAnvisa(CSV, "ibuprofeno", {
      limite: 3,
      offset: 6,
    });
    expect(ultima.resultados).toHaveLength(2);
    expect(ultima.proximoOffset).toBeNull();
  });
});
