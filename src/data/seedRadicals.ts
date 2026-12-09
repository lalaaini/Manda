import kangxiRaw from "./kangxiRadicals.json";
import { RadicalCombination, RadicalItem } from "../types";

export interface RawKangxiRadicalJSON {
  id: string;
  number: number;
  strokes: number;
  radical: string;
  variant?: string;
  pinyin: string;
  namePt: string;
  significado: string;
  evolucao: string;
  deducao: string;
  categoria: RadicalItem["category"];
  exemplos: Array<{ hanzi: string; pinyin: string; meaning: string }>;
}

export const KANGXI_RADICALS_JSON: RawKangxiRadicalJSON[] =
  kangxiRaw as RawKangxiRadicalJSON[];

/**
 * Full database of all 214 official Kangxi Radicals (康熙部首, #1 一 – #214 龠),
 * mapped from kangxiRadicals.json with original meaning, evolution, deduction tip,
 * and 3+ real example characters per radical.
 */
export const SEED_RADICALS: RadicalItem[] = KANGXI_RADICALS_JSON.map((entry) => ({
  id: entry.id,
  number: entry.number,
  strokes: entry.strokes,
  symbol: entry.radical,
  variant: entry.variant,
  pinyin: entry.pinyin,
  namePt: entry.namePt,
  meaningPt: entry.significado,
  evolutionPt: entry.evolucao,
  deductionPt: entry.deducao,
  category: entry.categoria,
  mnemonicPt: entry.evolucao,
  examples: entry.exemplos,
}));

