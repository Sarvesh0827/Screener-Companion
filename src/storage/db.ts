import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import type { CompanyFinancials } from '../parser/types';
import type { CompanyEvent } from '../events/types';
import type { PledgePoint, ShareholdingPoint } from '../events/ownership';
import type { MarketDeal } from '../events/deals';
import type { TranscriptDocument } from '../events/transcripts';
import type { SegmentRevenuePoint } from '../events/segments';
import type { ComparisonSet } from './schema';

interface ScreenerCompanionDB extends DBSchema {
  savedCompanies: {
    key: string; // screenerUrl
    value: {
      screenerUrl: string;
      quarterly: CompanyFinancials;
      annual: CompanyFinancials;
      scrapedAt: string;
    };
  };
  comparisonSets: {
    key: string; // name of the comparison set
    value: ComparisonSet;
  };
  events: {
    key: string;
    value: CompanyEvent;
    indexes: {
      companyKey: string;
      date: string;
      type: CompanyEvent['type'];
      source: CompanyEvent['source'];
    };
  };
  shareholdingPoints: {
    key: string;
    value: ShareholdingPoint;
    indexes: {
      companyKey: string;
      date: string;
      source: ShareholdingPoint['source'];
    };
  };
  pledgePoints: {
    key: string;
    value: PledgePoint;
    indexes: {
      companyKey: string;
      date: string;
      source: PledgePoint['source'];
    };
  };
  marketDeals: {
    key: string;
    value: MarketDeal;
    indexes: {
      companyKey: string;
      date: string;
      dealType: MarketDeal['dealType'];
      exchange: MarketDeal['exchange'];
    };
  };
  transcriptDocuments: {
    key: string;
    value: TranscriptDocument;
    indexes: {
      companyKey: string;
      date: string;
      quarter: string;
    };
  };
  segmentRevenuePoints: {
    key: string;
    value: SegmentRevenuePoint;
    indexes: {
      companyKey: string;
      date: string;
      period: string;
      segmentName: string;
      source: SegmentRevenuePoint['source'];
    };
  };
}

let dbPromise: Promise<IDBPDatabase<ScreenerCompanionDB>> | null = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<ScreenerCompanionDB>('screener-companion-db', 6, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('savedCompanies')) {
          db.createObjectStore('savedCompanies', { keyPath: 'screenerUrl' });
        }
        if (!db.objectStoreNames.contains('comparisonSets')) {
          db.createObjectStore('comparisonSets', { keyPath: 'name' });
        }
        if (!db.objectStoreNames.contains('events')) {
          const eventsStore = db.createObjectStore('events', { keyPath: 'id' });
          eventsStore.createIndex('companyKey', 'companyKey');
          eventsStore.createIndex('date', 'date');
          eventsStore.createIndex('type', 'type');
          eventsStore.createIndex('source', 'source');
        }
        if (!db.objectStoreNames.contains('shareholdingPoints')) {
          const shareholdingStore = db.createObjectStore('shareholdingPoints');
          shareholdingStore.createIndex('companyKey', 'companyKey');
          shareholdingStore.createIndex('date', 'date');
          shareholdingStore.createIndex('source', 'source');
        }
        if (!db.objectStoreNames.contains('pledgePoints')) {
          const pledgeStore = db.createObjectStore('pledgePoints');
          pledgeStore.createIndex('companyKey', 'companyKey');
          pledgeStore.createIndex('date', 'date');
          pledgeStore.createIndex('source', 'source');
        }
        if (!db.objectStoreNames.contains('marketDeals')) {
          const marketDealsStore = db.createObjectStore('marketDeals', { keyPath: 'id' });
          marketDealsStore.createIndex('companyKey', 'companyKey');
          marketDealsStore.createIndex('date', 'date');
          marketDealsStore.createIndex('dealType', 'dealType');
          marketDealsStore.createIndex('exchange', 'exchange');
        }
        if (!db.objectStoreNames.contains('transcriptDocuments')) {
          const transcriptStore = db.createObjectStore('transcriptDocuments', { keyPath: 'id' });
          transcriptStore.createIndex('companyKey', 'companyKey');
          transcriptStore.createIndex('date', 'date');
          transcriptStore.createIndex('quarter', 'quarter');
        }
        if (!db.objectStoreNames.contains('segmentRevenuePoints')) {
          const segmentStore = db.createObjectStore('segmentRevenuePoints', { keyPath: 'id' });
          segmentStore.createIndex('companyKey', 'companyKey');
          segmentStore.createIndex('date', 'date');
          segmentStore.createIndex('period', 'period');
          segmentStore.createIndex('segmentName', 'segmentName');
          segmentStore.createIndex('source', 'source');
        }
      },
    });
  }
  return dbPromise;
}

