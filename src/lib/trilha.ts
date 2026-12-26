// Trilha de aprendizado do OdontoFarma ("Aprender").
// Dois tipos de etapa, bem separados:
//  - "explicacao": só leitura paginada, sem perguntas;
//  - "exercicios": só perguntas, com feedback e explicação curta da resposta.
// Currículo: importância da conta certa em odontopediatria, conta de
// medicamento, conta de anestésico e checklist antes/durante/depois.
// Sem dias de sequência (streak): só XP e lições concluídas.

export type TipoExercicio = "escolha" | "verdadeiro-falso" | "completar";
export type TipoEtapa = "explicacao" | "exercicios";

export interface Exercicio {
  id: string;
  tipo: TipoExercicio;
  pergunta: string;
  /** Opções para "escolha" e "verdadeiro-falso" (["Verdadeiro", "Falso"]). */
  opcoes?: string[];
  /** Índice da opção correta. */
  respostaIndice?: number;
  /** Valor numérico correto para "completar". */
  respostaNumero?: number;
  unidade?: string;
  tolerancia?: number;
  explicacao: string;
}

/** Uma tela de leitura dentro de uma etapa só de explicação. */
export interface PaginaExplicacao {
  titulo: string;
  paragrafos: string[];
  /** Lista de tópicos (passos, checklist etc.), opcional. */
  itens?: string[];
  /** Caixa de destaque: fórmula, exemplo ou alerta. */
  destaque?: string;
}

export interface Etapa {
  id: string;
  tipo: TipoEtapa;
  titulo: string;
  descricao: string;
  /** Presente nas etapas de explicação. */
  paginas?: PaginaExplicacao[];
  /** Presente nas etapas de exercícios. */
  exercicios?: Exercicio[];
}

export interface Unidade {
  id: string;
  titulo: string;
  descricao: string;
  etapas: Etapa[];
}

const vf = (
  id: string,
  pergunta: string,
  verdadeiro: boolean,
  explicacao: string
): Exercicio => ({
  id,
  tipo: "verdadeiro-falso",
  pergunta,
  opcoes: ["Verdadeiro", "Falso"],
  respostaIndice: verdadeiro ? 0 : 1,
  explicacao,
});

const esc = (
  id: string,
  pergunta: string,
  opcoes: string[],
  respostaIndice: number,
  explicacao: string
): Exercicio => ({ id, tipo: "escolha", pergunta, opcoes, respostaIndice, explicacao });

const num = (
  id: string,
  pergunta: string,
  respostaNumero: number,
  unidade: string,
  explicacao: string,
  tolerancia = 0.01
): Exercicio => ({
  id,
  tipo: "completar",
  pergunta,
  respostaNumero,
  unidade,
  tolerancia,
  explicacao,
});

