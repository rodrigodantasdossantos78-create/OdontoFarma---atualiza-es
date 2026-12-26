import { describe, it, expect } from "vitest";
import { buscarNoCsvAnvisa, dividirLinhaCsv } from "../anvisa";

const CSV = [
  "NOME_PRODUTO;PRINCIPIO_ATIVO;NUMERO_REGISTRO_PRODUTO;NUMERO_PROCESSO;EMPRESA_DETENTORA_REGISTRO;DATA_VENCIMENTO_REGISTRO;TIPO_PRODUTO;DATA_FINALIZACAO_PROCESSO;CATEGORIA_REGULATORIA;CLASSE_TERAPEUTICA;SITUACAO_REGISTRO",
  "NISTATINA;NISTATINA;102350505;25351.000001/2020-01;12345678000199 - EMS S/A;12/2030;MED;01/01/2020;GENERICO;ANTIMICOTICOS;ATIVO",
  "NISTATINA;NISTATINA;102350505;25351.000001/2020-01;12345678000199 - EMS S/A;12/2030;MED;01/01/2020;GENERICO;ANTIMICOTICOS;ATIVO",
  "PRODUTO VELHO;NISTATINA;100000001;25351.000002/2010-01;11111111000111 - X;01/2020;MED;01/01/2010;SIMILAR;ANTIMICOTICOS;INATIVO",
  "DORFLEX;DIPIRONA MONOIDRATADA + CITRATO DE ORFENADRINA + CAFEINA;186200001;25351.000003/2020-01;22222222000122 - SANOFI;12/2030;MED;01/01/2020;SIMILAR;ANALGESICOS;ATIVO",
  "LOSARTANA POTASSICA;LOSARTANA POTASSICA;100430911;25351.000004/2020-01;33333333000133 - EUROFARMA;12/2030;MED;01/01/2020;GENERICO;ANTI-HIPERTENSIVOS;ATIVO",
].join("\n");

describe("busca nos dados abertos da ANVISA", () => {
  it("divide linha CSV respeitando aspas", () => {
    expect(dividirLinhaCsv('a;"b;c";d')).toEqual(["a", "b;c", "d"]);
  });

  it("acha ativo, deduplica registro e marca princípio do catálogo", () => {
    const { total, resultados } = buscarNoCsvAnvisa(CSV, "nistatina");
    expect(total).toBe(1);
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
});
