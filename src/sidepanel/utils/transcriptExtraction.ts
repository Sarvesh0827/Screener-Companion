import { extractPdfTextFromUrl } from '../../events/sources/pdfText';
import { isTranscriptTextExtracted, type TranscriptDocument } from '../../events/transcripts';

export interface TranscriptExtractionResult {
  updated: TranscriptDocument[];
  failed: { title: string; reason: string }[];
}

export async function extractTranscriptTextForDocuments(
  documents: TranscriptDocument[],
  onProgress?: (message: string) => void
): Promise<TranscriptExtractionResult> {
  const candidates = documents.filter((document) => !isTranscriptTextExtracted(document) && (document.pdfUrl || document.sourceUrl));
  const updated: TranscriptDocument[] = [];
  const failed: { title: string; reason: string }[] = [];

  for (let index = 0; index < candidates.length; index += 1) {
    const document = candidates[index];
    const url = document.pdfUrl || document.sourceUrl;
    onProgress?.(`Extracting ${index + 1}/${candidates.length}: ${document.quarter}`);

    try {
      const extractedText = await extractPdfTextFromUrl(url);
      updated.push({
        ...document,
        extractedText,
        fetchedAt: new Date().toISOString(),
      });
    } catch (error) {
      failed.push({
        title: document.title,
        reason: error instanceof Error ? error.message : 'Could not extract text.',
      });
    }
  }

  return { updated, failed };
}
