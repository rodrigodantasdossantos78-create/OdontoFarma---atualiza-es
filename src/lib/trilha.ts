// Trilha de aprendizado gamificada do OdontoFarma.
// Metodologia de lições curtas em sequência, com visual e conteúdo do app.

export type TipoExercicio = "escolha" | "verdadeiro-falso" | "completar";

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

export interface Licao {
  id: string;
  titulo: string;
  descricao: string;
  exercicios: Exercicio[];
}

export interface Unidade {
  id: string;
  titulo: string;
  descricao: string;
  licoes: Licao[];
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
    titulo: "Unidade 1 · Fundamentos do peso",
    descricao: "mg/kg, pesagem, concentração e volume — a base de todo cálculo.",
    licoes: [
      {
        id: "u1l1",
        titulo: "Dose em mg/kg",
        descricao: "Multiplicar a dose pelo peso da criança.",
        exercicios: [
          esc("u1l1e1", "Criança de 10 kg, dose de 15 mg/kg. Quantos mg por dose?",
            ["15 mg", "100 mg", "150 mg", "1.500 mg"], 2,
            "15 mg/kg × 10 kg = 150 mg por dose."),
          num("u1l1e2", "Criança de 20 kg, dose de 10 mg/kg. Dose por administração:",
            200, "mg", "10 mg/kg × 20 kg = 200 mg."),
          vf("u1l1e3", "A dose em mg é a dose em mg/kg multiplicada pelo peso em kg.", true,
            "É a conta central da pediatria: mg = mg/kg × kg."),
          esc("u1l1e4", "Criança de 8 kg, dose de 5 mg/kg. Quantos mg por dose?",
            ["13 mg", "40 mg", "58 mg", "80 mg"], 1,
            "5 mg/kg × 8 kg = 40 mg."),
          num("u1l1e5", "Criança de 25 kg, dose de 4 mg/kg. Dose por administração:",
            100, "mg", "4 mg/kg × 25 kg = 100 mg."),
          esc("u1l1e6", "Se o peso da criança dobra e o mg/kg é o mesmo, a dose em mg…",
            ["fica igual", "dobra", "cai pela metade", "zera"], 1,
            "A dose acompanha o peso: peso em dobro, mg em dobro."),
        ],
      },
      {
        id: "u1l2",
        titulo: "Peso atual e última pesagem",
        descricao: "Por que a data da pesagem é obrigatória.",
        exercicios: [
          vf("u1l2e1", "Pesagem com mais de 90 dias pede confirmação do peso atual antes de calcular.", true,
            "Criança cresce rápido: peso antigo pode subdosar ou superdosar."),
          esc("u1l2e2", "Por que informar a data da última pesagem é obrigatório?",
            ["Para preencher cadastro", "Porque a dose é calculada pelo peso, e ele precisa estar atual",
             "Para gerar a receita", "Não é obrigatório"], 1,
            "Sem saber de quando é o peso, não dá para confiar no cálculo."),
          vf("u1l2e3", "A idade da criança substitui o peso no cálculo da dose.", false,
            "Dose pediátrica é pelo peso; idade sozinha não basta."),
          esc("u1l2e4", "Usar um peso antigo, menor que o atual, tende a…",
            ["subdosar a criança", "não mudar nada", "aumentar a dose", "mudar a concentração"], 0,
            "Peso menor na conta gera dose menor que a necessária."),
          num("u1l2e5", "Acima de quantos dias a pesagem é considerada antiga no OdontoFarma?",
            90, "dias", "Mais de 90 dias: o app pede para confirmar o peso atual."),
          vf("u1l2e6", "Confirmar o peso atual é uma etapa de segurança, não burocracia.", true,
            "É o que separa um cálculo confiável de um chute."),
        ],
      },
      {
        id: "u1l3",
        titulo: "Concentração (mg/mL)",
        descricao: "Transformar o rótulo em mg por mL.",
        exercicios: [
          esc("u1l3e1", "Suspensão de 100 mg/5 mL tem qual concentração?",
            ["5 mg/mL", "20 mg/mL", "50 mg/mL", "100 mg/mL"], 1,
            "100 mg ÷ 5 mL = 20 mg/mL."),
          num("u1l3e2", "Suspensão de 200 mg/5 mL. Concentração:",
            40, "mg/mL", "200 mg ÷ 5 mL = 40 mg/mL."),
          vf("u1l3e3", "Uma solução a 2% tem 20 mg/mL.", true,
            "1% = 10 mg/mL, então 2% = 20 mg/mL (como a lidocaína 2%)."),
          esc("u1l3e4", "Articaína a 4% tem qual concentração?",
            ["4 mg/mL", "14 mg/mL", "40 mg/mL", "400 mg/mL"], 2,
            "4% × 10 = 40 mg/mL."),
          num("u1l3e5", "Solução de 500 mg/10 mL. Concentração:",
            50, "mg/mL", "500 mg ÷ 10 mL = 50 mg/mL."),
          esc("u1l3e6", "Paracetamol gotas 200 mg/mL: 1 mL contém…",
            ["20 mg", "100 mg", "200 mg", "2.000 mg"], 2,
            "A concentração já diz: 200 mg em cada mL."),
        ],
      },
      {
        id: "u1l4",
        titulo: "Volume em mL",
        descricao: "Da dose em mg para o volume na seringa.",
        exercicios: [
          esc("u1l4e1", "Dose de 150 mg, concentração de 200 mg/mL. Volume por dose?",
            ["0,75 mL", "1,5 mL", "7,5 mL", "30 mL"], 0,
            "150 mg ÷ 200 mg/mL = 0,75 mL."),
          num("u1l4e2", "Dose de 120 mg, concentração de 20 mg/mL. Volume por dose:",
            6, "mL", "120 mg ÷ 20 mg/mL = 6 mL."),
          vf("u1l4e3", "Volume (mL) = dose (mg) ÷ concentração (mg/mL).", true,
            "É a segunda conta de todo cálculo pediátrico."),
          esc("u1l4e4", "Dose de 300 mg, concentração de 20 mg/mL. Volume por dose?",
            ["1,5 mL", "6 mL", "15 mL", "60 mL"], 2,
            "300 mg ÷ 20 mg/mL = 15 mL — volume alto, vale conferir a apresentação."),
          num("u1l4e5", "Dose de 90 mg, concentração de 30 mg/mL. Volume por dose:",
            3, "mL", "90 mg ÷ 30 mg/mL = 3 mL."),
          esc("u1l4e6", "Volume por dose muito alto (ex.: 15 mL) pede…",
            ["ignorar", "conferir se há apresentação mais concentrada",
             "dobrar a dose", "trocar o peso"], 1,
            "Apresentação mais concentrada reduz o volume e facilita a administração."),
        ],
      },
    ],
  },
  {
    id: "unidade-2",
    titulo: "Unidade 2 · Medicamentos do dia a dia",
    descricao: "Paracetamol, dipirona, ibuprofeno, amoxicilina e limites diários.",
    licoes: [
      {
        id: "u2l5",
        titulo: "Paracetamol e dipirona",
        descricao: "Faixa de 10 a 15 mg/kg por dose.",
        exercicios: [
          esc("u2l5e1", "Paracetamol 15 mg/kg para criança de 10 kg. Dose?",
            ["15 mg", "100 mg", "150 mg", "300 mg"], 2,
            "15 mg/kg × 10 kg = 150 mg."),
          num("u2l5e2", "Paracetamol 10 mg/kg para criança de 16 kg. Dose:",
            160, "mg", "10 mg/kg × 16 kg = 160 mg."),
          vf("u2l5e3", "No catálogo, o paracetamol tem limite de 60 mg/kg por dia.", true,
            "15 mg/kg, 4 vezes ao dia, fecha exatamente nos 60 mg/kg/dia."),
          esc("u2l5e4", "Paracetamol 15 mg/kg para criança de 20 kg. Dose?",
            ["150 mg", "200 mg", "300 mg", "600 mg"], 2,
            "15 mg/kg × 20 kg = 300 mg."),
          num("u2l5e5", "Dipirona 10 mg/kg para criança de 12 kg. Dose:",
            120, "mg", "10 mg/kg × 12 kg = 120 mg."),
          vf("u2l5e6", "Se cada dose está certa, passar do limite diário não é problema.", false,
            "O limite diário protege contra acúmulo: dose certa também tem teto no dia."),
        ],
      },
      {
        id: "u2l6",
        titulo: "Ibuprofeno",
        descricao: "Faixa de 5 a 10 mg/kg, teto de 40 mg/kg/dia.",
        exercicios: [
          esc("u2l6e1", "Ibuprofeno 10 mg/kg para criança de 30 kg. Dose?",
            ["100 mg", "200 mg", "300 mg", "600 mg"], 2,
            "10 mg/kg × 30 kg = 300 mg."),
          num("u2l6e2", "Ibuprofeno 10 mg/kg para criança de 12 kg. Dose:",
            120, "mg", "10 mg/kg × 12 kg = 120 mg."),
          esc("u2l6e3", "Dose de 120 mg na suspensão de 20 mg/mL (100 mg/5 mL). Volume?",
            ["2 mL", "6 mL", "12 mL", "24 mL"], 1,
            "120 mg ÷ 20 mg/mL = 6 mL."),
          vf("u2l6e4", "Ibuprofeno 10 mg/kg, 4 vezes ao dia, atinge o teto de 40 mg/kg/dia.", true,
            "10 × 4 = 40 mg/kg/dia: no limite, sem passar."),
          num("u2l6e5", "Ibuprofeno 5 mg/kg para criança de 20 kg. Dose:",
            100, "mg", "5 mg/kg × 20 kg = 100 mg."),
          esc("u2l6e6", "Resultado de 15 mL por dose de ibuprofeno. Melhor conduta?",
            ["Administrar assim mesmo", "Conferir apresentação mais concentrada",
             "Reduzir a dose pela metade", "Ignorar o volume"], 1,
            "Volume alto dificulta a administração; gotas mais concentradas ajudam."),
        ],
      },
      {
        id: "u2l7",
        titulo: "Amoxicilina",
        descricao: "Faixa de 12,5 a 25 mg/kg por dose, teto de 50 mg/kg/dia.",
        exercicios: [
          esc("u2l7e1", "Amoxicilina 25 mg/kg para criança de 20 kg. Dose?",
            ["250 mg", "400 mg", "500 mg", "1.000 mg"], 2,
            "25 mg/kg × 20 kg = 500 mg."),
          num("u2l7e2", "Amoxicilina 12,5 mg/kg para criança de 16 kg. Dose:",
            200, "mg", "12,5 mg/kg × 16 kg = 200 mg."),
          esc("u2l7e3", "Dose de 250 mg na suspensão de 50 mg/mL (250 mg/5 mL). Volume?",
            ["2,5 mL", "5 mL", "10 mL", "25 mL"], 1,
            "250 mg ÷ 50 mg/mL = 5 mL."),
          vf("u2l7e4", "Amoxicilina 25 mg/kg, 3 vezes ao dia, está dentro do teto de 50 mg/kg/dia.", false,
            "25 × 3 = 75 mg/kg/dia: passa do teto de 50."),
          num("u2l7e5", "Amoxicilina 20 mg/kg para criança de 10 kg. Dose:",
            200, "mg", "20 mg/kg × 10 kg = 200 mg."),
          esc("u2l7e6", "Alergia registrada a penicilina e prescrição de amoxicilina. O que fazer?",
            ["Calcular normalmente", "Parar e revisar: risco de reação cruzada",
             "Dobrar a dose", "Trocar só a apresentação"], 1,
            "Amoxicilina é betalactâmico: alergia a penicilina exige revisão antes de tudo."),
        ],
      },
      {
        id: "u2l8",
        titulo: "Limites diários e absolutos",
        descricao: "O teto que protege mesmo quando a dose parece certa.",
        exercicios: [
          vf("u2l8e1", "O limite absoluto (mg/dia) vale mesmo para criança pesada.", true,
            "Passou do peso em que o mg/kg atinge o teto, quem manda é o teto."),
          esc("u2l8e2", "No catálogo, qual o limite absoluto diário do paracetamol?",
            ["600 mg", "1.500 mg", "3.000 mg", "10.000 mg"], 2,
            "Paracetamol: máximo de 3.000 mg por dia no catálogo do app."),
          num("u2l8e3", "Ibuprofeno 10 mg/kg, 3 vezes ao dia. Total diário:",
            30, "mg/kg/dia", "10 mg/kg × 3 doses = 30 mg/kg/dia, abaixo do teto de 40."),
          vf("u2l8e4", "Arredondar tubetes para cima é seguro porque a diferença é pequena.", false,
            "Tubete sempre arredonda para baixo: nunca passar do limite."),
          esc("u2l8e5", "Dose acima do máximo permitido: o que o OdontoFarma faz?",
            ["Calcula mesmo assim", "Bloqueia o cálculo e avisa",
             "Reduz sozinho sem avisar", "Salva no histórico"], 1,
            "Acima do limite, o cálculo é bloqueado por segurança."),
          num("u2l8e6", "Paracetamol 150 mg por dose, 4 vezes ao dia. Total no dia:",
            600, "mg/dia", "150 mg × 4 doses = 600 mg no dia."),
        ],
      },
    ],
  },
  {
    id: "unidade-3",
    titulo: "Unidade 3 · Anestésicos locais",
    descricao: "Lidocaína, tubetes, epinefrina e os outros anestésicos.",
    licoes: [
      {
        id: "u3l9",
        titulo: "Lidocaína: dose máxima",
        descricao: "O clássico 4,4 mg/kg com teto de 300 mg.",
        exercicios: [
          esc("u3l9e1", "Qual a dose máxima da lidocaína com epinefrina?",
            ["2,2 mg/kg", "4,4 mg/kg", "7 mg/kg", "10 mg/kg"], 1,
            "Lidocaína com epinefrina: máximo de 4,4 mg/kg."),
          num("u3l9e2", "Criança de 30 kg. Dose máxima de lidocaína:",
            132, "mg", "4,4 mg/kg × 30 kg = 132 mg."),
          vf("u3l9e3", "Lidocaína 2% tem 20 mg/mL.", true,
            "2% × 10 = 20 mg/mL."),
          esc("u3l9e4", "Criança de 10 kg. Dose máxima de lidocaína?",
            ["22 mg", "44 mg", "88 mg", "132 mg"], 1,
            "4,4 mg/kg × 10 kg = 44 mg."),
          num("u3l9e5", "Criança de 20 kg. Dose máxima de lidocaína:",
            88, "mg", "4,4 mg/kg × 20 kg = 88 mg."),
          vf("u3l9e6", "A lidocaína também tem teto absoluto de 300 mg por procedimento.", true,
            "Mesmo em paciente pesado, não passa de 300 mg."),
        ],
      },
      {
        id: "u3l10",
        titulo: "Tubetes sem passar do limite",
        descricao: "36 mg por tubete e arredondamento para baixo.",
        exercicios: [
          esc("u3l10e1", "Limite de 132 mg, tubete de 36 mg. Quantos tubetes inteiros?",
            ["2", "3", "4", "5"], 1,
            "132 ÷ 36 = 3,67 → até 3 tubetes, arredondando para baixo."),
          num("u3l10e2", "Limite de 88 mg (20 kg), tubete de 36 mg. Tubetes inteiros:",
            2, "tubetes", "88 ÷ 36 = 2,44 → até 2 tubetes."),
          vf("u3l10e3", "Tubetes sempre arredondam para baixo.", true,
            "Arredondar para cima passaria do limite de segurança."),
          esc("u3l10e4", "Um tubete de lidocaína 2% (1,8 mL) contém quantos mg?",
            ["18 mg", "20 mg", "36 mg", "72 mg"], 2,
            "20 mg/mL × 1,8 mL = 36 mg por tubete."),
          num("u3l10e5", "Limite de 66 mg (15 kg), tubete de 36 mg. Tubetes inteiros:",
            1, "tubete", "66 ÷ 36 = 1,83 → até 1 tubete."),
          esc("u3l10e6", "Criança de 8 kg: limite de 35,2 mg. Tubetes inteiros de 36 mg?",
            ["0", "1", "2", "3"], 0,
            "Um tubete inteiro (36 mg) já passaria de 35,2 mg: atenção redobrada."),
        ],
      },
      {
        id: "u3l11",
        titulo: "Epinefrina: o outro limite",
        descricao: "Vasoconstritor também tem teto: 0,2 mg.",
        exercicios: [
          esc("u3l11e1", "Qual o limite de epinefrina por procedimento?",
            ["0,02 mg", "0,2 mg", "2 mg", "20 mg"], 1,
            "Epinefrina: máximo de 0,2 mg por procedimento."),
          num("u3l11e2", "Pelo limite da epinefrina (0,2 mg), quantos tubetes de lidocaína 1:100.000 cabem?",
            11, "tubetes", "Cada tubete tem 0,018 mg; 0,2 ÷ 0,018 ≈ 11 tubetes."),
          vf("u3l11e3", "Vale o menor limite entre o sal anestésico e o vasoconstritor.", true,
            "Quem manda é o limite mais restritivo dos dois."),
          esc("u3l11e4", "Epinefrina 1:100.000 equivale a…",
            ["0,01 mg/mL", "0,1 mg/mL", "1 mg/mL", "10 mg/mL"], 0,
            "1 g em 100.000 mL = 0,01 mg/mL."),
          num("u3l11e5", "3 tubetes com 0,018 mg de epinefrina cada. Total de epinefrina:",
            0.054, "mg", "3 × 0,018 mg = 0,054 mg, bem abaixo de 0,2 mg.", 0.001),
          vf("u3l11e6", "Se o sal anestésico está dentro do limite, o vasoconstritor pode ser ignorado.", false,
            "Os dois limites precisam ser conferidos, sempre."),
        ],
      },
      {
        id: "u3l12",
        titulo: "Outros anestésicos",
        descricao: "Articaína, mepivacaína e prilocaína.",
        exercicios: [
          esc("u3l12e1", "Articaína: máximo de 7 mg/kg. Criança de 20 kg, limite?",
            ["70 mg", "100 mg", "140 mg", "280 mg"], 2,
            "7 mg/kg × 20 kg = 140 mg."),
          num("u3l12e2", "Mepivacaína: máximo de 4,4 mg/kg. Criança de 10 kg, limite:",
            44, "mg", "4,4 mg/kg × 10 kg = 44 mg."),
          vf("u3l12e3", "A mepivacaína 3% do catálogo não tem vasoconstritor.", true,
            "Mepivacaína 3% sem vasoconstritor: só o limite do sal."),
          esc("u3l12e4", "Prilocaína: máximo de 6 mg/kg. Criança de 20 kg, limite?",
            ["60 mg", "90 mg", "120 mg", "240 mg"], 2,
            "6 mg/kg × 20 kg = 120 mg."),
          num("u3l12e5", "Articaína 4%: concentração em mg/mL:",
            40, "mg/mL", "4% × 10 = 40 mg/mL."),
          vf("u3l12e6", "Usar dois anestésicos no mesmo procedimento exige somar a toxicidade.", true,
            "A dose acumulada dos sais precisa ser conferida em conjunto."),
        ],
      },
    ],
  },
];

