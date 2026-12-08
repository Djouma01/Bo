export type WebAdNetwork = 'adsterra';
export type WebAdSlotId = 'home_banner' | 'news_inline';
export type SponsorPlacement = 'partners_section' | 'home_banner' | 'news_inline';

export const ADMIN_EMAIL = 'coulibalydjouma199@gmail.com';

export interface WebAdSlotConfig {
  id: WebAdSlotId;
  label: string;
  network: WebAdNetwork;
  publisherValidated: boolean;
  enabled: boolean;
  zoneKey: string;
  scriptUrl: string;
  formatLabel: string;
  updatedAt: string;
}

export interface SponsorAd {
  id: string;
  name: string;
  tagline: string;
  description: string;
  targetUrl: string;
  logoUrl: string;
  badgeLabel: string;
  placement: SponsorPlacement;
  active: boolean;
  priority: number;
  createdAt: string;
  updatedAt: string;
}

export interface SponsorDraftInput {
  id?: string;
  name: string;
  tagline: string;
  description: string;
  targetUrl: string;
  logoUrl: string;
  badgeLabel: string;
  placement: SponsorPlacement;
  active: boolean;
  priority: number;
}

export const DEFAULT_WEB_AD_SLOTS: Record<WebAdSlotId, WebAdSlotConfig> = {
  home_banner: {
    id: 'home_banner',
    label: "Bannière Page d'accueil",
    network: 'adsterra',
    publisherValidated: false,
    enabled: false,
    zoneKey: '',
    scriptUrl: '',
    formatLabel: 'iframe 320 × 50',
    updatedAt: '',
  },
  news_inline: {
    id: 'news_inline',
    label: 'Bannière Entre les actualités',
    network: 'adsterra',
    publisherValidated: false,
    enabled: false,
    zoneKey: '',
    scriptUrl: '',
    formatLabel: 'iframe 468 × 60',
    updatedAt: '',
  },
};

export function getWebAdSlotDimensions(slotId: WebAdSlotId): {
  width: number;
  height: number;
} {
  return slotId === 'home_banner'
    ? { width: 320, height: 50 }
    : { width: 468, height: 60 };
}

export function isAdminEmail(
  email?: string | null,
  emailVerified?: boolean | null
): boolean {
  if (!emailVerified) return false;
  return String(email || '').trim().toLowerCase() === ADMIN_EMAIL;
}

