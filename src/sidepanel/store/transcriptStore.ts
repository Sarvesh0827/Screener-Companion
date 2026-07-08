import { create } from 'zustand';
import { getTranscriptDocumentsForCompany, saveTranscriptDocuments } from '../../storage/db';
import { searchTranscripts, type TranscriptDocument, type TranscriptSearchResult } from '../../events/transcripts';

interface TranscriptState {
  documents: TranscriptDocument[];
  isLoading: boolean;
  error: string | null;
  loadTranscriptsForCompanyKeys: (companyKeys: string[]) => Promise<void>;
  importTranscriptDocuments: (documents: TranscriptDocument[]) => Promise<void>;
  importTranscriptDocumentsForCompanyKeys: (documents: TranscriptDocument[], companyKeys: string[]) => Promise<void>;
  search: (query: string) => TranscriptSearchResult[];
  clearLoadedTranscripts: () => void;
}

export const useTranscriptStore = create<TranscriptState>((set, get) => ({
  documents: [],
  isLoading: false,
  error: null,

  loadTranscriptsForCompanyKeys: async (companyKeys) => {
    const uniqueKeys = Array.from(new Set(companyKeys.filter(Boolean)));
    if (uniqueKeys.length === 0) {
      set({ documents: [], isLoading: false, error: null });
      return;
    }

    set({ isLoading: true, error: null });
    try {
      const documentGroups = await Promise.all(uniqueKeys.map((companyKey) => getTranscriptDocumentsForCompany(companyKey)));
      set({
        documents: documentGroups.flat().sort((a, b) => b.date.localeCompare(a.date)),
        isLoading: false,
        error: null,
      });
    } catch (err) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Failed to load transcripts.',
      });
    }
  },

  importTranscriptDocuments: async (documents) => {
    await saveTranscriptDocuments(documents);
    const companyKeys = Array.from(new Set([
      ...get().documents.map((document) => document.companyKey),
      ...documents.map((document) => document.companyKey),
    ]));
    await get().loadTranscriptsForCompanyKeys(companyKeys);
  },

  importTranscriptDocumentsForCompanyKeys: async (documents, companyKeys) => {
    await saveTranscriptDocuments(documents);
    await get().loadTranscriptsForCompanyKeys(companyKeys);
  },

  search: (query) => searchTranscripts(get().documents, query),

  clearLoadedTranscripts: () => set({ documents: [], isLoading: false, error: null }),
}));
