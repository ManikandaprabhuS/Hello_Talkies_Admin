// Field values shared by the server and the web app.
// Categories mirror lib/features/feedback/feedback_models.dart in the Flutter app.

export const COLLECTIONS = { bug: 'bug_reports', feature: 'feature_requests' } as const;
export type Kind = keyof typeof COLLECTIONS;

export const CATEGORIES: Record<Kind, Record<string, string>> = {
  bug: {
    recording: 'Recording',
    camera: 'Camera',
    audio: 'Audio',
    videoSaving: 'Video saving',
    playback: 'Playback',
    subtitles: 'Subtitles',
    uiPerformance: 'UI or performance',
    other: 'Other',
  },
  feature: {
    recording: 'Recording',
    camera: 'Camera',
    teleprompter: 'Teleprompter',
    subtitles: 'Subtitles',
    videoEditing: 'Video editing',
    exportSharing: 'Export and sharing',
    other: 'Other',
  },
};

export const STATUSES: Record<Kind, Record<string, string>> = {
  bug: {
    new: 'New',
    investigating: 'Investigating',
    fixed: 'Fixed',
    wont_fix: "Won't fix",
    duplicate: 'Duplicate',
  },
  feature: {
    new: 'New',
    planned: 'Planned',
    in_progress: 'In progress',
    done: 'Done',
    declined: 'Declined',
  },
};

export interface Diagnostics {
  app_version?: string;
  build_number?: string;
  android_version?: string;
  sdk_int?: number | null;
  manufacturer?: string;
  model?: string;
  screen?: string;
  locale?: string;
}

/** One item as the API returns it (timestamps are ISO strings). */
export interface FeedbackItem {
  id: string;
  reference: string;
  kind: Kind;
  category: string;
  title: string;
  description: string;
  contact_name: string | null;
  contact_email: string | null;
  steps_to_reproduce: string | null;
  expected_behaviour: string | null;
  actual_behaviour: string | null;
  how_it_helps: string | null;
  diagnostics: Diagnostics | null;
  status: string;
  admin_notes: string | null;
  created_at: string | null;
  received_at: string | null;
}

export interface FeedbackPage {
  items: FeedbackItem[];
  nextCursor: string | null;
}
