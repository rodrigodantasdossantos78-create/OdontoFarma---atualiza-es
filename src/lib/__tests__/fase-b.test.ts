import { describe, it, expect } from "vitest";
import { medicamentos } from "../medicamentos";
import { calcularDose, usoDoTetoDiario } from "../calculos";
import { diaLocalISO, formatarDataHoraLocal } from "../datas";
import { fundoLoginDeveAnimar } from "../fundo-login";
import {
  ETAPAS,
  mesclarProgressos,
  normalizarProgresso,
  progressoTemConteudo,
  type ProgressoTrilha,
} from "../trilha";

const med = (id: string) => medicamentos.find((m) => m.id === id)!;

describe("datas ISO formatadas no aparelho, com hora (item 8)", () => {
  it("noite no Brasil não vira o dia seguinte (servidor em UTC)", () => {
    // 2026-12-27T00:30Z = 26/12 às 21:30 em America/Sao_Paulo.
    expect(formatarDataHoraLocal("2026-12-27T00:30:00.000Z", "America/Sao_Paulo")).toBe(
      "26/12/2026 às 21:30"
    );
    expect(diaLocalISO("2026-12-27T00:30:00.000Z", "America/Sao_Paulo")).toBe("2026-12-26");
  });

  it("legado dd/mm/aaaa continua legível e filtrável", () => {
    expect(formatarDataHoraLocal("26/12/2026")).toBe("26/12/2026");
    expect(diaLocalISO("26/12/2026")).toBe("2026-12-26");
  });

  it("vazio/inválido não inventa data", () => {
    expect(formatarDataHoraLocal("")).toBe("");
    expect(formatarDataHoraLocal(null)).toBe("");
    expect(formatarDataHoraLocal("não é data")).toBe("");
    expect(diaLocalISO(undefined)).toBe("");
  });
});

describe("fundo do login (item 10)", () => {
  it("só anima com aba visível e sem movimento reduzido", () => {
    expect(fundoLoginDeveAnimar({ abaOculta: false, movimentoReduzido: false })).toBe(true);
    expect(fundoLoginDeveAnimar({ abaOculta: true, movimentoReduzido: false })).toBe(false);
    expect(fundoLoginDeveAnimar({ abaOculta: false, movimentoReduzido: true })).toBe(false);
    expect(fundoLoginDeveAnimar({ abaOculta: true, movimentoReduzido: true })).toBe(false);
  });
});

describe("progresso do Aprender na conta (item 9)", () => {
  const etapaA = ETAPAS[0].id;
  const etapaB = ETAPAS[1].id;
  const progresso = (
    concluidas: ProgressoTrilha["concluidas"]
  ): ProgressoTrilha => ({
    xp: Object.values(concluidas).reduce((s, r) => s + r.xp, 0),
    concluidas,
    ultimaFrase: null,
    ultimaFraseSair: null,
  });

  it("mescla aparelho + conta sem perder etapa de nenhum lado", () => {
    const aparelho = progresso({ [etapaA]: { acertos: 5, total: 5, xp: 30, em: "2026-12-20" } });
    const conta = progresso({ [etapaB]: { acertos: 4, total: 6, xp: 40, em: "2026-12-21" } });
    const mesclado = mesclarProgressos(aparelho, conta);
    expect(Object.keys(mesclado.concluidas).sort()).toEqual([etapaA, etapaB].sort());
    expect(mesclado.xp).toBe(70);
    expect(progressoTemConteudo(mesclado)).toBe(true);
  });

  it("na mesma etapa fica o melhor resultado", () => {
    const aparelho = progresso({ [etapaA]: { acertos: 3, total: 6, xp: 30, em: "2026-12-20" } });
    const conta = progresso({ [etapaA]: { acertos: 6, total: 6, xp: 80, em: "2026-12-21" } });
    const mesclado = mesclarProgressos(aparelho, conta);
    expect(mesclado.concluidas[etapaA]).toMatchObject({ acertos: 6, xp: 80 });
    expect(mesclado.xp).toBe(80);
  });

  it("normaliza dado estranho da conta sem quebrar", () => {
    expect(normalizarProgresso(null).xp).toBe(0);
    expect(normalizarProgresso("lixo").concluidas).toEqual({});
    const estranho = normalizarProgresso({
      xp: 999999,
      concluidas: {
        "etapa-que-nao-existe": { acertos: 9, total: 9, xp: 999, em: "2026-01-01" },
        [etapaA]: { acertos: -2, total: "x", xp: 30, em: 42 },
      },
    });
    expect(Object.keys(estranho.concluidas)).toEqual([etapaA]);
    expect(estranho.concluidas[etapaA]).toMatchObject({ acertos: 0, total: 0, xp: 30, em: "" });
    // XP recalculado das etapas: não inventa XP sem etapa concluída.
    expect(estranho.xp).toBe(30);
  });
});

