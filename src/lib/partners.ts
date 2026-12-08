import { sanitizeSafeHttpsUrl } from './ads';

export type PartnershipTierId = 'bronze' | 'silver' | 'gold' | 'custom';
export type CommercialOfferId = 'bronze' | 'silver' | 'gold';
export type PaymentStatus = 'unpaid' | 'deposit_received' | 'paid';
export type PartnershipRequestStatus = 'pending' | 'accepted' | 'rejected';

export interface PartnershipRequest {
  id: string;
  companyName: string;
  contactName: string;
  email: string;
  whatsapp: string;
  country: string;
  city: string;
  sector: string;
  partnershipType: PartnershipTierId;
  monthlyBudget: number;
  message: string;
  logoUrl: string;
  status: PartnershipRequestStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PartnershipRequestDraftInput {
  companyName: string;
  contactName: string;
  email: string;
  whatsapp: string;
  country: string;
  city: string;
  sector: string;
  partnershipType: PartnershipTierId;
  monthlyBudget: number | string;
  message: string;
  logoUrl: string;
}

export interface CommercialOffer {
  id: CommercialOfferId;
  name: string;
  priceFcfa: number;
  periodLabel: string;
  tagline: string;
  benefits: string[];
  highlighted: boolean;
  active: boolean;
  updatedAt: string;
}

export interface PartnerContract {
  partnerId: string;
  contractAmount: number;
  paymentStatus: PaymentStatus;
  notes: string;
  updatedAt: string;
}

export interface PartnerClickStats {
  sponsorId: string;
  websiteClicks: number;
  whatsappClicks: number;
  updatedAt: string;
}

export const PARTNER_CATEGORIES = [
  'Télécommunications',
  'Équipementier sportif',
  'Banque & Paiement',
  'Transport & Mobilité',
  'Média & Divertissement',
  'Commerce & Distribution',
  'Restauration & Hôtellerie',
  'Technologie & Services',
  'Immobilier & BTP',
  'Autre',
] as const;

export const DEFAULT_COMMERCIAL_OFFERS: Record<CommercialOfferId, CommercialOffer> = {
  bronze: {
    id: 'bronze',
    name: 'Offre Bronze',
    priceFcfa: 15000,
    periodLabel: 'FCFA / mois',
    tagline: 'Visibilité essentielle dans la vitrine Partenaires officiels',
    benefits: [
      'Fiche entreprise dans la rubrique Partenaires officiels',
      'Logo, description et badge Partenaire officiel',
      'Lien direct vers votre site web et contact WhatsApp',
      'Suivi mensuel des clics générés',
    ],
    highlighted: false,
    active: true,
    updatedAt: '',
  },
  silver: {
    id: 'silver',
    name: 'Offre Argent',
    priceFcfa: 35000,
    periodLabel: 'FCFA / mois',
    tagline: 'Mise en avant prioritaire avec offre promotionnelle dédiée',
    benefits: [
      'Tous les avantages de l’Offre Bronze',
      'Position prioritaire dans la grille Partenaires officiels',
      'Encart dédié pour votre offre promotionnelle active',
      'Boutons directs WhatsApp et Visiter le site avec suivi des clics',
    ],
    highlighted: true,
    active: true,
    updatedAt: '',
  },
  gold: {
    id: 'gold',
    name: 'Offre Or',
    priceFcfa: 75000,
    periodLabel: 'FCFA / mois',
    tagline: 'Partenariat premium tête de vitrine aux couleurs MALI SCORE',
    benefits: [
      'Tous les avantages de l’Offre Argent',
      'Placement n°1 en tête de l’espace Partenaires officiels',
      'Mention spéciale « Partenaire Or · Officiel » mise en valeur',
      'Accompagnement personnalisé et bilan complet des clics',
    ],
    highlighted: false,
    active: true,
    updatedAt: '',
  },
};

export function getTodayYmd(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isValidYmdDate(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isPartnerCurrentlyValid(
  partner: { active: boolean; targetUrl: string; startDate?: string; endDate?: string },
  todayYmd: string = getTodayYmd()
): boolean {
  if (!partner.active) return false;
  if (sanitizeSafeHttpsUrl(partner.targetUrl) === null) return false;
  const start = String(partner.startDate || '').trim();
  const end = String(partner.endDate || '').trim();
  if (start && isValidYmdDate(start) && todayYmd < start) return false;
  if (end && isValidYmdDate(end) && todayYmd > end) return false;
  return true;
}

function formatYmdFr(ymd: string): string {
  if (!isValidYmdDate(ymd)) return ymd;
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}

export function formatPartnerValidityFr(startDate?: string, endDate?: string): string {
  const start = String(startDate || '').trim();
  const end = String(endDate || '').trim();
  if (start && end && isValidYmdDate(start) && isValidYmdDate(end)) {
    return `Valable du ${formatYmdFr(start)} au ${formatYmdFr(end)}`;
  }
  if (end && isValidYmdDate(end)) {
    return `Valable jusqu’au ${formatYmdFr(end)}`;
  }
  if (start && isValidYmdDate(start)) {
    return `Actif depuis le ${formatYmdFr(start)}`;
  }
  return 'Partenariat officiel en cours';
}

export function normalizeWhatsAppNumber(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const digits = trimmed.replace(/[^\d]/g, '');
  if (digits.length < 8 || digits.length > 15) return '';
  if (digits.startsWith('00') && digits.length >= 10) {
    return digits.slice(2);
  }
  return digits;
}

export function buildWhatsAppUrl(raw: string, prefillMessage?: string): string | null {
  const normalized = normalizeWhatsAppNumber(raw);
  if (!normalized) return null;
  const base = `https://wa.me/${normalized}`;
  const text = String(prefillMessage || '').trim();
  if (!text) return base;
  return `${base}?text=${encodeURIComponent(text)}`;
}

export function formatFcfaAmount(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  const formatted = new Intl.NumberFormat('fr-FR')
    .format(safe)
    .replace(/\u202f|\u00a0/g, ' ');
  return `${formatted} FCFA`;
}

export function getPaymentStatusLabel(status: PaymentStatus): string {
  switch (status) {
    case 'paid':
      return 'Payé';
    case 'deposit_received':
      return 'Acompte reçu';
    case 'unpaid':
    default:
      return 'Non payé';
  }
}

export function getRequestStatusLabel(status: PartnershipRequestStatus): string {
  switch (status) {
    case 'accepted':
      return 'Acceptée';
    case 'rejected':
      return 'Refusée';
    case 'pending':
    default:
      return 'En attente';
  }
}

export function getPartnershipTypeLabel(tier: PartnershipTierId): string {
  switch (tier) {
    case 'bronze':
      return 'Offre Bronze';
    case 'silver':
      return 'Offre Argent';
    case 'gold':
      return 'Offre Or';
    case 'custom':
    default:
      return 'Partenariat sur mesure';
  }
}

export function buildRequestDocId(companyName: string): string {
  const slug = String(companyName || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 42);
  const rand = Math.random().toString(36).slice(2, 6);
  const suffix = `${Date.now().toString(36)}${rand}`;
  return `req_${slug || 'entreprise'}_${suffix}`.slice(0, 120);
}

export function validatePartnershipRequestDraft(input: PartnershipRequestDraftInput): {
  valid: boolean;
  error?: string;
  normalized?: Omit<PartnershipRequest, 'id' | 'status' | 'createdAt' | 'updatedAt'>;
} {
  const companyName = String(input.companyName || '').trim();
  const contactName = String(input.contactName || '').trim();
  const email = String(input.email || '').trim();
  const rawWhatsapp = String(input.whatsapp || '').trim();
  const normalizedWa = normalizeWhatsAppNumber(rawWhatsapp);
  const country = String(input.country || '').trim();
  const city = String(input.city || '').trim();
  const sector = String(input.sector || '').trim();
  const message = String(input.message || '').trim();
  const rawLogo = String(input.logoUrl || '').trim();
  const safeLogo = rawLogo ? sanitizeSafeHttpsUrl(rawLogo) : '';

  if (companyName.length < 2 || companyName.length > 80) {
    return {
      valid: false,
      error: "Le nom de l'entreprise doit contenir entre 2 et 80 caractères.",
    };
  }
  if (contactName.length < 2 || contactName.length > 80) {
    return {
      valid: false,
      error: 'Le nom du responsable doit contenir entre 2 et 80 caractères.',
    };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    return {
      valid: false,
      error: 'Veuillez saisir une adresse e-mail professionnelle valide.',
    };
  }
  if (!normalizedWa) {
    return {
      valid: false,
      error:
        'Veuillez saisir un numéro WhatsApp valide avec indicatif (ex. +223 70 00 00 00).',
    };
  }
  if (country.length < 2 || country.length > 60) {
    return { valid: false, error: 'Veuillez indiquer votre pays (2 à 60 caractères).' };
  }
  if (city.length < 2 || city.length > 60) {
    return { valid: false, error: 'Veuillez indiquer votre ville (2 à 60 caractères).' };
  }
  if (sector.length < 2 || sector.length > 60) {
    return {
      valid: false,
      error: "Veuillez préciser votre secteur d'activité (2 à 60 caractères).",
    };
  }

  const partnershipType: PartnershipTierId =
    input.partnershipType === 'bronze' ||
    input.partnershipType === 'silver' ||
    input.partnershipType === 'gold'
      ? input.partnershipType
      : 'custom';

  const parsedBudget = Math.round(Number(input.monthlyBudget));
  if (!Number.isFinite(parsedBudget) || parsedBudget < 0 || parsedBudget > 100000000) {
    return {
      valid: false,
      error: 'Le budget mensuel envisagé doit être un montant valide en FCFA.',
    };
  }

  if (message.length < 10 || message.length > 1000) {
    return {
      valid: false,
      error: 'Le message de présentation doit contenir entre 10 et 1 000 caractères.',
    };
  }

  if (rawLogo && !safeLogo) {
    return {
      valid: false,
      error: 'Le lien du logo doit être une URL https:// valide (ou laissé vide).',
    };
  }

  return {
    valid: true,
    normalized: {
      companyName,
      contactName,
      email,
      whatsapp: rawWhatsapp.slice(0, 32),
      country,
      city,
      sector,
      partnershipType,
      monthlyBudget: parsedBudget,
      message,
      logoUrl: safeLogo || '',
    },
  };
}

export function validateCommercialOfferDraft(input: {
  id: CommercialOfferId;
  name: string;
  priceFcfa: number | string;
  periodLabel: string;
  tagline: string;
  benefits: string[];
  highlighted: boolean;
  active: boolean;
}): {
  valid: boolean;
  error?: string;
  normalized?: Omit<CommercialOffer, 'updatedAt'>;
} {
  if (input.id !== 'bronze' && input.id !== 'silver' && input.id !== 'gold') {
    return { valid: false, error: "Identifiant d'offre commerciale invalide." };
  }
  const name = String(input.name || '').trim();
  const periodLabel = String(input.periodLabel || '').trim() || 'FCFA / mois';
  const tagline = String(input.tagline || '').trim();
  const priceFcfa = Math.round(Number(input.priceFcfa));
  const benefits = (Array.isArray(input.benefits) ? input.benefits : [])
    .map((b) => String(b || '').trim().slice(0, 140))
    .filter(Boolean)
    .slice(0, 8);

  if (name.length < 2 || name.length > 60) {
    return {
      valid: false,
      error: "Le nom de l'offre doit contenir entre 2 et 60 caractères.",
    };
  }
  if (!Number.isFinite(priceFcfa) || priceFcfa < 0 || priceFcfa > 50000000) {
    return {
      valid: false,
      error: 'Le prix mensuel doit être un montant valide en FCFA.',
    };
  }
  if (periodLabel.length < 2 || periodLabel.length > 32) {
    return {
      valid: false,
      error: 'Le libellé de période doit contenir entre 2 et 32 caractères.',
    };
  }
  if (tagline.length > 140) {
    return {
      valid: false,
      error: "La phrase d'accroche ne doit pas dépasser 140 caractères.",
    };
  }
  if (benefits.length === 0) {
    return {
      valid: false,
      error: 'Ajoutez au moins un avantage commercial pour cette offre.',
    };
  }

  return {
    valid: true,
    normalized: {
      id: input.id,
      name,
      priceFcfa,
      periodLabel,
      tagline,
      benefits,
      highlighted: Boolean(input.highlighted),
      active: Boolean(input.active),
    },
  };
}

export function validatePartnerContractDraft(input: {
  partnerId: string;
  contractAmount: number | string;
  paymentStatus: PaymentStatus;
  notes?: string;
}): {
  valid: boolean;
  error?: string;
  normalized?: Omit<PartnerContract, 'updatedAt'>;
} {
  const partnerId = String(input.partnerId || '').trim();
  if (!partnerId || !/^[a-zA-Z0-9_-]{1,128}$/.test(partnerId)) {
    return { valid: false, error: 'Identifiant du partenaire invalide.' };
  }
  const contractAmount = Math.round(Number(input.contractAmount));
  if (!Number.isFinite(contractAmount) || contractAmount < 0 || contractAmount > 100000000) {
    return {
      valid: false,
      error: 'Le montant du contrat doit être compris entre 0 et 100 000 000 FCFA.',
    };
  }
  const paymentStatus: PaymentStatus =
    input.paymentStatus === 'paid' || input.paymentStatus === 'deposit_received'
      ? input.paymentStatus
      : 'unpaid';
  const notes = String(input.notes || '').trim().slice(0, 300);

  return {
    valid: true,
    normalized: {
      partnerId,
      contractAmount,
      paymentStatus,
      notes,
    },
  };
}

export interface AuthUserIdentityLike {
  uid?: string | null;
  email?: string | null;
  emailVerified?: boolean | null;
  isAnonymous?: boolean | null;
  providerData?: ReadonlyArray<{ providerId?: string | null }> | null;
}

export function hasGoogleAuthProvider(
  providerData?: ReadonlyArray<{ providerId?: string | null }> | null
): boolean {
  return (
    Array.isArray(providerData) &&
    providerData.some((provider) => provider?.providerId === 'google.com')
  );
}

export function validateGooglePartnershipAuth(
  user: AuthUserIdentityLike | null | undefined
): { allowed: boolean; error?: string } {
  if (!user || user.isAnonymous) {
    return {
      allowed: false,
      error:
        'Connexion avec un compte Google obligatoire pour envoyer une demande de partenariat.',
    };
  }
  if (!user.emailVerified) {
    return {
      allowed: false,
      error:
        'Votre adresse e-mail Google doit être vérifiée pour envoyer une demande de partenariat.',
    };
  }
  if (!hasGoogleAuthProvider(user.providerData)) {
    return {
      allowed: false,
      error:
        'Seule la connexion via un compte Google (google.com) est autorisée pour soumettre une demande.',
    };
  }
  return { allowed: true };
}

export async function executeSubmitPartnershipRequest(
  currentUser: AuthUserIdentityLike | null | undefined,
  draft: PartnershipRequestDraftInput,
  writeRequest: (
    requestId: string,
    payload: Omit<PartnershipRequest, 'id' | 'status' | 'createdAt' | 'updatedAt'> & {
      id: string;
      status: 'pending';
    }
  ) => Promise<void>
): Promise<string> {
  const authCheck = validateGooglePartnershipAuth(currentUser);
  if (!authCheck.allowed) {
    throw new Error(authCheck.error || 'Connexion Google requise.');
  }
  const validation = validatePartnershipRequestDraft(draft);
  if (!validation.valid || !validation.normalized) {
    throw new Error(validation.error || 'Veuillez vérifier les champs de votre demande.');
  }
  const requestId = buildRequestDocId(validation.normalized.companyName);
  await writeRequest(requestId, {
    id: requestId,
    ...validation.normalized,
    status: 'pending',
  });
  return requestId;
}