export function sanitizeSafeHttpsUrl(raw: string): string | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  if (/[\s<>"'`]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host || !host.includes('.')) return null;
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.endsWith('.local')
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isValidAdsterraZoneKey(key: string): boolean {
  const trimmed = String(key || '').trim();
  if (!trimmed) return false;
  return /^[a-zA-Z0-9_-]{6,64}$/.test(trimmed);
}

export function extractAdsterraHexKey(raw: string): string {
  const match = String(raw || '').match(/(?:^|\/)([a-f0-9]{32})(?:\/|$|\?)/i);
  return match ? match[1].toLowerCase() : '';
}

export function doesAdsterraScriptMatchKey(zoneKey: string, scriptUrl: string): boolean {
  const key = String(zoneKey || '').trim().toLowerCase();
  const url = String(scriptUrl || '').trim().toLowerCase();
  if (!key || !url) return true;

  const isHex32Key = /^[a-f0-9]{32}$/.test(key);
  const urlHexMatch = url.match(/(?:^|\/)([a-f0-9]{32})(?:\/|$|\?)/i);

  if (isHex32Key && urlHexMatch && urlHexMatch[1].toLowerCase() !== key) {
    return false;
  }
  if (isHex32Key && !urlHexMatch && !url.includes(key)) {
    return false;
  }
  return true;
}

export function canRenderLiveWebAd(
  slot: WebAdSlotConfig | null | undefined,
  isOnline: boolean
): boolean {
  if (!slot || !isOnline) return false;
  if (!slot.publisherValidated || !slot.enabled) return false;
  const safeUrl = sanitizeSafeHttpsUrl(slot.scriptUrl);
  if (!safeUrl) return false;
  const trimmedKey = String(slot.zoneKey || '').trim();
  if (trimmedKey && !isValidAdsterraZoneKey(trimmedKey)) return false;
  if (!trimmedKey && !extractAdsterraHexKey(safeUrl)) return false;
  return doesAdsterraScriptMatchKey(trimmedKey, safeUrl);
}

export function buildAdsterraIframeHtml(
  slotId: WebAdSlotId,
  zoneKey: string,
  scriptUrl: string
): string | null {
  const safeUrl = sanitizeSafeHttpsUrl(scriptUrl);
  if (!safeUrl) return null;
  const dims = getWebAdSlotDimensions(slotId);
  const trimmedKey = String(zoneKey || '').trim();
  const resolvedKey =
    (trimmedKey && isValidAdsterraZoneKey(trimmedKey) ? trimmedKey : '') ||
    extractAdsterraHexKey(safeUrl);
  if (!resolvedKey) return null;

  const atOptionsPayload = JSON.stringify({
    key: resolvedKey,
    format: 'iframe',
    height: dims.height,
    width: dims.width,
    params: {},
  }).replace(/</g, '\\u003c');

  const serializedUrl = JSON.stringify(safeUrl).replace(/</g, '\\u003c');

  return [
    '<!doctype html>',
    '<html lang="fr"><head><meta charset="utf-8">',
    '<meta name="color-scheme" content="dark">',
    '<style>:root{color-scheme:dark;}html,body{margin:0;padding:0;width:100%;height:100%;background:transparent;color-scheme:dark;overflow:hidden;display:flex;align-items:center;justify-content:center;}</style>',
    '</head><body>',
    `<script type="text/javascript">var atOptions = ${atOptionsPayload};</script>`,
    `<script type="text/javascript" src=${serializedUrl}></script>`,
    '</body></html>',
  ].join('');
}

export function validateWebAdSlotDraft(
  input: {
    id: WebAdSlotId;
    publisherValidated: boolean;
    enabled: boolean;
    zoneKey: string;
    scriptUrl: string;
  },
  otherSlot?: Pick<WebAdSlotConfig, 'id' | 'zoneKey' | 'scriptUrl'> | null
): {
  valid: boolean;
  error?: string;
  normalized?: {
    id: WebAdSlotId;
    publisherValidated: boolean;
    enabled: boolean;
    zoneKey: string;
    scriptUrl: string;
  };
} {
  const zoneKey = String(input.zoneKey || '').trim();
  const rawScript = String(input.scriptUrl || '').trim();

  if (zoneKey && !isValidAdsterraZoneKey(zoneKey)) {
    return {
      valid: false,
      error: 'La clé de zone Adsterra doit contenir 6 à 64 caractères alphanumériques.',
    };
  }

  let normalizedScript = '';
  if (rawScript) {
    const safe = sanitizeSafeHttpsUrl(rawScript);
    if (!safe) {
      return {
        valid: false,
        error: "L'URL du script officiel doit utiliser strictement le protocole https:// sans caractères invalides.",
      };
    }
    normalizedScript = safe;
  }

  if (zoneKey && normalizedScript && !doesAdsterraScriptMatchKey(zoneKey, normalizedScript)) {
    return {
      valid: false,
      error:
        "La clé Adsterra ne correspond pas à l'URL du script officiel fournie pour cet emplacement.",
    };
  }

  if (otherSlot && otherSlot.id !== input.id) {
    const otherKey = String(otherSlot.zoneKey || '').trim().toLowerCase();
    const otherUrl = String(otherSlot.scriptUrl || '').trim().toLowerCase();
    if (zoneKey && otherKey && zoneKey.toLowerCase() === otherKey) {
      return {
        valid: false,
        error:
          "Cette clé Adsterra est déjà utilisée par l'autre emplacement. Chaque bannière doit rester indépendante.",
      };
    }
    if (normalizedScript && otherUrl && normalizedScript.toLowerCase() === otherUrl) {
      return {
        valid: false,
        error:
          "Cette URL de script est déjà utilisée par l'autre emplacement. Ne mélangez pas les deux bannières.",
      };
    }
  }

  if (input.enabled && !input.publisherValidated) {
    return {
      valid: false,
      error:
        'Impossible d’activer cet emplacement tant que le compte éditeur n’est pas validé.',
    };
  }

  if (input.enabled && (!zoneKey || !normalizedScript)) {
    return {
      valid: false,
      error:
        "Renseignez la clé Adsterra et l'URL du script officiel avant d’activer cet emplacement.",
    };
  }

  return {
    valid: true,
    normalized: {
      id: input.id,
      publisherValidated: Boolean(input.publisherValidated),
      enabled: Boolean(input.enabled),
      zoneKey,
      scriptUrl: normalizedScript,
    },
  };
}

export function formatFirestoreWriteError(error: unknown): string {
  const rawMessage = error instanceof Error ? error.message : String(error || '');
  let innerError = rawMessage;
  let path = '';
  let email = '';

  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: string;
      path?: string | null;
      authInfo?: { email?: string | null };
    };
    if (parsed && typeof parsed === 'object' && typeof parsed.error === 'string') {
      innerError = parsed.error;
      path = parsed.path ? ` (${parsed.path})` : '';
      email = parsed.authInfo?.email || '';
    }
  } catch {
    // Plain error message
  }

  const lower = innerError.toLowerCase();
  if (lower.includes('permission') || lower.includes('insufficient')) {
    const accountHint = email ? ` pour le compte ${email}` : '';
    return `Permission Firestore refusée${path}${accountHint}. Vérifiez que le compte administrateur ${ADMIN_EMAIL} est connecté et que les règles firestore.rules à jour sont publiées sur la base Firestore active.`;
  }
  if (lower.includes('offline') || lower.includes('unavailable')) {
    return 'Enregistrement impossible : connexion Firestore indisponible ou client hors ligne.';
  }
  return innerError || 'Erreur lors de la sauvegarde.';
}