export const RADICAL_COMBINATIONS: RadicalCombination[] = [
  {
    id: "comb-hao",
    radicals: ["女", "子"],
    resultHanzi: "好",
    pinyin: "hǎo",
    meaningPt: "Bom, bem, agradável",
    hskLevel: 1,
    etymologyPt: "Mulher (女) + Criança/Filho (子) simbolizam harmonia familiar e bondade.",
    mnemonicPt: "Mãe e filho juntos representam tudo o que é bom (好).",
    family: [
      { hanzi: "你好", pinyin: "nǐ hǎo", meaning: "olá" },
      { hanzi: "好吃", pinyin: "hǎochī", meaning: "delicioso" },
      { hanzi: "好看", pinyin: "hǎokàn", meaning: "bonito" },
    ],
  },
  {
    id: "comb-lin",
    radicals: ["木", "木"],
    resultHanzi: "林",
    pinyin: "lín",
    meaningPt: "Bosque, mata",
    hskLevel: 3,
    etymologyPt: "Duas árvores (木 + 木) lado a lado formam um bosque.",
    mnemonicPt: "Uma árvore é 木; duas juntas formam o bosque 林 (e três formam a floresta 森!).",
    family: [
      { hanzi: "森林", pinyin: "sēnlín", meaning: "floresta" },
      { hanzi: "竹林", pinyin: "zhúlín", meaning: "bosque de bambu" },
    ],
  },
  {
    id: "comb-ming",
    radicals: ["日", "月"],
    resultHanzi: "明",
    pinyin: "míng",
    meaningPt: "Brilhante, claro, amanhã",
    hskLevel: 1,
    etymologyPt: "Sol (日) + Lua (月): os dois astros mais luminosos do céu juntos.",
    mnemonicPt: "Luz do dia + luz da noite = clareza total (明).",
    family: [
      { hanzi: "明天", pinyin: "míngtiān", meaning: "amanhã" },
      { hanzi: "明白", pinyin: "míngbai", meaning: "entender claramente" },
      { hanzi: "聪明", pinyin: "cōngming", meaning: "inteligente" },
    ],
  },
  {
    id: "comb-qing-water",
    radicals: ["水", "青"],
    resultHanzi: "清",
    pinyin: "qīng",
    meaningPt: "Límpido, claro, puro",
    hskLevel: 3,
    etymologyPt: "Água (水/氵) + som/pureza 'qīng' (青) = água cristalina.",
    mnemonicPt: "O radical 氵 traz o sentido de água pura; 青 dá a pronúncia qīng.",
    family: [
      { hanzi: "清楚", pinyin: "qīngchu", meaning: "claro / nítido" },
      { hanzi: "清爽", pinyin: "qīngshuǎng", meaning: "refrescante" },
    ],
  },
  {
    id: "comb-qing-speech",
    radicals: ["言", "青"],
    resultHanzi: "请",
    pinyin: "qǐng",
    meaningPt: "Por favor, convidar",
    hskLevel: 1,
    etymologyPt: "Palavra (言/讠) + fonético 'qīng' (青) = falar com cortesia.",
    mnemonicPt: "Fala gentil (讠) com o som de 青 vira 请 (por favor!).",
    family: [
      { hanzi: "请问", pinyin: "qǐngwèn", meaning: "com licença, posso perguntar?" },
      { hanzi: "请客", pinyin: "qǐngkè", meaning: "convidar / pagar a conta" },
    ],
  },
  {
    id: "comb-qing-heart",
    radicals: ["心", "青"],
    resultHanzi: "情",
    pinyin: "qíng",
    meaningPt: "Sentimento, emoção, situação",
    hskLevel: 2,
    etymologyPt: "Coração (心/忄) + fonético 'qīng' (青) = aquilo que nasce no coração.",
    mnemonicPt: "Quando 青 encontra o coração (忄), vira emoção (情).",
    family: [
      { hanzi: "事情", pinyin: "shìqing", meaning: "assunto / coisa" },
      { hanzi: "心情", pinyin: "xīnqíng", meaning: "humor / estado de espírito" },
      { hanzi: "热情", pinyin: "rèqíng", meaning: "caloroso / entusiasmado" },
    ],
  },
  {
    id: "comb-qing-sun",
    radicals: ["日", "青"],
    resultHanzi: "晴",
    pinyin: "qíng",
    meaningPt: "Ensolarado, céu limpo",
    hskLevel: 2,
    etymologyPt: "Sol (日) + céu azul-claro 'qīng' (青) = tempo aberto.",
    mnemonicPt: "Sol brilhando no céu azul (青) = dia ensolarado (晴).",
    family: [{ hanzi: "晴天", pinyin: "qíngtiān", meaning: "dia de sol" }],
  },
  {
    id: "comb-xiu",
    radicals: ["人", "木"],
    resultHanzi: "休",
    pinyin: "xiū",
    meaningPt: "Descansar, pausar",
    hskLevel: 2,
    etymologyPt: "Uma pessoa (人/亻) recostada à sombra de uma árvore (木).",
    mnemonicPt: "Imagine alguém tirando um cochilo apoiado numa árvore: 休!",
    family: [
      { hanzi: "休息", pinyin: "xiūxi", meaning: "descansar" },
      { hanzi: "退休", pinyin: "tuìxiū", meaning: "aposentar-se" },
    ],
  },
  {
    id: "comb-ma",
    radicals: ["女", "马"],
    resultHanzi: "妈",
    pinyin: "mā",
    meaningPt: "Mãe",
    hskLevel: 1,
    etymologyPt: "Radical semântico Mulher (女) + radical fonético Cavalo (马, mǎ).",
    mnemonicPt: "女 indica que é feminino; 马 empresta o som 'ma' em 1º tom (mā).",
    family: [{ hanzi: "妈妈", pinyin: "māma", meaning: "mamãe" }],
  },
  {
    id: "comb-wen",
    radicals: ["口", "门"],
    resultHanzi: "问",
    pinyin: "wèn",
    meaningPt: "Perguntar",
    hskLevel: 2,
    etymologyPt: "Uma boca (口) dentro de uma porta (门), chamando para fazer uma pergunta.",
    mnemonicPt: "Você coloca a boca na fresta da porta para perguntar: 问.",
    family: [
      { hanzi: "问题", pinyin: "wèntí", meaning: "pergunta / problema" },
      { hanzi: "请问", pinyin: "qǐngwèn", meaning: "com licença..." },
    ],
  },
  {
    id: "comb-wen-hear",
    radicals: ["耳", "门"],
    resultHanzi: "闻",
    pinyin: "wén",
    meaningPt: "Ouvir, notícia, cheirar",
    hskLevel: 3,
    etymologyPt: "Uma orelha (耳) encostada na porta (门) para ouvir novidades.",
    mnemonicPt: "Boca na porta = perguntar (问); Orelha na porta = ouvir notícias (闻)!",
    family: [{ hanzi: "新闻", pinyin: "xīnwén", meaning: "notícias / jornal" }],
  },
  {
    id: "comb-nan",
    radicals: ["田", "力"],
    resultHanzi: "男",
    pinyin: "nán",
    meaningPt: "Homem, masculino",
    hskLevel: 2,
    etymologyPt: "Força (力) aplicada no campo agrícola (田).",
    mnemonicPt: "Campo (田) em cima + força (力) embaixo = homem (男).",
    family: [
      { hanzi: "男人", pinyin: "nánrén", meaning: "homem" },
      { hanzi: "男朋友", pinyin: "nánpéngyou", meaning: "namorado" },
    ],
  },
  {
    id: "comb-kan",
    radicals: ["手", "目"],
    resultHanzi: "看",
    pinyin: "kàn",
    meaningPt: "Olhar, ver, ler",
    hskLevel: 1,
    etymologyPt: "Uma mão (手/扌) posicionada acima do olho (目) protegendo do sol para enxergar longe.",
    mnemonicPt: "Mão sobre a testa olhando o horizonte = 看.",
    family: [
      { hanzi: "看见", pinyin: "kànjiàn", meaning: "avistar / ver" },
      { hanzi: "看书", pinyin: "kànshū", meaning: "ler livro" },
    ],
  },
  {
    id: "comb-jian",
    radicals: ["日", "门"],
    resultHanzi: "间",
    pinyin: "jiān",
    meaningPt: "Espaço, quarto, entre",
    hskLevel: 2,
    etymologyPt: "Luz do sol (日) entrando pela fresta de um portão (门).",
    mnemonicPt: "Um raio de sol atravessando a porta revela o espaço interior (间).",
    family: [
      { hanzi: "时间", pinyin: "shíjiān", meaning: "tempo" },
      { hanzi: "房间", pinyin: "fángjiān", meaning: "quarto" },
    ],
  },
  {
    id: "comb-si",
    radicals: ["田", "心"],
    resultHanzi: "思",
    pinyin: "sī",
    meaningPt: "Pensar, refletir, saudade",
    hskLevel: 2,
    etymologyPt: "Mente/campo organizado (田) conectado ao coração (心).",
    mnemonicPt: "Cultivar ideias (田) com o coração (心) é refletir profundamente (思).",
    family: [
      { hanzi: "意思", pinyin: "yìsi", meaning: "significado / interesse" },
      { hanzi: "思考", pinyin: "sīkǎo", meaning: "refletir" },
    ],
  },
];

