import { describe, it, expect } from "vitest";
import { medicamentos } from "../medicamentos";
import { avaliarAlergia, avaliarCondicoes, avaliarMedicamentosEmUso } from "../seguranca";
import {
  CHIPS_ALERGIAS,
  CHIPS_CONDICOES,
  CHIPS_EM_USO,
  PERFIL_SEGURANCA_VAZIO,
  alternarChip,
  assinaturaPerfil,
  avaliarProduto,
  conflitoNenhuma,
  grupoRespondido,
  perguntasPendentes,
  type PerfilSeguranca,
} from "../perfil-seguranca";
import {
  avaliarItensReceita,
  itemManual,
  opcoesDose,
  opcoesDuracao,
  opcoesIntervalo,
} from "../receita";

const med = (id: string) => medicamentos.find((m) => m.id === id)!;
const perfil = (parcial: Partial<PerfilSeguranca>): PerfilSeguranca => ({
  alergias: { chips: ["nenhuma"], texto: "" },
  condicoes: { chips: ["nenhuma"], texto: "" },
  emUso: { chips: ["nenhum"], texto: "" },
  ...parcial,
});

describe("Fase A/1: bloqueio de alergia estruturado em Receitas", () => {
  it("penicilina (chip) + amoxicilina = bloqueio, sem depender da palavra 'bloqueado'", () => {
    const p = perfil({ alergias: { chips: ["penicilina"], texto: "" } });
    const r = avaliarItensReceita(
      [{ medicamentoId: "amoxicilina", medicamento: "Amoxicilina", apresentacaoId: "amox-250", indicacao: "Infecção odontogênica" }],
      p, 96, 20
    );
    expect(r.bloqueios.length).toBeGreaterThan(0);
    expect(r.bloqueios[0].nivel).toBe("bloqueio");
    expect(r.bloqueios[0].rotulo).toBe("penicilina");
  });
  it("penicilina em texto livre também bloqueia amoxi+clavulanato", () => {
    const p = perfil({ alergias: { chips: [], texto: "alergia a penicilina" } });
    const r = avaliarItensReceita(
      [{ medicamentoId: "amoxicilina-clavulanato", medicamento: "Amoxicilina + Clavulanato", apresentacaoId: "amoxclav-400", indicacao: "Infecção odontogênica" }],
      p, 96, 20
    );
    expect(r.bloqueios.length).toBeGreaterThan(0);
  });
  it("sem alergia registrada, amoxicilina com indicação não bloqueia", () => {
    const r = avaliarItensReceita(
      [{ medicamentoId: "amoxicilina", medicamento: "Amoxicilina", apresentacaoId: "amox-250", indicacao: "Infecção odontogênica" }],
      perfil({}), 96, 20
    );
    expect(r.bloqueios).toEqual([]);
  });
});

