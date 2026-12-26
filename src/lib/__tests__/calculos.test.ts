import { describe, it, expect } from "vitest";
import { medicamentos } from "../medicamentos";
import {
  calcularDose,
  calcularLimiteAnestesico,
  descreverLimiteVasoconstrictor,
  fmtNumero,
  pesagemDesatualizada,
  usoRealAnestesico,
  validarDataPesagem,
  validarParametros,
} from "../calculos";

describe("calcularDose", () => {
  const med = medicamentos.find((m) => m.id === "paracetamol")!;
  const ap = med.apresentacoes[0]; // 200 mg/mL

  it("calcula paracetamol corretamente", () => {
    const r = calcularDose({
      medicamento: med,
      apresentacaoId: ap.id,
      pesoKg: 10,
      idadeMeses: 60,
      doseMgKg: 15,
      dosesPorDia: 4,
      duracaoDias: 3,
    });
    expect(r.mgPorDose).toBe(150);
    expect(r.mlPorDose).toBe(0.75);
    expect(r.mgPorDia).toBe(600);
    expect(r.mgTotal).toBe(1800);
    expect(r.dentroDoLimite).toBe(true);
  });

  it("bloqueia dose acima do teto absoluto", () => {
    expect(() =>
      calcularDose({
        medicamento: med,
        apresentacaoId: ap.id,
        pesoKg: 100,
        idadeMeses: 180,
        doseMgKg: 15,
        dosesPorDia: 4,
        duracaoDias: 1,
      })
    ).toThrow(/teto absoluto/);
  });

  it("lança erro com dados ausentes", () => {
    expect(() =>
      calcularDose({
        medicamento: med,
        apresentacaoId: ap.id,
        pesoKg: 0,
        idadeMeses: 60,
        doseMgKg: 15,
        dosesPorDia: 4,
        duracaoDias: 3,
      })
    ).toThrow();
  });

  it("validarParametros retorna erros", () => {
    const erros = validarParametros({
      medicamento: med,
      apresentacaoId: ap.id,
      pesoKg: -1,
      doseMgKg: 0,
      dosesPorDia: 0,
      duracaoDias: 0,
    });
    expect(erros.length).toBeGreaterThan(0);
  });

  it("amoxicilina mL por dose", () => {
    const m = medicamentos.find((x) => x.id === "amoxicilina")!;
    const a = m.apresentacoes[0];
    const r = calcularDose({
      medicamento: m,
      apresentacaoId: a.id,
      pesoKg: 20,
      idadeMeses: 96,
      doseMgKg: 25,
      dosesPorDia: 2,
      duracaoDias: 7,
    });
    expect(r.mgPorDose).toBe(500);
    expect(r.mlPorDose).toBe(10);
  });
});
describe("fmtNumero (pt-BR)", () => {
  it("usa vírgula decimal e omite .0 desnecessário", () => {
    expect(fmtNumero(6.6)).toBe("6,6");
    expect(fmtNumero(36)).toBe("36");
    expect(fmtNumero(4.4)).toBe("4,4");
    expect(fmtNumero(15)).toBe("15");
    expect(fmtNumero(0.2)).toBe("0,2");
    expect(fmtNumero(0.018)).toBe("0,018");
  });
});

describe("lidocaína 2% 30 kg", () => {
  const med = medicamentos.find((m) => m.id === "lidocaina-epi")!;

  it("132 mg / 6,6 mL / até 3 tubetes, com limite de epinefrina no resultado", () => {
    const r = calcularDose({
      medicamento: med,
      apresentacaoId: med.apresentacoes[0].id,
      pesoKg: 30,
      idadeMeses: 120,
      doseMgKg: 4.4,
      dosesPorDia: 1,
      duracaoDias: 1,
    });
    expect(r.mgPorDose).toBe(132);
    expect(r.mlPorDose).toBe(6.6);
    expect(r.limiteAnestesico?.tubetes).toBe(3);
    expect(r.limiteAnestesico?.tubetesSalAnestesico).toBe(3);
    expect(r.limiteAnestesico?.vasoconstrictor?.mgMaximo).toBe(0.2);
    expect(r.limiteAnestesico?.vasoconstrictor?.tubetes).toBe(11);
    expect(descreverLimiteVasoconstrictor(r.limiteAnestesico)).toContain(
      "limite 0,2 mg por procedimento"
    );
  });

  it("calcularLimiteAnestesico expõe tubetes do sal e da epinefrina", () => {
    const limite = calcularLimiteAnestesico(med, 30)!;
    expect(limite.mgMaximo).toBe(132);
    expect(limite.mlMaximo).toBe(6.6);
    expect(limite.tubetes).toBe(3);
    expect(limite.vasoconstrictor?.tubetes).toBe(11);
  });
});

describe("ibuprofeno 10 mg/kg 20 kg", () => {
  it("200 mg/dose e 10 mL/dose na suspensão 100 mg/5 mL (teto 200 mg/dose <12 anos)", () => {
    const med = medicamentos.find((m) => m.id === "ibuprofeno")!;
    const ap = med.apresentacoes.find((a) => a.id === "ibuprofeno-susp")!;
    const r = calcularDose({
      medicamento: med,
      apresentacaoId: ap.id,
      pesoKg: 20,
      idadeMeses: 120,
      doseMgKg: 10,
      dosesPorDia: 3,
      duracaoDias: 3,
    });
    expect(r.mgPorDose).toBe(200);
    expect(r.mlPorDose).toBe(10);
    expect(r.limiteAnestesico).toBeUndefined();
  });
});

describe("data da última pesagem (obrigatória)", () => {
  const hoje = new Date("2026-12-26T12:00:00");

  it("sem data, bloqueia com mensagem clara", () => {
    expect(validarDataPesagem("", hoje)).toBe(
      "Informe a data da última pesagem para continuar."
    );
  });

  it("data de hoje e data passada são aceitas", () => {
    expect(validarDataPesagem("2026-12-26", hoje)).toBeNull();
    expect(validarDataPesagem("2026-12-20", hoje)).toBeNull();
  });

  it("data futura é recusada", () => {
    expect(validarDataPesagem("2026-12-27", hoje)).toContain("futura");
  });

  it("alerta de pesagem antiga continua valendo (>90 dias)", () => {
    expect(pesagemDesatualizada("2026-09-01", hoje)).toBe(true);
    expect(pesagemDesatualizada("2026-12-20", hoje)).toBe(false);
    expect(pesagemDesatualizada("", hoje)).toBe(false);
  });
});

describe("usoRealAnestesico", () => {
  it("articaína: 2 tubetes x 72 mg = 144 mg de 210 mg = 69%, não 100%", () => {
    expect(usoRealAnestesico(2, 72, 210)).toEqual({ mgUso: 144, percentual: 69 });
  });
  it("lidocaína: 3 tubetes x 36 mg = 108 mg de 132 mg = 82%", () => {
    expect(usoRealAnestesico(3, 36, 132)).toEqual({ mgUso: 108, percentual: 82 });
  });
  it("tubetes previstos menores reduzem o uso", () => {
    expect(usoRealAnestesico(1, 72, 210).percentual).toBe(34);
  });
});