export async function saveCompany(
  screenerUrl: string,
  quarterly: CompanyFinancials,
  annual: CompanyFinancials
) {
  const db = await getDB();
  await db.put('savedCompanies', {
    screenerUrl,
    quarterly,
    annual,
    scrapedAt: new Date().toISOString(),
  });
}

export async function getCompany(screenerUrl: string) {
  const db = await getDB();
  return db.get('savedCompanies', screenerUrl);
}

export async function getAllCompanies() {
  const db = await getDB();
  return db.getAll('savedCompanies');
}

export async function deleteCompany(screenerUrl: string) {
  const db = await getDB();
  await db.delete('savedCompanies', screenerUrl);
}

export async function saveComparisonSet(set: ComparisonSet) {
  const db = await getDB();
  await db.put('comparisonSets', set);
}

export async function getComparisonSet(name: string) {
  const db = await getDB();
  return db.get('comparisonSets', name);
}

export async function getAllComparisonSets() {
  const db = await getDB();
  return db.getAll('comparisonSets');
}

export async function deleteComparisonSet(name: string) {
  const db = await getDB();
  await db.delete('comparisonSets', name);
}

export async function saveEvents(events: CompanyEvent[]) {
  const db = await getDB();
  const tx = db.transaction('events', 'readwrite');
  await Promise.all(events.map((event) => tx.store.put(event)));
  await tx.done;
}

export async function getEventsForCompany(companyKey: string) {
  const db = await getDB();
  return db.getAllFromIndex('events', 'companyKey', companyKey);
}

export async function getEventsForCompanyInRange(
  companyKey: string,
  startDate: string,
  endDate: string
) {
  const events = await getEventsForCompany(companyKey);
  return events.filter((event) => event.date >= startDate && event.date <= endDate);
}

export async function deleteEventsForCompany(companyKey: string) {
  const db = await getDB();
  const events = await getEventsForCompany(companyKey);
  const tx = db.transaction('events', 'readwrite');
  await Promise.all(events.map((event) => tx.store.delete(event.id)));
  await tx.done;
}

export async function clearEvents() {
  const db = await getDB();
  await db.clear('events');
}

function ownershipPointKey(point: Pick<ShareholdingPoint | PledgePoint, 'companyKey' | 'period' | 'source'>) {
  return `${point.companyKey}:${point.source}:${point.period}`;
}

export async function saveShareholdingPoints(points: ShareholdingPoint[]) {
  const db = await getDB();
  const tx = db.transaction('shareholdingPoints', 'readwrite');
  await Promise.all(points.map((point) => tx.store.put(point, ownershipPointKey(point))));
  await tx.done;
}

export async function getShareholdingPointsForCompany(companyKey: string) {
  const db = await getDB();
  return db.getAllFromIndex('shareholdingPoints', 'companyKey', companyKey);
}

export async function savePledgePoints(points: PledgePoint[]) {
  const db = await getDB();
  const tx = db.transaction('pledgePoints', 'readwrite');
  await Promise.all(points.map((point) => tx.store.put(point, ownershipPointKey(point))));
  await tx.done;
}