describe("Fase A/4: negação e marcas/sinônimos no texto livre", () => {
  it("'sem alergia a penicilina' não bloqueia amoxicilina", () => {
    expect(avaliarAlergia(med("amoxicilina"), "sem alergia a penicilina").bloqueios).toEqual([]);
    expect(avaliarAlergia(med("amoxicilina"), "nega alergia a penicilina, refere alergia a dipirona").bloqueios).toEqual([]);
    expect(avaliarAlergia(med("dipirona"), "nega alergia a penicilina, refere alergia a dipirona").bloqueios.length).toBeGreaterThan(0);
    expect(avaliarAlergia(med("amoxicilina"), "penicilina negada").bloqueios).toEqual([]);
    expect(avaliarCondicoes(med("ibuprofeno"), "sem dengue, sem asma").bloqueios).toEqual([]);
    expect(avaliarCondicoes(med("ibuprofeno"), "sem dengue, mas com asma").alertas.join(" ")).toContain("Asma");
    expect(avaliarMedicamentosEmUso(med("paracetamol"), "não usa paracetamol")).toEqual([]);
  });
  it("marcas viram princípio: Novalgina, Benzetacil, Xylocaína, AAS, Tylenol", () => {
    expect(avaliarAlergia(med("dipirona"), "alergia a Novalgina").bloqueios.length).toBeGreaterThan(0);
    expect(avaliarAlergia(med("amoxicilina"), "alergia a Benzetacil").bloqueios.length).toBeGreaterThan(0);
    expect(avaliarAlergia(med("lidocaina-epi"), "alergia a Xylocaína").bloqueios.length).toBeGreaterThan(0);
    expect(avaliarAlergia(med("mepivacaina"), "alergia a Xylocaína").alertas.join(" ")).toContain("amida");
    expect(avaliarAlergia(med("ibuprofeno"), "alergia a AAS").bloqueios.length).toBeGreaterThan(0);
    expect(avaliarAlergia(med("dipirona"), "metamizol").bloqueios.length).toBeGreaterThan(0);
    expect(avaliarMedicamentosEmUso(med("paracetamol"), "usa Tylenol").join(" ")).toContain("duplicação");
    expect(avaliarMedicamentosEmUso(med("dipirona"), "usa Novalgina").join(" ")).toContain("duplicação");
    expect(avaliarAlergia(med("dipirona"), "sem alergia a Novalgina").bloqueios).toEqual([]);
  });
});

describe("Fase A/4: chips estruturados", () => {
  it("listas completas pedidas", () => {
    expect(CHIPS_ALERGIAS).toHaveLength(22);
    expect(CHIPS_CONDICOES).toHaveLength(20);
    expect(CHIPS_EM_USO).toHaveLength(10);
  });
  it("'Nenhuma/Nenhum' é exclusivo nos dois sentidos", () => {
    let sel = alternarChip(CHIPS_ALERGIAS, [], "penicilina");
    sel = alternarChip(CHIPS_ALERGIAS, sel, "dipirona");
    expect(sel).toEqual(["penicilina", "dipirona"]);
    sel = alternarChip(CHIPS_ALERGIAS, sel, "nenhuma");
    expect(sel).toEqual(["nenhuma"]);
    sel = alternarChip(CHIPS_ALERGIAS, sel, "asma" in CHIPS_ALERGIAS ? "asma" : "sulfito");
    expect(sel).toEqual(["sulfito"]);
    expect(alternarChip(CHIPS_EM_USO, ["nenhum"], "paracetamol")).toEqual(["paracetamol"]);
    expect(alternarChip(CHIPS_CONDICOES, ["asma"], "asma")).toEqual([]);
  });
  it("campo vazio ≠ nenhuma: pergunta pendente; 'Outra' sem texto também", () => {
    expect(grupoRespondido(CHIPS_ALERGIAS, { chips: [], texto: "" })).toBe(false);
    expect(grupoRespondido(CHIPS_ALERGIAS, { chips: ["nenhuma"], texto: "" })).toBe(true);
    expect(grupoRespondido(CHIPS_ALERGIAS, { chips: ["outra"], texto: "" })).toBe(false);
    expect(grupoRespondido(CHIPS_ALERGIAS, { chips: ["outra"], texto: "camarão" })).toBe(true);
    expect(perguntasPendentes(PERFIL_SEGURANCA_VAZIO)).toHaveLength(3);
    expect(perguntasPendentes(perfil({}))).toEqual([]);
  });
  it("conflito 'nenhuma' + texto afirmando alergia", () => {
    expect(conflitoNenhuma(CHIPS_ALERGIAS, { chips: ["nenhuma"], texto: "alergia a penicilina" })).toBe(true);
    expect(conflitoNenhuma(CHIPS_ALERGIAS, { chips: ["nenhuma"], texto: "sem alergia a penicilina" })).toBe(false);
  });
  it("assinatura muda ao editar chip ou texto (reset da confirmação)", () => {
    const a = assinaturaPerfil(perfil({}));
    const b = assinaturaPerfil(perfil({ alergias: { chips: ["penicilina"], texto: "" } }));
    const c = assinaturaPerfil(perfil({ emUso: { chips: ["nenhum"], texto: "Tylenol" } }));
    expect(a).not.toBe(b);
    expect(a).not.toBe(c);
  });
});