export function validateSponsorDraft(input: SponsorDraftInput): {
  valid: boolean;
  error?: string;
  normalized?: Omit<SponsorAd, 'id' | 'createdAt' | 'updatedAt'>;
} {
  const name = String(input.name || '').trim();
  const tagline = String(input.tagline || '').trim();
  const description = String(input.description || '').trim();
  const badgeLabel = String(input.badgeLabel || '').trim() || 'Sponsor officiel';
  const safeTarget = sanitizeSafeHttpsUrl(input.targetUrl);
  const rawLogo = String(input.logoUrl || '').trim();
  const safeLogo = rawLogo ? sanitizeSafeHttpsUrl(rawLogo) : '';

  if (name.length < 2 || name.length > 80) {
    return {
      valid: false,
      error: 'Le nom du sponsor doit contenir entre 2 et 80 caractères.',
    };
  }
  if (tagline.length > 120) {
    return {
      valid: false,
      error: "La phrase d'accroche ne doit pas dépasser 120 caractères.",
    };
  }
  if (description.length > 280) {
    return {
      valid: false,
      error: 'La description ne doit pas dépasser 280 caractères.',
    };
  }
  if (badgeLabel.length > 32) {
    return {
      valid: false,
      error: 'Le libellé du badge ne doit pas dépasser 32 caractères.',
    };
  }
  if (!safeTarget) {
    return {
      valid: false,
      error: 'Le lien de destination du sponsor doit être une URL https:// valide.',
    };
  }
  if (rawLogo && !safeLogo) {
    return {
      valid: false,
      error: 'Le lien du logo doit être une URL https:// valide (ou laissé vide).',
    };
  }

  const parsedPriority = Math.round(Number(input.priority));
  const priority =
    Number.isFinite(parsedPriority) && parsedPriority >= 1 && parsedPriority <= 999
      ? parsedPriority
      : 10;

  const placement: SponsorPlacement =
    input.placement === 'home_banner' || input.placement === 'news_inline'
      ? input.placement
      : 'partners_section';

  return {
    valid: true,
    normalized: {
      name,
      tagline,
      description,
      targetUrl: safeTarget,
      logoUrl: safeLogo || '',
      badgeLabel,
      placement,
      active: Boolean(input.active),
      priority,
    },
  };
}

export function getActivePartners(sponsors: SponsorAd[]): SponsorAd[] {
  return sponsors
    .filter((s) => s.active && sanitizeSafeHttpsUrl(s.targetUrl) !== null)
    .slice()
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.name.localeCompare(b.name, 'fr');
    });
}

export function splitNewsForInlineAdSlot<T>(articles: T[]): {
  top: T[];
  bottom: T[];
  hasInlineSlot: boolean;
} {
  if (!Array.isArray(articles) || articles.length === 0) {
    return { top: [], bottom: [], hasInlineSlot: false };
  }
  if (articles.length === 1) {
    return { top: articles, bottom: [], hasInlineSlot: true };
  }
  const splitIndex = articles.length >= 4 ? 3 : Math.ceil(articles.length / 2);
  return {
    top: articles.slice(0, splitIndex),
    bottom: articles.slice(splitIndex),
    hasInlineSlot: true,
  };
}

export function buildSponsorDocId(name: string): string {
  const slug = String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  const suffix = Date.now().toString(36);
  return `${slug || 'sponsor'}_${suffix}`;
}