export const TRILHA: Unidade[] = [
  {
    id: "unidade-1",
    titulo: "Unidade 1 · Por que a conta certa importa",
    descricao:
      "A importância do cálculo correto em odontopediatria: dose pelo peso, riscos do erro e pesagem atualizada.",
    etapas: [
      {
        id: "u1-explicacao",
        tipo: "explicacao",
        titulo: "Criança não é adulto pequeno",
        descricao: "Por que a dose em odontopediatria é calculada pelo peso.",
        paginas: [
          {
            titulo: "A dose da criança é pelo peso",
            paragrafos: [
              "Em odontopediatria, praticamente toda dose é prescrita em mg/kg: miligramas do medicamento para cada quilo da criança. Isso acontece porque o corpo infantil distribui e elimina os medicamentos de um jeito diferente do adulto — fígado e rins ainda estão amadurecendo, e a proporção de água e gordura corporal muda com a idade.",
              "Por isso, \"metade da dose do adulto\" não é uma conta segura. Uma criança de 10 kg e outra de 30 kg podem ter a mesma idade aproximada e precisar de doses bem diferentes.",
            ],
            destaque: "Dose (mg) = dose prescrita (mg/kg) × peso da criança (kg)",
          },
          {
            titulo: "O que acontece quando a conta erra",
            paragrafos: [
              "Errar para cima (superdose) pode causar toxicidade: no anestésico local, o excesso pode afetar o sistema nervoso e o coração; no paracetamol, o fígado; no anti-inflamatório, rins e estômago. Em criança pequena, um único tubete de anestésico pode representar quase todo o limite permitido.",
              "Errar para baixo (subdose) também prejudica: a dor não passa, a infecção não é controlada e o responsável pode repetir a dose por conta própria — aí o risco vira duplicação sem controle.",
            ],
          },
          {
            titulo: "Erro de dose é um problema antigo e comum",
            paragrafos: [
              "Um estudo clássico de 1979 (Perlstein e colaboradores, em unidade neonatal) encontrou erro de cálculo em cerca de 1 a cada 12 doses calculadas por enfermeiras e 1 a cada 26 calculadas por pediatras. É um contexto específico e antigo, mas mostra que o problema não é novo; revisões recentes continuam apontando o erro de dose entre os mais frequentes em pediatria.",
              "Apoio digital ajuda: em uma simulação com anestésicos pediátricos (Matava e colaboradores, 2024), as contas incorretas caíram de 30,9% com calculadora comum para 4,2% com aplicativo de dose. São estudos em contextos diferentes, não uma promessa para qualquer situação — e nenhuma ferramenta corrige dado de entrada errado.",
            ],
          },
          {
            titulo: "Sem peso atual, não há conta confiável",
            paragrafos: [
              "Criança cresce rápido: um peso de meses atrás pode estar vários quilos defasado. Usar peso antigo menor que o real subdosa; usar peso maior que o real superdosa.",
              "É por isso que, na calculadora do OdontoFarma, a data da última pesagem é obrigatória e pesagem com mais de 90 dias gera alerta para confirmar o peso atual antes de calcular. Idade não substitui peso: quem manda na conta é a balança.",
            ],
            destaque: "Regra de ouro: pesou, anotou a data, só então calculou.",
          },
          {
            titulo: "Resumo da unidade",
            paragrafos: ["Antes de treinar as contas, guarde estas ideias:"],
            itens: [
              "Dose pediátrica é em mg/kg, multiplicada pelo peso atual.",
              "Criança não é adulto pequeno: metade da dose adulta não é conta segura.",
              "Superdose intoxica; subdose não trata e pode levar à repetição sem controle.",
              "Erro de cálculo manual é comum — apoio digital reduz, mas não corrige dado errado.",
              "Peso desatualizado invalida a conta: confirme a pesagem.",
            ],
          },
        ],
      },
      {
        id: "u1-exercicios-1",
        tipo: "exercicios",
        titulo: "Exercícios: dose pelo peso",
        descricao: "A conta central: mg/kg × peso.",
        exercicios: [
          esc("u1x1e1", "Criança de 10 kg, dose de 15 mg/kg. Quantos mg por dose?",
            ["15 mg", "100 mg", "150 mg", "1.500 mg"], 2,
            "15 mg/kg × 10 kg = 150 mg por dose."),
          num("u1x1e2", "Criança de 20 kg, dose de 10 mg/kg. Dose por administração:",
            200, "mg", "10 mg/kg × 20 kg = 200 mg."),
          vf("u1x1e3", "A dose em mg é a dose em mg/kg multiplicada pelo peso em kg.", true,
            "É a conta central da pediatria: mg = mg/kg × kg."),
          esc("u1x1e4", "Criança de 8 kg, dose de 5 mg/kg. Quantos mg por dose?",
            ["13 mg", "40 mg", "58 mg", "80 mg"], 1,
            "5 mg/kg × 8 kg = 40 mg."),
          num("u1x1e5", "Criança de 25 kg, dose de 4 mg/kg. Dose por administração:",
            100, "mg", "4 mg/kg × 25 kg = 100 mg."),
          esc("u1x1e6", "Se o peso da criança dobra e o mg/kg é o mesmo, a dose em mg…",
            ["fica igual", "dobra", "cai pela metade", "zera"], 1,
            "A dose acompanha o peso: peso em dobro, mg em dobro."),
        ],
      },
      {
        id: "u1-exercicios-2",
        tipo: "exercicios",
        titulo: "Exercícios: peso atual e riscos",
        descricao: "Pesagem, subdose, superdose e limites.",
        exercicios: [
          vf("u1x2e1", "Pesagem com mais de 90 dias pede confirmação do peso atual antes de calcular.", true,
            "Criança cresce rápido: peso antigo pode subdosar ou superdosar."),
          esc("u1x2e2", "Por que informar a data da última pesagem é obrigatório?",
            ["Para preencher cadastro", "Porque a dose é calculada pelo peso, e ele precisa estar atual",
             "Para gerar a receita", "Não é obrigatório"], 1,
            "Sem saber de quando é o peso, não dá para confiar no cálculo."),
          vf("u1x2e3", "A idade da criança substitui o peso no cálculo da dose.", false,
            "Dose pediátrica é pelo peso; idade sozinha não basta."),
          esc("u1x2e4", "Usar um peso antigo, menor que o atual, tende a…",
            ["subdosar a criança", "não mudar nada", "aumentar a dose", "mudar a concentração"], 0,
            "Peso menor na conta gera dose menor que a necessária."),
          vf("u1x2e5", "Subdose é inofensiva: no máximo, o medicamento não faz efeito.", false,
            "Dor/infecção sem controle e risco de o responsável repetir a dose sem orientação."),
          esc("u1x2e6", "Qual é a forma segura de definir a dose de uma criança?",
            ["Metade da dose do adulto", "Pela idade, em anos",
             "mg/kg × peso atual, conferindo os limites", "Pela dose do irmão mais velho"], 2,
            "Peso atual, mg/kg da bula e conferência dos tetos diário e absoluto."),
        ],
      },
    ],
  },
  {
    id: "unidade-2",
    titulo: "Unidade 2 · Como fazer a conta de medicamento",
    descricao:
      "Passo a passo: peso → mg/kg → mg/dose → concentração → mL/dose → doses por dia e limites.",
    etapas: [
      {
        id: "u2-explicacao",
        tipo: "explicacao",
        titulo: "A conta de medicamento, passo a passo",
        descricao: "Do peso até o volume na seringa, com exemplo completo.",
        paginas: [
          {
            titulo: "Passo 1 e 2: peso e mg/dose",
            paragrafos: [
              "Toda conta de medicamento começa igual: confirme o peso atual da criança e a dose em mg/kg na bula ou no catálogo (muitos medicamentos têm uma faixa, por exemplo ibuprofeno de 5 a 10 mg/kg por dose).",
              "Multiplique: mg/kg × peso = mg por dose. É a quantidade de princípio ativo que a criança deve receber em cada administração.",
            ],
            destaque: "Exemplo: ibuprofeno 10 mg/kg × 30 kg = 300 mg por dose.",
          },
          {
            titulo: "Passo 3: concentração da apresentação",
            paragrafos: [
              "O rótulo traz a concentração da apresentação escolhida, por exemplo \"100 mg/5 mL\". Para calcular o volume, transforme em mg/mL: divida os mg pelos mL.",
              "100 mg ÷ 5 mL = 20 mg/mL. Apresentações em gotas costumam ser mais concentradas (por exemplo, 200 mg/mL), o que reduz o volume por dose.",
            ],
            destaque: "Concentração (mg/mL) = mg do rótulo ÷ mL do rótulo",
          },
          {
            titulo: "Passo 4: volume por dose",
            paragrafos: [
              "Divida a dose em mg pela concentração em mg/mL. O resultado é o volume que vai na seringa dosadora — colher de cozinha não mede dose.",
              "No exemplo: 300 mg ÷ 20 mg/mL = 15 mL por dose. Volume muito alto é um sinal de alerta: confira se existe apresentação mais concentrada, porque 15 mL é difícil de administrar em criança e aumenta a chance de erro em casa.",
            ],
            destaque: "Volume (mL/dose) = dose (mg) ÷ concentração (mg/mL)",
          },
          {
            titulo: "Passo 5: doses por dia e limites",
            paragrafos: [
              "Multiplique a dose pelo número de administrações ao dia e confira dois tetos: o limite em mg/kg/dia e o limite absoluto em mg/dia (que vale mesmo para criança pesada).",
              "Ibuprofeno: teto de 40 mg/kg/dia. Paracetamol: faixa de 10 a 15 mg/kg por dose, teto de 75 mg/kg/dia e 4.000 mg/dia no catálogo (bula). Amoxicilina: 20 a 25 mg/kg por dose, 2 vezes ao dia, teto de 50 mg/kg/dia — 25 mg/kg três vezes ao dia (75 mg/kg/dia) já passa do teto.",
            ],
            itens: [
              "Dose por administração dentro da faixa em mg/kg?",
              "Total do dia dentro do limite em mg/kg/dia?",
              "Total do dia dentro do limite absoluto em mg/dia?",
              "Volume por dose administrável para a idade?",
            ],
          },
          {
            titulo: "Exemplo completo: amoxicilina",
            paragrafos: [
              "Criança de 20 kg, amoxicilina 20 mg/kg por dose, suspensão de 250 mg/5 mL (50 mg/mL), 2 vezes ao dia.",
            ],
            itens: [
              "Dose: 20 mg/kg × 20 kg = 400 mg por dose.",
              "Volume: 400 mg ÷ 50 mg/mL = 8 mL por dose.",
              "Total do dia: 400 mg × 2 = 800 mg/dia = 40 mg/kg/dia (abaixo do teto de 50).",
              "Conferência final: alergia a penicilina? Amoxicilina é betalactâmico — alergia registrada exige parar e revisar.",
            ],
          },
        ],
      },
      {
        id: "u2-exercicios-1",
        tipo: "exercicios",
        titulo: "Exercícios: mg e mL por dose",
        descricao: "Só conta: dose, concentração e volume.",
        exercicios: [
          esc("u2x1e1", "Paracetamol 15 mg/kg para criança de 10 kg. Dose?",
            ["15 mg", "100 mg", "150 mg", "300 mg"], 2,
            "15 mg/kg × 10 kg = 150 mg."),
          num("u2x1e2", "Ibuprofeno 10 mg/kg para criança de 12 kg. Dose:",
            120, "mg", "10 mg/kg × 12 kg = 120 mg."),
          esc("u2x1e3", "Dose de 120 mg na suspensão de 100 mg/5 mL (20 mg/mL). Volume?",
            ["2 mL", "6 mL", "12 mL", "24 mL"], 1,
            "120 mg ÷ 20 mg/mL = 6 mL."),
          num("u2x1e4", "Amoxicilina 20 mg/kg para criança de 16 kg. Dose:",
            320, "mg", "20 mg/kg × 16 kg = 320 mg."),
          esc("u2x1e5", "Dose de 250 mg na suspensão de 250 mg/5 mL (50 mg/mL). Volume?",
            ["2,5 mL", "5 mL", "10 mL", "25 mL"], 1,
            "250 mg ÷ 50 mg/mL = 5 mL."),
          num("u2x1e6", "Dose de 150 mg, concentração de 200 mg/mL. Volume por dose:",
            0.75, "mL", "150 mg ÷ 200 mg/mL = 0,75 mL."),
        ],
      },
      {
        id: "u2-exercicios-2",
        tipo: "exercicios",
        titulo: "Exercícios: limites do dia",
        descricao: "Teto em mg/kg/dia e limite absoluto.",
        exercicios: [
          vf("u2x2e1", "Ibuprofeno 10 mg/kg, 4 vezes ao dia, atinge o teto de 40 mg/kg/dia.", true,
            "10 × 4 = 40 mg/kg/dia: no limite, sem passar."),
          vf("u2x2e2", "Amoxicilina 25 mg/kg, 3 vezes ao dia, está dentro do teto de 50 mg/kg/dia.", false,
            "25 × 3 = 75 mg/kg/dia: passa do teto de 50."),
          num("u2x2e3", "Ibuprofeno 10 mg/kg, 3 vezes ao dia. Total diário:",
            30, "mg/kg/dia", "10 mg/kg × 3 doses = 30 mg/kg/dia, abaixo do teto de 40."),
          esc("u2x2e4", "No catálogo, qual o limite absoluto diário do paracetamol?",
            ["600 mg", "1.500 mg", "4.000 mg", "10.000 mg"], 2,
            "Paracetamol: máximo de 4.000 mg por dia no catálogo do app (bula), além do teto de 75 mg/kg/dia."),
          num("u2x2e5", "Paracetamol 150 mg por dose, 4 vezes ao dia. Total no dia:",
            600, "mg/dia", "150 mg × 4 doses = 600 mg no dia."),
          vf("u2x2e6", "O limite absoluto (mg/dia) vale mesmo para criança pesada.", true,
            "Passou do peso em que o mg/kg atinge o teto, quem manda é o teto."),
        ],
      },
    ],
  },
  {
    id: "unidade-3",
    titulo: "Unidade 3 · Como fazer a conta de anestésico",
    descricao:
      "Dose máxima em mg/kg, concentração %, mg por tubete, arredondamento para baixo e limite do vasoconstritor.",
    etapas: [
      {
        id: "u3-explicacao",
        tipo: "explicacao",
        titulo: "A conta de anestésico, passo a passo",
        descricao: "Do limite em mg até quantos tubetes cabem.",
        paginas: [
          {
            titulo: "Passo 1: dose máxima pelo peso",
            paragrafos: [
              "Anestésico local também é dose por peso — mas aqui a conta é de limite máximo, não de dose alvo. Cada sal tem seu teto em mg/kg e, em geral, um teto absoluto por procedimento.",
              "Lidocaína com epinefrina: máximo de 4,4 mg/kg, com teto absoluto de 300 mg. Articaína: 7 mg/kg. Mepivacaína: 4,4 mg/kg. Prilocaína: 6 mg/kg.",
            ],
            destaque: "Exemplo: lidocaína, criança de 30 kg → 4,4 mg/kg × 30 kg = 132 mg no máximo.",
          },
          {
            titulo: "Passo 2: concentração em % vira mg/mL",
            paragrafos: [
              "A concentração do anestésico vem em porcentagem. A conversão é simples: 1% = 10 mg/mL. Então lidocaína 2% tem 20 mg/mL, articaína 4% tem 40 mg/mL e mepivacaína 3% tem 30 mg/mL.",
              "Com a concentração, dá para saber o volume máximo: 132 mg ÷ 20 mg/mL = 6,6 mL.",
            ],
            destaque: "mg/mL = % × 10 · Volume máximo (mL) = limite (mg) ÷ concentração (mg/mL)",
          },
          {
            titulo: "Passo 3: mg por tubete e arredondar para baixo",
            paragrafos: [
              "O tubete odontológico tem 1,8 mL. Na lidocaína 2%: 20 mg/mL × 1,8 mL = 36 mg por tubete.",
              "Tubetes que cabem: 132 mg ÷ 36 mg = 3,67. Como tubete não se arredonda para cima — isso passaria do limite — o máximo é 3 tubetes inteiros. Em criança de 8 kg, o limite é 35,2 mg: um único tubete inteiro (36 mg) já passaria. Atenção redobrada nos pequenos.",
            ],
            destaque: "Tubetes = limite (mg) ÷ mg por tubete, sempre arredondando para baixo.",
          },
          {
            titulo: "Passo 4: o limite do vasoconstritor",
            paragrafos: [
              "Quando o anestésico tem vasoconstritor, ele também tem teto por procedimento: epinefrina até 0,2 mg em paciente saudável e só 0,04 mg em cardiopata, ASA III–IV ou hipertireoidismo. Na diluição 1:100.000 (0,01 mg/mL), cada tubete de 1,8 mL tem 0,018 mg. Atenção: esse teto não é uma quantidade de tubetes liberada — quem manda é sempre o menor limite, e em criança o sal anestésico quase sempre manda bem antes.",
              "Vale sempre o menor dos dois limites: no exemplo dos 30 kg, quem manda é o sal anestésico (3 tubetes). Em criança de 8 kg, o limite da lidocaína é 35,2 mg (1,76 mL) — menos de 1 tubete inteiro. E se usar dois anestésicos no mesmo procedimento, a toxicidade dos sais se soma e precisa ser conferida em conjunto.",
            ],
          },
          {
            titulo: "Exemplo completo: lidocaína 30 kg",
            paragrafos: ["Criança de 30 kg, lidocaína 2% com epinefrina 1:100.000:"],
            itens: [
              "Limite do sal: 4,4 mg/kg × 30 kg = 132 mg (abaixo do teto de 300 mg).",
              "Concentração: 2% = 20 mg/mL → volume máximo de 6,6 mL.",
              "Por tubete: 20 mg/mL × 1,8 mL = 36 mg → 132 ÷ 36 = 3,67 → até 3 tubetes.",
              "Epinefrina: teto de 0,2 mg/procedimento (0,04 mg em cardiopata/ASA III–IV) — quem manda é o menor limite, em geral o sal.",
              "Na prática: aspirar antes de injetar, injetar devagar e registrar quantos tubetes foram usados.",
            ],
          },
        ],
      },
      {
        id: "u3-exercicios-1",
        tipo: "exercicios",
        titulo: "Exercícios: limite e tubetes",
        descricao: "Só conta: mg/kg, % e tubetes.",
        exercicios: [
          esc("u3x1e1", "Qual a dose máxima da lidocaína com epinefrina?",
            ["2,2 mg/kg", "4,4 mg/kg", "7 mg/kg", "10 mg/kg"], 1,
            "Lidocaína com epinefrina: máximo de 4,4 mg/kg."),
          num("u3x1e2", "Criança de 30 kg. Dose máxima de lidocaína:",
            132, "mg", "4,4 mg/kg × 30 kg = 132 mg."),
          esc("u3x1e3", "Limite de 132 mg, tubete de 36 mg. Quantos tubetes inteiros?",
            ["2", "3", "4", "5"], 1,
            "132 ÷ 36 = 3,67 → até 3 tubetes, arredondando para baixo."),
          num("u3x1e4", "Criança de 20 kg. Dose máxima de lidocaína:",
            88, "mg", "4,4 mg/kg × 20 kg = 88 mg."),
          esc("u3x1e5", "Um tubete de lidocaína 2% (1,8 mL) contém quantos mg?",
            ["18 mg", "20 mg", "36 mg", "72 mg"], 2,
            "20 mg/mL × 1,8 mL = 36 mg por tubete."),
          esc("u3x1e6", "Criança de 8 kg: limite de lidocaína de 35,2 mg (1,76 mL). O que fazer?",
            ["Aplicar 1 tubete inteiro (36 mg)", "Usar no máximo 1,76 mL — menos de 1 tubete", "Aplicar 2 tubetes", "Não anestesiar nunca"], 1,
            "Tubete inteiro passaria do limite: o volume máximo utilizável é 1,76 mL."),
        ],
      },
      {
        id: "u3-exercicios-2",
        tipo: "exercicios",
        titulo: "Exercícios: vasoconstritor e outros sais",
        descricao: "Epinefrina, articaína, mepivacaína e prilocaína.",
        exercicios: [
          esc("u3x2e1", "Qual o limite de epinefrina por procedimento?",
            ["0,02 mg", "0,2 mg", "2 mg", "20 mg"], 1,
            "Epinefrina: máximo de 0,2 mg por procedimento."),
          esc("u3x2e2", "Criança cardiopata, lidocaína com epinefrina 1:100.000 (0,018 mg/tubete). Teto de epinefrina e tubetes por ele?",
            ["0,2 mg — cerca de 11 tubetes", "0,04 mg — no máximo 2 tubetes", "0,04 mg/kg — depende só do peso", "Sem teto em criança"], 1,
            "Em cardiopata/ASA III–IV o teto é 0,04 mg por procedimento: 0,04 ÷ 0,018 = 2,2 → no máximo 2 tubetes, e ainda vale o limite do sal."),
          vf("u3x2e3", "Vale o menor limite entre o sal anestésico e o vasoconstritor.", true,
            "Quem manda é o limite mais restritivo dos dois."),
          esc("u3x2e4", "Articaína: máximo de 7 mg/kg. Criança de 20 kg, limite?",
            ["70 mg", "100 mg", "140 mg", "280 mg"], 2,
            "7 mg/kg × 20 kg = 140 mg."),
          num("u3x2e5", "Prilocaína: máximo de 6 mg/kg. Criança de 20 kg, limite:",
            120, "mg", "6 mg/kg × 20 kg = 120 mg."),
          vf("u3x2e6", "Usar dois anestésicos no mesmo procedimento exige somar a toxicidade.", true,
            "A dose acumulada dos sais precisa ser conferida em conjunto."),
        ],
      },
    ],
  },
  {
    id: "unidade-4",
    titulo: "Unidade 4 · Checklist: antes, durante e depois",
    descricao:
      "O que verificar antes de calcular, durante o procedimento e depois dele.",
    etapas: [
      {
        id: "u4-explicacao",
        tipo: "explicacao",
        titulo: "Checklist completo em três momentos",
        descricao: "Antes, durante e depois — sem pular nenhuma conferência.",
        paginas: [
          {
            titulo: "ANTES: preparar e conferir",
            paragrafos: [
              "A maior parte dos erros nasce antes da conta, com dado errado ou faltando. Antes de calcular qualquer dose, confira:",
            ],
            itens: [
              "Peso atual da criança e data da última pesagem (mais de 90 dias: repesar ou confirmar).",
              "Idade e condições clínicas relevantes (asma, cardiopatia, doença hepática/renal etc.).",
              "Alergias registradas — em especial a penicilina/betalactâmicos e a anestésicos.",
              "Medicamentos em uso, para evitar duplicação e interação.",
              "Bula/catálogo: faixa em mg/kg, limites diário e absoluto, apresentação e concentração.",
              "Conta feita e conferida: mg/dose, mL/dose e, no anestésico, tubetes máximos.",
            ],
          },
          {
            titulo: "DURANTE: executar com segurança",
            paragrafos: [
              "Com a conta conferida, a execução também tem checklist — principalmente na anestesia local:",
            ],
            itens: [
              "Conferir de novo dose e número máximo de tubetes antes de começar.",
              "Aspirar antes de injetar, para evitar injeção intravascular.",
              "Injetar devagar, observando a criança o tempo todo.",
              "Contar os tubetes usados e não passar do limite calculado.",
              "Observar sinais de reação: agitação, palidez, tremor, alteração de consciência.",
              "Se algo sair do esperado: parar, monitorar e seguir o protocolo de urgência.",
            ],
          },
          {
            titulo: "DEPOIS: registrar e orientar",
            paragrafos: [
              "O cuidado não termina quando o procedimento acaba. Depois, feche o ciclo:",
            ],
            itens: [
              "Registrar no prontuário/histórico: medicamento ou anestésico, dose em mg, volume e tubetes usados.",
              "Orientar o responsável: dose em mL, horários, duração e como medir (seringa dosadora).",
              "Alertar sobre dormência: não morder lábio/bochecha enquanto o anestésico age.",
              "Explicar sinais de alerta e quando procurar atendimento.",
              "Agendar retorno e deixar a receita/orientação por escrito.",
            ],
          },
          {
            titulo: "Resumo: os três momentos",
            paragrafos: ["Guarde o checklist em uma frase por momento:"],
            itens: [
              "ANTES: peso e data, idade, alergias, condições, medicamentos em uso e bula conferida.",
              "DURANTE: dose/tubetes reconferidos, aspirar, injetar devagar e observar a criança.",
              "DEPOIS: registrar tudo, orientar o responsável, sinais de alerta e retorno marcado.",
            ],
            destaque: "Conta certa + checklist completo reduzem o risco — a conferência clínica continua obrigatória.",
          },
        ],
      },
      {
        id: "u4-exercicios-1",
        tipo: "exercicios",
        titulo: "Exercícios: checklist do antes",
        descricao: "O que verificar antes de calcular e prescrever.",
        exercicios: [
          esc("u4x1e1", "Antes de calcular a dose, qual dado é indispensável?",
            ["Altura da criança", "Peso atual e data da pesagem",
             "Tipo sanguíneo", "Nome da escola"], 1,
            "Sem peso atual e data da pesagem, a conta não é confiável."),
          vf("u4x1e2", "Alergia a penicilina registrada permite prescrever amoxicilina normalmente.", false,
            "Amoxicilina é betalactâmico: alergia exige parar e revisar antes de tudo."),
          esc("u4x1e3", "Pesagem com mais de 90 dias. Conduta correta?",
            ["Usar o peso mesmo assim", "Confirmar/repesar antes de calcular",
             "Usar a idade no lugar", "Dobrar a dose por segurança"], 1,
            "Peso antigo invalida a conta: confirme o peso atual."),
          vf("u4x1e4", "Medicamentos em uso devem ser conferidos para evitar duplicação e interação.", true,
            "Ex.: outro antitérmico em casa pode duplicar o paracetamol do dia."),
          esc("u4x1e5", "Na bula/catálogo, o que conferir antes da conta?",
            ["Só o nome comercial", "Faixa em mg/kg, limites e concentração da apresentação",
             "Só o preço", "A cor da embalagem"], 1,
            "mg/kg, tetos diário/absoluto e concentração são os dados da conta."),
          vf("u4x1e6", "Condições como asma e cardiopatia não influenciam a escolha do anestésico.", false,
            "Condições clínicas influenciam sal, vasoconstritor e limites: conferir sempre."),
        ],
      },
      {
        id: "u4-exercicios-2",
        tipo: "exercicios",
        titulo: "Exercícios: durante e depois",
        descricao: "Execução segura, registro e orientação.",
        exercicios: [
          esc("u4x2e1", "Antes de injetar o anestésico, o que fazer?",
            ["Injetar rápido", "Aspirar para evitar injeção intravascular",
             "Usar todos os tubetes separados", "Não observar a criança"], 1,
            "Aspiração prévia é etapa básica de segurança na anestesia local."),
          vf("u4x2e2", "Injetar devagar e observar a criança reduz o risco de reação grave passar despercebida.", true,
            "Velocidade e observação permitem parar cedo se algo sair do esperado."),
          esc("u4x2e3", "Limite calculado: 3 tubetes. Já foram usados 3 e ainda falta anestesiar. Conduta?",
            ["Usar mais um, é pouquinho", "Parar: não passar do limite calculado",
             "Trocar de sal sem somar toxicidade", "Ignorar a conta"], 1,
            "O limite é teto, não sugestão: não se passa dele."),
          vf("u4x2e4", "Depois do procedimento, registrar dose e tubetes usados é opcional.", false,
            "Registro completo protege a criança, o próximo profissional e você."),
          esc("u4x2e5", "Qual orientação ao responsável é essencial após a anestesia?",
            ["Pode morder o lábio à vontade", "Não morder lábio/bochecha enquanto estiver dormente",
             "Não precisa de retorno", "Repetir a dose em casa"], 1,
            "Mordida em tecido dormente é lesão clássica pós-anestesia em criança."),
          esc("u4x2e6", "Na receita/orientação para casa, o que não pode faltar?",
            ["Só o nome do remédio", "Dose em mL, horários, duração e sinais de alerta",
             "O endereço da farmácia", "A dose em mg/kg apenas"], 1,
            "Responsável precisa saber quanto dar (mL), quando, por quanto tempo e quando voltar."),
        ],
      },
    ],
  },
];

