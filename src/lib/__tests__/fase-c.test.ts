import { describe, it, expect } from "vitest";
import {
  avisoTermoForaDoCatalogo,
  calculoParaConferir,
  calculoTemAlerta,
  checklistPrimeirosPassos,
  correspondeBuscaCatalogo,
  csvHistorico,
  filtrarHistorico,
  fonteDesatualizada,
  itensParaVoceAgora,
  montarExportacao,
  nomeArquivoExportacao,
  normalizarBusca,
  paginar,
  selosRisco,
  textoCalculoCopiavel,
  textoDoseCatalogo,
  textoFrequenciaCatalogo,
  textoXpConclusao,
  validarRascunho,
  xpGanhoAoConcluir,
} from "../fase-c";
import { medicamentos, catalogoConferidoEm } from "../medicamentos";
import type { CalculoSalvo } from "../types";
import {
  ETAPAS,
  PROGRESSO_VAZIO,
  linksDaEtapa,
  mesclarProgressos,
  motivoEtapaBloqueada,
  normalizarProgresso,
  proximaEtapa,
  registrarResultadoExercicio,
} from "../trilha";

const med = (id: string) => medicamentos.find((m) => m.id === id)!;

function calculo(parcial: Partial<CalculoSalvo> = {}): CalculoSalvo {
  return {
    id: "1",
    criadoEm: "2026-12-20T15:00:00.000Z",
    crianca: { nome: "João Pedro", idadeMeses: 60, pesoKg: 18 },
    medicamentoId: "paracetamol",
    apresentacaoId: "paracetamol-susp",
    doseMgKg: 15,
    dosesPorDia: 4,
    duracaoDias: 3,
    resultado: {
      medicamentoId: "paracetamol",
      apresentacaoId: "paracetamol-susp",
      doseMgKg: 15,
      mgPorDose: 270,
      mgPorDia: 1080,
      mlPorDose: 8.4,
      mlPorDia: 33.8,
      dosesPorDia: 4,
      duracaoDias: 3,
      mgTotal: 3240,
      mlTotal: 101.3,
      alertas: [],
      dentroDoLimite: true,
    },
    ...parcial,
  };
}

describe("Fase C — catálogo: busca, selos e dose honesta", () => {
  it("busca sem acento e por sinônimo/marca", () => {
    expect(normalizarBusca("  Ácido   Clavulânico ")).toBe("acido clavulanico");
    expect(correspondeBuscaCatalogo(med("dipirona"), "metamizol")).toBe(true);
    expect(correspondeBuscaCatalogo(med("dipirona"), "Novalgina")).toBe(true);
    expect(correspondeBuscaCatalogo(med("paracetamol"), "tylenol")).toBe(true);
    expect(correspondeBuscaCatalogo(med("lidocaina-epi"), "xylocaina")).toBe(true);
    expect(correspondeBuscaCatalogo(med("amoxicilina-clavulanato"), "clavulin")).toBe(true);
    expect(correspondeBuscaCatalogo(med("paracetamol"), "dipirona")).toBe(false);
  });

  it("AAS explica por que não está no catálogo em vez de sumir", () => {
    expect(avisoTermoForaDoCatalogo("AAS")).toContain("Reye");
    expect(avisoTermoForaDoCatalogo("aspirina")).toContain("Reye");
    expect(avisoTermoForaDoCatalogo("paracetamol")).toBeNull();
  });

  it("anestésico não mostra '0–4,4 mg/kg · 1–1 doses/dia'", () => {
    const texto = textoDoseCatalogo(med("lidocaina-epi"));
    expect(texto).toContain("Teto por procedimento: 4,4 mg/kg");
    expect(texto).not.toContain("0–");
    expect(textoFrequenciaCatalogo(med("lidocaina-epi"))).toContain("procedimento");
    expect(textoFrequenciaCatalogo(med("lidocaina-epi"))).not.toContain("1–1");
  });

  it("tópico é orientação, sem cálculo", () => {
    expect(textoDoseCatalogo(med("clorexidina"))).toContain("sem cálculo");
    expect(selosRisco(med("clorexidina"))[0].texto).toContain("não calcula");
  });

  it("selos de teto e idade mínima no cartão", () => {
    const selos = selosRisco(med("articaina-epi")).map((s) => s.texto);
    expect(selos.some((t) => t.includes("Teto por procedimento: 7 mg/kg"))).toBe(true);
    expect(selos.some((t) => t.includes("Evitar < 4 anos"))).toBe(true);
    expect(selosRisco(med("ibuprofeno")).map((s) => s.texto)).toContain("Teto 200 mg/dose");
    expect(selosRisco(med("dipirona")).map((s) => s.texto)).toContain("Evitar < 5 kg");
  });

  it("fonte velha: >6 e >12 meses", () => {
    const hoje = new Date("2027-08-01T12:00:00");
    expect(fonteDesatualizada("2027-06-01", hoje)).toBeNull();
    expect(fonteDesatualizada("2026-12-26", hoje)).toBe("6");
    expect(fonteDesatualizada("2026-01-01", hoje)).toBe("12");
    expect(fonteDesatualizada("lixo", hoje)).toBeNull();
  });
});

