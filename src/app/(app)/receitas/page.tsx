"use client";

import { useEffect, useMemo, useState } from "react";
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
import { avaliarAlergia, avaliarCondicoes } from "@/lib/seguranca";
import { fmtNumero } from "@/lib/calculos";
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
} from "lucide-react";

type ItemReceita = {
  id: string;
  medicamentoId: string;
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

export default function ReceitasPage() {
  const [perfil, setPerfil] = useState<PerfilProfissional>(PERFIL_VAZIO);
  const [itens, setItens] = useState<ItemReceita[]>([criarItem()]);

  useEffect(() => {
    loadPerfil().then(setPerfil).catch(() => {});
    loadCalculos()
      .then((calculos) => {
        const c = calculos[0];
        if (!c) return;
        const med = medicamentos.find((m) => m.id === c.medicamentoId);
        // Nunca pré-preencher de anestésico/tópico: não são item de receita.
        if (!med || med.categoria === "Anestésicos locais" || med.topico) return;
        const ap = med.apresentacoes.find((a) => a.id === c.apresentacaoId);
        setPacienteNome(c.crianca.nome ?? "");
        if (c.crianca.idadeMeses) setPacienteIdade(String(Math.round(c.crianca.idadeMeses / 12)));
        if (c.crianca.pesoKg) setPacientePeso(String(c.crianca.pesoKg));
        const doseTexto = c.resultado.esquema
          ? c.resultado.esquema.map((e) => `${e.rotulo}: ${fmtNumero(e.mg)} mg (${fmtNumero(e.ml)} mL)`).join("; ")
          : c.resultado.comprimidosPorDose
            ? `${fmtNumero(c.resultado.mgPorDose)} mg (${fmtNumero(c.resultado.comprimidosPorDose)} comprimido(s)) por dose`
            : `${fmtNumero(c.resultado.mgPorDose)} mg (${fmtNumero(c.resultado.mlPorDose)} mL${c.resultado.gotasPorDose ? `, cerca de ${c.resultado.gotasPorDose} gotas` : ""}) por dose`;
        setItens([
          criarItem({
            medicamentoId: med.id,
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
  const [pacienteIdade, setPacienteIdade] = useState("");
  const [pacientePeso, setPacientePeso] = useState("");
  const [pacienteAlergias, setPacienteAlergias] = useState("");
  const [pacienteCondicoes, setPacienteCondicoes] = useState("");
  const [etapa, setEtapa] = useState(0);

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
        if (item.observacoes) linhas.push(`   Observações: ${item.observacoes}`);
        return linhas.join("\n");
      })
      .join("\n\n");

    return (
      `RECEITA ODONTOLÓGICA\n` +
      `Tipo: ${tiposReceita.find((t) => t.id === tipoReceita)?.nome ?? "Receita simples"}\n\n` +
      `Paciente: ${pacienteNome || "________________"}${pacienteIdade ? ` · ${pacienteIdade} ano(s)` : ""}${pacientePeso ? ` · ${pacientePeso} kg` : ""}\n` +
      `Profissional: ${perfil.nome || "________________"}${perfil.cro ? ` - CRO ${perfil.cro}${perfil.uf ? `/${perfil.uf}` : ""}` : ""}\n` +
      `Especialidade: ${perfil.especialidade || "Odontologia"}\n` +
      `Clínica: ${perfil.clinica || "—"}\n\n` +
      `Medicamentos:\n${lista}\n\n` +
      `Observações gerais: ${observacoesGerais || "—"}\n\n` +
      `Data: ____/____/______\n` +
      `Assinatura: ____________________________\n\n` +
      `Documento auxiliar gerado pelo OdontoFarma (referência educacional). ` +
      `Conferência profissional obrigatória: valide medicamento, dose, alergias e posologia com a bula antes de prescrever.\n`
    );
  }, [perfil, itens, observacoesGerais, tipoReceita, pacienteNome, pacienteIdade, pacientePeso]);

  function copiar() {
    const erro = validarReceita();
    if (erro) { toast.error(erro); return; }
    navigator.clipboard.writeText(texto).then(() => toast.success("Texto copiado."));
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
  }

  function aplicarModelo(id: string) {
    const m = modelosReceita.find((x) => x.id === id);
    setModelo(id);
    if (m) setObservacoesGerais(m.observacoes);
    if (id === "candidiase") {
      setItens([
        criarItem({
          medicamento: "Nistatina suspensão oral",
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

  const alertasReceita = useMemo(() => {
    const lista: string[] = [];
    for (const item of itens) {
      const med = medicamentos.find((m) => m.id === item.medicamentoId);
      if (!med) continue;
      if (med.categoria === "Anestésicos locais" || med.topico) {
        lista.push(`${med.nome} não é item de receita neste fluxo (anestésico/tópico).`);
      }
      lista.push(...avaliarAlergia(med, pacienteAlergias).bloqueios);
      lista.push(...avaliarAlergia(med, pacienteAlergias).alertas);
      lista.push(...avaliarCondicoes(med, pacienteCondicoes).bloqueios);
      lista.push(...avaliarCondicoes(med, pacienteCondicoes).alertas);
      const peso = Number(pacientePeso);
      if (peso > 0 && med.doseMgKgPorDose.max > 0) {
        lista.push(
          `${med.nome}: faixa de referência para ${fmtNumero(peso)} kg = ${fmtNumero(med.doseMgKgPorDose.min * peso)}–${fmtNumero(med.doseMgKgPorDose.max * peso)} mg/dose. Confira a dose escrita.`
        );
      }
    }
    return [...new Set(lista)];
  }, [itens, pacienteAlergias, pacienteCondicoes, pacientePeso]);

  function validarReceita(): string | null {
    if (!pacienteNome.trim()) return "Informe o nome do paciente.";
    if (!(Number(pacienteIdade) >= 0) || pacienteIdade.trim() === "") return "Informe a idade do paciente.";
    if (!(Number(pacientePeso) > 0)) return "Informe o peso do paciente para conferir a dose.";
    for (const item of itens) {
      if (!item.medicamento.trim()) return "Informe o medicamento de cada item.";
      if (!item.dose.trim() || !item.intervalo.trim() || !item.duracao.trim() || !item.quantidade.trim())
        return "Complete dose, intervalo, duração e quantidade total de cada item.";
    }
    const bloqueio = alertasReceita.find((a) => a.includes("bloqueado") || a.includes("não é item"));
    if (bloqueio) return bloqueio;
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

    // Cabeçalho com logo e dados da clínica
    if (perfil.logoDataUrl) {
      try {
        doc.addImage(perfil.logoDataUrl, "PNG", margem, y, 24, 24);
      } catch {
        // ignora erro de imagem
      }
    }
    const xTexto = perfil.logoDataUrl ? margem + 28 : margem;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.text(perfil.clinica || perfil.nome || "Clínica Odontológica", xTexto, y + 6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    if (perfil.endereco) doc.text(perfil.endereco, xTexto, y + 11);
    if (perfil.telefone) doc.text(`Tel.: ${perfil.telefone}`, xTexto, y + 16);
    doc.text(
      `${perfil.nome || "Profissional"}${perfil.cro ? `  ·  CRO ${perfil.cro}${perfil.uf ? `/${perfil.uf}` : ""}` : ""}`,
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
      doc.text(`Paciente: ${pacienteNome}${pacienteIdade ? ` · ${pacienteIdade} ano(s)` : ""}${pacientePeso ? ` · ${pacientePeso} kg` : ""}`, margem, y);
      y += 5;
    }
    // Data
    doc.setFontSize(10);
    doc.text(`Data: ${new Date().toLocaleDateString("pt-BR")}`, margem, y);
    y += 5;
    if (perfil.especialidade) {
      doc.text(`Especialidade: ${perfil.especialidade}`, margem, y);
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
      doc.text(`${index + 1}. ${item.medicamento || "Medicamento não informado"}`, margem, y);
      y += 5;
      doc.setFont("helvetica", "normal");
      const detalhes = [
        `Concentração: ${item.concentracao || "—"}`,
        `Dose: ${item.dose || "—"}`,
        `Via: ${item.via || "—"}`,
        `Intervalo: ${item.intervalo || "—"}`,
        `Duração: ${item.duracao || "—"}`,
        `Quantidade total: ${item.quantidade || "—"}`,
      ];
      detalhes.forEach((d) => {
        doc.text(d, margem + 4, y);
        y += 4.5;
      });
      if (item.observacoes) {
        const linhasObs = doc.splitTextToSize(`Obs.: ${item.observacoes}`, largura - 4);
        doc.text(linhasObs, margem + 4, y);
        y += linhasObs.length * 4.5;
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
      const linhasObs = doc.splitTextToSize(observacoesGerais, largura);
      doc.text(linhasObs, margem, y);
      y += linhasObs.length * 4.5 + 4;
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
    doc.text(
      "Documento auxiliar (referência educacional). Conferência profissional obrigatória: valide medicamento, dose, alergias e posologia com a bula antes de prescrever.",
      margem,
      y
    );
    doc.save(`receita-odontofarma.pdf`);
    toast.success("PDF gerado.");
  }

  function atualizarItem(id: string, campo: keyof ItemReceita, valor: string) {
    setItens((prev) => prev.map((item) => (item.id === id ? { ...item, [campo]: valor } : item)));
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
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl lg:text-3xl">{passo.pergunta}</h2>
            <p className="mt-1 text-muted-foreground lg:text-lg">{passo.ajuda}</p>
          </div>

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
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="paciente-idade">Idade (anos) *</Label>
                    <Input id="paciente-idade" type="number" min={0} value={pacienteIdade} onChange={(e) => setPacienteIdade(e.target.value)} placeholder="Ex.: 8" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="paciente-peso">Peso (kg) *</Label>
                    <Input id="paciente-peso" type="number" step="0.1" min={0} value={pacientePeso} onChange={(e) => setPacientePeso(e.target.value)} placeholder="Ex.: 25" />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="paciente-alergias">Alergias conhecidas</Label>
                    <Input id="paciente-alergias" value={pacienteAlergias} onChange={(e) => setPacienteAlergias(e.target.value)} placeholder="Ex.: penicilina, aspirina" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <Label htmlFor="paciente-condicoes">Condições relevantes</Label>
                    <Input id="paciente-condicoes" value={pacienteCondicoes} onChange={(e) => setPacienteCondicoes(e.target.value)} placeholder="Ex.: asma, dengue, diabetes" />
                  </div>
                </div>
                <div className="rounded-2xl border border-border/70 bg-muted/30 p-4 text-sm">
                  <p className="flex items-center gap-2 font-semibold">
                    <Stethoscope className="size-4 text-primary" /> Profissional
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    {perfil.nome || "Não informado"} {perfil.cro ? `· CRO ${perfil.cro}${perfil.uf ? `/${perfil.uf}` : ""}` : ""}
                    {perfil.especialidade ? ` · ${perfil.especialidade}` : ""}
                    {perfil.clinica ? ` · ${perfil.clinica}` : ""}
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
                    <Button variant="ghost" size="icon" onClick={() => removerMedicamento(item.id)} disabled={itens.length === 1} aria-label="Remover medicamento">
                      <Trash2 className="size-4" />
                    </Button>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4 p-4 pt-0 sm:p-5 sm:pt-0">
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {medicamentos
                        .filter((m) => m.categoria !== "Anestésicos locais" && !m.topico)
                        .map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={item.medicamentoId === m.id}
                          onClick={() => {
                            atualizarItem(item.id, "medicamentoId", m.id);
                            atualizarItem(item.id, "medicamento", m.nome);
                            const ap = m.apresentacoes[0];
                            if (ap && !item.concentracao) atualizarItem(item.id, "concentracao", ap.observacao ?? ap.unidade ?? "");
                          }}
                          className={`relative flex min-h-14 items-center gap-2 rounded-2xl border-2 px-4 py-3 text-left font-medium transition-all ${item.medicamentoId === m.id ? "border-primary bg-primary/10 ring-2 ring-primary/30" : "border-border bg-card hover:border-primary/50"}`}
                        >
                          <span className="min-w-0 flex-1">{m.nome}</span>
                          {item.medicamentoId === m.id && <Check className="size-5 shrink-0 text-primary" />}
                        </button>
                        ))}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Anestésicos locais e tópicos (clorexidina/fluoreto) não são item de receita neste fluxo.
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-2">
                        <Label>Nome do medicamento (pode editar)</Label>
                        <Input value={item.medicamento} onChange={(e) => atualizarItem(item.id, "medicamento", e.target.value)} placeholder="Nome do medicamento" className="h-12 rounded-xl text-base" />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label>Concentração</Label>
                        <Input value={item.concentracao} onChange={(e) => atualizarItem(item.id, "concentracao", e.target.value)} placeholder="Ex.: 160 mg/5 mL" className="h-12 rounded-xl text-base" />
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
              {itens.map((item, index) => (
                <Card key={item.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{index + 1}. {item.medicamento || "Medicamento não informado"}</CardTitle>
                  </CardHeader>
                  <CardContent className="grid gap-4 p-4 pt-0 sm:grid-cols-2 sm:p-5 sm:pt-0 [&_input]:h-12 [&_input]:rounded-xl [&_input]:text-base [&_label]:text-base">
                    <div className="flex flex-col gap-2">
                      <Label>Dose *</Label>
                      <Input value={item.dose} onChange={(e) => atualizarItem(item.id, "dose", e.target.value)} placeholder="Ex.: 150 mg" />
                    </div>
                    <div className="flex flex-col gap-2">
                      <Label>Via</Label>
                      <Input value={item.via} onChange={(e) => atualizarItem(item.id, "via", e.target.value)} placeholder="Oral" />
                    </div>
                    <div className="flex flex-col gap-2">
                      <Label>Intervalo *</Label>
                      <Input value={item.intervalo} onChange={(e) => atualizarItem(item.id, "intervalo", e.target.value)} placeholder="Ex.: a cada 8h" />
                    </div>
                    <div className="flex flex-col gap-2">
                      <Label>Duração *</Label>
                      <Input value={item.duracao} onChange={(e) => atualizarItem(item.id, "duracao", e.target.value)} placeholder="Ex.: 5 dias" />
                    </div>
                    <div className="flex flex-col gap-2">
                      <Label>Quantidade total *</Label>
                      <Input value={item.quantidade} onChange={(e) => atualizarItem(item.id, "quantidade", e.target.value)} placeholder="Ex.: 1 frasco" />
                    </div>
                    <div className="flex flex-col gap-2 sm:col-span-2">
                      <Label>Observações do medicamento</Label>
                      <Textarea value={item.observacoes} onChange={(e) => atualizarItem(item.id, "observacoes", e.target.value)} className="min-h-16" placeholder="Ex.: após as refeições" />
                    </div>
                  </CardContent>
                </Card>
              ))}
              {alertasReceita.length > 0 && (
                <div className="flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                  <p className="font-semibold">Conferência de dose e alergia</p>
                  {alertasReceita.map((a) => (
                    <p key={a}>{a}</p>
                  ))}
                </div>
              )}
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-base">Observações gerais</CardTitle></CardHeader>
                <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
                  <Textarea value={observacoesGerais} onChange={(e) => setObservacoesGerais(e.target.value)} className="min-h-20" placeholder="Instruções adicionais para o paciente ou responsável..." />
                </CardContent>
              </Card>
            </div>
          )}

          {etapa === 4 && (
            <Card>
              <CardHeader className="pb-2"><CardTitle className="text-base">Pré-visualização</CardTitle></CardHeader>
              <CardContent className="p-4 pt-0 sm:p-5 sm:pt-0">
                {alertasReceita.length > 0 && (
                  <div className="mb-4 flex flex-col gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                    <p className="font-semibold">Conferência profissional obrigatória</p>
                    {alertasReceita.map((a) => (
                      <p key={a}>{a}</p>
                    ))}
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
          <Button onClick={() => setEtapa(etapa + 1)} className="ml-auto h-14 flex-1 rounded-2xl text-base font-bold sm:max-w-xs">
            Continuar <ChevronRight data-icon="inline-end" />
          </Button>
        ) : (
          <Button onClick={gerarPdf} className="ml-auto h-14 flex-1 rounded-2xl text-base font-bold sm:max-w-xs">
            <FileDown data-icon="inline-start" /> Gerar PDF
          </Button>
        )}
      </div>
    </div>
  );
}