/** Todas as etapas na ordem da trilha (explicações e exercícios). */
export const ETAPAS: Etapa[] = TRILHA.flatMap((u) => u.etapas);

/** 18 frases de comemoração/incentivo, sorteadas sem repetir a última. */
export const FRASES_COMEMORACAO: string[] = [
  "Lição concluída! Seu eu do futuro agradece.",
  "Você mandou bem demais. A trilha está ficando curta para você!",
  "Mais uma lição no bolso. Segurança do paciente agradece!",
  "Arrasou! Cada exercício desses vira confiança na clínica.",
  "Concluída com estilo! O próximo paciente nem sabe a sorte que tem.",
  "Você está voando! Continue assim e ninguém te segura.",
  "Isso aí! Conta conferida, risco menor, profissional tranquilo.",
  "Parabéns! Você acabou de subir de nível no cálculo pediátrico.",
  "Lição feita! Seu cérebro acabou de ganhar um atalho novo.",
  "Impressionante! A calculadora até ficou com ciúmes.",
  "Você concluiu! Pequenos passos, grande segurança.",
  "Show de bola! Quem treina assim não trava na hora H.",
  "Mais XP, mais confiança, menos erro. É assim que se faz!",
  "Você é oficialmente mais perigoso que uma bula mal lida.",
  "Concluída! A trilha está orgulhosa de você.",
  "Brilhou! Continue e a próxima lição vai parecer fácil.",
  "Vitória! Cada acerto aqui protege uma criança de verdade.",
  "Você fez de novo! Constância é o seu superpoder.",
];

