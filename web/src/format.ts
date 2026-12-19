import { CATEGORIES, STATUSES, type Kind } from '../../server/src/schema.ts';

export const PATHS: Record<Kind, string> = { bug: 'bug-reports', feature: 'feature-requests' };
export const HEADINGS: Record<Kind, string> = { bug: 'Bug Reports', feature: 'Feature Requests' };

export const categoryLabel = (kind: Kind, value: string) => CATEGORIES[kind][value] ?? 'Other';
export const statusLabel = (kind: Kind, value: string) => STATUSES[kind][value] ?? value;

export const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '';
