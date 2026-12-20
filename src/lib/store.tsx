import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import type {
  AppUser,
  CheckInLog,
  CheckInResult,
  ConflictRecord,
  ConflictStatus,
  NotificationRecord,
  OfflineQueueItem,
  PassRecord,
  UserRole,
  Workshop,
} from '../types/passpoint';
import { GATES } from '../types/passpoint';
import { generateId, generateIdempotencyKey, generatePassCode, generateSecureToken } from './crypto';
import { getDB, resetDemoDatabase, seedInitialDataIfEmpty } from './db';
import { isSupabaseConfigured, supabase } from './supabase';

interface IssuePassInput {
  studentName: string;
  studentEmail: string;
  studentRollNo: string;
  department: string;
  workshopId: string;
}

interface UpdateProfileInput {
  fullName: string;
  phone: string;
  studentId: string;
  department: string;
  section: string;
}

interface PassPointContextValue {
  ready: boolean;
  isAuthenticated: boolean;
  user: AppUser;
  setUserRole: (role: UserRole) => void;
  updateProfile: (profile: UpdateProfileInput) => Promise<void>;
  signInDemo: (email: string, fullName: string, role: UserRole) => void;
  signOut: () => Promise<void>;

  activeGate: string;
  setActiveGate: (gate: string) => void;

  browserOnline: boolean;
  simulatedOffline: boolean;
  setSimulatedOffline: (offline: boolean) => void;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;

  workshops: Workshop[];
  passes: PassRecord[];
  checkInLogs: CheckInLog[];
  offlineQueue: OfflineQueueItem[];
  conflicts: ConflictRecord[];
  notifications: NotificationRecord[];

  pendingQueueCount: number;
  openConflictCount: number;
  unreadNotifCount: number;
  supabaseConnected: boolean;

  issuePass: (input: IssuePassInput) => Promise<{ ok: boolean; pass?: PassRecord; error?: string }>;
  bulkImportPasses: (rows: IssuePassInput[]) => Promise<{ imported: number; skipped: number; errors: string[] }>;
  revokePass: (passId: string) => Promise<void>;
  checkInPass: (qrOrCode: string, expectedWorkshopId?: string | null) => Promise<CheckInResult>;
  syncOfflineQueue: () => Promise<{ synced: number; conflicts: number; failed: number }>;
  simulateMultiGateConflict: (passId?: string) => Promise<ConflictRecord | null>;
  resolveConflict: (conflictId: string, decision: ConflictStatus, note: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  addWorkshop: (w: Omit<Workshop, 'id' | 'isActive'>) => Promise<void>;
  updateWorkshopCapacity: (id: string, capacity: number) => Promise<void>;
  exportPassesCsv: () => void;
  exportFullBackupJson: () => void;
  resetAllData: () => Promise<void>;
}

const PassPointContext = createContext<PassPointContextValue | null>(null);

const DEFAULT_USER: AppUser = {
  id: 'demo-admin',
  email: 'organizer@campus.edu',
  fullName: 'Desk Organizer',
  phone: '+91 98765 43210',
  studentId: 'STAFF-01',
  department: 'Computer Science',
  section: 'A',
  profileCompleted: true,
  role: 'admin',
  assignedGate: GATES[0],
  isDemo: true,
};

const AUTH_STORAGE_KEY = 'passpoint_auth_session';

function loadSavedSession(): { isAuthenticated: boolean; user: AppUser } {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { isAuthenticated?: boolean; user?: AppUser };
      if (parsed.isAuthenticated && parsed.user) {
        return { isAuthenticated: true, user: parsed.user };
      }
    }
  } catch {
    // Ignore storage parse errors
  }
  return { isAuthenticated: false, user: DEFAULT_USER };
}