/** Frases para quando a pessoa tenta sair no meio da etapa. */
export const FRASES_SAIR: string[] = [
  "Você está quase lá! Vai desistir bem agora?",
  "Sair agora apaga o progresso desta lição… tem certeza?",
  "Falta tão pouquinho! Seu XP está te esperando no final.",
  "A criança do próximo exercício conta com você. Fica mais um pouco?",
  "Quase lá! Terminar leva menos tempo que recomeçar depois.",
  "Não joga fora esse progresso todo, vai. Só mais um pouquinho!",
  "Você já passou da parte difícil. O final é a parte boa!",
  "Sair agora? Logo você, que estava indo tão bem?",
  "Pensa no confete te esperando no final da lição. Fica!",
  "Cada lição concluída deixa a próxima conta mais bem conferida. Continua!",
];

/** Sorteia uma frase evitando repetir a última exibida. */
export function sortearFrase(frases: string[], ultima?: string | null): string {
  const opcoes = frases.filter((f) => f !== ultima);
  const lista = opcoes.length > 0 ? opcoes : frases;
  return lista[Math.floor(Math.random() * lista.length)];
}

/** Exercício errado guardado para "Revisar meus erros" (some ao acertar). */
export interface ErroExercicio {
  etapaId: string;
  etapaTitulo: string;
  pergunta: string;
  respostaCerta: string;
  explicacao: string;
  em: string;
}