describe("Fase C — histórico: filtros, alerta, copiar/exportar, paginação", () => {
  const hoje = new Date("2026-12-26T15:00:00.000Z");
  const lista = [
    calculo(),
    calculo({
      id: "2",
      criadoEm: "2026-11-01T15:00:00.000Z",
      medicamentoId: "amoxicilina",
      resultado: { ...calculo().resultado, alertas: ["Perto do teto."], dentroDoLimite: true },
    }),
    calculo({
      id: "3",
      criadoEm: "2026-12-26T12:00:00.000Z",
      crianca: { nome: "Maria", idadeMeses: 36, pesoKg: 14 },
      medicamentoId: "lidocaina-epi",
      resultado: { ...calculo().resultado, dentroDoLimite: false },
    }),
  ];
  const base = { busca: "", periodo: "todos" as const, categoria: "Todas", somenteComAlerta: false, dia: "" };

  it("busca sem acento acha paciente com acento", () => {
    expect(filtrarHistorico(lista, { ...base, busca: "joao" }, medicamentos, hoje)).toHaveLength(2);
  });

  it("filtros de período, categoria e só com alerta", () => {
    expect(filtrarHistorico(lista, { ...base, periodo: "7d" }, medicamentos, hoje)).toHaveLength(2);
    expect(filtrarHistorico(lista, { ...base, periodo: "hoje" }, medicamentos, hoje)).toHaveLength(1);
    expect(
      filtrarHistorico(lista, { ...base, categoria: "Antibióticos" }, medicamentos, hoje)
    ).toHaveLength(1);
    expect(
      filtrarHistorico(lista, { ...base, somenteComAlerta: true }, medicamentos, hoje)
    ).toHaveLength(2);
  });

  it("badge de alerta: alerta ou fora do limite", () => {
    expect(calculoTemAlerta(lista[0])).toBe(false);
    expect(calculoTemAlerta(lista[1])).toBe(true);
    expect(calculoTemAlerta(lista[2])).toBe(true);
  });

  it("copiar e CSV levam pesagem, alergias e alertas", () => {
    const c = calculo({ dataPesagem: "2026-12-19", alergias: "Penicilina" });
    const texto = textoCalculoCopiavel(c, "Paracetamol");
    expect(texto).toContain("Pesagem: 2026-12-19");
    expect(texto).toContain("Alergias informadas: Penicilina");
    const csv = csvHistorico([c], () => "Paracetamol");
    expect(csv.split("\n")[0]).toContain("data_pesagem");
    expect(csv).toContain("Penicilina");
    expect(csv).toContain("João Pedro");
  });

  it("paginação limita a página e corrige página fora do intervalo", () => {
    const itens = Array.from({ length: 45 }, (_, i) => i);
    expect(paginar(itens, 1, 20).itens).toHaveLength(20);
    expect(paginar(itens, 3, 20).itens).toHaveLength(5);
    expect(paginar(itens, 99, 20).pagina).toBe(3);
  });

  it("cálculo anterior à conferência do catálogo é para conferir", () => {
    expect(calculoParaConferir(calculo({ criadoEm: "2026-01-10T12:00:00.000Z" }), catalogoConferidoEm)).toBe(true);
    expect(
      calculoParaConferir(calculo({ catalogoConferidoEm }), catalogoConferidoEm)
    ).toBe(false);
  });
});

describe("Fase C — dashboard e primeiros passos", () => {
  it("faixa nunca fica vazia, mesmo sem pendência", () => {
    const itens = itensParaVoceAgora({
      licaoEmAndamento: null,
      calculosParaConferir: 0,
      perfilIncompleto: false,
      temCalculos: true,
      temLicoesConcluidas: true,
    });
    expect(itens.length).toBeGreaterThan(0);
    expect(itens[0].id).toBe("novidades");
  });

  it("prioriza lição em andamento e cálculo para conferir", () => {
    const itens = itensParaVoceAgora({
      licaoEmAndamento: "Conta de medicamento",
      calculosParaConferir: 2,
      perfilIncompleto: true,
      temCalculos: true,
      temLicoesConcluidas: false,
    });
    expect(itens.map((i) => i.id)).toEqual(["licao", "conferir", "perfil", "novidades"]);
  });

  it("checklist marca o que já foi feito", () => {
    const passos = checklistPrimeirosPassos({
      perfilCompleto: true,
      temCalculo: false,
      temLicao: false,
      visitouCatalogo: true,
    });
    expect(passos.filter((p) => p.feito).map((p) => p.id)).toEqual(["perfil", "catalogo"]);
  });
});