describe("dose ao vivo: percentual do teto (P1)", () => {
  it("amoxicilina na dose máxima = 100% do teto, com aviso de >90%", () => {
    const uso = usoDoTetoDiario({
      medicamento: med("amoxicilina"),
      pesoKg: 20,
      doseMgKg: 25,
      dosesPorDia: 2,
    })!;
    expect(uso.mgPorDia).toBe(1000);
    expect(uso.tetoMgPorDia).toBe(1000);
    expect(uso.percentual).toBe(100);
    expect(uso.pertoDoTeto).toBe(true);
    expect(uso.acimaDoTeto).toBe(false);
  });

  it("dose baixa não avisa; acima do teto marca acima", () => {
    const baixo = usoDoTetoDiario({
      medicamento: med("amoxicilina"),
      pesoKg: 20,
      doseMgKg: 20,
      dosesPorDia: 2,
    })!;
    expect(baixo.percentual).toBe(80);
    expect(baixo.pertoDoTeto).toBe(false);
    const alto = usoDoTetoDiario({
      medicamento: med("amoxicilina"),
      pesoKg: 20,
      doseMgKg: 30,
      dosesPorDia: 2,
    })!;
    expect(alto.percentual).toBe(120);
    expect(alto.acimaDoTeto).toBe(true);
  });

  it("teto absoluto manda quando é menor que o mg/kg/dia", () => {
    // Paracetamol 60 kg: 75 mg/kg/dia daria 4500, mas o absoluto é 4000.
    const uso = usoDoTetoDiario({
      medicamento: med("paracetamol"),
      pesoKg: 60,
      doseMgKg: 15,
      dosesPorDia: 4,
    })!;
    expect(uso.tetoMgPorDia).toBe(4000);
    expect(uso.percentual).toBe(90);
  });

  it("sem dados completos ou anestésico: null", () => {
    expect(
      usoDoTetoDiario({ medicamento: med("amoxicilina"), pesoKg: 0, doseMgKg: 25, dosesPorDia: 2 })
    ).toBeNull();
    expect(
      usoDoTetoDiario({ medicamento: med("lidocaina-epi"), pesoKg: 20, doseMgKg: 4.4, dosesPorDia: 1 })
    ).toBeNull();
  });
});