export interface ProgressoTrilha {
  xp: number;
  concluidas: Record<string, { acertos: number; total: number; xp: number; em: string }>;
  ultimaFrase: string | null;
  ultimaFraseSair: string | null;
  /** Erros por id do exercício, para revisão (ausente em progresso antigo). */
  erros?: Record<string, ErroExercicio>;
}

export const PROGRESSO_VAZIO: ProgressoTrilha = {
  xp: 0,
  concluidas: {},
  ultimaFrase: null,
  ultimaFraseSair: null,
  erros: {},
};

// v2: currículo novo (explicações + exercícios, sem streak). Progresso da
// trilha anterior (v1) é descartado com segurança, sem quebrar a tela.
const CHAVE_PROGRESSO = "odontofarma:trilha:v2";

const numeroSeguro = (valor: unknown, maximo: number): number =>
  typeof valor === "number" && Number.isFinite(valor)
    ? Math.min(maximo, Math.max(0, Math.round(valor)))
    : 0;

/**
 * Valida um progresso vindo do aparelho ou da conta (Supabase): só etapas
 * que existem na trilha atual, números sãos, XP recalculado a partir das
 * etapas concluídas. Dado incompatível vira progresso vazio, sem quebrar.
 */
export function normalizarProgresso(bruto: unknown): ProgressoTrilha {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return PROGRESSO_VAZIO;
  const parsed = bruto as Partial<ProgressoTrilha>;
  const idsValidos = new Set(ETAPAS.map((e) => e.id));
  const concluidas: ProgressoTrilha["concluidas"] = {};
  if (parsed.concluidas && typeof parsed.concluidas === "object") {
    for (const [id, registro] of Object.entries(parsed.concluidas)) {
      if (!idsValidos.has(id) || !registro || typeof registro !== "object") continue;
      const r = registro as Partial<ProgressoTrilha["concluidas"][string]>;
      concluidas[id] = {
        acertos: numeroSeguro(r.acertos, 100),
        total: numeroSeguro(r.total, 100),
        xp: numeroSeguro(r.xp, 1000),
        em: typeof r.em === "string" ? r.em.slice(0, 32) : "",
      };
    }
  }
  const xpEtapas = Object.values(concluidas).reduce((soma, r) => soma + r.xp, 0);
  const exerciciosValidos = new Map<string, { etapa: Etapa; exercicio: Exercicio }>();
  for (const etapa of ETAPAS) {
    for (const exercicio of etapa.exercicios ?? []) {
      exerciciosValidos.set(exercicio.id, { etapa, exercicio });
    }
  }
  const erros: Record<string, ErroExercicio> = {};
  if (parsed.erros && typeof parsed.erros === "object") {
    for (const [id, registro] of Object.entries(parsed.erros)) {
      const conhecido = exerciciosValidos.get(id);
      if (!conhecido || !registro || typeof registro !== "object") continue;
      const r = registro as Partial<ErroExercicio>;
      erros[id] = {
        etapaId: conhecido.etapa.id,
        etapaTitulo: conhecido.etapa.titulo,
        pergunta: conhecido.exercicio.pergunta,
        respostaCerta:
          typeof r.respostaCerta === "string" ? r.respostaCerta.slice(0, 300) : "",
        explicacao: conhecido.exercicio.explicacao,
        em: typeof r.em === "string" ? r.em.slice(0, 32) : "",
      };
    }
  }
  return {
    // XP nunca é menor que a soma das etapas nem inventa XP sem etapa.
    xp: xpEtapas > 0 ? xpEtapas : numeroSeguro(parsed.xp, 100000),
    concluidas,
    ultimaFrase: typeof parsed.ultimaFrase === "string" ? parsed.ultimaFrase : null,
    ultimaFraseSair: typeof parsed.ultimaFraseSair === "string" ? parsed.ultimaFraseSair : null,
    erros,
  };
}

