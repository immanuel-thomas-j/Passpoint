import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  CheckInLog,
  ConflictRecord,
  NotificationRecord,
  OfflineQueueItem,
  PassRecord,
  Workshop,
} from '../types/passpoint';
import { generateId, generatePassCode, generateSecureToken } from './crypto';

interface PassPointDB extends DBSchema {
  workshops: {
    key: string;
    value: Workshop;
  };
  passes: {
    key: string;
    value: PassRecord;
    indexes: { 'by-code': string; 'by-token': string; 'by-workshop': string };
  };
  checkInLogs: {
    key: string;
    value: CheckInLog;
    indexes: { 'by-idempotency': string; 'by-scanned': string };
  };
  offlineQueue: {
    key: string;
    value: OfflineQueueItem;
    indexes: { 'by-status': string };
  };
  conflicts: {
    key: string;
    value: ConflictRecord;
    indexes: { 'by-status': string };
  };
  notifications: {
    key: string;
    value: NotificationRecord;
    indexes: { 'by-created': string };
  };
  meta: {
    key: string;
    value: { key: string; value: string };
  };
}

const DB_NAME = 'passpoint-offline-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<PassPointDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<PassPointDB>> {
  if (!dbPromise) {
    dbPromise = openDB<PassPointDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('workshops')) {
          db.createObjectStore('workshops', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('passes')) {
          const store = db.createObjectStore('passes', { keyPath: 'id' });
          store.createIndex('by-code', 'passCode', { unique: true });
          store.createIndex('by-token', 'qrToken', { unique: true });
          store.createIndex('by-workshop', 'workshopId', { unique: false });
        }
        if (!db.objectStoreNames.contains('checkInLogs')) {
          const store = db.createObjectStore('checkInLogs', { keyPath: 'id' });
          store.createIndex('by-idempotency', 'idempotencyKey', { unique: true });
          store.createIndex('by-scanned', 'scannedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains('offlineQueue')) {
          const store = db.createObjectStore('offlineQueue', { keyPath: 'id' });
          store.createIndex('by-status', 'status', { unique: false });
        }
        if (!db.objectStoreNames.contains('conflicts')) {
          const store = db.createObjectStore('conflicts', { keyPath: 'id' });
          store.createIndex('by-status', 'status', { unique: false });
        }
        if (!db.objectStoreNames.contains('notifications')) {
          const store = db.createObjectStore('notifications', { keyPath: 'id' });
          store.createIndex('by-created', 'createdAt', { unique: false });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export const DEFAULT_WORKSHOPS: Workshop[] = [
  {
    id: 'ws-ai',
    code: 'WS-01',
    title: 'Applied AI & RAG Systems',
    speaker: 'Dr. Ananya Rao',
    room: 'Main Auditorium Hall A',
    startTime: '2026-12-20T09:30:00+05:30',
    endTime: '2026-12-20T11:30:00+05:30',
    capacity: 125,
    description: 'Hands-on building of retrieval-augmented generation pipelines with open-source tooling.',
    isActive: true,
  },
  {
    id: 'ws-cloud',
    code: 'WS-02',
    title: 'Cloud-Native Edge & Workers',
    speaker: 'Karthik Menon',
    room: 'Seminar Hall B',
    startTime: '2026-12-20T11:45:00+05:30',
    endTime: '2026-12-20T13:15:00+05:30',
    capacity: 125,
    description: 'Serverless architectures, edge caching, and global static deployments.',
    isActive: true,
  },
  {
    id: 'ws-sec',
    code: 'WS-03',
    title: 'Zero-Trust Web Security Lab',
    speaker: 'Meera Iyer',
    room: 'Cyber Lab 204',
    startTime: '2026-12-20T14:00:00+05:30',
    endTime: '2026-12-20T15:30:00+05:30',
    capacity: 125,
    description: 'Auth hardening, Row Level Security, OWASP Top 10, and cryptographic QR tokens.',
    isActive: true,
  },
  {
    id: 'ws-iot',
    code: 'WS-04',
    title: 'Embedded Rust & Robotics',
    speaker: 'Rohan Kulkarni',
    room: 'Innovation Studio 102',
    startTime: '2026-12-20T15:45:00+05:30',
    endTime: '2026-12-20T17:15:00+05:30',
    capacity: 125,
    description: 'Real-time sensor fusion, microcontrollers, and low-latency telemetry dashboards.',
    isActive: true,
  },
];

const SEED_STUDENTS = [
  ['Aarav Sharma', 'aarav.sharma@campus.edu', 'CS26001', 'Computer Science', 'ws-ai', true],
  ['Diya Nair', 'diya.nair@campus.edu', 'AI26004', 'Artificial Intelligence & DS', 'ws-ai', true],
  ['Vihaan Patel', 'vihaan.patel@campus.edu', 'EC26011', 'Electronics & Comm.', 'ws-ai', false],
  ['Ishita Verma', 'ishita.verma@campus.edu', 'IT26008', 'Information Technology', 'ws-cloud', true],
  ['Kabir Reddy', 'kabir.reddy@campus.edu', 'CS26019', 'Computer Science', 'ws-cloud', false],
  ['Sneha Gupta', 'sneha.gupta@campus.edu', 'CS26022', 'Computer Science', 'ws-cloud', true],
  ['Arjun Desai', 'arjun.desai@campus.edu', 'IT26015', 'Information Technology', 'ws-sec', true],
  ['Anvi Joshi', 'anvi.joshi@campus.edu', 'AI26017', 'Artificial Intelligence & DS', 'ws-sec', false],
  ['Raghav Mehta', 'raghav.mehta@campus.edu', 'CS26031', 'Computer Science', 'ws-sec', true],
  ['Priya Krishnan', 'priya.k@campus.edu', 'EC26027', 'Electronics & Comm.', 'ws-iot', true],
  ['Devansh Singh', 'devansh.s@campus.edu', 'ME26009', 'Mechanical Engineering', 'ws-iot', false],
  ['Tanvi Kulkarni', 'tanvi.k@campus.edu', 'EE26014', 'Electrical Engineering', 'ws-iot', false],
  ['Nikhil Bose', 'nikhil.bose@campus.edu', 'CS26045', 'Computer Science', 'ws-ai', false],
  ['Megha Rao', 'megha.rao@campus.edu', 'AI26029', 'Artificial Intelligence & DS', 'ws-cloud', false],
  ['Siddharth Jain', 'sid.jain@campus.edu', 'IT26033', 'Information Technology', 'ws-sec', false],
  ['Kavya Pillai', 'kavya.pillai@campus.edu', 'EE26021', 'Electrical Engineering', 'ws-iot', true],
] as const;

const GATES_SEED = [
  'Gate A — Main Auditorium',
  'Gate B — Seminar Hall B',
  'Gate C — Cyber Lab 204',
  'Gate D — Innovation Studio',
];

let seedingPromise: Promise<void> | null = null;

export function seedInitialDataIfEmpty(): Promise<void> {
  if (!seedingPromise) {
    seedingPromise = doSeedInitialData().finally(() => {
      seedingPromise = null;
    });
  }
  return seedingPromise;
}

async function doSeedInitialData(): Promise<void> {
  const db = await getDB();
  const seeded = await db.get('meta', 'seeded_v1');
  if (seeded) return;

  const existingPasses = await db.count('passes');
  if (existingPasses > 0) {
    await db.put('meta', { key: 'seeded_v1', value: new Date().toISOString() });
    return;
  }

  const now = Date.now();
  const tx = db.transaction(
    ['workshops', 'passes', 'checkInLogs', 'notifications', 'meta'],
    'readwrite'
  );

  for (const w of DEFAULT_WORKSHOPS) {
    await tx.objectStore('workshops').put(w);
  }

  for (let i = 0; i < SEED_STUDENTS.length; i++) {
    const [studentName, studentEmail, studentRollNo, department, workshopId, checkedIn] = SEED_STUDENTS[i];
    const passId = generateId('pass');
    const createdAt = new Date(now - (SEED_STUDENTS.length - i) * 3600_000 * 0.4).toISOString();
    const passCode = i === 0 ? 'PP-26-DEMO01' : i === 2 ? 'PP-26-DEMO02' : generatePassCode('PP-26');
    const qrToken = generateSecureToken(18);
    const gateIdx = i % GATES_SEED.length;
    const scannedAt = new Date(now - (SEED_STUDENTS.length - i) * 60_000 * 4).toISOString();

    const pass: PassRecord = {
      id: passId,
      passCode,
      qrToken,
      studentName,
      studentEmail,
      studentRollNo,
      department,
      workshopId,
      status: checkedIn ? 'checked_in' : 'issued',
      checkedInAt: checkedIn ? scannedAt : null,
      checkedInGate: checkedIn ? GATES_SEED[gateIdx] : null,
      checkedInBy: checkedIn ? 'Desk Volunteer' : null,
      createdAt,
      updatedAt: checkedIn ? scannedAt : createdAt,
    };
    await tx.objectStore('passes').put(pass);

    if (checkedIn) {
      await tx.objectStore('checkInLogs').put({
        id: generateId('log'),
        idempotencyKey: `seed-idem-${i}`,
        passId,
        passCode,
        studentName,
        workshopId,
        gateName: GATES_SEED[gateIdx],
        operatorName: 'Desk Volunteer',
        verdict: 'accepted',
        source: 'online',
        scannedAt,
        syncedAt: scannedAt,
        notes: 'Initial fest check-in',
      });
    }
  }

  await tx.objectStore('notifications').put({
    id: generateId('notif'),
    recipientEmail: 'admin@campus.edu',
    channel: 'in_app',
    eventType: 'event_update',
    subject: 'Welcome to PassPoint',
    body: '4 workshops (500 seats) are ready. Issue passes, scan QR codes, and manage check-ins across all doors.',
    status: 'sent',
    retryCount: 0,
    read: false,
    createdAt: new Date().toISOString(),
  });

  await tx.objectStore('meta').put({ key: 'seeded_v1', value: new Date().toISOString() });
  await tx.done;
}

export async function resetDemoDatabase(): Promise<void> {
  const db = await getDB();
  const stores = ['workshops', 'passes', 'checkInLogs', 'offlineQueue', 'conflicts', 'notifications', 'meta'] as const;
  const tx = db.transaction(stores, 'readwrite');
  for (const s of stores) {
    await tx.objectStore(s).clear();
  }
  await tx.done;
  await seedInitialDataIfEmpty();
}