describe("Fase A/2: badge pré-calculado por produto", () => {
  it("Bloqueado: penicilina / Revisar: asma / Revisar: sulfito / cardiopata", () => {
    const pPen = perfil({ alergias: { chips: ["penicilina"], texto: "" } });
    expect(avaliarProduto(med("amoxicilina"), pPen, 96, 20).badge).toEqual({ nivel: "bloqueio", texto: "Bloqueado: penicilina" });
    const pAsma = perfil({ condicoes: { chips: ["asma"], texto: "" } });
    expect(avaliarProduto(med("ibuprofeno"), pAsma, 96, 20).badge?.texto).toBe("Revisar: asma");
    const pSulfito = perfil({ alergias: { chips: ["sulfito"], texto: "" } });
    expect(avaliarProduto(med("lidocaina-epi"), pSulfito, 96, 20).badge?.texto).toBe("Revisar: sulfito");
    const pCardio = perfil({ condicoes: { chips: ["cardiopatia"], texto: "" } });
    expect(avaliarProduto(med("lidocaina-epi"), pCardio, 96, 20).badge?.texto).toContain("cardiopatia");
    const pUso = perfil({ emUso: { chips: ["paracetamol"], texto: "" } });
    expect(avaliarProduto(med("paracetamol"), pUso, 96, 20).badge?.texto).toContain("paracetamol");
  });
  it("idade mínima bloqueia no badge; idade de alerta revisa", () => {
    expect(avaliarProduto(med("articaina-epi"), perfil({}), 36, 15).badge?.texto).toBe("Bloqueado: idade < 4 anos");
    expect(avaliarProduto(med("ibuprofeno"), perfil({}), 4, 7).badge?.nivel).toBe("bloqueio");
    expect(avaliarProduto(med("lidocaina-epi"), perfil({}), 36, 15).badge?.texto).toBe("Revisar: idade < 4 anos");
    expect(avaliarProduto(med("dipirona"), perfil({}), 96, 4).badge?.texto).toBe("Bloqueado: peso < 5 kg");
  });
  it("perfil limpo não gera badge", () => {
    expect(avaliarProduto(med("amoxicilina"), perfil({}), 96, 20).badge).toBeNull();
  });
  it("classe amida e corticoide bloqueiam; outro amida só alerta", () => {
    const pAmida = perfil({ alergias: { chips: ["amida"], texto: "" } });
    expect(avaliarProduto(med("mepivacaina"), pAmida, 96, 20).bloqueios.length).toBeGreaterThan(0);
    const pLido = perfil({ alergias: { chips: ["lidocaina"], texto: "" } });
    const outra = avaliarProduto(med("mepivacaina"), pLido, 96, 20);
    expect(outra.bloqueios).toEqual([]);
    expect(outra.alertas.length).toBeGreaterThan(0);
    const pCort = perfil({ alergias: { chips: ["corticoide"], texto: "" } });
    expect(avaliarProduto(med("prednisolona"), pCort, 96, 20).bloqueios.length).toBeGreaterThan(0);
  });
});