/**
 * Junta o progresso do aparelho com o da conta sem perder nada: por etapa
 * fica o melhor resultado (acertos/XP), e o XP total é a soma das etapas.
 */
export function mesclarProgressos(a: ProgressoTrilha, b: ProgressoTrilha): ProgressoTrilha {
  const concluidas: ProgressoTrilha["concluidas"] = { ...a.concluidas };
  for (const [id, registro] of Object.entries(b.concluidas)) {
    const atual = concluidas[id];
    concluidas[id] = atual
      ? {
          acertos: Math.max(atual.acertos, registro.acertos),
          total: Math.max(atual.total, registro.total),
          xp: Math.max(atual.xp, registro.xp),
          em: registro.em > atual.em ? registro.em : atual.em,
        }
      : registro;
  }
  const erros: Record<string, ErroExercicio> = { ...a.erros };
  for (const [id, registro] of Object.entries(b.erros ?? {})) {
    if (!erros[id] || registro.em > erros[id].em) erros[id] = registro;
  }
  return normalizarProgresso({
    xp: Math.max(a.xp, b.xp),
    concluidas,
    ultimaFrase: a.ultimaFrase ?? b.ultimaFrase,
    ultimaFraseSair: a.ultimaFraseSair ?? b.ultimaFraseSair,
    erros,
  });
}

