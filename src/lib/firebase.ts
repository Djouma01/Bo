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
  increment,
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
import {
  DEFAULT_COMMERCIAL_OFFERS,
  buildRequestDocId,
  validateCommercialOfferDraft,
  validateGooglePartnershipAuth,
  validatePartnerContractDraft,
  validatePartnershipRequestDraft,
  type CommercialOffer,
  type CommercialOfferId,
  type PartnerClickStats,
  type PartnerContract,
  type PartnershipRequest,
  type PartnershipRequestDraftInput,
  type PartnershipRequestStatus,
  type PaymentStatus,
} from './partners';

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
    badgeLabel: String(d.badgeLabel || 'Partenaire officiel'),
    placement:
      d.placement === 'home_banner' || d.placement === 'news_inline'
        ? d.placement
        : 'partners_section',
    category: String(d.category || ''),
    promoOffer: String(d.promoOffer || ''),
    whatsapp: String(d.whatsapp || ''),
    offerTier:
      d.offerTier === 'bronze' || d.offerTier === 'silver' || d.offerTier === 'gold'
        ? d.offerTier
        : 'custom',
    startDate: String(d.startDate || ''),
    endDate: String(d.endDate || ''),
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
): Promise<string> {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    throw new Error('Action réservée à l’administrateur vérifié.');
  }
  const validation = validateSponsorDraft(draft);
  if (!validation.valid || !validation.normalized) {
    throw new Error(validation.error || 'Données du partenaire invalides.');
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
    return sponsorId;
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
    await deleteDoc(doc(db, 'partner_contracts', sponsorId)).catch(() => undefined);
    await deleteDoc(doc(db, 'partner_click_stats', sponsorId)).catch(() => undefined);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToCommercialOffers(
  onUpdate: (offers: Record<CommercialOfferId, CommercialOffer>) => void
): Unsubscribe {
  const q = query(collection(db, 'partnership_offers'), where('isPublic', '==', true), limit(10));
  return onSnapshot(
    q,
    (snap) => {
      const next: Record<CommercialOfferId, CommercialOffer> = {
        bronze: { ...DEFAULT_COMMERCIAL_OFFERS.bronze },
        silver: { ...DEFAULT_COMMERCIAL_OFFERS.silver },
        gold: { ...DEFAULT_COMMERCIAL_OFFERS.gold },
      };
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        const id =
          docSnap.id === 'bronze' || docSnap.id === 'silver' || docSnap.id === 'gold'
            ? docSnap.id
            : null;
        if (!id) continue;
        const base = DEFAULT_COMMERCIAL_OFFERS[id];
        next[id] = {
          id,
          name: String(d.name || base.name),
          priceFcfa: typeof d.priceFcfa === 'number' ? d.priceFcfa : base.priceFcfa,
          periodLabel: String(d.periodLabel || base.periodLabel),
          tagline: String(d.tagline || base.tagline),
          benefits:
            Array.isArray(d.benefits) && d.benefits.length > 0
              ? d.benefits.map((b: unknown) => String(b))
              : base.benefits,
          highlighted:
            typeof d.highlighted === 'boolean' ? d.highlighted : base.highlighted,
          active: typeof d.active === 'boolean' ? d.active : base.active,
          updatedAt: mapTimestampToIso(d.updatedAt),
        };
      }
      onUpdate(next);
    },
    (error) => {
      console.warn('Firestore partnership_offers listener fallback:', error?.message || error);
      onUpdate({
        bronze: { ...DEFAULT_COMMERCIAL_OFFERS.bronze },
        silver: { ...DEFAULT_COMMERCIAL_OFFERS.silver },
        gold: { ...DEFAULT_COMMERCIAL_OFFERS.gold },
      });
    }
  );
}

