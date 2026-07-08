import {
  clearEvents,
  deleteEventsForCompany,
  getEventsForCompany,
  getEventsForCompanyInRange,
  saveEvents,
} from '../storage/db';
import type { CompanyEvent } from './types';

export async function upsertCompanyEvents(events: CompanyEvent[]) {
  await saveEvents(events);
}

export async function loadCompanyEvents(companyKey: string) {
  return getEventsForCompany(companyKey);
}

export async function loadCompanyEventsInRange(
  companyKey: string,
  startDate: string,
  endDate: string
) {
  return getEventsForCompanyInRange(companyKey, startDate, endDate);
}

export async function removeCompanyEvents(companyKey: string) {
  await deleteEventsForCompany(companyKey);
}

export async function clearCompanyEventStore() {
  await clearEvents();
}