export function progressoTemConteudo(p: ProgressoTrilha): boolean {
  return (
    p.xp > 0 ||
    Object.keys(p.concluidas).length > 0 ||
    Object.keys(p.erros ?? {}).length > 0
  );
}

/** Resposta certa legível de um exercício (para revisar erros). */
export function respostaCertaDoExercicio(exercicio: Exercicio): string {
  if (exercicio.tipo === "completar") {
    return `${exercicio.respostaNumero ?? ""}${exercicio.unidade ? ` ${exercicio.unidade}` : ""}`.trim();
  }
  return exercicio.opcoes?.[exercicio.respostaIndice ?? -1] ?? "";
}

/**
 * Registra/remove erro no progresso: errou, guarda para revisão;
 * acertou depois, sai da lista. Retorna progresso novo (imutável).
 */
export function registrarResultadoExercicio(
  progresso: ProgressoTrilha,
  etapa: Etapa,
  exercicio: Exercicio,
  certo: boolean,
  hoje: string = new Date().toLocaleDateString("en-CA")
): ProgressoTrilha {
  const erros = { ...(progresso.erros ?? {}) };
  if (certo) {
    if (!(exercicio.id in erros)) return progresso;
    delete erros[exercicio.id];
  } else {
    erros[exercicio.id] = {
      etapaId: etapa.id,
      etapaTitulo: etapa.titulo,
      pergunta: exercicio.pergunta,
      respostaCerta: respostaCertaDoExercicio(exercicio),
      explicacao: exercicio.explicacao,
      em: hoje,
    };
  }
  return { ...progresso, erros };
}

/** Próxima etapa da trilha depois desta (null = fim da trilha). */
export function proximaEtapa(etapaId: string): Etapa | null {
  const indice = ETAPAS.findIndex((e) => e.id === etapaId);
  return indice >= 0 ? (ETAPAS[indice + 1] ?? null) : null;
}

/**
 * Por que a etapa está bloqueada: nomeia a etapa anterior que falta
 * concluir. Null quando liberada.
 */
export function motivoEtapaBloqueada(
  progresso: ProgressoTrilha,
  indice: number
): string | null {
  if (etapaLiberada(progresso, indice)) return null;
  const anterior = ETAPAS[indice - 1];
  return anterior
    ? `Conclua “${anterior.titulo}” para liberar esta etapa.`
    : "Conclua a etapa anterior para liberar esta.";
}

/** Links práticos da lição para Calculadora/Catálogo, pelo tema da etapa. */
export function linksDaEtapa(etapa: Etapa): { href: string; rotulo: string }[] {
  const texto = `${etapa.id} ${etapa.titulo} ${etapa.descricao}`.toLowerCase();
  const links: { href: string; rotulo: string }[] = [
    { href: "/calculadora", rotulo: "Praticar na Calculadora" },
  ];
  if (/anestes|tubete|vasoconstritor/.test(texto)) {
    links.push({ href: "/catalogo", rotulo: "Ver anestésicos no Catálogo" });
  } else if (/alerg|seguran|checklist|confer/.test(texto)) {
    links.push({ href: "/catalogo", rotulo: "Conferir no Catálogo" });
  } else {
    links.push({ href: "/catalogo", rotulo: "Ver medicamentos no Catálogo" });
  }
  return links;
}

export function carregarProgresso(): ProgressoTrilha {
  if (typeof window === "undefined") return PROGRESSO_VAZIO;
  try {
    const bruto = window.localStorage.getItem(CHAVE_PROGRESSO);
    if (!bruto) return PROGRESSO_VAZIO;
    return normalizarProgresso(JSON.parse(bruto));
  } catch {
    return PROGRESSO_VAZIO;
  }
}

/** Apaga progresso e lição em andamento deste aparelho (logout/exclusão). */
export function limparProgressoLocal() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(CHAVE_PROGRESSO);
  } catch {
    // armazenamento indisponível: nada a limpar
  }
  limparLicaoEmAndamento();
}