export async function saveCommercialOffer(
  user: User,
  draft: {
    id: CommercialOfferId;
    name: string;
    priceFcfa: number | string;
    periodLabel: string;
    tagline: string;
    benefits: string[];
    highlighted: boolean;
    active: boolean;
  }
): Promise<void> {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    throw new Error('Action réservée à l’administrateur vérifié.');
  }
  const validation = validateCommercialOfferDraft(draft);
  if (!validation.valid || !validation.normalized) {
    throw new Error(validation.error || 'Offre commerciale invalide.');
  }
  const path = `partnership_offers/${draft.id}`;
  try {
    await setDoc(doc(db, 'partnership_offers', draft.id), {
      ...validation.normalized,
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitPartnershipRequest(
  draft: PartnershipRequestDraftInput
): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Connexion avec un compte Google obligatoire pour envoyer une demande.');
  }
  const hasGoogleProvider =
    Array.isArray(currentUser.providerData) &&
    currentUser.providerData.some((provider) => provider?.providerId === 'google.com');
  const authCheck = validateGooglePartnershipAuth({
    uid: currentUser.uid,
    email: currentUser.email,
    emailVerified: currentUser.emailVerified,
    isAnonymous: currentUser.isAnonymous,
    providerData: hasGoogleProvider ? currentUser.providerData : [],
  });
  if (!authCheck.allowed) {
    throw new Error(
      authCheck.error ||
        'Connexion Google vérifiée obligatoire pour envoyer une demande de partenariat.'
    );
  }

  const validation = validatePartnershipRequestDraft(draft);
  if (!validation.valid || !validation.normalized) {
    throw new Error(validation.error || 'Veuillez vérifier les champs de votre demande.');
  }
  const requestId = buildRequestDocId(validation.normalized.companyName);
  const path = `partnership_requests/${requestId}`;
  try {
    await setDoc(doc(db, 'partnership_requests', requestId), {
      id: requestId,
      ...validation.normalized,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return requestId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToPartnershipRequestsAdmin(
  user: User,
  onUpdate: (requests: PartnershipRequest[]) => void
): Unsubscribe {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    return () => undefined;
  }
  const q = query(collection(db, 'partnership_requests'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items: PartnershipRequest[] = snap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            companyName: String(d.companyName || ''),
            contactName: String(d.contactName || ''),
            email: String(d.email || ''),
            whatsapp: String(d.whatsapp || ''),
            country: String(d.country || ''),
            city: String(d.city || ''),
            sector: String(d.sector || ''),
            partnershipType:
              d.partnershipType === 'bronze' ||
              d.partnershipType === 'silver' ||
              d.partnershipType === 'gold'
                ? d.partnershipType
                : 'custom',
            monthlyBudget: typeof d.monthlyBudget === 'number' ? d.monthlyBudget : 0,
            message: String(d.message || ''),
            logoUrl: String(d.logoUrl || ''),
            status:
              d.status === 'accepted' || d.status === 'rejected' ? d.status : 'pending',
            createdAt: mapTimestampToIso(d.createdAt),
            updatedAt: mapTimestampToIso(d.updatedAt),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onUpdate(items);
    },
    (error) => {
      console.warn('Firestore admin partnership_requests warning:', error?.message || error);
    }
  );
}

export async function updatePartnershipRequestStatusAdmin(
  user: User,
  requestId: string,
  status: PartnershipRequestStatus
): Promise<void> {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    throw new Error('Action réservée à l’administrateur vérifié.');
  }
  const path = `partnership_requests/${requestId}`;
  try {
    await updateDoc(doc(db, 'partnership_requests', requestId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePartnershipRequestAdmin(
  user: User,
  requestId: string
): Promise<void> {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    throw new Error('Action réservée à l’administrateur vérifié.');
  }
  const path = `partnership_requests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'partnership_requests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToPartnerContractsAdmin(
  user: User,
  onUpdate: (contracts: Record<string, PartnerContract>) => void
): Unsubscribe {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    return () => undefined;
  }
  const q = query(collection(db, 'partner_contracts'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const next: Record<string, PartnerContract> = {};
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        const paymentStatus: PaymentStatus =
          d.paymentStatus === 'paid' || d.paymentStatus === 'deposit_received'
            ? d.paymentStatus
            : 'unpaid';
        next[docSnap.id] = {
          partnerId: String(d.partnerId || docSnap.id),
          contractAmount: typeof d.contractAmount === 'number' ? d.contractAmount : 0,
          paymentStatus,
          notes: String(d.notes || ''),
          updatedAt: mapTimestampToIso(d.updatedAt),
        };
      }
      onUpdate(next);
    },
    (error) => {
      console.warn('Firestore admin partner_contracts warning:', error?.message || error);
    }
  );
}

export async function savePartnerContractAdmin(
  user: User,
  partnerId: string,
  draft: { contractAmount: number | string; paymentStatus: PaymentStatus; notes?: string }
): Promise<void> {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    throw new Error('Action réservée à l’administrateur vérifié.');
  }
  const validation = validatePartnerContractDraft({
    partnerId,
    contractAmount: draft.contractAmount,
    paymentStatus: draft.paymentStatus,
    notes: draft.notes,
  });
  if (!validation.valid || !validation.normalized) {
    throw new Error(validation.error || 'Données du contrat invalides.');
  }
  const path = `partner_contracts/${partnerId}`;
  try {
    await setDoc(doc(db, 'partner_contracts', partnerId), {
      ...validation.normalized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToPartnerClickStatsAdmin(
  user: User,
  onUpdate: (stats: Record<string, PartnerClickStats>) => void
): Unsubscribe {
  if (!isAdminEmail(user.email, user.emailVerified)) {
    return () => undefined;
  }
  const q = query(collection(db, 'partner_click_stats'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const next: Record<string, PartnerClickStats> = {};
      for (const docSnap of snap.docs) {
        const d = docSnap.data();
        next[docSnap.id] = {
          sponsorId: String(d.sponsorId || docSnap.id),
          websiteClicks: typeof d.websiteClicks === 'number' ? d.websiteClicks : 0,
          whatsappClicks: typeof d.whatsappClicks === 'number' ? d.whatsappClicks : 0,
          updatedAt: mapTimestampToIso(d.updatedAt),
        };
      }
      onUpdate(next);
    },
    (error) => {
      console.warn('Firestore admin partner_click_stats warning:', error?.message || error);
    }
  );
}

export async function recordPartnerClick(
  sponsorId: string,
  target: 'website' | 'whatsapp'
): Promise<void> {
  const safeId = String(sponsorId || '').trim();
  if (!safeId || !/^[a-zA-Z0-9_-]{1,128}$/.test(safeId)) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const ref = doc(db, 'partner_click_stats', safeId);
  try {
    await updateDoc(ref, {
      ...(target === 'website'
        ? { websiteClicks: increment(1) }
        : { whatsappClicks: increment(1) }),
      updatedAt: serverTimestamp(),
    });
  } catch (error: any) {
    const code = String(error?.code || '').toLowerCase();
    const msg = String(error?.message || '').toLowerCase();
    if (code.includes('not-found') || msg.includes('no document to update')) {
      try {
        await setDoc(ref, {
          sponsorId: safeId,
          websiteClicks: target === 'website' ? 1 : 0,
          whatsappClicks: target === 'whatsapp' ? 1 : 0,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking best-effort click metric
      }
    }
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

