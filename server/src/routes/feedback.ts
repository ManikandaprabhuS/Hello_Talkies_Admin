import { Router } from 'express';
import { Timestamp, type DocumentSnapshot, type Firestore, type Query } from 'firebase-admin/firestore';
import { z } from 'zod';
import { CATEGORIES, COLLECTIONS, STATUSES, type FeedbackItem, type Kind } from '../schema.ts';

// Firestore has no text search, so a search reads documents and filters them here.
const MAX_SCAN = 1000;
const BATCH = 200;

const docId = z.string().regex(/^[A-Za-z0-9_-]{1,100}$/);

function listQuery(kind: Kind) {
  return z.object({
    category: z.enum(Object.keys(CATEGORIES[kind]) as [string, ...string[]]).optional(),
    status: z.enum(Object.keys(STATUSES[kind]) as [string, ...string[]]).optional(),
    q: z.string().trim().max(80).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: docId.optional(),
  });
}

function iso(value: unknown): string | null {
  return value instanceof Timestamp ? value.toDate().toISOString() : null;
}

function toItem(doc: DocumentSnapshot, kind: Kind): FeedbackItem {
  const d = doc.data() ?? {};
  const text = (key: string) => (typeof d[key] === 'string' ? (d[key] as string) : null);
  return {
    id: doc.id,
    kind,
    reference: text('reference') ?? '',
    category: text('category') ?? 'other',
    title: text('title') ?? '',
    description: text('description') ?? '',
    contact_name: text('contact_name'),
    contact_email: text('contact_email'),
    steps_to_reproduce: text('steps_to_reproduce'),
    expected_behaviour: text('expected_behaviour'),
    actual_behaviour: text('actual_behaviour'),
    how_it_helps: text('how_it_helps'),
    diagnostics: typeof d.diagnostics === 'object' ? d.diagnostics : null,
    status: text('status') ?? 'new',
    admin_notes: text('admin_notes'),
    created_at: iso(d.created_at),
    received_at: iso(d.received_at),
  };
}

export function feedbackRouter(db: Firestore, kind: Kind): Router {
  const router = Router();
  const collection = db.collection(COLLECTIONS[kind]);

  router.get('/', async (req, res) => {
    const parsed = listQuery(kind).safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid filter' });
      return;
    }
    const { category, status, q, limit, cursor } = parsed.data;

    let query: Query = collection;
    if (category) query = query.where('category', '==', category);
    if (status) query = query.where('status', '==', status);
    query = query.orderBy('created_at', 'desc');

    let after: DocumentSnapshot | undefined;
    if (cursor) {
      after = await collection.doc(cursor).get();
      if (!after.exists) {
        res.status(400).json({ error: 'Invalid page cursor' });
        return;
      }
    }

    const needle = q?.toLowerCase();
    const size = needle ? BATCH : limit + 1;
    const items: FeedbackItem[] = [];
    let last = after; // last document included or skipped
    let scanned = 0;
    let more = false;

    scan: for (;;) {
      const snap = await (last ? query.startAfter(last) : query).limit(size).get();
      for (const doc of snap.docs) {
        const item = toItem(doc, kind);
        const matches =
          !needle ||
          item.title.toLowerCase().includes(needle) ||
          item.reference.toLowerCase().includes(needle);
        if (matches && items.length === limit) {
          more = true;
          break scan;
        }
        if (matches) items.push(item);
        last = doc;
        scanned++;
      }
      if (snap.size < size) break;
      if (scanned >= MAX_SCAN) {
        more = true;
        break;
      }
    }

    res.json({ items, nextCursor: more && last ? last.id : null });
  });

  router.get('/:id', async (req, res) => {
    const id = docId.safeParse(req.params.id);
    const doc = id.success ? await collection.doc(id.data).get() : null;
    if (!doc?.exists) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.json(toItem(doc, kind));
  });

  return router;
}
