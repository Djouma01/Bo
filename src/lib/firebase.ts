import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { FavoritesState, NotificationPrefs } from './football';
import { parseFirebaseAuthError } from './authErrors';
import {
  DEFAULT_WEB_AD_SLOTS,
  buildSponsorDocId,
  isAdminEmail,
  validateSponsorDraft,
  validateWebAdSlotDraft,
  type SponsorAd,
  type SponsorDraftInput,
  type WebAdSlotConfig,
  type WebAdSlotId,
} from './ads';

export const app = initializeApp(firebaseConfig);
export const db = (() => {
  try {
    return initializeFirestore(
      app,
      { experimentalAutoDetectLongPolling: true },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
})();
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
      const isOfflineMsg = msg.includes('the client is offline') || msg.includes('offline');
      if (isOfflineMsg && attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        continue;
      }
      if (isOfflineMsg) {
        console.warn('Connexion Firestore indisponible (client hors ligne ou réseau restreint) ; repli local actif.');
      }
      return false;
    }
  }
  return false;
}

export function subscribeToAuth(cb: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserProfile(cred.user);
    return cred.user;
  } catch (error) {
    const parsed = parseFirebaseAuthError(error);
    if (parsed.isCancelled) {
      return null;
    }
    throw new Error(parsed.userMessage);
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    const displayName = (user.displayName || user.email || 'Supporter').slice(0, 100);
    const email = (user.email || '').slice(0, 160);
    if (!email) return;

    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName,
        email,
        ...(user.photoURL ? { photoUrl: user.photoURL.slice(0, 500) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(
        ref,
        {
          uid: user.uid,
          displayName,
          email,
          ...(user.photoURL ? { photoUrl: user.photoURL.slice(0, 500) } : {}),
          createdAt: snap.data().createdAt || serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncUserPreferencesToFirestore(
  user: User,
  favorites: FavoritesState,
  notifPrefs: NotificationPrefs,
  fcmToken?: string
): Promise<void> {
  if (!user.emailVerified) return;
  await ensureUserProfile(user);
  const path = `users/${user.uid}/preferences/settings`;
  const ref = doc(db, 'users', user.uid, 'preferences', 'settings');
  try {
    const clubIds = favorites.clubs
      .map((c) => String(c.id).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128))
      .filter(Boolean)
      .slice(0, 50);
    const compIds = favorites.competitions
      .map((id) => String(id).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128))
      .filter(Boolean)
      .slice(0, 50);

    await setDoc(
      ref,
      {
        userId: user.uid,
        favoriteClubIds: clubIds,
        favoriteCompetitionIds: compIds,
        notificationsEnabled: Boolean(notifPrefs.enabled),
        kickoffAlerts: Boolean(notifPrefs.kickoff),
        goalAlerts: Boolean(notifPrefs.goals),
        cardAlerts: Boolean(notifPrefs.redCards),
        halftimeFulltimeAlerts: Boolean(notifPrefs.halftimeFulltime),
        ...(fcmToken ? { fcmToken: fcmToken.slice(0, 512) } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserPreferencesFromFirestore(user: User): Promise<{
  favoriteClubIds: string[];
  favoriteCompetitionIds: string[];
  notifPrefs?: Partial<NotificationPrefs>;
} | null> {
  const path = `users/${user.uid}/preferences/settings`;
  try {
    const snap = await getDoc(doc(db, 'users', user.uid, 'preferences', 'settings'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      favoriteClubIds: Array.isArray(d.favoriteClubIds) ? d.favoriteClubIds : [],
      favoriteCompetitionIds: Array.isArray(d.favoriteCompetitionIds) ? d.favoriteCompetitionIds : [],
      notifPrefs: {
        enabled: typeof d.notificationsEnabled === 'boolean' ? d.notificationsEnabled : true,
        kickoff: typeof d.kickoffAlerts === 'boolean' ? d.kickoffAlerts : true,
        goals: typeof d.goalAlerts === 'boolean' ? d.goalAlerts : true,
        redCards: typeof d.cardAlerts === 'boolean' ? d.cardAlerts : true,
        halftimeFulltime: typeof d.halftimeFulltimeAlerts === 'boolean' ? d.halftimeFulltimeAlerts : true,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface FirestoreLiveCacheMeta {
  provider: string;
  lastRealUpdateIso: string;
  matchCount?: number;
  liveCount?: number;
}

export function subscribeToLiveCacheMeta(
  onUpdate: (meta: FirestoreLiveCacheMeta | null) => void
): Unsubscribe {
  const path = 'live_cache/scoreboard';
  return onSnapshot(
    doc(db, 'live_cache', 'scoreboard'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      const d = snap.data();
      onUpdate({
        provider: String(d.provider || 'Firebase Firestore'),
        lastRealUpdateIso: String(d.lastRealUpdateIso || ''),
        matchCount: typeof d.matchCount === 'number' ? d.matchCount : undefined,
        liveCount: typeof d.liveCount === 'number' ? d.liveCount : undefined,
      });
    },
    (error) => {
      // Do not crash app on network/transient error; log structured Firestore error info
      console.warn('Firestore live_cache listener warning:', error?.message || error);
      if (String(error?.message || '').toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.GET, path);
      }
    }
  );
}

export async function requestFcmWebToken(): Promise<{ token: string | null; reason?: string }> {
  try {
    const { getMessaging, getToken, isSupported } = await import('firebase/messaging');
    const supported = await isSupported();
    if (!supported) {
      return { token: null, reason: 'Navigateur non compatible avec Web Push FCM.' };
    }
    if (typeof Notification !== 'undefined' && Notification.permission !== 'granted') {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        return { token: null, reason: 'Permission de notification refusée.' };
      }
    }
    const messaging = getMessaging(app);
    const vapidKey = (import.meta as any)?.env?.VITE_FIREBASE_VAPID_KEY || undefined;
    const swReg =
      typeof navigator !== 'undefined' && 'serviceWorker' in navigator
        ? await navigator.serviceWorker.register('/firebase-messaging-sw.js').catch(() => undefined)
        : undefined;
    const token = await getToken(messaging, {
      ...(vapidKey ? { vapidKey } : {}),
      ...(swReg ? { serviceWorkerRegistration: swReg } : {}),
    }).catch(() => '');
    return token
      ? { token }
      : { token: null, reason: 'Jeton FCM web non généré (clé VAPID optionnelle sur Firebase Console).' };
  } catch {
    return { token: null, reason: 'Service FCM indisponible dans cet environnement.' };
  }
}

function mapTimestampToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (val && typeof (val as any).toDate === 'function') {
    return (val as any).toDate().toISOString();
  }
  return typeof val === 'string' ? val : '';
}

function mapSponsorDoc(id: string, d: Record<string, any>): SponsorAd {
  return {
    id: String(d.id || id),
    name: String(d.name || ''),
    tagline: String(d.tagline || ''),
    description: String(d.description || ''),
    targetUrl: String(d.targetUrl || ''),
    logoUrl: String(d.logoUrl || ''),
    badgeLabel: String(d.badgeLabel || 'Sponsor officiel'),
    placement:
      d.placement === 'home_banner' || d.placement === 'news_inline'
        ? d.placement
        : 'partners_section',
    active: Boolean(d.active),
    priority: typeof d.priority === 'number' ? d.priority : 10,
    createdAt: mapTimestampToIso(d.createdAt),
    updatedAt: mapTimestampToIso(d.updatedAt),
  };
}

export function subscribeToActiveSponsors(
  onUpdate: (sponsors: SponsorAd[]) => void
): Unsubscribe {
  const path = 'sponsors';
  const q = query(collection(db, 'sponsors'), where('active', '==', true), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((docSnap) => mapSponsorDoc(docSnap.id, docSnap.data()));
      onUpdate(items);
    },
    (error) => {
      console.warn('Firestore active sponsors listener warning:', error?.message || error);
      if (String(error?.message || '').toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export function subscribeToAllSponsorsAdmin(
  user: User,
  onUpdate: (sponsors: SponsorAd[]) => void
): Unsubscribe {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    return () => undefined;
  }
  const path = 'sponsors';
  const q = query(collection(db, 'sponsors'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((docSnap) => mapSponsorDoc(docSnap.id, docSnap.data()))
        .sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name, 'fr'));
      onUpdate(items);
    },
    (error) => {
      console.warn('Firestore admin sponsors listener warning:', error?.message || error);
      if (String(error?.message || '').toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.LIST, path);
      }
    }
  );
}

export async function saveSponsorAd(
  user: User,
  draft: SponsorDraftInput,
  existing?: SponsorAd
): Promise<void> {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    throw new Error('Action réservée à l’administrateur vérifié.');
  }
  const validation = validateSponsorDraft(draft);
  if (!validation.valid || !validation.normalized) {
    throw new Error(validation.error || 'Données du sponsor invalides.');
  }
  const data = validation.normalized;
  const sponsorId = existing?.id || buildSponsorDocId(data.name);
  const path = `sponsors/${sponsorId}`;
  const ref = doc(db, 'sponsors', sponsorId);

  try {
    if (existing) {
      await updateDoc(ref, {
        ...data,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: sponsorId,
        ...data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existing ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function toggleSponsorAdActive(
  user: User,
  sponsorId: string,
  nextActive: boolean
): Promise<void> {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    throw new Error('Action réservée à l’administrateur vérifié.');
  }
  const path = `sponsors/${sponsorId}`;
  try {
    await updateDoc(doc(db, 'sponsors', sponsorId), {
      active: Boolean(nextActive),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeSponsorAd(user: User, sponsorId: string): Promise<void> {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    throw new Error('Action réservée à l’administrateur vérifié.');
  }
  const path = `sponsors/${sponsorId}`;
  try {
    await deleteDoc(doc(db, 'sponsors', sponsorId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToWebAdSlots(
  onUpdate: (slots: Record<WebAdSlotId, WebAdSlotConfig>) => void,
  isAdmin = false
): Unsubscribe {
  let activeUnsub: Unsubscribe | null = null;
  let disposed = false;

  const attach = (useAdminQuery: boolean) => {
    const q = useAdminQuery
      ? query(collection(db, 'ad_slots'), limit(10))
      : query(collection(db, 'ad_slots'), where('isPublic', '==', true), limit(10));

    activeUnsub = onSnapshot(
      q,
      (snap) => {
        const next: Record<WebAdSlotId, WebAdSlotConfig> = {
          home_banner: { ...DEFAULT_WEB_AD_SLOTS.home_banner },
          news_inline: { ...DEFAULT_WEB_AD_SLOTS.news_inline },
        };
        for (const docSnap of snap.docs) {
          const d = docSnap.data();
          const id =
            docSnap.id === 'news_inline'
              ? 'news_inline'
              : docSnap.id === 'home_banner'
              ? 'home_banner'
              : null;
          if (!id) continue;
          next[id] = {
            id,
            label: DEFAULT_WEB_AD_SLOTS[id].label,
            network: 'adsterra',
            publisherValidated: Boolean(d.publisherValidated),
            enabled: Boolean(d.enabled),
            zoneKey: String(d.zoneKey || ''),
            scriptUrl: String(d.scriptUrl || ''),
            formatLabel: DEFAULT_WEB_AD_SLOTS[id].formatLabel,
            updatedAt: mapTimestampToIso(d.updatedAt),
          };
        }
        onUpdate(next);
      },
      (error) => {
        console.warn('Firestore ad_slots listener warning:', error?.message || error);
        if (
          useAdminQuery &&
          !disposed &&
          String(error?.message || '').toLowerCase().includes('permission')
        ) {
          activeUnsub?.();
          attach(false);
        }
      }
    );
  };

  attach(isAdmin);

  return () => {
    disposed = true;
    activeUnsub?.();
  };
}

export async function saveWebAdSlotConfig(
  user: User,
  input: {
    id: WebAdSlotId;
    publisherValidated: boolean;
    enabled: boolean;
    zoneKey: string;
    scriptUrl: string;
  },
  otherSlot?: Pick<WebAdSlotConfig, 'id' | 'zoneKey' | 'scriptUrl'> | null
): Promise<void> {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    throw new Error('Action réservée à l’administrateur vérifié.');
  }
  const validation = validateWebAdSlotDraft(input, otherSlot);
  if (!validation.valid || !validation.normalized) {
    throw new Error(validation.error || 'Configuration Adsterra invalide.');
  }
  const defaults = DEFAULT_WEB_AD_SLOTS[input.id];
  const path = `ad_slots/${input.id}`;
  try {
    await setDoc(doc(db, 'ad_slots', input.id), {
      id: input.id,
      label: defaults.label,
      network: 'adsterra',
      publisherValidated: validation.normalized.publisherValidated,
      enabled: validation.normalized.enabled,
      zoneKey: validation.normalized.zoneKey,
      scriptUrl: validation.normalized.scriptUrl,
      formatLabel: defaults.formatLabel,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