export interface RadicalQuizQuestion {
  id: string;
  mode: "meaning" | "guess_hanzi";
  promptPt: string;
  targetSymbol: string;
  hintPt: string;
  options: string[];
  correctAnswer: string;
  explanationPt: string;
}

export const RADICAL_QUIZ_BANK: RadicalQuizQuestion[] = [
  {
    id: "rq-1",
    mode: "meaning",
    promptPt: "Qual campo semântico o radical 氵 geralmente sinaliza?",
    targetSymbol: "氵",
    hintPt: "Aparece em 海 (mar), 洗 (lavar) e 河 (rio).",
    options: ["Água e líquidos", "Fogo e calor", "Metais e moedas", "Fala e discurso"],
    correctAnswer: "Água e líquidos",
    explanationPt: "氵 é a forma lateral do radical 水 (shuǐ, água).",
  },
  {
    id: "rq-2",
    mode: "guess_hanzi",
    promptPt: "Mesmo sem conhecer o caractere 烤 (kǎo), o que o radical 火 sugere sobre o significado?",
    targetSymbol: "烤",
    hintPt: "Observe a metade esquerda do caractere.",
    options: [
      "Algo ligado a fogo, calor ou assar",
      "Algo ligado a veículos e estradas",
      "Algo ligado a plantas e flores",
      "Algo ligado a ouvir e música",
    ],
    correctAnswer: "Algo ligado a fogo, calor ou assar",
    explanationPt: "烤 significa 'assar / grelhar' — o radical 火 (fogo) denuncia a ação térmica.",
  },
  {
    id: "rq-3",
    mode: "meaning",
    promptPt: "O radical 讠 (variante de 言) indica palavras relacionadas a:",
    targetSymbol: "讠",
    hintPt: "Presente em 请 (por favor), 说 (falar) e 语 (língua).",
    options: ["Comunicação e fala", "Caminhada e estrada", "Comida e arroz", "Clima e chuva"],
    correctAnswer: "Comunicação e fala",
    explanationPt: "讠 deriva de 言 (yán, palavra) e aparece em dezenas de verbos de linguagem.",
  },
  {
    id: "rq-4",
    mode: "guess_hanzi",
    promptPt: "O caractere 铜 (tóng) leva o radical 钅. Ele provavelmente nomeia:",
    targetSymbol: "铜",
    hintPt: "Pense em 钱 (dinheiro) e 铁 (ferro).",
    options: ["Um metal (cobre)", "Uma fruta tropical", "Uma emoção triste", "Um meio de transporte"],
    correctAnswer: "Um metal (cobre)",
    explanationPt: "铜 significa cobre! Quase todos os elementos metálicos na tabela periódica chinesa levam 钅.",
  },
  {
    id: "rq-5",
    mode: "guess_hanzi",
    promptPt: "Em 饥 (jī), o radical 饣 revela que o caractere está ligado a:",
    targetSymbol: "饥",
    hintPt: "Compare com 饭 (refeição) e 饿 (fome).",
    options: ["Alimentação ou fome", "Escrita e bambu", "Árvores e florestas", "Portas e entradas"],
    correctAnswer: "Alimentação ou fome",
    explanationPt: "饥 significa 'faminto / escassez de comida' — o radical 饣 (食) entrega o tema alimentar.",
  },
  {
    id: "rq-6",
    mode: "meaning",
    promptPt: "Que ideia o radical 辶 transmite nos caracteres 远 (longe), 近 (perto) e 进 (entrar)?",
    targetSymbol: "辶",
    hintPt: "Ele forma uma base em curva sob o caractere.",
    options: ["Movimento, caminho ou distância", "Sentimentos do coração", "Seda e tecidos", "Doença e repouso"],
    correctAnswer: "Movimento, caminho ou distância",
    explanationPt: "辶 representa passos numa estrada — muito útil para reconhecer verbos de deslocamento.",
  },
  {
    id: "rq-7",
    mode: "guess_hanzi",
    promptPt: "Você vê o caractere 痒 (yǎng) com o radical 疒. Qual é o universo dele?",
    targetSymbol: "痒",
    hintPt: "Igual a 病 (doença) e 疼 (dor).",
    options: ["Sintoma físico / saúde (coceira)", "Compra e moeda", "Astronomia e sol", "Parentesco feminino"],
    correctAnswer: "Sintoma físico / saúde (coceira)",
    explanationPt: "痒 significa 'coçar / coceira'. O radical 疒 quase sempre indica doenças ou sensações corporais.",
  },
  {
    id: "rq-8",
    mode: "guess_hanzi",
    promptPt: "Qual caractere combina 人 (pessoa) descansando encostada em 木 (árvore)?",
    targetSymbol: "亻+木",
    hintPt: "Usado na palavra 休息 (descansar).",
    options: ["休 (xiū)", "明 (míng)", "好 (hǎo)", "问 (wèn)"],
    correctAnswer: "休 (xiū)",
    explanationPt: "休 une 亻 (pessoa) + 木 (árvore) = descansar à sombra!",
  },
];