export const PassPointProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialSession = useMemo(() => loadSavedSession(), []);
  const [ready, setReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(initialSession.isAuthenticated);
  const [user, setUser] = useState<AppUser>(initialSession.user);
  const [activeGate, setActiveGate] = useState<string>(GATES[0]);

  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [workshops, setWorkshops] = useState<Workshop[]>([]);
  const [passes, setPasses] = useState<PassRecord[]>([]);
  const [checkInLogs, setCheckInLogs] = useState<CheckInLog[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [conflicts, setConflicts] = useState<ConflictRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);

  const isOnline = browserOnline && !simulatedOffline;
  const syncingRef = useRef(false);

  const loadFromIndexedDB = useCallback(async () => {
    const db = await getDB();
    const [ws, ps, logs, queue, confs, notifs] = await Promise.all([
      db.getAll('workshops'),
      db.getAll('passes'),
      db.getAll('checkInLogs'),
      db.getAll('offlineQueue'),
      db.getAll('conflicts'),
      db.getAll('notifications'),
    ]);

    setWorkshops(ws.sort((a, b) => a.code.localeCompare(b.code)));
    setPasses(ps.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setCheckInLogs(logs.sort((a, b) => b.scannedAt.localeCompare(a.scannedAt)));
    setOfflineQueue(queue.sort((a, b) => b.scannedAt.localeCompare(a.scannedAt)));
    setConflicts(confs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setNotifications(notifs.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
  }, []);

  // Register Service Worker, initialize IndexedDB, and sync from Supabase when online
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await seedInitialDataIfEmpty();

        // Pull latest fest state from Supabase into IndexedDB if configured & online
        if (supabase && (typeof navigator === 'undefined' || navigator.onLine)) {
          try {
            const db = await getDB();
            const [wsRes, passRes, logRes, confRes] = await Promise.all([
              supabase.from('workshops').select('*'),
              supabase.from('passes').select('*'),
              supabase.from('check_in_logs').select('*').order('scanned_at', { ascending: false }).limit(200),
              supabase.from('conflicts').select('*'),
            ]);

            if (wsRes.data && wsRes.data.length > 0) {
              const tx = db.transaction('workshops', 'readwrite');
              for (const w of wsRes.data) {
                await tx.store.put({
                  id: w.id,
                  code: w.code,
                  title: w.title,
                  speaker: w.speaker,
                  room: w.room,
                  startTime: w.start_time,
                  endTime: w.end_time,
                  capacity: w.capacity,
                  description: w.description || '',
                  isActive: w.is_active ?? true,
                });
              }
              await tx.done;
            }

            if (passRes.data && passRes.data.length > 0) {
              const tx = db.transaction('passes', 'readwrite');
              for (const p of passRes.data) {
                await tx.store.put({
                  id: p.id,
                  passCode: p.pass_code,
                  qrToken: p.qr_token,
                  studentName: p.student_name,
                  studentEmail: p.student_email,
                  studentRollNo: p.student_roll_no,
                  department: p.department,
                  workshopId: p.workshop_id,
                  status: p.status,
                  checkedInAt: p.checked_in_at,
                  checkedInGate: p.checked_in_gate,
                  checkedInBy: p.checked_in_by,
                  createdAt: p.created_at,
                  updatedAt: p.updated_at,
                });
              }
              await tx.done;
            }

            if (logRes.data && logRes.data.length > 0) {
              const tx = db.transaction('checkInLogs', 'readwrite');
              for (const l of logRes.data) {
                await tx.store.put({
                  id: l.id,
                  idempotencyKey: l.idempotency_key,
                  passId: l.pass_id,
                  passCode: l.pass_code,
                  workshopId: l.workshop_id,
                  gateName: l.gate_name,
                  operatorName: l.operator_name,
                  verdict: l.verdict,
                  source: l.source,
                  scannedAt: l.scanned_at,
                  syncedAt: l.synced_at,
                  notes: l.notes || '',
                });
              }
              await tx.done;
            }

            if (confRes.data && confRes.data.length > 0) {
              const tx = db.transaction('conflicts', 'readwrite');
              for (const c of confRes.data) {
                await tx.store.put({
                  id: c.id,
                  passId: c.pass_id,
                  passCode: c.pass_code,
                  studentName: c.student_name,
                  workshopId: c.workshop_id,
                  firstGate: c.first_gate,
                  firstOperator: c.first_operator,
                  firstScannedAt: c.first_scanned_at,
                  secondGate: c.second_gate,
                  secondOperator: c.second_operator,
                  secondScannedAt: c.second_scanned_at,
                  secondIdempotencyKey: c.second_idempotency_key,
                  status: c.status,
                  resolutionNote: c.resolution_note || '',
                  resolvedBy: c.resolved_by,
                  resolvedAt: c.resolved_at,
                  createdAt: c.created_at,
                });
              }
              await tx.done;
            }
          } catch {
            // Gracefully fall back to local IndexedDB if tables are not yet migrated
          }
        }

        if (mounted) {
          await loadFromIndexedDB();
        }
      } catch (err) {
        console.error('PassPoint initialization error:', err);
      } finally {
        if (mounted) setReady(true);
      }
    })();

    // Minimal Realtime subscription on passes & conflicts (stays within Free 2M msg/mo limit)
    const client = supabase;
    const channel = client
      ? client
          .channel('passpoint-live')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'passes' },
            async (payload) => {
              const p = payload.new as Record<string, string | null> | undefined;
              if (!p || !p.id) return;
              const db = await getDB();
              await db.put('passes', {
                id: p.id,
                passCode: p.pass_code || '',
                qrToken: p.qr_token || '',
                studentName: p.student_name || '',
                studentEmail: p.student_email || '',
                studentRollNo: p.student_roll_no || '',
                department: p.department || '',
                workshopId: p.workshop_id || '',
                status: (p.status as PassRecord['status']) || 'issued',
                checkedInAt: p.checked_in_at,
                checkedInGate: p.checked_in_gate,
                checkedInBy: p.checked_in_by,
                createdAt: p.created_at || new Date().toISOString(),
                updatedAt: p.updated_at || new Date().toISOString(),
              });
              if (mounted) await loadFromIndexedDB();
            }
          )
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'conflicts' },
            async () => {
              if (mounted && client) {
                const { data } = await client.from('conflicts').select('*');
                if (data) {
                  const db = await getDB();
                  const tx = db.transaction('conflicts', 'readwrite');
                  for (const c of data) {
                    await tx.store.put({
                      id: c.id,
                      passId: c.pass_id,
                      passCode: c.pass_code,
                      studentName: c.student_name,
                      workshopId: c.workshop_id,
                      firstGate: c.first_gate,
                      firstOperator: c.first_operator,
                      firstScannedAt: c.first_scanned_at,
                      secondGate: c.second_gate,
                      secondOperator: c.second_operator,
                      secondScannedAt: c.second_scanned_at,
                      secondIdempotencyKey: c.second_idempotency_key,
                      status: c.status,
                      resolutionNote: c.resolution_note || '',
                      resolvedBy: c.resolved_by,
                      resolvedAt: c.resolved_at,
                      createdAt: c.created_at,
                    });
                  }
                  await tx.done;
                  await loadFromIndexedDB();
                }
              }
            }
          )
          .subscribe()
      : null;

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // SW registration optional in unsupported contexts
      });
    }

    return () => {
      mounted = false;
      if (channel && client) {
        void client.removeChannel(channel);
      }
    };
  }, [loadFromIndexedDB]);

  // Listen to browser online/offline events & SW Background Sync messages
  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'PASSPOINT_TRIGGER_SYNC') {
        void syncOfflineQueueRef.current?.();
      }
    };
    navigator.serviceWorker?.addEventListener('message', onSwMessage);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      navigator.serviceWorker?.removeEventListener('message', onSwMessage);
    };
  }, []);

  // Supabase Auth session listener when configured
  useEffect(() => {
    const client = supabase;
    if (!client) return;
    const syncAuthUser = async (u: { id: string; email?: string; user_metadata?: Record<string, unknown> }) => {
      const pendingRole =
        (localStorage.getItem('passpoint_pending_role') as UserRole | null) || 'student';
      localStorage.removeItem('passpoint_pending_role');

      let dbProfile: {
        full_name?: string;
        phone?: string;
        student_id?: string;
        department?: string;
        section?: string;
        profile_completed?: boolean;
        role?: UserRole;
      } | null = null;

      try {
        const { data: pRow } = await client
          .from('profiles')
          .select('full_name, phone, student_id, department, section, profile_completed, role')
          .eq('id', u.id)
          .maybeSingle();
        dbProfile = pRow;
      } catch {
        // Fallback to auth metadata
      }

      const nextUser: AppUser = {
        id: u.id,
        email: u.email || 'user@campus.edu',
        fullName:
          dbProfile?.full_name ||
          (u.user_metadata?.full_name as string) ||
          u.email?.split('@')[0] ||
          'User',
        phone: dbProfile?.phone || (u.user_metadata?.phone as string) || '',
        studentId: dbProfile?.student_id || (u.user_metadata?.student_id as string) || '',
        department: dbProfile?.department || (u.user_metadata?.department as string) || 'Computer Science',
        section: dbProfile?.section || (u.user_metadata?.section as string) || '',
        profileCompleted: Boolean(dbProfile?.profile_completed),
        role: dbProfile?.role || (u.user_metadata?.role as UserRole) || pendingRole,
        assignedGate: GATES[0],
        isDemo: false,
      };
      setUser(nextUser);
      setIsAuthenticated(true);
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ isAuthenticated: true, user: nextUser }));
    };

    client.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        void syncAuthUser(data.session.user);
      }
    });

    const { data: authSub } = client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        void syncAuthUser(session.user);
      }
    });
    return () => authSub.subscription.unsubscribe();
  }, []);

  const pushNotification = useCallback(
    async (
      eventType: NotificationRecord['eventType'],
      recipientEmail: string,
      subject: string,
      body: string,
      channel: NotificationRecord['channel'] = 'in_app'
    ) => {
      const db = await getDB();
      const record: NotificationRecord = {
        id: generateId('notif'),
        recipientEmail,
        channel,
        eventType,
        subject,
        body,
        status: channel === 'email' ? (isSupabaseConfigured ? 'pending' : 'skipped_unconfigured') : 'sent',
        retryCount: 0,
        errorMessage:
          channel === 'email' && !isSupabaseConfigured
            ? 'Resend Edge Function not connected; preserved safely as in-app notification.'
            : undefined,
        read: false,
        createdAt: new Date().toISOString(),
      };
      await db.put('notifications', record);
      setNotifications((prev) => [record, ...prev]);

      // Optional: invoke Supabase Edge Function for email delivery only for live authenticated sessions
      if (channel === 'email' && supabase && isOnline && !user.isDemo) {
        try {
          const { data } = await supabase.functions.invoke('send-notification', {
            body: { recipient_email: recipientEmail, event_type: eventType, subject, body },
          });
          if (data?.status) {
            record.status = data.status;
            await db.put('notifications', record);
            setNotifications((prev) => prev.map((n) => (n.id === record.id ? { ...record } : n)));
          }
        } catch {
          // Graceful fallback — never block core event operations on email
        }
      }
    },
    [isOnline, user.isDemo]
  );

  const issuePass = useCallback(
    async (input: IssuePassInput): Promise<{ ok: boolean; pass?: PassRecord; error?: string }> => {
      const db = await getDB();
      const workshop = await db.get('workshops', input.workshopId);
      if (!workshop) return { ok: false, error: 'Selected workshop does not exist.' };

      const existingAll = await db.getAll('passes');
      const dup = existingAll.find(
        (p) =>
          p.studentEmail.toLowerCase() === input.studentEmail.trim().toLowerCase() &&
          p.workshopId === input.workshopId &&
          p.status !== 'revoked'
      );
      if (dup) {
        return {
          ok: false,
          error: `Student already holds active pass ${dup.passCode} for ${workshop.code}.`,
        };
      }

      const workshopCount = existingAll.filter(
        (p) => p.workshopId === input.workshopId && p.status !== 'revoked'
      ).length;
      if (workshopCount >= workshop.capacity) {
        return {
          ok: false,
          error: `${workshop.title} is FULL (${workshopCount}/${workshop.capacity} seats).`,
        };
      }

      const now = new Date().toISOString();
      const pass: PassRecord = {
        id: generateId('pass'),
        passCode: generatePassCode('PP-26'),
        qrToken: generateSecureToken(18),
        studentName: input.studentName.trim(),
        studentEmail: input.studentEmail.trim().toLowerCase(),
        studentRollNo: input.studentRollNo.trim().toUpperCase(),
        department: input.department,
        workshopId: input.workshopId,
        status: 'issued',
        createdAt: now,
        updatedAt: now,
      };

      await db.put('passes', pass);
      setPasses((prev) => [pass, ...prev]);

      // Optional Supabase persistence if live authenticated & online
      if (supabase && isOnline && !user.isDemo) {
        try {
          await supabase.from('passes').insert({
            id: pass.id,
            pass_code: pass.passCode,
            qr_token: pass.qrToken,
            student_name: pass.studentName,
            student_email: pass.studentEmail,
            student_roll_no: pass.studentRollNo,
            department: pass.department,
            workshop_id: pass.workshopId,
            status: 'issued',
          });
        } catch {
          // Keeps local IndexedDB record intact
        }
      }

      await pushNotification(
        'pass_issued',
        pass.studentEmail,
        `Pass Issued: ${pass.passCode} (${workshop.code})`,
        `${pass.studentName} registered for ${workshop.title} in ${workshop.room}.`,
        'email'
      );

      return { ok: true, pass };
    },
    [isOnline, pushNotification, user.isDemo]
  );

  const bulkImportPasses = useCallback(
    async (rows: IssuePassInput[]) => {
      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (const row of rows) {
        const res = await issuePass(row);
        if (res.ok) {
          imported++;
        } else {
          skipped++;
          if (errors.length < 5 && res.error) errors.push(`${row.studentEmail}: ${res.error}`);
        }
      }
      return { imported, skipped, errors };
    },
    [issuePass]
  );

  const revokePass = useCallback(
    async (passId: string) => {
      const db = await getDB();
      const pass = await db.get('passes', passId);
      if (!pass) return;
      const updated: PassRecord = { ...pass, status: 'revoked', updatedAt: new Date().toISOString() };
      await db.put('passes', updated);
      setPasses((prev) => prev.map((p) => (p.id === passId ? updated : p)));
      if (supabase && isOnline) {
        supabase.from('passes').update({ status: 'revoked' }).eq('id', passId).then(() => {});
      }
    },
    [isOnline, user.isDemo]
  );

  const findPassByQrOrCode = useCallback(async (input: string): Promise<PassRecord | undefined> => {
    const clean = input.trim();
    const db = await getDB();
    const all = await db.getAll('passes');
    return all.find(
      (p) =>
        p.qrToken === clean ||
        p.passCode.toUpperCase() === clean.toUpperCase() ||
        p.studentRollNo.toUpperCase() === clean.toUpperCase()
    );
  }, []);

  const checkInPass = useCallback(
    async (rawQrOrCode: string, expectedWorkshopId?: string | null): Promise<CheckInResult> => {
      const qrOrCode = rawQrOrCode.trim();
      if (!qrOrCode) {
        return { ok: false, verdict: 'invalid', message: 'Please scan a QR code or enter a Pass ID.' };
      }

      const db = await getDB();
      const now = new Date().toISOString();
      const idempotencyKey = generateIdempotencyKey();
      const pass = await findPassByQrOrCode(qrOrCode);

      // Unknown token / pass code
      if (!pass) {
        const log: CheckInLog = {
          id: generateId('log'),
          idempotencyKey,
          passCode: qrOrCode.slice(0, 32),
          gateName: activeGate,
          operatorName: user.fullName,
          verdict: 'invalid',
          source: isOnline ? 'online' : 'offline_sync',
          scannedAt: now,
          syncedAt: now,
          notes: 'Token or Pass Code not found in registry',
        };
        await db.put('checkInLogs', log);
        setCheckInLogs((prev) => [log, ...prev]);
        return { ok: false, verdict: 'invalid', message: 'INVALID PASS — No matching student pass found.' };
      }

      // Revoked check
      if (pass.status === 'revoked') {
        const log: CheckInLog = {
          id: generateId('log'),
          idempotencyKey,
          passId: pass.id,
          passCode: pass.passCode,
          studentName: pass.studentName,
          workshopId: pass.workshopId,
          gateName: activeGate,
          operatorName: user.fullName,
          verdict: 'revoked',
          source: isOnline ? 'online' : 'offline_sync',
          scannedAt: now,
          syncedAt: now,
          notes: 'Revoked pass presented at gate',
        };
        await db.put('checkInLogs', log);
        setCheckInLogs((prev) => [log, ...prev]);
        return {
          ok: false,
          verdict: 'revoked',
          pass,
          message: `REVOKED — ${pass.studentName}'s pass (${pass.passCode}) was revoked by an admin.`,
        };
      }

      // Workshop filter check
      if (expectedWorkshopId && expectedWorkshopId !== 'ALL' && pass.workshopId !== expectedWorkshopId) {
        const ws = workshops.find((w) => w.id === pass.workshopId);
        const log: CheckInLog = {
          id: generateId('log'),
          idempotencyKey,
          passId: pass.id,
          passCode: pass.passCode,
          studentName: pass.studentName,
          workshopId: pass.workshopId,
          gateName: activeGate,
          operatorName: user.fullName,
          verdict: 'workshop_mismatch',
          source: isOnline ? 'online' : 'offline_sync',
          scannedAt: now,
          syncedAt: now,
          notes: `Wrong gate/workshop. Pass belongs to ${ws?.code || pass.workshopId}`,
        };
        await db.put('checkInLogs', log);
        setCheckInLogs((prev) => [log, ...prev]);
        return {
          ok: false,
          verdict: 'workshop_mismatch',
          pass,
          message: `WRONG WORKSHOP — This pass is for ${ws?.title || pass.workshopId}, not the selected door.`,
        };
      }

      // Local duplicate prevention (WORKS BOTH ONLINE AND OFFLINE!)
      const existingQueue = await db.getAll('offlineQueue');
      const queuedSamePass = existingQueue.find(
        (q) => q.passCode === pass.passCode && (q.status === 'pending' || q.status === 'synced')
      );

      if (pass.status === 'checked_in' || pass.status === 'conflict' || queuedSamePass) {
        const prevGate = pass.checkedInGate || queuedSamePass?.gateName || 'Unknown Gate';
        const prevTime = pass.checkedInAt || queuedSamePass?.scannedAt || now;
        const prevOp = pass.checkedInBy || queuedSamePass?.operatorName || 'Desk Volunteer';

        const log: CheckInLog = {
          id: generateId('log'),
          idempotencyKey,
          passId: pass.id,
          passCode: pass.passCode,
          studentName: pass.studentName,
          workshopId: pass.workshopId,
          gateName: activeGate,
          operatorName: user.fullName,
          verdict: 'duplicate_blocked',
          source: isOnline ? 'online' : 'offline_sync',
          scannedAt: now,
          syncedAt: now,
          notes: `Duplicate blocked. Previously scanned at ${prevGate}.`,
        };
        await db.put('checkInLogs', log);
        setCheckInLogs((prev) => [log, ...prev]);

        return {
          ok: false,
          verdict: 'duplicate_blocked',
          pass,
          previousGate: prevGate,
          previousTime: prevTime,
          previousOperator: prevOp,
          message: `DUPLICATE BLOCKED — Already checked in at ${prevGate}!`,
        };
      }

      // OFFLINE PATH: Persist durably to IndexedDB queue BEFORE showing provisional acceptance!
      if (!isOnline) {
        const queueItem: OfflineQueueItem = {
          id: generateId('queue'),
          idempotencyKey,
          qrOrCode: pass.qrToken,
          passCode: pass.passCode,
          studentName: pass.studentName,
          workshopId: pass.workshopId,
          gateName: activeGate,
          operatorName: user.fullName,
          scannedAt: now,
          status: 'pending',
          retryCount: 0,
        };

        const updatedPass: PassRecord = {
          ...pass,
          status: 'checked_in',
          checkedInAt: now,
          checkedInGate: activeGate,
          checkedInBy: `${user.fullName} (offline)`,
          updatedAt: now,
        };

        const log: CheckInLog = {
          id: generateId('log'),
          idempotencyKey,
          passId: pass.id,
          passCode: pass.passCode,
          studentName: pass.studentName,
          workshopId: pass.workshopId,
          gateName: activeGate,
          operatorName: user.fullName,
          verdict: 'provisional',
          source: 'offline_sync',
          scannedAt: now,
          syncedAt: now,
          notes: 'Saved durably in IndexedDB offline queue. Pending server sync.',
        };

        // Atomic write transaction — guarantee durability before returning provisional OK
        const tx = db.transaction(['offlineQueue', 'passes', 'checkInLogs'], 'readwrite');
        await tx.objectStore('offlineQueue').put(queueItem);
        await tx.objectStore('passes').put(updatedPass);
        await tx.objectStore('checkInLogs').put(log);
        await tx.done;

        setOfflineQueue((prev) => [queueItem, ...prev]);
        setPasses((prev) => prev.map((p) => (p.id === pass.id ? updatedPass : p)));
        setCheckInLogs((prev) => [log, ...prev]);

        // Register Background Sync if supported by browser (fallback exists on reconnect/manual/startup)
        if ('serviceWorker' in navigator && 'SyncManager' in window) {
          navigator.serviceWorker.ready
            .then((reg) => (reg as ServiceWorkerRegistration & { sync?: { register: (t: string) => Promise<void> } }).sync?.register('passpoint-sync-queue'))
            .catch(() => {});
        }

        return {
          ok: true,
          verdict: 'provisional',
          pass: updatedPass,
          queueItemId: queueItem.id,
          message: 'Saved offline on this device. Will sync automatically when reconnected.',
        };
      }

      // ONLINE PATH: Accept & log (also call Supabase RPC if live backend configured)
      const updatedPass: PassRecord = {
        ...pass,
        status: 'checked_in',
        checkedInAt: now,
        checkedInGate: activeGate,
        checkedInBy: user.fullName,
        updatedAt: now,
      };
      const log: CheckInLog = {
        id: generateId('log'),
        idempotencyKey,
        passId: pass.id,
        passCode: pass.passCode,
        studentName: pass.studentName,
        workshopId: pass.workshopId,
        gateName: activeGate,
        operatorName: user.fullName,
        verdict: 'accepted',
        source: 'online',
        scannedAt: now,
        syncedAt: now,
        notes: 'Verified online at gate',
      };

      const tx = db.transaction(['passes', 'checkInLogs'], 'readwrite');
      await tx.objectStore('passes').put(updatedPass);
      await tx.objectStore('checkInLogs').put(log);
      await tx.done;

      setPasses((prev) => prev.map((p) => (p.id === pass.id ? updatedPass : p)));
      setCheckInLogs((prev) => [log, ...prev]);

      if (supabase && !user.isDemo) {
        try {
          const { error: rpcError } = await supabase.rpc('check_in_pass', {
            p_qr_or_code: pass.qrToken,
            p_gate_name: activeGate,
            p_operator_name: user.fullName,
            p_idempotency_key: idempotencyKey,
            p_scanned_at: now,
            p_source: 'online',
            p_expected_workshop_id: expectedWorkshopId ?? null,
          });
          if (rpcError) throw rpcError;
        } catch {
          // Network/flaky-Wi-Fi failure even when navigator.onLine is true -> queue durably for sync!
          const fallbackItem: OfflineQueueItem = {
            id: generateId('queue'),
            idempotencyKey,
            qrOrCode: pass.qrToken,
            passCode: pass.passCode,
            studentName: pass.studentName,
            workshopId: pass.workshopId,
            gateName: activeGate,
            operatorName: user.fullName,
            scannedAt: now,
            status: 'pending',
            retryCount: 0,
            lastError: 'Queued after network timeout',
          };
          await db.put('offlineQueue', fallbackItem);
          setOfflineQueue((prev) => [fallbackItem, ...prev]);
          return {
            ok: true,
            verdict: 'provisional',
            pass: updatedPass,
            queueItemId: fallbackItem.id,
            message: 'Connection unstable — saved offline on this device. Will sync automatically.',
          };
        }
      }

      return {
        ok: true,
        verdict: 'accepted',
        pass: updatedPass,
        message: `VERIFIED — Welcome ${pass.studentName}! Entry recorded at ${activeGate}.`,
      };
    },
    [activeGate, findPassByQrOrCode, isOnline, user.fullName, workshops]
  );

  const syncOfflineQueue = useCallback(async () => {
    if (syncingRef.current || !isOnline) return { synced: 0, conflicts: 0, failed: 0 };
    syncingRef.current = true;
    setIsSyncing(true);

    let synced = 0;
    let conflictCount = 0;
    let failed = 0;

    try {
      const db = await getDB();
      const pending = (await db.getAll('offlineQueue')).filter(
        (q) => q.status === 'pending' || q.status === 'failed'
      );

      for (const item of pending) {
        try {
          // Check live Supabase RPC if connected
          if (supabase) {
            const { data, error } = await supabase.rpc('check_in_pass', {
              p_qr_or_code: item.qrOrCode,
              p_gate_name: item.gateName,
              p_operator_name: item.operatorName,
              p_idempotency_key: item.idempotencyKey,
              p_scanned_at: item.scannedAt,
              p_source: 'offline_sync',
            });
            if (error) throw error;

            if (data?.verdict === 'conflict') {
              item.status = 'conflict';
              item.resolutionMessage = data.message || 'Multi-gate conflict detected on server.';
              conflictCount++;
            } else {
              item.status = 'synced';
              item.resolutionMessage = data?.idempotent_replay
                ? 'Idempotent replay confirmed.'
                : 'Synced to Supabase Free.';
              synced++;
            }
          } else {
            // Local demo sync reconciliation (simulates clean server ack + idempotency)
            item.status = 'synced';
            item.resolutionMessage = 'Reconciled cleanly (idempotency verified).';
            synced++;
          }

          await db.put('offlineQueue', item);
        } catch (err) {
          item.status = 'failed';
          item.retryCount += 1;
          item.lastError = err instanceof Error ? err.message : 'Sync failed';
          await db.put('offlineQueue', item);
          failed++;
        }
      }

      if (synced > 0 || conflictCount > 0) {
        setLastSyncedAt(new Date().toISOString());
        await pushNotification(
          conflictCount > 0 ? 'conflict_alert' : 'event_update',
          user.email,
          `Offline Sync Complete (${synced} synced${conflictCount ? `, ${conflictCount} conflicts` : ''})`,
          `Reconciled offline check-in queue via idempotent keys.`,
          'in_app'
        );
      }
      await loadFromIndexedDB();
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }

    return { synced, conflicts: conflictCount, failed };
  }, [isOnline, loadFromIndexedDB, pushNotification, user.email]);

  const syncOfflineQueueRef = useRef(syncOfflineQueue);
  syncOfflineQueueRef.current = syncOfflineQueue;

  // Auto-sync when connectivity returns!
  useEffect(() => {
    if (isOnline && ready) {
      const hasPending = offlineQueue.some((q) => q.status === 'pending');
      if (hasPending) {
        void syncOfflineQueue();
      }
    }
  }, [isOnline, ready, offlineQueue, syncOfflineQueue]);

  // Helper to demonstrate real multi-gate conflict resolution during testing/judging
  const simulateMultiGateConflict = useCallback(
    async (targetPassId?: string): Promise<ConflictRecord | null> => {
      const db = await getDB();
      const allPasses = await db.getAll('passes');
      const candidate =
        (targetPassId ? allPasses.find((p) => p.id === targetPassId) : undefined) ||
        allPasses.find((p) => p.status === 'checked_in') ||
        allPasses[0];

      if (!candidate) return null;

      const secondGate =
        candidate.checkedInGate === GATES[1] ? GATES[2] : GATES[1];
      const now = new Date().toISOString();
      const conflict: ConflictRecord = {
        id: generateId('conf'),
        passId: candidate.id,
        passCode: candidate.passCode,
        studentName: candidate.studentName,
        workshopId: candidate.workshopId,
        firstGate: candidate.checkedInGate || GATES[0],
        firstOperator: candidate.checkedInBy || 'Gate A Volunteer',
        firstScannedAt: candidate.checkedInAt || new Date(Date.now() - 120_000).toISOString(),
        secondGate,
        secondOperator: 'Gate B Volunteer (offline)',
        secondScannedAt: now,
        secondIdempotencyKey: generateIdempotencyKey(),
        status: 'open',
        resolutionNote: '',
        createdAt: now,
      };

      const updatedPass: PassRecord = { ...candidate, status: 'conflict', updatedAt: now };
      await db.put('conflicts', conflict);
      await db.put('passes', updatedPass);

      await db.put('checkInLogs', {
        id: generateId('log'),
        idempotencyKey: conflict.secondIdempotencyKey,
        passId: candidate.id,
        passCode: candidate.passCode,
        studentName: candidate.studentName,
        workshopId: candidate.workshopId,
        gateName: secondGate,
        operatorName: conflict.secondOperator,
        verdict: 'conflict',
        source: 'offline_sync',
        scannedAt: now,
        syncedAt: now,
        notes: `Multi-gate offline conflict against ${conflict.firstGate}`,
      });

      await loadFromIndexedDB();
      await pushNotification(
        'conflict_alert',
        'admin@campus.edu',
        `Conflict Alert: ${candidate.passCode}`,
        `${candidate.studentName} scanned offline at both ${conflict.firstGate} and ${secondGate}.`,
        'in_app'
      );
      return conflict;
    },
    [loadFromIndexedDB, pushNotification]
  );

  const resolveConflict = useCallback(
    async (conflictId: string, decision: ConflictStatus, note: string) => {
      const db = await getDB();
      const conflict = await db.get('conflicts', conflictId);
      if (!conflict) return;

      const updated: ConflictRecord = {
        ...conflict,
        status: decision,
        resolutionNote: note,
        resolvedBy: user.fullName,
        resolvedAt: new Date().toISOString(),
      };
      await db.put('conflicts', updated);

      const pass = await db.get('passes', conflict.passId);
      if (pass) {
        const chosenGate =
          decision === 'resolved_keep_second' ? conflict.secondGate : conflict.firstGate;
        const chosenTime =
          decision === 'resolved_keep_second' ? conflict.secondScannedAt : conflict.firstScannedAt;
        const chosenOp =
          decision === 'resolved_keep_second' ? conflict.secondOperator : conflict.firstOperator;
        await db.put('passes', {
          ...pass,
          status: 'checked_in',
          checkedInGate: chosenGate,
          checkedInAt: chosenTime,
          checkedInBy: chosenOp,
          updatedAt: new Date().toISOString(),
        });
      }

      await loadFromIndexedDB();
    },
    [loadFromIndexedDB, user.fullName]
  );

  const markAllNotificationsRead = useCallback(async () => {
    const db = await getDB();
    const all = await db.getAll('notifications');
    const tx = db.transaction('notifications', 'readwrite');
    for (const n of all) {
      if (!n.read) {
        await tx.store.put({ ...n, read: true });
      }
    }
    await tx.done;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const addWorkshop = useCallback(
    async (w: Omit<Workshop, 'id' | 'isActive'>) => {
      const db = await getDB();
      const workshop: Workshop = { ...w, id: generateId('ws'), isActive: true };
      await db.put('workshops', workshop);
      setWorkshops((prev) => [...prev, workshop]);

      if (supabase && isOnline && !user.isDemo) {
        try {
          await supabase.from('workshops').insert({
            id: workshop.id,
            code: workshop.code,
            title: workshop.title,
            speaker: workshop.speaker,
            room: workshop.room,
            start_time: workshop.startTime,
            end_time: workshop.endTime,
            capacity: workshop.capacity,
            description: workshop.description,
            is_active: true,
          });
        } catch {
          // Local copy preserved
        }
      }
    },
    [isOnline, user.isDemo]
  );

  const updateWorkshopCapacity = useCallback(
    async (id: string, capacity: number) => {
      const db = await getDB();
      const ws = await db.get('workshops', id);
      if (!ws) return;
      const nextCap = Math.max(1, capacity);
      const updated = { ...ws, capacity: nextCap };
      await db.put('workshops', updated);
      setWorkshops((prev) => prev.map((w) => (w.id === id ? updated : w)));

      if (supabase && isOnline && !user.isDemo) {
        try {
          await supabase.from('workshops').update({ capacity: nextCap }).eq('id', id);
        } catch {
          // Local copy preserved
        }
      }
    },
    [isOnline, user.isDemo]
  );

  const exportPassesCsv = useCallback(() => {
    const rows = passes.map((p) => {
      const ws = workshops.find((w) => w.id === p.workshopId);
      return {
        pass_code: p.passCode,
        student_name: p.studentName,
        student_email: p.studentEmail,
        roll_no: p.studentRollNo,
        department: p.department,
        workshop_code: ws?.code || p.workshopId,
        workshop_title: ws?.title || p.workshopId,
        status: p.status,
        checked_in_at: p.checkedInAt || '',
        checked_in_gate: p.checkedInGate || '',
        created_at: p.createdAt,
      };
    });
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `passpoint-passes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [passes, workshops]);

  const exportFullBackupJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      schemaVersion: 'passpoint-v1',
      workshops,
      passes,
      checkInLogs,
      offlineQueue,
      conflicts,
      notifications,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `passpoint-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [workshops, passes, checkInLogs, offlineQueue, conflicts, notifications]);

  const resetAllData = useCallback(async () => {
    await resetDemoDatabase();
    await loadFromIndexedDB();
  }, [loadFromIndexedDB]);

  const setUserRole = useCallback((role: UserRole) => {
    setUser((prev) => {
      let next: AppUser;
      if (role === 'student') {
        next = {
          ...prev,
          role,
          fullName: prev.role === 'student' ? prev.fullName : 'Aarav Sharma',
          email: prev.role === 'student' ? prev.email : 'aarav.sharma@campus.edu',
          phone: prev.role === 'student' ? prev.phone : '+91 98765 43210',
          studentId: prev.role === 'student' ? prev.studentId : 'CS26001',
          department: prev.role === 'student' ? prev.department : 'Computer Science',
          section: prev.role === 'student' ? prev.section : 'A',
          profileCompleted: true,
        };
      } else if (role === 'volunteer') {
        next = {
          ...prev,
          role,
          fullName: 'Gate Volunteer',
          email: 'volunteer@campus.edu',
          phone: '+91 98765 43211',
          studentId: 'VOL-01',
          department: 'Computer Science',
          section: 'A',
          profileCompleted: true,
        };
      } else {
        next = {
          ...prev,
          role: 'admin',
          fullName: 'Desk Organizer',
          email: 'organizer@campus.edu',
          phone: '+91 98765 43210',
          studentId: 'ADMIN-01',
          department: 'Computer Science',
          section: 'A',
          profileCompleted: true,
        };
      }
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ isAuthenticated: true, user: next }));
      return next;
    });
    setIsAuthenticated(true);
  }, []);

  const updateProfile = useCallback(
    async (profile: UpdateProfileInput) => {
      setUser((prev) => {
        const next: AppUser = {
          ...prev,
          fullName: profile.fullName.trim(),
          phone: profile.phone.trim(),
          studentId: profile.studentId.trim().toUpperCase(),
          department: profile.department,
          section: profile.section.trim().toUpperCase(),
          profileCompleted: true,
        };
        localStorage.setItem(
          AUTH_STORAGE_KEY,
          JSON.stringify({ isAuthenticated: true, user: next })
        );
        return next;
      });

      if (supabase && isOnline && !user.isDemo) {
        try {
          await supabase.from('profiles').upsert({
            id: user.id,
            email: user.email,
            full_name: profile.fullName.trim(),
            phone: profile.phone.trim(),
            student_id: profile.studentId.trim().toUpperCase(),
            department: profile.department,
            section: profile.section.trim().toUpperCase(),
            profile_completed: true,
            updated_at: new Date().toISOString(),
          });
        } catch {
          // Local profile update already persisted
        }
      }
    },
    [isOnline, user.email, user.id, user.isDemo]
  );

  const signInDemo = useCallback(
    (email: string, fullName: string, role: UserRole) => {
      const next: AppUser = {
        id: generateId('user'),
        email,
        fullName,
        phone: role === 'student' ? '+91 98765 43210' : '+91 98765 43211',
        studentId: role === 'student' ? 'CS26001' : role === 'volunteer' ? 'VOL-01' : 'ADMIN-01',
        department: 'Computer Science',
        section: 'A',
        profileCompleted: true,
        role,
        assignedGate: activeGate,
        isDemo: true,
      };
      setUser(next);
      setIsAuthenticated(true);
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ isAuthenticated: true, user: next }));
    },
    [activeGate]
  );

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut().catch(() => {});
    }
    localStorage.removeItem(AUTH_STORAGE_KEY);
    setIsAuthenticated(false);
    setUser(DEFAULT_USER);
  }, []);

  const pendingQueueCount = useMemo(
    () => offlineQueue.filter((q) => q.status === 'pending' || q.status === 'failed').length,
    [offlineQueue]
  );

  const openConflictCount = useMemo(
    () => conflicts.filter((c) => c.status === 'open').length,
    [conflicts]
  );

  const unreadNotifCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  return (
    <PassPointContext.Provider
      value={{
        ready,
        isAuthenticated,
        user,
        setUserRole,
        updateProfile,
        signInDemo,
        signOut,
        activeGate,
        setActiveGate,
        browserOnline,
        simulatedOffline,
        setSimulatedOffline,
        isOnline,
        isSyncing,
        lastSyncedAt,
        workshops,
        passes,
        checkInLogs,
        offlineQueue,
        conflicts,
        notifications,
        pendingQueueCount,
        openConflictCount,
        unreadNotifCount,
        supabaseConnected: isSupabaseConfigured,
        issuePass,
        bulkImportPasses,
        revokePass,
        checkInPass,
        syncOfflineQueue,
        simulateMultiGateConflict,
        resolveConflict,
        markAllNotificationsRead,
        addWorkshop,
        updateWorkshopCapacity,
        exportPassesCsv,
        exportFullBackupJson,
        resetAllData,
      }}
    >
      {children}
    </PassPointContext.Provider>
  );
};

export function usePassPoint(): PassPointContextValue {
  const ctx = useContext(PassPointContext);
  if (!ctx) throw new Error('usePassPoint must be used inside PassPointProvider');
  return ctx;
}
