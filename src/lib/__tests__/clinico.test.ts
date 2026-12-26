import { describe, it, expect } from "vitest";
import { medicamentos } from "../medicamentos";
import {
  calcularDose,
  calcularLimiteAnestesico,
  descreverLimiteVasoconstrictor,
  tetoDipironaMgDia,
  validarParametros,
  volumePraticoMl,
} from "../calculos";
import {
  avaliarAlergia,
  avaliarCondicoes,
  avaliarMedicamentosEmUso,
  plausibilidadePesoIdade,
  riscoCardiovascular,
} from "../seguranca";

const med = (id: string) => medicamentos.find((m) => m.id === id)!;
const base = { pesoKg: 20, idadeMeses: 96, dosesPorDia: 2, duracaoDias: 5 };

describe("catálogo: fontes e concentrações", () => {
  it("nistatina, verniz e DFP são orientação, sem cálculo mg/kg", () => {
    for (const id of ["nistatina", "verniz-fluoretado", "diamino-fluoreto-prata"]) {
      const m = med(id);
      expect(m.topico).toBe(true);
      expect(m.doseMgKgPorDose.max).toBe(0);
      expect(m.orientacaoTopica?.length).toBeGreaterThan(2);
    }
    expect(med("nistatina").orientacaoTopica?.join(" ")).toContain("48 horas");
    expect(med("diamino-fluoreto-prata").orientacaoTopica?.join(" ")).toContain("escurece");
  });
  it("18 itens, todos com fonte e data de conferência", () => {
    expect(medicamentos).toHaveLength(18);
    for (const m of medicamentos) {
      expect(m.fonte.descricao.length).toBeGreaterThan(10);
      expect(m.fonte.conferidoEm).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
  it("dexametasona elixir é 0,1 mg/mL (0,5 mg/5 mL), não 0,5", () => {
    const ap = med("dexametasona").apresentacoes.find((a) => a.id === "dexa-elixir")!;
    expect(ap.concentracaoMgMl).toBe(0.1);
    const r = calcularDose({ medicamento: med("dexametasona"), apresentacaoId: ap.id, pesoKg: 20, idadeMeses: 96, doseMgKg: 0.2, dosesPorDia: 1, duracaoDias: 1 });
    expect(r.mgPorDose).toBe(4);
    expect(r.mlPorDose).toBe(40);
  });
  it("prednisolona tem 3 mg/mL principal e 1 mg/mL diferenciada", () => {
    const aps = med("prednisolona").apresentacoes;
    expect(aps[0].concentracaoMgMl).toBe(3);
    expect(aps[1].concentracaoMgMl).toBe(1);
    const r = calcularDose({ medicamento: med("prednisolona"), apresentacaoId: aps[0].id, pesoKg: 20, idadeMeses: 96, doseMgKg: 1, dosesPorDia: 1, duracaoDias: 2 });
    expect(r.mlPorDose).toBeCloseTo(6.667, 2);
  });
  it("prilocaína brasileira: teto 4,5 mg/kg (bula), não 6", () => {
    expect(med("prilocaína-felypressina").doseMgKgPorDose.max).toBe(4.5);
  });
});

describe("idade/peso mínimos de bula bloqueiam", () => {
  it("articaína <4 anos bloqueia; ibuprofeno <6 meses; dipirona <3 meses ou <5 kg", () => {
    expect(validarParametros({ medicamento: med("articaina-epi"), apresentacaoId: "articaina-tubo", pesoKg: 15, idadeMeses: 36, doseMgKg: 7, dosesPorDia: 1, duracaoDias: 1 }).join(" ")).toContain("abaixo de 4 anos");
    expect(validarParametros({ medicamento: med("ibuprofeno"), apresentacaoId: "ibuprofeno-susp", pesoKg: 7, idadeMeses: 4, doseMgKg: 5, dosesPorDia: 3, duracaoDias: 2 }).join(" ")).toContain("abaixo de 6 meses");
    expect(validarParametros({ medicamento: med("dipirona"), apresentacaoId: "dipirona-gotas", pesoKg: 6, idadeMeses: 2, doseMgKg: 10, dosesPorDia: 3, duracaoDias: 2 }).join(" ")).toContain("abaixo de 3 meses");
    expect(validarParametros({ medicamento: med("dipirona"), apresentacaoId: "dipirona-gotas", pesoKg: 4.5, idadeMeses: 12, doseMgKg: 10, dosesPorDia: 3, duracaoDias: 2 }).join(" ")).toContain("abaixo de 5 kg");
  });
  it("idade é obrigatória", () => {
    expect(validarParametros({ medicamento: med("paracetamol"), apresentacaoId: "paracetamol-susp", pesoKg: 20, doseMgKg: 10, dosesPorDia: 4, duracaoDias: 2 }).join(" ")).toContain("Idade é obrigatória");
  });
  it("paracetamol comprimido <12 anos bloqueia", () => {
    expect(validarParametros({ medicamento: med("paracetamol"), apresentacaoId: "paracetamol-comp500", pesoKg: 30, idadeMeses: 96, doseMgKg: 15, dosesPorDia: 4, duracaoDias: 2 }).join(" ")).toContain("abaixo de 12 anos");
  });
  it("tópicos não calculam mg/kg", () => {
    expect(validarParametros({ medicamento: med("clorexidina"), apresentacaoId: "clor-sol", pesoKg: 20, idadeMeses: 96, doseMgKg: 0, dosesPorDia: 2, duracaoDias: 7 }).join(" ")).toContain("uso tópico");
  });
});

describe("regimes e tetos", () => {
  it("amoxi+clavulanato trava apresentação↔intervalo", () => {
    const m = med("amoxicilina-clavulanato");
    expect(validarParametros({ medicamento: m, apresentacaoId: "amoxclav-250", ...base, doseMgKg: 15, dosesPorDia: 2 }).join(" ")).toContain("cada 8 h");
    expect(validarParametros({ medicamento: m, apresentacaoId: "amoxclav-400", ...base, doseMgKg: 20, dosesPorDia: 3 }).join(" ")).toContain("cada 12 h");
    expect(validarParametros({ medicamento: m, apresentacaoId: "amoxclav-400", ...base, doseMgKg: 22.5, dosesPorDia: 2 })).toEqual([]);
  });
  it("azitromicina: esquema 10 + 5×4, sem 10 mg/kg por 7 dias", () => {
    const m = med("azitromicina");
    const r = calcularDose({ medicamento: m, apresentacaoId: "azitro-susp", pesoKg: 20, idadeMeses: 96, doseMgKg: 10, dosesPorDia: 1, duracaoDias: 5 });
    expect(r.esquema?.[0].mg).toBe(200);
    expect(r.esquema?.[1].mg).toBe(100);
    expect(r.mgTotal).toBe(600);
    expect(() => calcularDose({ medicamento: m, apresentacaoId: "azitro-susp", pesoKg: 20, idadeMeses: 96, doseMgKg: 10, dosesPorDia: 1, duracaoDias: 7 })).toThrow();
  });
  it("profilaxia endocardite: 50 mg/kg dose única, teto 2 g", () => {
    const r = calcularDose({ medicamento: med("amoxicilina"), apresentacaoId: "amox-500", pesoKg: 20, idadeMeses: 96, doseMgKg: 50, dosesPorDia: 1, duracaoDias: 1, profilaxiaEndocardite: true });
    expect(r.mgPorDose).toBe(1000);
    const grande = calcularDose({ medicamento: med("amoxicilina"), apresentacaoId: "amox-500", pesoKg: 60, idadeMeses: 180, doseMgKg: 50, dosesPorDia: 1, duracaoDias: 1, profilaxiaEndocardite: true });
    expect(grande.mgPorDose).toBe(2000);
  });
  it("amoxicilina odontogênica abaixo de 40 mg/kg/dia alerta subdose", () => {
    expect(validarParametros({ medicamento: med("amoxicilina"), apresentacaoId: "amox-250", ...base, doseMgKg: 12.5, dosesPorDia: 2 }).length).toBeGreaterThan(0);
  });
  it("paracetamol: 15 mg/kg × 5 doses = 75 mg/kg/dia, sem contradição", () => {
    const r = calcularDose({ medicamento: med("paracetamol"), apresentacaoId: "paracetamol-susp", pesoKg: 20, idadeMeses: 96, doseMgKg: 15, dosesPorDia: 5, duracaoDias: 2 });
    expect(r.mgPorDia).toBe(1500);
  });
  it("ibuprofeno: teto 200 mg/dose e 800 mg/dia (<12 anos)", () => {
    expect(validarParametros({ medicamento: med("ibuprofeno"), apresentacaoId: "ibuprofeno-susp", pesoKg: 30, idadeMeses: 120, doseMgKg: 10, dosesPorDia: 3, duracaoDias: 2 }).join(" ")).toContain("200 mg/dose");
  });
  it("dipirona: teto por faixa de peso da bula", () => {
    expect(tetoDipironaMgDia(20)).toBe(1500);
    expect(tetoDipironaMgDia(8)).toBe(500);
    expect(tetoDipironaMgDia(45)).toBe(3000);
  });
  it("clindamicina: faixa oral 12–24 mg/kg/dia", () => {
    const r = calcularDose({ medicamento: med("clindamicina"), apresentacaoId: "clinda-susp", pesoKg: 20, idadeMeses: 96, doseMgKg: 6, dosesPorDia: 4, duracaoDias: 5 });
    expect(r.mgPorDia).toBe(480);
  });
});

describe("formas: gotas, comprimido, volume prático, frascos", () => {
  it("gotas mostram nº de gotas; comprimido mostra fração, não mL", () => {
    const gotas = calcularDose({ medicamento: med("ibuprofeno"), apresentacaoId: "ibuprofeno-gotas", pesoKg: 20, idadeMeses: 96, doseMgKg: 10, dosesPorDia: 3, duracaoDias: 2 });
    expect(gotas.mlPorDose).toBe(4);
    expect(gotas.gotasPorDose).toBe(40);
    const comp = calcularDose({ medicamento: med("paracetamol"), apresentacaoId: "paracetamol-comp500", pesoKg: 40, idadeMeses: 156, doseMgKg: 12.5, dosesPorDia: 4, duracaoDias: 2 });
    expect(comp.mlPorDose).toBe(0);
    expect(comp.comprimidosPorDose).toBe(1);
  });
  it("volume prático e frascos estimados", () => {
    expect(volumePraticoMl(0.737)).toBe(0.7);
    expect(volumePraticoMl(6.6)).toBe(6.5);
    const r = calcularDose({ medicamento: med("amoxicilina"), apresentacaoId: "amox-250", pesoKg: 20, idadeMeses: 96, doseMgKg: 25, dosesPorDia: 2, duracaoDias: 7 });
    expect(r.mlTotal).toBe(140);
    expect(r.frascosEstimados).toBe(1);
  });
});

describe("epinefrina e tubete parcial", () => {
  it("saudável 0,2 mg; cardiopata 0,04 mg (2 tubetes), sem mg/kg", () => {
    const saudavel = calcularLimiteAnestesico(med("lidocaina-epi"), 8)!;
    expect(saudavel.vasoconstrictor?.mgMaximo).toBe(0.2);
    const risco = calcularLimiteAnestesico(med("lidocaina-epi"), 30, undefined, { riscoCardiovascular: true })!;
    expect(risco.vasoconstrictor?.mgMaximo).toBe(0.04);
    expect(risco.vasoconstrictor?.tubetes).toBe(2);
    expect(risco.tubetes).toBe(2);
    expect(descreverLimiteVasoconstrictor(risco)).toContain("teto reduzido");
  });
  it("8 kg lidocaína: tubete parcial, até 1,76 mL", () => {
    const limite = calcularLimiteAnestesico(med("lidocaina-epi"), 8)!;
    expect(limite.mgMaximo).toBe(35.2);
    expect(limite.mlMaximo).toBe(1.76);
    expect(limite.tubetes).toBe(0);
    expect(limite.tubeteParcial).toBe(true);
  });
  it("felypressina: sem teto saudável; risco máx. 0,27 UI (5 tubetes)", () => {
    const m = med("prilocaína-felypressina");
    expect(calcularLimiteAnestesico(m, 30)?.vasoconstrictor?.mgMaximo).toBeNull();
    const risco = calcularLimiteAnestesico(m, 60, undefined, { riscoCardiovascular: true })!;
    expect(risco.vasoconstrictor?.mgMaximo).toBe(0.27);
    expect(risco.vasoconstrictor?.tubetes).toBe(5);
  });
});

describe("alergias por classe, condições e medicamentos em uso", () => {
  it("penicilina bloqueia amoxicilina; AINE bloqueia ibuprofeno; metamizol bloqueia dipirona", () => {
    expect(avaliarAlergia(med("amoxicilina"), "alergia a penicilina").bloqueios.length).toBe(1);
    expect(avaliarAlergia(med("amoxicilina-clavulanato"), "beta-lactâmico").bloqueios.length).toBe(1);
    expect(avaliarAlergia(med("ibuprofeno"), "aspirina").bloqueios.length).toBe(1);
    expect(avaliarAlergia(med("dipirona"), "metamizol").bloqueios.length).toBe(1);
  });
  it("sulfito alerta epinefrina; outro amida alerta", () => {
    expect(avaliarAlergia(med("lidocaina-epi"), "sulfito").alertas.join(" ")).toContain("metabissulfito");
    expect(avaliarAlergia(med("mepivacaina"), "lidocaína").alertas.join(" ")).toContain("amida");
    expect(avaliarAlergia(med("mepivacaina"), "sulfito").alertas.join(" ")).toContain("não usa metabissulfito");
  });
  it("condições: dengue bloqueia ibuprofeno; cardiopatia reduz epinefrina", () => {
    expect(avaliarCondicoes(med("ibuprofeno"), "dengue").bloqueios.length).toBe(1);
    expect(riscoCardiovascular("cardiopatia congênita")).toBe(true);
    expect(riscoCardiovascular("asma leve")).toBe(false);
  });
  it("medicamentos em uso: duplicação de paracetamol/AINE", () => {
    expect(avaliarMedicamentosEmUso(med("paracetamol"), "Tylenol").join(" ")).toContain("duplicação");
    expect(avaliarMedicamentosEmUso(med("ibuprofeno"), "diclofenaco").join(" ")).toContain("dois AINEs");
  });
  it("plausibilidade peso×idade pega erro grosseiro", () => {
    expect(plausibilidadePesoIdade(150, 96)).not.toBeNull();
    expect(plausibilidadePesoIdade(25, 96)).toBeNull();
  });
});