export interface ProgressoRemoto {
  progresso: ProgressoTrilha | null;
  /** Tabela ainda não criada no Supabase: usar só o aparelho, sem quebrar. */
  indisponivel: boolean;
}

/** Progresso salvo na conta. Nunca lança: falha vira reserva do aparelho. */
export async function carregarProgressoRemoto(): Promise<ProgressoRemoto> {
  try {
    const res = await fetch("/api/data/aprender", { cache: "no-store" });
    if (!res.ok) return { progresso: null, indisponivel: true };
    const data = (await res.json().catch(() => ({}))) as {
      progresso?: unknown;
      indisponivel?: boolean;
    };
    if (data.indisponivel) return { progresso: null, indisponivel: true };
    return {
      progresso: data.progresso ? normalizarProgresso(data.progresso) : null,
      indisponivel: false,
    };
  } catch {
    return { progresso: null, indisponivel: true };
  }
}

/** Salva o progresso na conta. Nunca lança; false = ficou só no aparelho. */
export async function enviarProgressoRemoto(p: ProgressoTrilha): Promise<boolean> {
  try {
    const res = await fetch("/api/data/aprender", {
      method: "PUT",
      cache: "no-store",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ progresso: p }),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function salvarProgresso(p: ProgressoTrilha) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CHAVE_PROGRESSO, JSON.stringify(p));
  } catch {
    // armazenamento indisponível: a trilha continua jogável na sessão
  }
}

/**
 * Estado mínimo da lição aberta, para recarregar a página sem sair dela.
 * O XP parcial não precisa de campo próprio: ele é `acertos * 10` e o bônus
 * de gabaritar só entra na conclusão.
 */
export interface LicaoEmAndamento {
  etapaId: string;
  indice: number;
  selecionada: number | null;
  respostaTexto: string;
  verificado: boolean | null;
  acertos: number;
}

const CHAVE_LICAO_EM_ANDAMENTO = "odontofarma:trilha:licao-em-andamento:v1";

const inteiro = (valor: unknown): valor is number =>
  typeof valor === "number" && Number.isInteger(valor);

/**
 * Valida um estado salvo antes de restaurá-lo. Retorna null para qualquer
 * dado incompatível com a trilha atual (etapa removida, índice fora da
 * lição, alternativa inexistente, acertos impossíveis etc.), para um
 * registro antigo/corrompido nunca prender a tela numa lição inválida.
 */
export function validarLicaoEmAndamento(bruto: unknown): LicaoEmAndamento | null {
  if (!bruto || typeof bruto !== "object") return null;
  const dados = bruto as Partial<LicaoEmAndamento>;
  const etapa = ETAPAS.find((e) => e.id === dados.etapaId);
  if (!etapa || !inteiro(dados.indice)) return null;

  const totalPassos =
    etapa.tipo === "explicacao" ? (etapa.paginas?.length ?? 0) : (etapa.exercicios?.length ?? 0);
  if (dados.indice < 0 || dados.indice >= totalPassos) return null;
  if (!inteiro(dados.acertos) || dados.acertos < 0) return null;
  if (typeof dados.respostaTexto !== "string") return null;
  if (dados.verificado !== null && typeof dados.verificado !== "boolean") return null;
  if (dados.selecionada !== null && !inteiro(dados.selecionada)) return null;

  if (etapa.tipo === "explicacao") {
    // Explicação não tem resposta nem acertos parciais.
    if (dados.acertos !== 0 || dados.selecionada !== null || dados.verificado !== null) {
      return null;
    }
    return {
      etapaId: etapa.id,
      indice: dados.indice,
      selecionada: null,
      respostaTexto: "",
      verificado: null,
      acertos: 0,
    };
  }

  const exercicio = etapa.exercicios?.[dados.indice];
  if (!exercicio) return null;
  // Acertos só podem vir dos exercícios já verificados: os anteriores mais,
  // se o atual já foi conferido, ele próprio.
  const maxAcertos = dados.indice + (dados.verificado === null ? 0 : 1);
  if (dados.acertos > maxAcertos) return null;

  if (exercicio.tipo === "completar") {
    if (dados.selecionada !== null) return null;
  } else {
    if (
      dados.selecionada !== null &&
      (dados.selecionada < 0 || dados.selecionada >= (exercicio.opcoes?.length ?? 0))
    ) {
      return null;
    }
    // Feedback restaurado exige a alternativa que foi conferida.
    if (dados.verificado !== null && dados.selecionada === null) return null;
  }

  return {
    etapaId: etapa.id,
    indice: dados.indice,
    selecionada: dados.selecionada,
    respostaTexto: dados.respostaTexto,
    verificado: dados.verificado,
    acertos: dados.acertos,
  };
}

export function carregarLicaoEmAndamento(): LicaoEmAndamento | null {
  if (typeof window === "undefined") return null;
  try {
    const bruto = window.localStorage.getItem(CHAVE_LICAO_EM_ANDAMENTO);
    if (!bruto) return null;
    const licao = validarLicaoEmAndamento(JSON.parse(bruto));
    if (!licao) limparLicaoEmAndamento();
    return licao;
  } catch {
    return null;
  }
}

export function salvarLicaoEmAndamento(licao: LicaoEmAndamento) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CHAVE_LICAO_EM_ANDAMENTO, JSON.stringify(licao));
  } catch {
    // armazenamento indisponível: a lição continua jogável na sessão
  }
}

export function limparLicaoEmAndamento() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(CHAVE_LICAO_EM_ANDAMENTO);
  } catch {
    // armazenamento indisponível: nada a limpar
  }
}

/** Etapa liberada: a primeira, ou a anterior concluída. */
export function etapaLiberada(progresso: ProgressoTrilha, indice: number): boolean {
  if (indice <= 0) return true;
  const anterior = ETAPAS[indice - 1];
  return !!anterior && !!progresso.concluidas[anterior.id];
}

/** XP fixo ao concluir uma etapa só de explicação. */
export const XP_EXPLICACAO = 30;

/** XP de exercícios: 10 por acerto + 20 de bônus se gabaritar. */
export function xpDaLicao(acertos: number, total: number): number {
  return acertos * 10 + (total > 0 && acertos === total ? 20 : 0);
}
