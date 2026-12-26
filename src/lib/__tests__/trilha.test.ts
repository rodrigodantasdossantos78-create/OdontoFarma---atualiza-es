import { describe, it, expect } from "vitest";
import {
  FRASES_COMEMORACAO,
  FRASES_SAIR,
  LICOES,
  PROGRESSO_VAZIO,
  TRILHA,
  atualizarStreak,
  licaoLiberada,
  sortearFrase,
  xpDaLicao,
} from "../trilha";

describe("trilha gamificada", () => {
  it("tem 3 unidades, 12 lições e 72 exercícios jogáveis", () => {
    expect(TRILHA).toHaveLength(3);
    expect(LICOES).toHaveLength(12);
    const total = LICOES.reduce((s, l) => s + l.exercicios.length, 0);
    expect(total).toBe(72);
    for (const licao of LICOES) {
      expect(licao.exercicios.length).toBeGreaterThanOrEqual(5);
      expect(licao.exercicios.length).toBeLessThanOrEqual(8);
    }
  });

  it("ids únicos e respostas válidas em todos os exercícios", () => {
    const ids = new Set<string>();
    for (const licao of LICOES) {
      expect(ids.has(licao.id)).toBe(false);
      ids.add(licao.id);
      for (const ex of licao.exercicios) {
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
    const tipos = new Set(LICOES.flatMap((l) => l.exercicios.map((e) => e.tipo)));
    expect(tipos).toEqual(new Set(["escolha", "verdadeiro-falso", "completar"]));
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

  it("lições desbloqueiam em sequência", () => {
    expect(licaoLiberada(PROGRESSO_VAZIO, 0)).toBe(true);
    expect(licaoLiberada(PROGRESSO_VAZIO, 1)).toBe(false);
    const p = {
      ...PROGRESSO_VAZIO,
      concluidas: { [LICOES[0].id]: { acertos: 6, total: 6, xp: 80, em: "2026-12-26" } },
    };
    expect(licaoLiberada(p, 1)).toBe(true);
    expect(licaoLiberada(p, 2)).toBe(false);
  });

  it("XP: 10 por acerto e bônus ao gabaritar", () => {
    expect(xpDaLicao(4, 6)).toBe(40);
    expect(xpDaLicao(6, 6)).toBe(80);
  });

  it("streak soma em dias seguidos e reinicia após falha", () => {
    const hoje = new Date("2026-12-26T12:00:00");
    expect(atualizarStreak({ dias: 0, ultimoDia: null }, hoje).dias).toBe(1);
    expect(atualizarStreak({ dias: 3, ultimoDia: "2026-12-25" }, hoje).dias).toBe(4);
    expect(atualizarStreak({ dias: 3, ultimoDia: "2026-12-26" }, hoje).dias).toBe(3);
    expect(atualizarStreak({ dias: 3, ultimoDia: "2026-12-20" }, hoje).dias).toBe(1);
  });
});
