import { HSKBand, HSKLevel } from "../types";

export interface HSK3LevelInfo {
  level: HSKLevel;
  band: HSKBand;
  bandLabelPt: string;
  bandCn: string;
  wordsLabel: string;
  hanziTarget: number;
  shortDescPt: string;
}

export const ALL_HSK3_LEVELS: HSKLevel[] = [1, 2, 3, 4, 5, 6, 7, 8, 9];

export const HSK3_LEVELS_META: HSK3LevelInfo[] = [
  {
    level: 1,
    band: "iniciante",
    bandLabelPt: "Iniciante",
    bandCn: "初等",
    wordsLabel: "500 palavras",
    hanziTarget: 300,
    shortDescPt: "Cumprimentos, números, rotina básica e frases diretas.",
  },
  {
    level: 2,
    band: "iniciante",
    bandLabelPt: "Iniciante",
    bandCn: "初等",
    wordsLabel: "1.272 palavras",
    hanziTarget: 600,
    shortDescPt: "Diálogos cotidianos, transporte, compras e planos simples.",
  },
  {
    level: 3,
    band: "iniciante",
    bandLabelPt: "Iniciante",
    bandCn: "初等",
    wordsLabel: "2.245 palavras",
    hanziTarget: 900,
    shortDescPt: "Conversação independente em viagens, estudos e trabalho básico.",
  },
  {
    level: 4,
    band: "intermediario",
    bandLabelPt: "Intermediário",
    bandCn: "中等",
    wordsLabel: "3.245 palavras",
    hanziTarget: 1200,
    shortDescPt: "Argumentação fluente sobre cultura, carreira e atualidades.",
  },
  {
    level: 5,
    band: "intermediario",
    bandLabelPt: "Intermediário",
    bandCn: "中等",
    wordsLabel: "4.316 palavras",
    hanziTarget: 1500,
    shortDescPt: "Leitura de notícias, artigos, filmes e debates estruturados.",
  },
  {
    level: 6,
    band: "intermediario",
    bandLabelPt: "Intermediário",
    bandCn: "中等",
    wordsLabel: "5.456 palavras",
    hanziTarget: 1800,
    shortDescPt: "Compreensão profunda de textos formais, idiomáticos e corporativos.",
  },
  {
    level: 7,
    band: "avancado",
    bandLabelPt: "Avançado",
    bandCn: "高等",
    wordsLabel: "7.400 palavras",
    hanziTarget: 2200,
    shortDescPt: "Fluência acadêmica, redação técnica e leitura especializada.",
  },
  {
    level: 8,
    band: "avancado",
    bandLabelPt: "Avançado",
    bandCn: "高等",
    wordsLabel: "9.200 palavras",
    hanziTarget: 2600,
    shortDescPt: "Domínio retórico, nuances literárias e negociação profissional.",
  },
  {
    level: 9,
    band: "avancado",
    bandLabelPt: "Avançado",
    bandCn: "高等",
    wordsLabel: "11.092 palavras",
    hanziTarget: 3000,
    shortDescPt: "Proficiência plena em pesquisa, tradução e discurso clássico/moderno.",
  },
];

export const HSK3_BANDS: Array<{
  id: HSKBand;
  labelPt: string;
  cn: string;
  rangeLabel: string;
  levels: HSKLevel[];
  accentClass: string;
}> = [
  {
    id: "iniciante",
    labelPt: "Iniciante",
    cn: "初等",
    rangeLabel: "HSK 1–3",
    levels: [1, 2, 3],
    accentClass: "text-[#16A34A] bg-[#F0FDF4] border-[#BBF7D0]",
  },
  {
    id: "intermediario",
    labelPt: "Intermediário",
    cn: "中等",
    rangeLabel: "HSK 4–6",
    levels: [4, 5, 6],
    accentClass: "text-[#2563EB] bg-[#EFF6FF] border-[#BFDBFE]",
  },
  {
    id: "avancado",
    labelPt: "Avançado",
    cn: "高等",
    rangeLabel: "HSK 7–9",
    levels: [7, 8, 9],
    accentClass: "text-[#7C3AED] bg-[#F5F3FF] border-[#DDD6FE]",
  },
];

export function getHSK3BandMeta(level: number) {
  const safe = Math.max(1, Math.min(9, Math.floor(level || 1)));
  if (safe <= 3) return HSK3_BANDS[0];
  if (safe <= 6) return HSK3_BANDS[1];
  return HSK3_BANDS[2];
}

export function getHSK3LevelInfo(level: number): HSK3LevelInfo {
  const safe = Math.max(1, Math.min(9, Math.floor(level || 1)));
  return HSK3_LEVELS_META[safe - 1];
}