export const LICOES: Licao[] = TRILHA.flatMap((u) => u.licoes);

/** 18 frases de comemoração/incentivo, sorteadas sem repetir a última. */
export const FRASES_COMEMORACAO: string[] = [
  "Lição concluída! Seu eu do futuro agradece.",
  "Você mandou bem demais. A trilha está ficando curta para você!",
  "Mais uma lição no bolso. Segurança do paciente agradece!",
  "Arrasou! Cada exercício desses vira confiança na clínica.",
  "Concluída com estilo! O próximo paciente nem sabe a sorte que tem.",
  "Você está voando! Continue assim e ninguém te segura.",
  "Isso aí! Dose certa, criança segura, profissional tranquilo.",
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

/** Frases para quando a pessoa tenta sair no meio da lição. */
export const FRASES_SAIR: string[] = [
  "Você está quase lá! Vai desistir bem agora?",
  "Sair agora apaga o progresso desta lição… tem certeza?",
  "Falta tão pouquinho! Seu XP está te esperando no final.",
  "A criança do próximo exercício conta com você. Fica mais um pouco?",
  "Quase lá! Terminar leva menos tempo que recomeçar depois.",
  "Seu streak está olhando para você com olhinhos de cachorro abandonado.",
  "Não joga fora esse progresso todo, vai. Só mais alguns exercícios!",
  "Você já passou da parte difícil. O final é a parte boa!",
  "Sair agora? Logo você, que estava indo tão bem?",
  "Pensa no confete te esperando no final da lição. Fica!",
];

/** Sorteia uma frase evitando repetir a última exibida. */
export function sortearFrase(frases: string[], ultima?: string | null): string {
  const opcoes = frases.filter((f) => f !== ultima);
  const lista = opcoes.length > 0 ? opcoes : frases;
  return lista[Math.floor(Math.random() * lista.length)];
}

export interface ProgressoTrilha {
  xp: number;
  concluidas: Record<string, { acertos: number; total: number; xp: number; em: string }>;
  streak: { dias: number; ultimoDia: string | null };
  ultimaFrase: string | null;
  ultimaFraseSair: string | null;
}

export const PROGRESSO_VAZIO: ProgressoTrilha = {
  xp: 0,
  concluidas: {},
  streak: { dias: 0, ultimoDia: null },
  ultimaFrase: null,
  ultimaFraseSair: null,
};

const CHAVE_PROGRESSO = "odontofarma:trilha:v1";

export function carregarProgresso(): ProgressoTrilha {
  if (typeof window === "undefined") return PROGRESSO_VAZIO;
  try {
    const bruto = window.localStorage.getItem(CHAVE_PROGRESSO);
    if (!bruto) return PROGRESSO_VAZIO;
    const parsed = JSON.parse(bruto) as Partial<ProgressoTrilha>;
    return {
      xp: parsed.xp ?? 0,
      concluidas: parsed.concluidas ?? {},
      streak: parsed.streak ?? { dias: 0, ultimoDia: null },
      ultimaFrase: parsed.ultimaFrase ?? null,
      ultimaFraseSair: parsed.ultimaFraseSair ?? null,
    };
  } catch {
    return PROGRESSO_VAZIO;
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

/** Lição liberada: a primeira, ou a anterior concluída. */
export function licaoLiberada(progresso: ProgressoTrilha, indice: number): boolean {
  if (indice <= 0) return true;
  const anterior = LICOES[indice - 1];
  return !!anterior && !!progresso.concluidas[anterior.id];
}

/** XP da lição: 10 por acerto + 20 de bônus se gabaritar. */
export function xpDaLicao(acertos: number, total: number): number {
  return acertos * 10 + (total > 0 && acertos === total ? 20 : 0);
}

/** Atualiza a sequência de dias (streak) ao concluir uma lição hoje. */
export function atualizarStreak(
  streak: ProgressoTrilha["streak"],
  hoje = new Date()
): ProgressoTrilha["streak"] {
  const dia = hoje.toLocaleDateString("en-CA");
  if (streak.ultimoDia === dia) return streak;
  const ontem = new Date(hoje);
  ontem.setDate(ontem.getDate() - 1);
  const diaOntem = ontem.toLocaleDateString("en-CA");
  return {
    dias: streak.ultimoDia === diaOntem ? streak.dias + 1 : 1,
    ultimoDia: dia,
  };
}