describe("Fase C — rascunho, XP honesto e exportação", () => {
  it("rascunho válido por 7 dias; velho ou de outra versão é descartado", () => {
    const agora = new Date("2026-12-26T12:00:00.000Z");
    expect(
      validarRascunho({ versao: 1, salvoEm: "2026-12-25T12:00:00.000Z", dados: { nome: "Ana" } }, agora)
    ).not.toBeNull();
    expect(
      validarRascunho({ versao: 1, salvoEm: "2026-12-01T12:00:00.000Z", dados: {} }, agora)
    ).toBeNull();
    expect(validarRascunho({ versao: 2, salvoEm: agora.toISOString(), dados: {} }, agora)).toBeNull();
    expect(validarRascunho(null, agora)).toBeNull();
  });

  it("refazer igual ganha 0 XP e a tela diz isso", () => {
    expect(xpGanhoAoConcluir(50, undefined)).toBe(50);
    expect(xpGanhoAoConcluir(50, 50)).toBe(0);
    expect(xpGanhoAoConcluir(60, 50)).toBe(10);
    expect(textoXpConclusao(50, 50)).toContain("0 XP novo");
    expect(textoXpConclusao(60, 50)).toContain("+10 XP");
  });

  it("exportação tem aviso e nome com data", () => {
    const pacote = montarExportacao({ calculos: [] }, new Date("2026-12-26T15:00:00.000Z"));
    expect(pacote.aplicativo).toBe("OdontoFarma");
    expect(pacote.aviso).toContain("local seguro");
    expect(nomeArquivoExportacao(new Date("2026-12-26T15:00:00.000Z"))).toMatch(
      /^odontofarma-meus-dados-\d{4}-\d{2}-\d{2}\.json$/
    );
  });
});

describe("Fase C — Aprender: erros, bloqueio explicado, próxima e links", () => {
  const etapaExercicios = ETAPAS.find((e) => e.tipo === "exercicios")!;
  const exercicio = etapaExercicios.exercicios![0];

  it("erro entra para revisão e sai ao acertar", () => {
    const comErro = registrarResultadoExercicio(
      PROGRESSO_VAZIO,
      etapaExercicios,
      exercicio,
      false,
      "2026-12-26"
    );
    expect(comErro.erros?.[exercicio.id]?.pergunta).toBe(exercicio.pergunta);
    expect(comErro.erros?.[exercicio.id]?.respostaCerta.length).toBeGreaterThan(0);
    const corrigido = registrarResultadoExercicio(comErro, etapaExercicios, exercicio, true);
    expect(corrigido.erros?.[exercicio.id]).toBeUndefined();
  });

  it("erros sobrevivem à normalização e à mescla, lixo é descartado", () => {
    const comErro = registrarResultadoExercicio(
      PROGRESSO_VAZIO,
      etapaExercicios,
      exercicio,
      false,
      "2026-12-26"
    );
    const normalizado = normalizarProgresso({
      ...comErro,
      erros: { ...comErro.erros, "exercicio-inexistente": { pergunta: "x" } },
    });
    expect(Object.keys(normalizado.erros ?? {})).toEqual([exercicio.id]);
    const mesclado = mesclarProgressos(PROGRESSO_VAZIO, comErro);
    expect(mesclado.erros?.[exercicio.id]).toBeDefined();
  });

  it("bloqueio nomeia a etapa que falta; liberada não tem motivo", () => {
    expect(motivoEtapaBloqueada(PROGRESSO_VAZIO, 0)).toBeNull();
    expect(motivoEtapaBloqueada(PROGRESSO_VAZIO, 1)).toContain(ETAPAS[0].titulo);
  });

  it("próxima lição e links para calculadora/catálogo", () => {
    expect(proximaEtapa(ETAPAS[0].id)?.id).toBe(ETAPAS[1].id);
    expect(proximaEtapa(ETAPAS[ETAPAS.length - 1].id)).toBeNull();
    const links = linksDaEtapa(ETAPAS[0]);
    expect(links.map((l) => l.href)).toContain("/calculadora");
    expect(links.map((l) => l.href)).toContain("/catalogo");
  });
});