describe("Fase A/5: receita — posologia do catálogo, duplicação, indicação, manual", () => {
  it("dose/intervalo/duração derivados do catálogo", () => {
    const amox = med("amoxicilina");
    const ap = amox.apresentacoes[0];
    const doses = opcoesDose(amox, ap, 20);
    expect(doses.map((d) => d.rotulo)).toEqual(["20 mg/kg = 400 mg (8 mL)", "25 mg/kg = 500 mg (10 mL)"]);
    expect(opcoesIntervalo(amox, ap)).toEqual([{ rotulo: "a cada 12h (2×/dia)", valor: "a cada 12h" }]);
    expect(opcoesDuracao(amox).map((d) => d.rotulo)).toEqual(["5 dias (reavaliar 48–72 h)", "7 dias (reavaliar 48–72 h)"]);
    const clav = med("amoxicilina-clavulanato");
    expect(opcoesIntervalo(clav, clav.apresentacoes[0])[0].valor).toBe("a cada 8h");
    expect(opcoesIntervalo(clav, clav.apresentacoes[1])[0].valor).toBe("a cada 12h");
    const pred = med("prednisolona");
    expect(pred.apresentacoes[0].concentracaoMgMl).toBe(3);
    expect(opcoesDose(pred, pred.apresentacoes[0], 20)[1].rotulo).toContain("6,7 mL");
    expect(opcoesDose(pred, pred.apresentacoes[1], 20)[1].rotulo).toContain("20 mL");
    expect(opcoesDuracao(med("azitromicina"))[0].valor).toContain("5 dias");
  });
  it("indicação de antibiótico é obrigatória (bloqueio)", () => {
    const r = avaliarItensReceita(
      [{ medicamentoId: "azitromicina", medicamento: "Azitromicina", apresentacaoId: "azitro-susp", indicacao: "" }],
      perfil({}), 96, 20
    );
    expect(r.bloqueios.map((b) => b.rotulo)).toContain("indicação do antibiótico");
  });
  it("duplicação: mesmo produto bloqueia; mesma classe e manual×catálogo alertam", () => {
    const mesmo = avaliarItensReceita(
      [
        { medicamentoId: "paracetamol", medicamento: "Paracetamol", apresentacaoId: "paracetamol-susp" },
        { medicamentoId: "paracetamol", medicamento: "Paracetamol", apresentacaoId: "paracetamol-gotas" },
      ],
      perfil({}), 96, 20
    );
    expect(mesmo.bloqueios.map((b) => b.rotulo)).toContain("duplicação: paracetamol");
    const classe = avaliarItensReceita(
      [
        { medicamentoId: "amoxicilina", medicamento: "Amoxicilina", apresentacaoId: "amox-250", indicacao: "Infecção odontogênica" },
        { medicamentoId: "amoxicilina-clavulanato", medicamento: "Amoxicilina + Clavulanato", apresentacaoId: "amoxclav-400", indicacao: "Infecção odontogênica" },
      ],
      perfil({}), 96, 20
    );
    expect(classe.alertas.map((a) => a.rotulo)).toContain("duplicação: penicilina");
    const manual = avaliarItensReceita(
      [
        { medicamentoId: "dipirona", medicamento: "Dipirona", apresentacaoId: "dipirona-gotas" },
        { medicamentoId: "", medicamento: "Novalgina gotas" },
      ],
      perfil({}), 96, 20
    );
    expect(manual.alertas.map((a) => a.rotulo)).toContain("duplicação: dipirona");
  });
  it("idade mínima e comprimido <12 anos bloqueiam na receita", () => {
    const ibu = avaliarItensReceita(
      [{ medicamentoId: "ibuprofeno", medicamento: "Ibuprofeno", apresentacaoId: "ibuprofeno-susp" }],
      perfil({}), 4, 7
    );
    expect(ibu.bloqueios.length).toBeGreaterThan(0);
    const comp = avaliarItensReceita(
      [{ medicamentoId: "paracetamol", medicamento: "Paracetamol", apresentacaoId: "paracetamol-comp500" }],
      perfil({}), 96, 30
    );
    expect(comp.bloqueios.map((b) => b.mensagem).join(" ")).toContain("abaixo de 12 anos");
  });
  it("item manual é identificado p/ selo 'sem conferência automática'", () => {
    expect(itemManual({ medicamentoId: "", medicamento: "Dipirona manipulada" })).toBe(true);
    expect(itemManual({ medicamentoId: "dipirona", medicamento: "Dipirona" })).toBe(false);
    expect(itemManual({ medicamentoId: "", medicamento: "" })).toBe(false);
  });
});
