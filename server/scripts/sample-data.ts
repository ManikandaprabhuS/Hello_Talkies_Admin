import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { CATEGORIES, COLLECTIONS, STATUSES, type Kind } from '../src/schema.ts';

const titles: Record<Kind, string[]> = {
  bug: ['Recording stops early', 'Camera preview is black', 'No sound in saved video', 'Video not in gallery'],
  feature: ['Mirror the script text', 'Trim the video ends', 'Share straight to YouTube', 'Larger subtitle fonts'],
};

export async function seedFeedback(db: Firestore, count = 30) {
  const batch = db.batch();
  for (const kind of ['bug', 'feature'] as const) {
    const categories = Object.keys(CATEGORIES[kind]);
    const statuses = Object.keys(STATUSES[kind]);
    for (let i = 0; i < count; i++) {
      const id = `sample-${kind}-${String(i).padStart(3, '0')}`;
      const created = Timestamp.fromDate(new Date(Date.UTC(2026, 11, 16, 12) - i * 3_600_000));
      batch.set(db.collection(COLLECTIONS[kind]).doc(id), {
        schema_version: 1,
        client_id: id,
        reference: `${kind === 'bug' ? 'BUG' : 'IDEA'}-SAMP${String(i).padStart(2, '0')}`,
        kind,
        category: categories[i % categories.length],
        title: `${titles[kind][i % 4]} (${i + 1})`,
        description: 'Sample description written for local testing.\nSecond line.',
        contact_name: 'Sample Creator',
        contact_email: 'creator@example.com',
        steps_to_reproduce: kind === 'bug' ? '1. Open the app\n2. Press record' : null,
        expected_behaviour: kind === 'bug' ? 'The video saves' : null,
        actual_behaviour: kind === 'bug' ? 'Nothing is saved' : null,
        how_it_helps: kind === 'feature' ? 'Saves time when posting' : null,
        diagnostics:
          i % 2 === 0
            ? { app_version: '1.0.0', build_number: '10', android_version: '14', sdk_int: 34,
                manufacturer: 'Sample', model: 'Phone', screen: '1080x2400', locale: 'en_IN' }
            : null,
        created_at: created,
        received_at: created,
        status: statuses[i % statuses.length],
        admin_notes: null,
        resolved_at: null,
      });
    }
  }
  await batch.commit();
}
