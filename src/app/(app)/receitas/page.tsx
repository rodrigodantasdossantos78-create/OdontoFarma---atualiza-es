"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import jsPDF from "jspdf";
import { loadPerfil, loadCalculos, PERFIL_VAZIO } from "@/lib/storage";
import type { PerfilProfissional } from "@/lib/storage";
import { medicamentos } from "@/lib/medicamentos";
import { fmtNumero } from "@/lib/calculos";
import {
  CHIPS_ALERGIAS,
  CHIPS_CONDICOES,
  CHIPS_EM_USO,
  PERFIL_SEGURANCA_VAZIO,
  assinaturaPerfil,
  avaliarProduto,
  conflitoNenhuma,
  perguntasPendentes,
  resumoGrupo,
  type PerfilSeguranca,
} from "@/lib/perfil-seguranca";
import {
  avaliarItensReceita,
  faixaReferencia,
  itemManual,
  opcoesDose,
  opcoesDuracao,
  opcoesIntervalo,
  rotuloApresentacaoReceita,
} from "@/lib/receita";
import { GrupoChipsSeguranca } from "@/components/seguranca-chips";
import { ModalSeguranca, type ModalSegurancaEstado } from "@/components/modal-seguranca";
import { Checkbox } from "@/components/ui/checkbox";
import {
  RASCUNHO_RECEITA_KEY,
  lerRascunho,
  limparRascunho,
  salvarRascunho,
} from "@/lib/fase-c";
import { formatarDataHoraLocal } from "@/lib/datas";

interface RascunhoReceita {
  itens: ItemReceita[];
  observacoesGerais: string;
  modelo: string;
  tipoReceita: string;
  pacienteNome: string;
  pacienteIdadeAnos: string;
  pacienteIdadeMeses: string;
  pacientePeso: string;
  perfil: PerfilSeguranca;
  etapa: number;
}
import {
  Copy,
  Printer,
  FileDown,
  FileText,
  Plus,
  Trash2,
  UserRound,
  Stethoscope,
  ChevronLeft,
  ChevronRight,
  Pill,
  ClipboardList,
  Check,
  AlertTriangle,
  BadgeAlert,
} from "lucide-react";

type ItemReceita = {
  id: string;
  medicamentoId: string;
  apresentacaoId: string;
  indicacao: string;
  medicamento: string;
  concentracao: string;
  dose: string;
  via: string;
  intervalo: string;
  duracao: string;
  quantidade: string;
  observacoes: string;
};

let itemCounter = 0;
function criarItem(initial?: Partial<ItemReceita>): ItemReceita {
  return {
    id: `item-${itemCounter++}`,
    medicamentoId: initial?.medicamentoId ?? "",
    apresentacaoId: initial?.apresentacaoId ?? "",
    indicacao: initial?.indicacao ?? "",
    medicamento: initial?.medicamento ?? "",
    concentracao: initial?.concentracao ?? "",
    dose: initial?.dose ?? "",
    via: initial?.via ?? "Oral",
    intervalo: initial?.intervalo ?? "",
    duracao: initial?.duracao ?? "",
    quantidade: initial?.quantidade ?? "",
    observacoes: initial?.observacoes ?? "",
  };
}

// Só tipos que o app consegue emitir com os requisitos que ele coleta.
// Receita magistral/de controle especial têm exigências próprias
// (formulação, notificação, retenção) que este fluxo não cumpre.
const tiposReceita = [
  { id: "simples", nome: "Receita simples" },
  { id: "odontologica", nome: "Receita odontológica" },
];

const modelosReceita = [
  { id: "livre", nome: "Livre", observacoes: "" },
  {
    id: "pos-op",
    nome: "Pós-operatório (analgesia)",
    observacoes: "Analgesia conforme necessidade, respeitando intervalo e teto diário. Reavaliar se dor persistir após 48–72 h, febre ou edema progressivo.",
  },
  {
    id: "infeccao",
    nome: "Infecção odontogênica",
    observacoes: "Antibiótico não substitui drenagem/controle da fonte. Reavaliar em 48–72 h; procurar atendimento se febre, edema crescente ou dificuldade para abrir a boca/engolir.",
  },
  {
    id: "candidiase",
    nome: "Candidíase oral (nistatina)",
    observacoes: "Nistatina suspensão 100.000 UI/mL: crianças 1–6 mL 4×/dia (lactentes 1–2 mL 4×/dia), manter na boca o máximo possível e manter por pelo menos 48 h após o desaparecimento das lesões (bula). Conferir idade/peso antes de prescrever.",
  },
  { id: "anti-inflamatorio", nome: "Anti-inflamatório", observacoes: "Administrar com alimentos. Evitar em caso de desconforto gástrico, dengue ou desidratação." },
];


/** Chips de posologia derivados do catálogo (dose/intervalo/duração). */
function ChipsOpcoes({
  titulo,
  opcoes,
  valor,
  onEscolher,
}: {
  titulo: string;
  opcoes: { rotulo: string; valor: string }[];
  valor: string;
  onEscolher: (valor: string) => void;
}) {
  if (!opcoes.length) return null;
  return (
    <div className="flex flex-col gap-2">
      <Label>{titulo}</Label>
      <div className="flex flex-wrap gap-2" role="group" aria-label={titulo}>
        {opcoes.map((o) => (
          <button
            key={o.rotulo}
            type="button"
            aria-pressed={valor === o.valor}
            onClick={() => onEscolher(o.valor)}
            className={`min-h-11 rounded-full border-2 px-3.5 py-2 text-sm font-semibold transition-all ${
              valor === o.valor
                ? "border-primary bg-primary text-primary-foreground shadow"
                : "border-border bg-card hover:border-primary/50 hover:bg-primary/5"
            }`}
          >
            {o.rotulo}
          </button>
        ))}
      </div>

    </div>
  );
}