describe("resultado honesto e alertas práticos (P1)", () => {
  it("antibiótico > 7 dias avisa reavaliar em 48–72 h e tira o selo limpo", () => {
    const m = med("amoxicilina");
    const r = calcularDose({
      medicamento: m,
      apresentacaoId: m.apresentacoes[1].id,
      pesoKg: 20,
      idadeMeses: 96,
      doseMgKg: 20,
      dosesPorDia: 2,
      duracaoDias: 10,
    });
    expect(r.alertas.join(" ")).toMatch(/48–72 h/);
    expect(r.dentroDoLimite).toBe(false);
  });

  it("antibiótico de 7 dias não gera o aviso de duração", () => {
    const m = med("amoxicilina");
    const r = calcularDose({
      medicamento: m,
      apresentacaoId: m.apresentacoes[1].id,
      pesoKg: 20,
      idadeMeses: 96,
      doseMgKg: 20,
      dosesPorDia: 2,
      duracaoDias: 7,
    });
    expect(r.alertas.join(" ")).not.toMatch(/48–72 h/);
  });

  it("pesagem antiga e alerta confirmado entram no resultado", () => {
    const m = med("paracetamol");
    const antiga = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const r = calcularDose({
      medicamento: m,
      apresentacaoId: m.apresentacoes[1].id,
      pesoKg: 20,
      idadeMeses: 96,
      doseMgKg: 10,
      dosesPorDia: 3,
      duracaoDias: 2,
      dataPesagem: antiga,
      alertasAdicionais: ["Alerta de segurança revisado."],
    });
    expect(r.alertas.join(" ")).toMatch(/mais de 90 dias/);
    expect(r.alertas).toContain("Alerta de segurança revisado.");
    expect(r.dentroDoLimite).toBe(false);
  });

  it("volume prático arredondado avisa o equivalente em mg e o desvio", () => {
    // Ibuprofeno suspensão 20 mg/mL: 5 mg/kg × 3,4 kg = 17 mg = 0,85 mL;
    // prático 0,9 mL = 18 mg (+6%).
    const m = med("ibuprofeno");
    const susp = m.apresentacoes.find((a) => a.forma === "liquido")!;
    const r = calcularDose({
      medicamento: m,
      apresentacaoId: susp.id,
      pesoKg: 3.4,
      idadeMeses: 12,
      doseMgKg: 5,
      dosesPorDia: 3,
      duracaoDias: 2,
    });
    expect(r.mlPraticoPorDose).toBe(0.9);
    expect(r.alertas.join(" ")).toMatch(/Volume prático de 0,9 mL equivale a 18 mg\/dose \(\+6%/);
    expect(r.dentroDoLimite).toBe(false);
  });

  it("volume alto por dose avisa e tira o selo limpo", () => {
    const m = med("dexametasona");
    const r = calcularDose({
      medicamento: m,
      apresentacaoId: m.apresentacoes[0].id,
      pesoKg: 13,
      idadeMeses: 72,
      doseMgKg: 0.15,
      dosesPorDia: 1,
      duracaoDias: 1,
    });
    // 1,95 mg em 0,1 mg/mL = 19,5 mL.
    expect(r.alertas.join(" ")).toMatch(/Volume por dose alto/);
    expect(r.dentroDoLimite).toBe(false);
  });

  it("gotas com desvio grande avisa; contagem alta também", () => {
    // Ibuprofeno gotas 5 mg/gota: 5 mg/kg × 9,5 kg = 47,5 mg = 9,5 gotas;
    // arredonda para 10 gotas = 50 mg (+5%).
    const ibu = med("ibuprofeno");
    const gotas = ibu.apresentacoes.find((a) => a.forma === "gotas")!;
    const r = calcularDose({
      medicamento: ibu,
      apresentacaoId: gotas.id,
      pesoKg: 9.5,
      idadeMeses: 24,
      doseMgKg: 5,
      dosesPorDia: 3,
      duracaoDias: 2,
    });
    expect(r.gotasPorDose).toBe(10);
    expect(r.alertas.join(" ")).toMatch(/10 gotas equivalem a 50 mg\/dose/);
    // Gotas não têm volume prático de seringa.
    expect(r.mlPraticoPorDose).toBeUndefined();

    // Dipirona 15 mg/kg × 55 kg = 825 mg = 33 gotas: contagem propensa a erro.
    const dip = med("dipirona");
    const r2 = calcularDose({
      medicamento: dip,
      apresentacaoId: dip.apresentacoes[0].id,
      pesoKg: 55,
      idadeMeses: 144,
      doseMgKg: 15,
      dosesPorDia: 3,
      duracaoDias: 2,
    });
    expect(r2.gotasPorDose).toBe(33);
    expect(r2.alertas.join(" ")).toMatch(/contar tanta gota/);
  });

  it("fração de comprimido difícil avisa e tira o selo limpo", () => {
    const m = med("dexametasona");
    const comp = m.apresentacoes.find((a) => a.forma === "comprimido")!;
    const r = calcularDose({
      medicamento: m,
      apresentacaoId: comp.id,
      pesoKg: 20,
      idadeMeses: 120,
      doseMgKg: 0.15,
      dosesPorDia: 1,
      duracaoDias: 1,
    });
    // 3 mg / 4 mg = 0,75 comprimido: fração simples (três quartos).
    expect(r.comprimidosPorDose).toBe(0.75);
    expect(r.alertas.join(" ")).toMatch(/sulcado/);
    expect(r.dentroDoLimite).toBe(false);
  });

  it("dose perto do teto entra como alerta do resultado", () => {
    const m = med("amoxicilina");
    const r = calcularDose({
      medicamento: m,
      apresentacaoId: m.apresentacoes[1].id,
      pesoKg: 20,
      idadeMeses: 96,
      doseMgKg: 25,
      dosesPorDia: 2,
      duracaoDias: 5,
    });
    expect(r.alertas.join(" ")).toMatch(/100% do teto/);
    expect(r.dentroDoLimite).toBe(false);
  });
});
