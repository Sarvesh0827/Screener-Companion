import { openDB } from 'idb';
import type { DBSchema, IDBPDatabase } from 'idb';
import type { CompanyFinancials } from '../parser/types';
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
}

let dbPromise: Promise<IDBPDatabase<ScreenerCompanionDB>> | null = null;

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<ScreenerCompanionDB>('screener-companion-db', 1, {
      upgrade(db) {
        db.createObjectStore('savedCompanies', { keyPath: 'screenerUrl' });
        db.createObjectStore('comparisonSets', { keyPath: 'name' });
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

export async function clearAllData() {
  const db = await getDB();
  const tx = db.transaction(['savedCompanies', 'comparisonSets'], 'readwrite');
  await tx.objectStore('savedCompanies').clear();
  await tx.objectStore('comparisonSets').clear();
  await tx.done;
}