export default function ReceitasPage() {
  const [profissional, setProfissional] = useState<PerfilProfissional>(PERFIL_VAZIO);
  const [itens, setItens] = useState<ItemReceita[]>([criarItem()]);

  useEffect(() => {
    loadPerfil().then(setProfissional).catch(() => {});
    const rascunho = lerRascunho<RascunhoReceita>(RASCUNHO_RECEITA_KEY);
    if (
      rascunho &&
      (rascunho.dados.pacienteNome ||
        rascunho.dados.itens?.some((i) => i.medicamento?.trim()))
    ) {
      setOfertaRascunho(rascunho.dados);
      setRascunhoVerificado(true);
      return;
    }
    setRascunhoVerificado(true);
    loadCalculos()
      .then((calculos) => {
        const c = calculos[0];
        if (!c) return;
        const med = medicamentos.find((m) => m.id === c.medicamentoId);
        // Nunca pré-preencher de anestésico/tópico: não são item de receita.
        if (!med || med.categoria === "Anestésicos locais" || med.topico) return;
        const ap = med.apresentacoes.find((a) => a.id === c.apresentacaoId);
        setPrePreenchidoEm(c.criadoEm);
        setPacienteNome(c.crianca.nome ?? "");
        if (c.crianca.idadeMeses !== undefined) {
          setPacienteIdadeAnos(String(Math.floor(c.crianca.idadeMeses / 12)));
          setPacienteIdadeMeses(String(c.crianca.idadeMeses % 12));
        }
        if (c.crianca.pesoKg) setPacientePeso(String(c.crianca.pesoKg));
        const doseTexto = c.resultado.esquema
          ? c.resultado.esquema.map((e) => `${e.rotulo}: ${fmtNumero(e.mg)} mg (${fmtNumero(e.ml)} mL)`).join("; ")
          : c.resultado.comprimidosPorDose
            ? `${fmtNumero(c.resultado.mgPorDose)} mg (${fmtNumero(c.resultado.comprimidosPorDose)} comprimido(s)) por dose`
            : `${fmtNumero(c.resultado.mgPorDose)} mg (${fmtNumero(c.resultado.mlPorDose)} mL${c.resultado.gotasPorDose ? `, cerca de ${c.resultado.gotasPorDose} gotas` : ""}) por dose`;
        setItens([
          criarItem({
            medicamentoId: med.id,
            apresentacaoId: ap?.id ?? "",
            indicacao:
              med.categoria === "Antibióticos"
                ? c.doseMgKg === 50
                  ? "Profilaxia de endocardite (dose única)"
                  : "Infecção odontogênica"
                : "",
            medicamento: med.nome,
            concentracao: ap?.observacao ?? ap?.unidade ?? "",
            dose: doseTexto,
            intervalo: c.resultado.esquema ? "1 vez ao dia (esquema)" : `a cada ${Math.round(24 / c.dosesPorDia)}h`,
            duracao: `${c.duracaoDias} dia(s)`,
            quantidade: c.resultado.frascosEstimados ? `${c.resultado.frascosEstimados} frasco(s)` : "",
          }),
        ]);
      })
      .catch(() => {});
  }, []);
  const [observacoesGerais, setObservacoesGerais] = useState("");
  const [modelo, setModelo] = useState("livre");
  const [tipoReceita, setTipoReceita] = useState("simples");
  const [pacienteNome, setPacienteNome] = useState("");
  const [pacienteIdadeAnos, setPacienteIdadeAnos] = useState("");
  const [pacienteIdadeMeses, setPacienteIdadeMeses] = useState("");
  const [pacientePeso, setPacientePeso] = useState("");
  const [perfil, setPerfil] = useState<PerfilSeguranca>(PERFIL_SEGURANCA_VAZIO);
  const [modalSeguranca, setModalSeguranca] = useState<ModalSegurancaEstado | null>(null);
  // "Revisei o risco" só vale para a assinatura confirmada: trocar item,
  // dose ou dados de segurança muda a assinatura e a confirmação cai.
  const [assinaturaConfirmada, setAssinaturaConfirmada] = useState<string | null>(null);
  const [etapa, setEtapa] = useState(0);
  const [prePreenchidoEm, setPrePreenchidoEm] = useState<string | null>(null);
  const [ofertaRascunho, setOfertaRascunho] = useState<RascunhoReceita | null>(null);
  const [rascunhoVerificado, setRascunhoVerificado] = useState(false);
  const tituloEtapaRef = useRef<HTMLHeadingElement>(null);
  const primeiraEtapaRef = useRef(true);

  useEffect(() => {
    if (primeiraEtapaRef.current) {
      primeiraEtapaRef.current = false;
      return;
    }
    tituloEtapaRef.current?.focus({ preventScroll: true });
  }, [etapa]);

  // Rascunho: salva enquanto monta a receita; limpa ao gerar o documento.
  useEffect(() => {
    if (!rascunhoVerificado || ofertaRascunho) return;
    if (!pacienteNome && !itens.some((i) => i.medicamento.trim())) return;
    salvarRascunho<RascunhoReceita>(RASCUNHO_RECEITA_KEY, {
      itens, observacoesGerais, modelo, tipoReceita, pacienteNome,
      pacienteIdadeAnos, pacienteIdadeMeses, pacientePeso, perfil, etapa,
    });
  }, [rascunhoVerificado, ofertaRascunho, itens, observacoesGerais, modelo,
      tipoReceita, pacienteNome, pacienteIdadeAnos, pacienteIdadeMeses,
      pacientePeso, perfil, etapa]);

  function retomarRascunho() {
    if (!ofertaRascunho) return;
    const d = ofertaRascunho;
    if (Array.isArray(d.itens) && d.itens.length) {
      setItens(d.itens.map((i) => criarItem(i)));
    }
    setObservacoesGerais(d.observacoesGerais ?? "");
    setModelo(d.modelo ?? "livre");
    setTipoReceita(d.tipoReceita ?? "simples");
    setPacienteNome(d.pacienteNome ?? "");
    setPacienteIdadeAnos(d.pacienteIdadeAnos ?? "");
    setPacienteIdadeMeses(d.pacienteIdadeMeses ?? "");
    setPacientePeso(d.pacientePeso ?? "");
    if (d.perfil) setPerfil(d.perfil);
    setEtapa(Math.min(4, Math.max(0, d.etapa ?? 0)));
    setOfertaRascunho(null);
    toast.success("Rascunho da receita retomado.");
  }

  function descartarRascunho() {
    limparRascunho(RASCUNHO_RECEITA_KEY);
    setOfertaRascunho(null);
  }

  const idadeInformada = pacienteIdadeAnos.trim() !== "" || pacienteIdadeMeses.trim() !== "";
  const idadeMesesTotal = idadeInformada
    ? (Number(pacienteIdadeAnos) || 0) * 12 + (Number(pacienteIdadeMeses) || 0)
    : undefined;
  const idadeTexto = idadeInformada
    ? [
        pacienteIdadeAnos.trim() ? `${pacienteIdadeAnos} ano(s)` : "",
        pacienteIdadeMeses.trim() && Number(pacienteIdadeMeses) > 0 ? `${pacienteIdadeMeses} mês(es)` : "",
      ]
        .filter(Boolean)
        .join(" e ")
    : "";

  const texto = useMemo(() => {
    const lista = itens
      .map((item, index) => {
        const linhas = [
          `${index + 1}. ${item.medicamento || "Medicamento não informado"}`,
          `   Concentração: ${item.concentracao || "—"}`,
          `   Dose: ${item.dose || "—"}`,
          `   Via: ${item.via || "—"}`,
          `   Intervalo: ${item.intervalo || "—"}`,
          `   Duração: ${item.duracao || "—"}`,
          `   Quantidade total: ${item.quantidade || "—"}`,
        ];
        if (item.indicacao) linhas.push(`   Indicação: ${item.indicacao}`);
        if (item.observacoes) linhas.push(`   Observações: ${item.observacoes}`);
        return linhas.join("\n");
      })
      .join("\n\n");

    return (
      `RECEITA ODONTOLÓGICA\n` +
      `Tipo: ${tiposReceita.find((t) => t.id === tipoReceita)?.nome ?? "Receita simples"}\n\n` +
      `Paciente: ${pacienteNome || "________________"}${idadeTexto ? ` · ${idadeTexto}` : ""}${pacientePeso ? ` · ${pacientePeso} kg` : ""}\n` +
      `Alergias: ${resumoGrupo(CHIPS_ALERGIAS, perfil.alergias) || "não informadas"}\n` +
      `Profissional: ${profissional.nome || "________________"}${profissional.cro ? ` - CRO ${profissional.cro}${profissional.uf ? `/${profissional.uf}` : ""}` : ""}\n` +
      `Especialidade: ${profissional.especialidade || "Odontologia"}\n` +
      `Clínica: ${profissional.clinica || "—"}\n\n` +
      `Medicamentos:\n${lista}\n\n` +
      `Observações gerais: ${observacoesGerais || "—"}\n\n` +
      `Data: ____/____/______\n` +
      `Assinatura: ____________________________\n\n` +
      `Documento auxiliar gerado pelo OdontoFarma (referência educacional). ` +
      `Conferência profissional obrigatória: valide medicamento, dose, alergias e posologia com a bula antes de prescrever.\n`
    );
  }, [profissional, itens, observacoesGerais, tipoReceita, pacienteNome, idadeTexto, pacientePeso, perfil]);

  function copiar() {
    const erro = validarReceita();
    if (erro) { toast.error(erro); return; }
    navigator.clipboard.writeText(texto).then(() => {
      limparRascunho(RASCUNHO_RECEITA_KEY);
      toast.success("Texto copiado.");
    });
  }

  function imprimir() {
    const erro = validarReceita();
    if (erro) { toast.error(erro); return; }
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(
      `<html><head><title>Receita OdontoFarma</title><style>body{font-family:Arial,sans-serif;padding:32px;white-space:pre-wrap;line-height:1.6;max-width:720px;margin:0 auto}</style></head><body>${texto.replace(/</g, "&lt;")}</body></html>`
    );
    w.document.close();
    w.focus();
    w.print();
    limparRascunho(RASCUNHO_RECEITA_KEY);
  }

  function aplicarModelo(id: string) {
    const m = modelosReceita.find((x) => x.id === id);
    setModelo(id);
    if (m) setObservacoesGerais(m.observacoes);
    if (id === "candidiase") {
      setItens([
        criarItem({
          medicamentoId: "nistatina",
          apresentacaoId: "nistatina-susp",
          indicacao: "Candidíase oral",
          medicamento: "Nistatina suspensão oral 100.000 UI/mL",
          concentracao: "100.000 UI/mL",
          dose: "1–6 mL por dose (crianças; lactentes 1–2 mL) — ajustar à idade",
          via: "Oral (manter na boca)",
          intervalo: "a cada 6h (4×/dia)",
          duracao: "até 48 h após o desaparecimento das lesões",
          quantidade: "1 frasco",
        }),
      ]);
    }
  }

  const avaliacaoReceita = useMemo(
    () =>
      avaliarItensReceita(
        itens,
        perfil,
        idadeMesesTotal,
        Number(pacientePeso) > 0 ? Number(pacientePeso) : undefined
      ),
    [itens, perfil, idadeMesesTotal, pacientePeso]
  );
  const bloqueiosReceita = avaliacaoReceita.bloqueios;
  const alertasReceita = avaliacaoReceita.alertas;
  const faixasReferencia = useMemo(
    () =>
      itens
        .map((item) => {
          const med = medicamentos.find((m) => m.id === item.medicamentoId);
          return med ? faixaReferencia(med, Number(pacientePeso)) : null;
        })
        .filter((x): x is string => !!x),
    [itens, pacientePeso]
  );
  const assinaturaAtual = [
    assinaturaPerfil(perfil),
    idadeMesesTotal ?? "",
    pacientePeso,
    ...itens.map((i) =>
      [i.medicamentoId, i.apresentacaoId, i.medicamento, i.dose, i.intervalo, i.duracao, i.quantidade, i.indicacao].join("|")
    ),
  ].join("§");
  const riscoConfirmado = assinaturaConfirmada !== null && assinaturaConfirmada === assinaturaAtual;

  function validarPaciente(): string | null {
    if (!pacienteNome.trim()) return "Informe o nome do paciente.";
    if (!idadeInformada) return "Informe a idade do paciente (anos e/ou meses).";
    if (Number(pacienteIdadeMeses) > 11) return "Meses da idade devem ficar entre 0 e 11 — some o excedente aos anos.";
    if (!(Number(pacientePeso) > 0)) return "Informe o peso do paciente para conferir a dose.";
    const pendentes = perguntasPendentes(perfil);
    if (pendentes.length) return pendentes[0];
    if (
      conflitoNenhuma(CHIPS_ALERGIAS, perfil.alergias) ||
      conflitoNenhuma(CHIPS_CONDICOES, perfil.condicoes) ||
      conflitoNenhuma(CHIPS_EM_USO, perfil.emUso)
    )
      return "Há conflito entre “nenhuma/nenhum” marcado e o texto livre. Corrija antes de continuar.";
    return null;
  }

  function validarReceita(): string | null {
    const erroPaciente = validarPaciente();
    if (erroPaciente) return erroPaciente;
    for (const item of itens) {
      if (!item.medicamento.trim()) return "Informe o medicamento de cada item.";
      if (item.medicamentoId && !item.apresentacaoId)
        return "Escolha a apresentação de cada medicamento do catálogo.";
      if (!item.dose.trim() || !item.intervalo.trim() || !item.duracao.trim() || !item.quantidade.trim())
        return "Complete dose, intervalo, duração e quantidade total de cada item.";
    }
    // Bloqueio estruturado (alergia, idade mínima, duplicação literal,
    // indicação de antibiótico): PDF/cópia/impressão não saem.
    if (bloqueiosReceita.length) return bloqueiosReceita[0].mensagem;
    if (alertasReceita.length && !riscoConfirmado)
      return "Revise os alertas da receita e marque “Revisei o risco” antes de gerar o documento.";
    return null;
  }

  function gerarPdf() {
    const erro = validarReceita();
    if (erro) { toast.error(erro); return; }
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const margem = 16;
    const largura = doc.internal.pageSize.getWidth() - margem * 2;
    const pageHeight = doc.internal.pageSize.getHeight();
    let y = 16;

    function novaPaginaSeNecessario(espaco: number) {
      if (y + espaco > pageHeight - 20) {
        doc.addPage();
        y = 16;
      }
    }

    // Escreve quebrando em linhas que cabem na página (nada cortado na
    // margem) e virando a página quando precisa.
    function escrever(
      textoLinha: string,
      x: number,
      larguraLinha: number,
      alturaLinha = 4.5
    ) {
      const linhas = doc.splitTextToSize(textoLinha, larguraLinha) as string[];
      for (const linha of linhas) {
        novaPaginaSeNecessario(alturaLinha + 2);
        doc.text(linha, x, y);
        y += alturaLinha;
      }
    }

    // Cabeçalho com logo e dados da clínica
    if (profissional.logoDataUrl) {
      try {
        doc.addImage(profissional.logoDataUrl, "PNG", margem, y, 24, 24);
      } catch {
        // ignora erro de imagem
      }
    }
    const xTexto = profissional.logoDataUrl ? margem + 28 : margem;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text(
      doc.splitTextToSize(
        profissional.clinica || profissional.nome || "Clínica Odontológica",
        largura - (xTexto - margem)
      )[0] ?? "",
      xTexto,
      y + 6
    );
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    if (profissional.endereco) {
      doc.text(
        doc.splitTextToSize(profissional.endereco, largura - (xTexto - margem))[0] ?? "",
        xTexto,
        y + 11
      );
    }
    if (profissional.telefone) doc.text(`Tel.: ${profissional.telefone}`, xTexto, y + 16);
    doc.text(
      doc.splitTextToSize(
        `${profissional.nome || "Profissional"}${profissional.cro ? `  ·  CRO ${profissional.cro}${profissional.uf ? `/${profissional.uf}` : ""}` : ""}`,
        largura - (xTexto - margem)
      )[0] ?? "",
      xTexto,
      y + 21
    );
    y += 28;

    // Linha separadora
    doc.setDrawColor(180);
    doc.line(margem, y, margem + largura, y);
    y += 6;

    // Título da receita
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("RECEITA ODONTOLÓGICA", margem, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(`Tipo: ${tiposReceita.find((t) => t.id === tipoReceita)?.nome ?? "Receita simples"}`, margem + 80, y);
    y += 7;

    if (pacienteNome) {
      doc.setFontSize(10);
      escrever(
        `Paciente: ${pacienteNome}${idadeTexto ? ` · ${idadeTexto}` : ""}${pacientePeso ? ` · ${pacientePeso} kg` : ""}`,
        margem,
        largura,
        5
      );
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    escrever(
      `Alergias: ${resumoGrupo(CHIPS_ALERGIAS, perfil.alergias) || "não informadas"}`,
      margem,
      largura,
      5
    );
    doc.setFont("helvetica", "normal");
    // Data
    doc.setFontSize(10);
    doc.text(`Data: ${new Date().toLocaleDateString("pt-BR")}`, margem, y);
    y += 5;
    if (profissional.especialidade) {
      doc.text(`Especialidade: ${profissional.especialidade}`, margem, y);
      y += 5;
    }
    y += 3;

    // Medicamentos
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text("Prescrição", margem, y);
    y += 6;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);

    itens.forEach((item, index) => {
      novaPaginaSeNecessario(28);
      doc.setFont("helvetica", "bold");
      escrever(`${index + 1}. ${item.medicamento || "Medicamento não informado"}`, margem, largura, 5);
      doc.setFont("helvetica", "normal");
      const detalhes = [
        `Concentração: ${item.concentracao || "—"}`,
        `Dose: ${item.dose || "—"}`,
        `Via: ${item.via || "—"}`,
        `Intervalo: ${item.intervalo || "—"}`,
        `Duração: ${item.duracao || "—"}`,
        `Quantidade total: ${item.quantidade || "—"}`,
        ...(item.indicacao ? [`Indicação: ${item.indicacao}`] : []),
      ];
      detalhes.forEach((d) => escrever(d, margem + 4, largura - 4));
      if (item.observacoes) {
        escrever(`Obs.: ${item.observacoes}`, margem + 4, largura - 4);
      }
      y += 3;
    });

    // Observações gerais
    if (observacoesGerais) {
      novaPaginaSeNecessario(12);
      doc.setFont("helvetica", "bold");
      doc.text("Observações gerais", margem, y);
      y += 5;
      doc.setFont("helvetica", "normal");
      escrever(observacoesGerais, margem, largura);
      y += 4;
    }

    // Assinatura
    novaPaginaSeNecessario(25);
    y += 6;
    doc.line(margem, y, margem + 70, y);
    y += 5;
    doc.setFontSize(9);
    doc.text("Assinatura do profissional", margem, y);
    y += 10;
    doc.setFontSize(8);
    escrever(
      "Documento auxiliar (referência educacional). Conferência profissional obrigatória: valide medicamento, dose, alergias e posologia com a bula antes de prescrever.",
      margem,
      largura,
      4
    );
    doc.save(`receita-odontofarma.pdf`);
    limparRascunho(RASCUNHO_RECEITA_KEY);
    toast.success("PDF gerado.");
  }

  function atualizarItem(id: string, campo: keyof ItemReceita, valor: string) {
    setItens((prev) => prev.map((item) => (item.id === id ? { ...item, [campo]: valor } : item)));
  }

  function atualizarItemCampos(id: string, campos: Partial<ItemReceita>) {
    setItens((prev) => prev.map((item) => (item.id === id ? { ...item, ...campos } : item)));
  }

  function selecionarMedicamento(item: ItemReceita, medId: string) {
    const med = medicamentos.find((m) => m.id === medId);
    if (!med) return;
    const avaliacao = avaliarProduto(
      med,
      perfil,
      idadeMesesTotal,
      Number(pacientePeso) > 0 ? Number(pacientePeso) : undefined
    );
    if (avaliacao.bloqueios.length) {
      // Bloqueado (ex.: penicilina + amoxicilina): não seleciona.
      setModalSeguranca({ tipo: "bloqueio", produtoNome: med.nome, problemas: avaliacao.bloqueios });
      return;
    }
    const ap = med.apresentacoes[0];
    // Trocar o medicamento troca apresentação/concentração junto e limpa
    // a posologia do anterior (dose velha em medicamento novo é erro).
    atualizarItemCampos(item.id, {
      medicamentoId: med.id,
      apresentacaoId: ap?.id ?? "",
      medicamento: med.nome,
      concentracao: ap?.observacao ?? ap?.unidade ?? "",
      indicacao: med.id === "nistatina" ? "Candidíase oral" : "",
      dose: med.id === "nistatina" ? "1–6 mL por dose (crianças; lactentes 1–2 mL) — ajustar à idade" : "",
      via: med.id === "nistatina" ? "Oral (manter na boca)" : "Oral",
      intervalo: med.id === "nistatina" ? "a cada 6h (4×/dia), manter na boca o máximo possível" : "",
      duracao: med.id === "nistatina" ? "manter até 48 h após o desaparecimento das lesões" : "",
      quantidade: med.id === "nistatina" ? "1 frasco" : "",
    });
  }

  function avancar() {
    if (etapa === 1) {
      const erro = validarPaciente();
      if (erro) { toast.error(erro); return; }
    }
    if (etapa === 2) {
      if (itens.some((i) => !i.medicamento.trim())) {
        toast.error("Toque em um medicamento do catálogo ou escreva o nome de cada item.");
        return;
      }
      if (itens.some((i) => i.medicamentoId && !i.apresentacaoId)) {
        toast.error("Escolha a apresentação de cada medicamento do catálogo.");
        return;
      }
      const bloqueio = bloqueiosReceita.find((b) => b.origem === "alergia" || b.origem === "idade" || b.origem === "peso");
      if (bloqueio) {
        const med = itens
          .map((i) => medicamentos.find((m) => m.id === i.medicamentoId))
          .find((m) => m && avaliarProduto(m, perfil, idadeMesesTotal, Number(pacientePeso) || undefined).bloqueios.length);
        if (med) {
          setModalSeguranca({
            tipo: "bloqueio",
            produtoNome: med.nome,
            problemas: avaliarProduto(med, perfil, idadeMesesTotal, Number(pacientePeso) || undefined).bloqueios,
          });
        } else toast.error(bloqueio.mensagem);
        return;
      }
    }
    if (etapa === 3) {
      if (itens.some((i) => !i.dose.trim() || !i.intervalo.trim() || !i.duracao.trim() || !i.quantidade.trim())) {
        toast.error("Complete dose, intervalo, duração e quantidade total de cada item (toque nos chips ou escreva).");
        return;
      }
      if (bloqueiosReceita.length) { toast.error(bloqueiosReceita[0].mensagem); return; }
    }
    setEtapa(etapa + 1);
  }

  function adicionarMedicamento() {
    setItens((prev) => [...prev, criarItem()]);
  }

  function removerMedicamento(id: string) {
    if (itens.length <= 1) return;
    if (!window.confirm("Tem certeza que deseja remover este medicamento da receita?")) return;
    setItens((prev) => prev.filter((item) => item.id !== id));
  }

  const passos = [
    { titulo: "Modelo", pergunta: "Qual o modelo da receita?", ajuda: "Escolha o tipo e um modelo pronto de orientações." },
    { titulo: "Paciente", pergunta: "Para quem é a receita?", ajuda: "Nome do paciente e dados do profissional." },
    { titulo: "Medicamentos", pergunta: "Quais medicamentos?", ajuda: "Toque em um cartão do catálogo ou escreva o nome." },
    { titulo: "Posologia", pergunta: "Como deve tomar?", ajuda: "Dose, via, intervalo, duração e orientações." },
    { titulo: "Revisão", pergunta: "Confira a receita", ajuda: "Revise e copie, imprima ou gere o PDF." },
  ];
  const passo = passos[etapa];
  const cartaoOpcao = (ativo: boolean) =>
    `relative flex min-h-20 flex-col items-start gap-1 rounded-2xl border-2 p-4 text-left transition-all lg:p-5 ${
      ativo ? "border-primary bg-primary/10 ring-2 ring-primary/30" : "border-border bg-card hover:border-primary/50"
    }`;

  return (
    <div className="-my-4 grid h-[calc(100%+2rem)] min-h-0 w-full grid-rows-[auto_minmax(0,1fr)_auto] gap-4 py-4 sm:gap-5">
      {/* Cabeçalho: progresso das etapas */}
      <div className="flex shrink-0 flex-col gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Receitas · Etapa {etapa + 1} de {passos.length} · {passo.titulo}
        </p>
        <div className="flex gap-1.5" role="progressbar" aria-label="Progresso da receita" aria-valuemin={1} aria-valuemax={passos.length} aria-valuenow={etapa + 1}>
          {passos.map((p, i) => (
            <span key={p.titulo} className={`h-2.5 flex-1 rounded-full transition-all duration-500 ${i <= etapa ? "bg-primary" : "bg-muted"}`} />
          ))}
        </div>
        <div className="hidden justify-between text-xs text-muted-foreground sm:flex">
          {passos.map((p, i) => (
            <span key={p.titulo} className={i === etapa ? "font-bold text-primary" : i < etapa ? "font-medium text-foreground" : ""}>
              {i < etapa ? "✓ " : ""}{p.titulo}
            </span>
          ))}
        </div>
      </div>

      {/* Centro: conteúdo centralizado, só esta área rola */}
      <div key={etapa} className="min-h-0 overflow-y-auto overscroll-contain">
        <div className="animate-fade-in mx-auto flex min-h-full w-full max-w-6xl flex-col justify-center gap-4 py-2 sm:py-3">
          <div>
            <h2 ref={tituloEtapaRef} tabIndex={-1} className="text-xl font-bold tracking-tight outline-none sm:text-2xl lg:text-3xl">{passo.pergunta}</h2>
            <p className="mt-1 text-muted-foreground lg:text-lg">{passo.ajuda}</p>
          </div>

          {ofertaRascunho && (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-primary/5 p-4 sm:flex-row sm:items-center"
            >
              <p className="flex-1 text-sm">
                <strong>Você tinha uma receita em andamento</strong>
                {ofertaRascunho.pacienteNome ? ` para ${ofertaRascunho.pacienteNome}` : ""}{" "}
                neste aparelho. Quer retomar?
              </p>
              <div className="flex shrink-0 gap-2">
                <Button type="button" variant="outline" className="min-h-11" onClick={descartarRascunho}>
                  Descartar
                </Button>
                <Button type="button" className="min-h-11" onClick={retomarRascunho}>
                  Retomar rascunho
                </Button>
              </div>
            </div>
          )}
          {prePreenchidoEm && !ofertaRascunho && (
            <div
              role="status"
              className="flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200 sm:flex-row sm:items-center"
            >
              <p className="flex-1">
                Pré-preenchido do seu último cálculo, de{" "}
                <strong>{formatarDataHoraLocal(prePreenchidoEm)}</strong>. Confira nome,
                idade e principalmente o <strong>peso atual</strong> antes de prescrever —
                a dose veio daquele dia.
              </p>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 shrink-0"
                onClick={() => setPrePreenchidoEm(null)}
              >
                Entendi
              </Button>
            </div>
          )}

          {etapa === 0 && (
            <div className="flex flex-col gap-5">
              <div>
                <p className="mb-2 font-semibold">Tipo de receita</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {tiposReceita.map((t) => (
                    <button key={t.id} type="button" onClick={() => setTipoReceita(t.id)} className={cartaoOpcao(tipoReceita === t.id)} aria-pressed={tipoReceita === t.id}>
                      <FileText className="size-5 text-primary" />
                      <span className="font-semibold">{t.nome}</span>
                      {tipoReceita === t.id && <Check className="absolute right-3 top-3 size-5 text-primary" />}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 font-semibold">Modelo de orientações</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {modelosReceita.map((m) => (
                    <button key={m.id} type="button" onClick={() => aplicarModelo(m.id)} className={cartaoOpcao(modelo === m.id)} aria-pressed={modelo === m.id}>
                      <ClipboardList className="size-5 text-primary" />
                      <span className="font-semibold">{m.nome}</span>
                      {m.observacoes && <span className="text-sm text-muted-foreground">{m.observacoes}</span>}
                      {modelo === m.id && <Check className="absolute right-3 top-3 size-5 text-primary" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {etapa === 1 && (
            <Card>
              <CardContent className="flex flex-col gap-4 p-4 sm:p-5 lg:p-6 [&_input]:h-12 [&_input]:rounded-xl [&_input]:text-base [&_label]:text-base">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="paciente-nome">Nome do paciente *</Label>
                  <Input id="paciente-nome" value={pacienteNome} onChange={(e) => setPacienteNome(e.target.value)} placeholder="Nome do paciente" />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="paciente-idade-anos">Idade (anos) *</Label>
                    <Input id="paciente-idade-anos" type="number" min={0} value={pacienteIdadeAnos} onChange={(e) => setPacienteIdadeAnos(e.target.value)} placeholder="Ex.: 8" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="paciente-idade-meses">Meses (0–11)</Label>
                    <Input id="paciente-idade-meses" type="number" min={0} max={11} value={pacienteIdadeMeses} onChange={(e) => setPacienteIdadeMeses(e.target.value)} placeholder="Ex.: 6" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="paciente-peso">Peso (kg) *</Label>
                    <Input id="paciente-peso" type="number" step="0.1" min={0} value={pacientePeso} onChange={(e) => setPacientePeso(e.target.value)} placeholder="Ex.: 25" />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Idade em anos + meses: os mínimos de bula (ex.: articaína só acima de 4 anos,
                  ibuprofeno acima de 6 meses) são conferidos com a idade total.
                </p>
                <GrupoChipsSeguranca
                  id="paciente-alergias"
                  titulo="Alergias conhecidas"
                  opcoes={CHIPS_ALERGIAS}
                  grupo={perfil.alergias}
                  onChange={(alergias) => setPerfil((p) => ({ ...p, alergias }))}
                  placeholderTexto="Texto livre complementar (marcas valem: Novalgina, Benzetacil, Xylocaína…). Ex.: alergia a penicilina"
                />
                <GrupoChipsSeguranca
                  id="paciente-condicoes"
                  titulo="Condições relevantes"
                  opcoes={CHIPS_CONDICOES}
                  grupo={perfil.condicoes}
                  onChange={(condicoes) => setPerfil((p) => ({ ...p, condicoes }))}
                  placeholderTexto="Texto livre complementar. Ex.: asma leve controlada"
                />
                <GrupoChipsSeguranca
                  id="paciente-em-uso"
                  titulo="Medicamentos em uso"
                  opcoes={CHIPS_EM_USO}
                  grupo={perfil.emUso}
                  onChange={(emUso) => setPerfil((p) => ({ ...p, emUso }))}
                  placeholderTexto="Texto livre complementar (marcas valem: Tylenol, Advil, Marevan…). Ex.: Tylenol quando tem febre"
                />
                <div className="rounded-2xl border border-border/70 bg-muted/30 p-4 text-sm">
                  <p className="flex items-center gap-2 font-semibold">
                    <Stethoscope className="size-4 text-primary" /> Profissional
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {profissional.nome || "Não informado"} {profissional.cro ? `· CRO ${profissional.cro}${profissional.uf ? `/${profissional.uf}` : ""}` : ""}
                    {profissional.especialidade ? ` · ${profissional.especialidade}` : ""}
                    {profissional.clinica ? ` · ${profissional.clinica}` : ""}
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-muted-foreground">
                    <UserRound className="size-4" /> Os dados do profissional vêm do seu perfil.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {etapa === 2 && (
            <div className="flex flex-col gap-4">
              {itens.map((item, index) => (
                <Card key={item.id}>
                  <CardHeader className="flex flex-row items-center justify-between pb-2">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Pill className="size-4 text-primary" /> Medicamento {index + 1}
                    </CardTitle>
                    <Button variant="ghost" className="min-h-11 min-w-11" onClick={() => removerMedicamento(item.id)} disabled={itens.length === 1} aria-label="Remover medicamento">
                      <Trash2 className="size-4" />
                    </Button>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4 p-4 pt-0 sm:p-5 sm:pt-0">
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {medicamentos
                        .filter((m) => m.categoria !== "Anestésicos locais" && (!m.topico || m.id === "nistatina"))
                        .map((m) => {
                        const badge = avaliarProduto(m, perfil, idadeMesesTotal, Number(pacientePeso) || undefined).badge;
                        return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={item.medicamentoId === m.id}
                          aria-label={badge ? `${m.nome} — ${badge.texto}` : m.nome}
                          onClick={() => selecionarMedicamento(item, m.id)}
                          className={`relative flex min-h-14 flex-col items-start gap-1 rounded-2xl border-2 px-4 py-3 text-left font-medium transition-all ${
                            item.medicamentoId === m.id
                              ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                              : badge?.nivel === "bloqueio"
                                ? "border-destructive/60 bg-destructive/5 hover:border-destructive"
                                : badge?.nivel === "alerta"
                                  ? "border-amber-400/70 bg-amber-50/60 hover:border-amber-500 dark:bg-amber-500/5"
                                  : "border-border bg-card hover:border-primary/50"
                          }`}
                        >
                          <span className="flex w-full items-center gap-2">
                            <span className="min-w-0 flex-1">{m.nome}</span>
                            {item.medicamentoId === m.id && <Check className="size-5 shrink-0 text-primary" />}
                          </span>
                          {badge && (
                            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${badge.nivel === "bloqueio" ? "bg-destructive text-white" : "bg-amber-400 text-amber-950"}`}>
                              <AlertTriangle className="size-3.5" />
                              {badge.texto}
                            </span>
                          )}
                        </button>
                        );
                        })}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Anestésicos locais e tópicos (clorexidina/fluoreto) não são item de receita neste fluxo.
                      A nistatina entra porque é prescrição oral para candidíase.
                    </p>
                    {(() => {
                      const med = medicamentos.find((m) => m.id === item.medicamentoId);
                      if (!med) return null;
                      return (
                        <div className="flex flex-col gap-2">
                          <Label>Apresentação *</Label>
                          {med.id === "prednisolona" && (
                            <p className="flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                              Confira o frasco: prednisolona <strong>3 mg/mL</strong> e <strong>1 mg/mL</strong> coexistem
                              no Brasil — trocar uma pela outra erra a dose em 3×. A concentração da receita
                              acompanha a apresentação escolhida.
                            </p>
                          )}
                          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Apresentação">
                            {med.apresentacoes.map((a) => (
                              <button
                                key={a.id}
                                type="button"
                                role="radio"
                                aria-checked={item.apresentacaoId === a.id}
                                onClick={() =>
                                  atualizarItemCampos(item.id, {
                                    apresentacaoId: a.id,
                                    concentracao: a.observacao ?? a.unidade ?? "",
                                    ...(a.frequenciaFixa
                                      ? { intervalo: `a cada ${24 / a.frequenciaFixa}h` }
                                      : {}),
                                  })
                                }
                                className={`min-h-12 rounded-2xl border-2 px-4 py-2.5 font-semibold transition-all ${
                                  item.apresentacaoId === a.id
                                    ? "border-primary bg-primary text-primary-foreground shadow"
                                    : "border-border bg-card hover:border-primary/50"
                                }`}
                              >
                                {rotuloApresentacaoReceita(a)}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-2">
                        <Label htmlFor={`med-nome-${item.id}`}>Nome do medicamento (pode editar)</Label>
                        <Input id={`med-nome-${item.id}`} value={item.medicamento} onChange={(e) => atualizarItem(item.id, "medicamento", e.target.value)} placeholder="Nome do medicamento" className="h-12 rounded-xl text-base" />
                        {itemManual(item) && (
                          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-amber-950">
                            <BadgeAlert className="size-3.5" />
                            Sem conferência automática — item digitado à mão
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label htmlFor={`med-concentracao-${item.id}`}>Concentração</Label>
                        <Input
                          id={`med-concentracao-${item.id}`}
                          value={item.concentracao}
                          onChange={(e) => atualizarItem(item.id, "concentracao", e.target.value)}
                          placeholder="Ex.: 160 mg/5 mL"
                          className="h-12 rounded-xl text-base"
                          disabled={!!item.medicamentoId}
                        />
                        {!!item.medicamentoId && (
                          <p className="text-xs text-muted-foreground">Vem da apresentação escolhida acima — troque a apresentação para mudar a concentração.</p>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              <Button variant="outline" onClick={adicionarMedicamento} className="h-12 self-start rounded-2xl px-5 text-base font-semibold">
                <Plus data-icon="inline-start" /> Adicionar medicamento
              </Button>
            </div>
          )}

          {etapa === 3 && (
            <div className="flex flex-col gap-4">
              {itens.map((item, index) => {
                const med = medicamentos.find((m) => m.id === item.medicamentoId);
                const ap = med?.apresentacoes.find((a) => a.id === item.apresentacaoId);
                return (
                <Card key={item.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex flex-wrap items-center gap-2 text-base">
                      {index + 1}. {item.medicamento || "Medicamento não informado"}
                      {item.concentracao && <span className="text-sm font-normal text-muted-foreground">{item.concentracao}</span>}
                      {itemManual(item) && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-bold text-amber-950">
                          <BadgeAlert className="size-3.5" />
                          Sem conferência automática — item digitado à mão
                        </span>
                      )}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4 p-4 pt-0 sm:p-5 sm:pt-0 [&_input]:h-12 [&_input]:rounded-xl [&_input]:text-base [&_label]:text-base">
                    {med?.categoria === "Antibióticos" && (
                      <div className="flex flex-col gap-2">
                        <ChipsOpcoes
                          titulo="Indicação do antibiótico * (obrigatória)"
                          opcoes={[
                            { rotulo: "Infecção odontogênica", valor: "Infecção odontogênica" },
                            ...(med.id === "amoxicilina"
                              ? [{ rotulo: "Profilaxia de endocardite (dose única)", valor: "Profilaxia de endocardite (dose única)" }]
                              : []),
                          ]}
                          valor={item.indicacao}
                          onEscolher={(v) => atualizarItem(item.id, "indicacao", v)}
                        />
                        <Input value={item.indicacao} onChange={(e) => atualizarItem(item.id, "indicacao", e.target.value)} placeholder="Ou descreva a indicação" aria-label="Indicação do antibiótico" />
                      </div>
                    )}
                    {med && (
                      <>
                        <ChipsOpcoes titulo="Dose (do catálogo, pelo peso) *" opcoes={opcoesDose(med, ap, Number(pacientePeso) || 0)} valor={item.dose} onEscolher={(v) => atualizarItem(item.id, "dose", v)} />
                        <ChipsOpcoes titulo="Intervalo (do catálogo) *" opcoes={opcoesIntervalo(med, ap)} valor={item.intervalo} onEscolher={(v) => atualizarItem(item.id, "intervalo", v)} />
                        <ChipsOpcoes titulo="Duração (do catálogo) *" opcoes={opcoesDuracao(med)} valor={item.duracao} onEscolher={(v) => atualizarItem(item.id, "duracao", v)} />
                      </>
                    )}
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-2">
                        <Label htmlFor={`item-dose-${item.id}`}>Dose *</Label>
                        <Input id={`item-dose-${item.id}`} value={item.dose} onChange={(e) => atualizarItem(item.id, "dose", e.target.value)} placeholder="Ex.: 150 mg (5 mL) por dose" />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label htmlFor={`item-via-${item.id}`}>Via</Label>
                        <Input id={`item-via-${item.id}`} value={item.via} onChange={(e) => atualizarItem(item.id, "via", e.target.value)} placeholder="Oral" />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label htmlFor={`item-intervalo-${item.id}`}>Intervalo *</Label>
                        <Input id={`item-intervalo-${item.id}`} value={item.intervalo} onChange={(e) => atualizarItem(item.id, "intervalo", e.target.value)} placeholder="Ex.: a cada 8h" />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label htmlFor={`item-duracao-${item.id}`}>Duração *</Label>
                        <Input id={`item-duracao-${item.id}`} value={item.duracao} onChange={(e) => atualizarItem(item.id, "duracao", e.target.value)} placeholder="Ex.: 5 dias" />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label htmlFor={`item-quantidade-${item.id}`}>Quantidade total *</Label>
                        <Input id={`item-quantidade-${item.id}`} value={item.quantidade} onChange={(e) => atualizarItem(item.id, "quantidade", e.target.value)} placeholder="Ex.: 1 frasco" />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label htmlFor={`item-obs-${item.id}`}>Observações do medicamento</Label>
                        <Textarea id={`item-obs-${item.id}`} value={item.observacoes} onChange={(e) => atualizarItem(item.id, "observacoes", e.target.value)} className="min-h-12" placeholder="Ex.: após as refeições" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
                );
              })}
              {bloqueiosReceita.length > 0 && (
                <div className="flex flex-col gap-2 rounded-2xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
                  <p className="flex items-center gap-2 font-bold"><AlertTriangle className="size-4" /> Receita bloqueada — corrija antes de continuar</p>
                  {bloqueiosReceita.map((b) => (
                    <p key={b.mensagem}>{b.mensagem}</p>
                  ))}
                </div>
              )}
              {(alertasReceita.length > 0 || faixasReferencia.length > 0) && (
                <div className="flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                  <p className="font-semibold">Conferência de dose e alergia</p>
                  {faixasReferencia.map((f) => (
                    <p key={f}>{f}</p>
                  ))}
                  {alertasReceita.map((a) => (
                    <p key={a.mensagem}>{a.mensagem}</p>
                  ))}
                  {alertasReceita.length > 0 && (
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <Checkbox checked={riscoConfirmado} onCheckedChange={(v) => setAssinaturaConfirmada(v ? assinaturaAtual : null)} />
                      Revisei os alertas e confirmo a receita
                    </label>
                  )}
                </div>
              )}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Observações gerais</CardTitle></CardHeader>
                <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
                  <Textarea id="observacoes-gerais" aria-label="Observações gerais" value={observacoesGerais} onChange={(e) => setObservacoesGerais(e.target.value)} className="min-h-20" placeholder="Instruções adicionais para o paciente ou responsável..." />
                </CardContent>
              </Card>
            </div>
          )}

          {etapa === 4 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Pré-visualização</CardTitle></CardHeader>
              <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
                {itens.some((i) => itemManual(i)) && (
                  <p className="mb-4 flex items-start gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                    <BadgeAlert className="mt-0.5 size-4 shrink-0" />
                    Há item digitado à mão, sem conferência automática de alergia/dose: confira esse item manualmente antes de assinar.
                  </p>
                )}
                {bloqueiosReceita.length > 0 && (
                  <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
                    <p className="flex items-center gap-2 font-bold"><AlertTriangle className="size-4" /> Receita bloqueada — o PDF não sai assim</p>
                    {bloqueiosReceita.map((b) => (
                      <p key={b.mensagem}>{b.mensagem}</p>
                    ))}
                  </div>
                )}
                {alertasReceita.length > 0 && (
                  <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                    <p className="font-semibold">Conferência profissional obrigatória</p>
                    {alertasReceita.map((a) => (
                      <p key={a.mensagem}>{a.mensagem}</p>
                    ))}
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <Checkbox checked={riscoConfirmado} onCheckedChange={(v) => setAssinaturaConfirmada(v ? assinaturaAtual : null)} />
                      Revisei os alertas e confirmo a receita
                    </label>
                  </div>
                )}
                <pre className="whitespace-pre-wrap rounded-2xl bg-muted/40 p-5 text-sm leading-relaxed">{texto}</pre>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button onClick={copiar} variant="outline" className="h-12 rounded-2xl px-5 text-base font-semibold">
                    <Copy data-icon="inline-start" /> Copiar
                  </Button>
                  <Button onClick={imprimir} className="h-12 rounded-2xl px-5 text-base font-semibold">
                    <Printer data-icon="inline-start" /> Imprimir
                  </Button>
                  <Button variant="secondary" onClick={gerarPdf} className="h-12 rounded-2xl px-5 text-base font-semibold">
                    <FileDown data-icon="inline-start" /> PDF
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Barra fixa embaixo: sempre no mesmo lugar, em todas as etapas */}
      <div className="flex shrink-0 items-center gap-3 rounded-3xl border border-border bg-card/95 p-3 shadow-xl backdrop-blur">
        {etapa > 0 ? (
          <Button variant="outline" onClick={() => setEtapa(etapa - 1)} className="h-14 shrink-0 rounded-2xl px-5 text-base font-semibold sm:px-7">
            <ChevronLeft data-icon="inline-start" /> Voltar
          </Button>
        ) : (
          <span className="hidden sm:block" />
        )}
        {etapa < passos.length - 1 ? (
          <Button onClick={avancar} className="ml-auto h-14 flex-1 rounded-2xl text-base font-bold sm:max-w-xs">
            Continuar <ChevronRight data-icon="inline-end" />
          </Button>
        ) : (
          <Button onClick={gerarPdf} className="ml-auto h-14 flex-1 rounded-2xl text-base font-bold sm:max-w-xs">
            <FileDown data-icon="inline-start" /> Gerar PDF
          </Button>
        )}
            </div>

      <ModalSeguranca
        estado={modalSeguranca}
        onFechar={() => setModalSeguranca(null)}
        onRevisarSeguranca={() => setEtapa(1)}
        rotuloRevisar="Revisar alergias/dados do paciente"
      />
    </div>
  );
}
