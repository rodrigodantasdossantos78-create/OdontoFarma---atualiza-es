import { describe, it, expect } from "vitest";
import {
  ETAPAS,
  FRASES_COMEMORACAO,
  FRASES_SAIR,
  PROGRESSO_VAZIO,
  TRILHA,
  XP_EXPLICACAO,
  etapaLiberada,
  sortearFrase,
  validarLicaoEmAndamento,
  xpDaLicao,
} from "../trilha";

const explicacoes = ETAPAS.filter((e) => e.tipo === "explicacao");
const licoesExercicios = ETAPAS.filter((e) => e.tipo === "exercicios");

describe("trilha Aprender", () => {
  it("tem 4 unidades, cada uma com 1 explicação e 2 lições de exercícios", () => {
    expect(TRILHA).toHaveLength(4);
    for (const unidade of TRILHA) {
      expect(unidade.etapas).toHaveLength(3);
      expect(unidade.etapas[0].tipo).toBe("explicacao");
      expect(unidade.etapas[1].tipo).toBe("exercicios");
      expect(unidade.etapas[2].tipo).toBe("exercicios");
    }
    expect(ETAPAS).toHaveLength(12);
    expect(explicacoes).toHaveLength(4);
    expect(licoesExercicios).toHaveLength(8);
  });

  it("explicações são só leitura paginada, sem perguntas", () => {
    for (const etapa of explicacoes) {
      expect(etapa.exercicios).toBeUndefined();
      expect(etapa.paginas!.length).toBeGreaterThanOrEqual(4);
      for (const pagina of etapa.paginas!) {
        expect(pagina.titulo.length).toBeGreaterThan(0);
        expect(pagina.paragrafos.length).toBeGreaterThan(0);
      }
    }
  });

  it("lições de exercícios são só perguntas: 48 exercícios no total", () => {
    const total = licoesExercicios.reduce((s, l) => s + l.exercicios!.length, 0);
    expect(total).toBe(48);
    for (const licao of licoesExercicios) {
      expect(licao.paginas).toBeUndefined();
      expect(licao.exercicios!.length).toBeGreaterThanOrEqual(5);
      expect(licao.exercicios!.length).toBeLessThanOrEqual(8);
    }
  });

  it("ids únicos e respostas válidas em todos os exercícios", () => {
    const ids = new Set<string>();
    for (const etapa of ETAPAS) {
      expect(ids.has(etapa.id)).toBe(false);
      ids.add(etapa.id);
      for (const ex of etapa.exercicios ?? []) {
        expect(ids.has(ex.id)).toBe(false);
        ids.add(ex.id);
        expect(ex.explicacao.length).toBeGreaterThan(0);
        if (ex.tipo === "completar") {
          expect(typeof ex.respostaNumero).toBe("number");
        } else {
          expect(ex.opcoes!.length).toBeGreaterThanOrEqual(2);
          expect(ex.respostaIndice!).toBeGreaterThanOrEqual(0);
          expect(ex.respostaIndice!).toBeLessThan(ex.opcoes!.length);
        }
      }
    }
  });

  it("exercícios variados: escolha, verdadeiro/falso e completar", () => {
    const tipos = new Set(
      licoesExercicios.flatMap((l) => l.exercicios!.map((e) => e.tipo))
    );
    expect(tipos).toEqual(new Set(["escolha", "verdadeiro-falso", "completar"]));
  });

  it("currículo cobre importância, medicamento, anestésico e checklist", () => {
    const texto = JSON.stringify(TRILHA).toLowerCase();
    expect(texto).toContain("odontopediatria");
    expect(texto).toContain("ibuprofeno");
    expect(texto).toContain("lidocaína");
    expect(texto).toContain("132 mg");
    expect(texto).toContain("antes");
    expect(texto).toContain("durante");
    expect(texto).toContain("depois");
    expect(texto).toContain("aspirar");
  });

  it("sem dias de sequência (streak) no progresso nem nas frases", () => {
    expect(PROGRESSO_VAZIO).not.toHaveProperty("streak");
    const frases = [...FRASES_COMEMORACAO, ...FRASES_SAIR].join(" ").toLowerCase();
    expect(frases).not.toContain("streak");
    expect(frases).not.toContain("sequência");
  });

  it("18 frases de comemoração diferentes e frases de sair variadas", () => {
    expect(FRASES_COMEMORACAO).toHaveLength(18);
    expect(new Set(FRASES_COMEMORACAO).size).toBe(18);
    expect(FRASES_SAIR.length).toBeGreaterThanOrEqual(8);
    expect(new Set(FRASES_SAIR).size).toBe(FRASES_SAIR.length);
  });

  it("sorteio nunca repete a última frase", () => {
    for (let i = 0; i < 200; i++) {
      expect(sortearFrase(FRASES_COMEMORACAO, FRASES_COMEMORACAO[0])).not.toBe(
        FRASES_COMEMORACAO[0]
      );
    }
  });

  it("etapas desbloqueiam em sequência", () => {
    expect(etapaLiberada(PROGRESSO_VAZIO, 0)).toBe(true);
    expect(etapaLiberada(PROGRESSO_VAZIO, 1)).toBe(false);
    const p = {
      ...PROGRESSO_VAZIO,
      concluidas: { [ETAPAS[0].id]: { acertos: 5, total: 5, xp: XP_EXPLICACAO, em: "2026-12-26" } },
    };
    expect(etapaLiberada(p, 1)).toBe(true);
    expect(etapaLiberada(p, 2)).toBe(false);
  });

  it("XP: explicação fixa; exercícios 10 por acerto e bônus ao gabaritar", () => {
    expect(XP_EXPLICACAO).toBeGreaterThan(0);
    expect(xpDaLicao(4, 6)).toBe(40);
    expect(xpDaLicao(6, 6)).toBe(80);
  });

  it("restaura exercício em andamento com resposta, feedback e acertos", () => {
    const etapa = licoesExercicios[0];
    const salvo = {
      etapaId: etapa.id,
      indice: 2,
      selecionada: 0,
      respostaTexto: "",
      verificado: true,
      acertos: 2,
    };
    expect(validarLicaoEmAndamento(salvo)).toEqual(salvo);
  });

  it("restaura página de explicação e resposta digitada ainda não verificada", () => {
    expect(
      validarLicaoEmAndamento({
        etapaId: explicacoes[0].id,
        indice: 3,
        selecionada: null,
        respostaTexto: "ignorado",
        verificado: null,
        acertos: 0,
      })
    ).toEqual({
      etapaId: explicacoes[0].id,
      indice: 3,
      selecionada: null,
      respostaTexto: "",
      verificado: null,
      acertos: 0,
    });

    const etapaCompletar = licoesExercicios.find((e) =>
      e.exercicios?.some((ex) => ex.tipo === "completar")
    )!;
    const indice = etapaCompletar.exercicios!.findIndex((ex) => ex.tipo === "completar");
    const salvo = {
      etapaId: etapaCompletar.id,
      indice,
      selecionada: null,
      respostaTexto: "1,76",
      verificado: null,
      acertos: Math.min(1, indice),
    };
    expect(validarLicaoEmAndamento(salvo)).toEqual(salvo);
  });

  it("descarta lição salva inválida em vez de restaurar estado impossível", () => {
    const etapa = licoesExercicios[0];
    const base = {
      etapaId: etapa.id,
      indice: 1,
      selecionada: 0,
      respostaTexto: "",
      verificado: null,
      acertos: 1,
    };
    expect(validarLicaoEmAndamento(null)).toBeNull();
    expect(validarLicaoEmAndamento({ ...base, etapaId: "removida" })).toBeNull();
    expect(validarLicaoEmAndamento({ ...base, indice: 99 })).toBeNull();
    expect(validarLicaoEmAndamento({ ...base, selecionada: 99 })).toBeNull();
    expect(validarLicaoEmAndamento({ ...base, acertos: 99 })).toBeNull();
    expect(
      validarLicaoEmAndamento({ ...base, indice: 2, selecionada: null, verificado: false })
    ).toBeNull();
  });
});