export async function getPledgePointsForCompany(companyKey: string) {
  const db = await getDB();
  return db.getAllFromIndex('pledgePoints', 'companyKey', companyKey);
}

export async function deleteOwnershipDataForCompany(companyKey: string) {
  const db = await getDB();
  const [shareholdingPoints, pledgePoints] = await Promise.all([
    getShareholdingPointsForCompany(companyKey),
    getPledgePointsForCompany(companyKey),
  ]);
  const tx = db.transaction(['shareholdingPoints', 'pledgePoints'], 'readwrite');
  await Promise.all([
    ...shareholdingPoints.map((point) => tx.objectStore('shareholdingPoints').delete(ownershipPointKey(point))),
    ...pledgePoints.map((point) => tx.objectStore('pledgePoints').delete(ownershipPointKey(point))),
  ]);
  await tx.done;
}

export async function saveMarketDeals(deals: MarketDeal[]) {
  const db = await getDB();
  const tx = db.transaction('marketDeals', 'readwrite');
  await Promise.all(deals.map((deal) => tx.store.put(deal)));
  await tx.done;
}

export async function getMarketDealsForCompany(companyKey: string) {
  const db = await getDB();
  return db.getAllFromIndex('marketDeals', 'companyKey', companyKey);
}

export async function deleteMarketDealsForCompany(companyKey: string) {
  const db = await getDB();
  const deals = await getMarketDealsForCompany(companyKey);
  const tx = db.transaction('marketDeals', 'readwrite');
  await Promise.all(deals.map((deal) => tx.store.delete(deal.id)));
  await tx.done;
}

export async function saveTranscriptDocuments(documents: TranscriptDocument[]) {
  const db = await getDB();
  const tx = db.transaction('transcriptDocuments', 'readwrite');
  await Promise.all(documents.map((document) => tx.store.put(document)));
  await tx.done;
}

export async function getTranscriptDocumentsForCompany(companyKey: string) {
  const db = await getDB();
  return db.getAllFromIndex('transcriptDocuments', 'companyKey', companyKey);
}

export async function deleteTranscriptDocumentsForCompany(companyKey: string) {
  const db = await getDB();
  const documents = await getTranscriptDocumentsForCompany(companyKey);
  const tx = db.transaction('transcriptDocuments', 'readwrite');
  await Promise.all(documents.map((document) => tx.store.delete(document.id)));
  await tx.done;
}

export async function saveSegmentRevenuePoints(points: SegmentRevenuePoint[]) {
  const db = await getDB();
  const tx = db.transaction('segmentRevenuePoints', 'readwrite');
  await Promise.all(points.map((point) => tx.store.put(point)));
  await tx.done;
}

export async function getSegmentRevenuePointsForCompany(companyKey: string) {
  const db = await getDB();
  return db.getAllFromIndex('segmentRevenuePoints', 'companyKey', companyKey);
}

export async function deleteSegmentRevenuePointsForCompany(companyKey: string) {
  const db = await getDB();
  const points = await getSegmentRevenuePointsForCompany(companyKey);
  const tx = db.transaction('segmentRevenuePoints', 'readwrite');
  await Promise.all(points.map((point) => tx.store.delete(point.id)));
  await tx.done;
}

export async function clearAllData() {
  const db = await getDB();
  const tx = db.transaction(['savedCompanies', 'comparisonSets', 'events', 'shareholdingPoints', 'pledgePoints', 'marketDeals', 'transcriptDocuments', 'segmentRevenuePoints'], 'readwrite');
  await tx.objectStore('savedCompanies').clear();
  await tx.objectStore('comparisonSets').clear();
  await tx.objectStore('events').clear();
  await tx.objectStore('shareholdingPoints').clear();
  await tx.objectStore('pledgePoints').clear();
  await tx.objectStore('marketDeals').clear();
  await tx.objectStore('transcriptDocuments').clear();
  await tx.objectStore('segmentRevenuePoints').clear();
  await tx.done;
}
