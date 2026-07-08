# Event Source Adapters

This folder is reserved for normalized data adapters that turn external company signals into `CompanyEvent` records.

Planned adapters:

- `bseAnnouncements.ts` for BSE corporate announcements.
- `nseAnnouncements.ts` for NSE corporate announcements.
- `shareholding.ts` for historical ownership data.
- `pledge.ts` for promoter pledge trends.
- `deals.ts` for bulk and block deal feeds.
- `transcripts.ts` for concall transcript discovery and indexing.
- `news.ts` for search-discovered news timeline entries.

Keep adapters source-specific and small. Shared classification, date mapping, and storage logic should live one level up in `src/events`.
