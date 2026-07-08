import type { TranscriptDocument } from './transcripts';

export type GuidanceTopic = 'revenue' | 'margin' | 'capex' | 'debt' | 'demand' | 'other';

export interface GuidanceItem {
  id: string;
  companyKey: string;
  companyName: string;
  transcriptId: string;
  quarter: string;
  date: string;
  topic: GuidanceTopic;
  sentence: string;
  surroundingText?: string;
  confidence: number;
  fetchedAt: string;
}

const GUIDANCE_PATTERNS = [
  /\bguidance\b/i,
  /\bguided\b/i,
  /\bexpect(?:s|ed|ing)?\b/i,
  /\boutlook\b/i,
  /\btarget\b/i,
  /\baim(?:s|ed|ing)?\b/i,
  /\baspire(?:s|d)?\b/i,
  /\bplan(?:s|ned|ning)?\b/i,
  /\bvisibility\b/i,
  /\bnext quarter\b/i,
  /\bnext year\b/i,
  /\bmedium term\b/i,
];

const TOPIC_PATTERNS: Record<GuidanceTopic, RegExp[]> = {
  revenue: [/\brevenue\b/i, /\bsales\b/i, /\bgrowth\b/i, /\btopline\b/i],
  margin: [/\bmargin\b/i, /\bopm\b/i, /\bebitda\b/i, /\bgross margin\b/i],
  capex: [/\bcapex\b/i, /\bcapital expenditure\b/i, /\bexpansion\b/i, /\bplant\b/i, /\bfacility\b/i],
  debt: [/\bdebt\b/i, /\bleverage\b/i, /\bborrowing\b/i, /\bworking capital\b/i],
  demand: [/\bdemand\b/i, /\border book\b/i, /\bvolume\b/i, /\bconsumer sentiment\b/i],
  other: [],
};

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function classifyTopic(sentence: string): GuidanceTopic {
  for (const topic of ['revenue', 'margin', 'capex', 'debt', 'demand'] as const) {
    if (TOPIC_PATTERNS[topic].some((pattern) => pattern.test(sentence))) return topic;
  }
  return 'other';
}

function confidenceForSentence(sentence: string): number {
  const guidanceHits = GUIDANCE_PATTERNS.filter((pattern) => pattern.test(sentence)).length;
  const hasTimeReference = /\b(next|coming|future|fy\d{2,4}|h[12]|q[1-4]|medium term)\b/i.test(sentence);
  return Math.min(0.95, 0.55 + guidanceHits * 0.12 + (hasTimeReference ? 0.12 : 0));
}

export function extractGuidanceItems(documents: TranscriptDocument[]): GuidanceItem[] {
  const itemsById = new Map<string, GuidanceItem>();

  documents.forEach((document) => {
    const sentences = splitSentences(document.extractedText);

    sentences.forEach((sentence, index) => {
      if (!GUIDANCE_PATTERNS.some((pattern) => pattern.test(sentence))) return;

      const surroundingText = [
        sentences[index - 1],
        sentence,
        sentences[index + 1],
      ].filter(Boolean).join(' ');

      const id = [
        document.id,
        index,
        classifyTopic(sentence),
      ].join(':');

      itemsById.set(id, {
        id,
        companyKey: document.companyKey,
        companyName: document.companyName,
        transcriptId: document.id,
        quarter: document.quarter,
        date: document.date,
        topic: classifyTopic(sentence),
        sentence,
        surroundingText,
        confidence: confidenceForSentence(sentence),
        fetchedAt: new Date().toISOString(),
      });
    });
  });

  return Array.from(itemsById.values()).sort((a, b) => b.date.localeCompare(a.date));
}
