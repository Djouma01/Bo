import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_EMAIL,
  DEFAULT_WEB_AD_SLOTS,
  buildAdsterraIframeHtml,
  buildSponsorDocId,
  canRenderLiveWebAd,
  doesAdsterraScriptMatchKey,
  extractAdsterraHexKey,
  formatFirestoreWriteError,
  getActivePartners,
  getWebAdSlotDimensions,
  isAdminEmail,
  isValidAdsterraZoneKey,
  sanitizeSafeHttpsUrl,
  splitNewsForInlineAdSlot,
  validateSponsorDraft,
  validateWebAdSlotDraft,
  type SponsorAd,
} from './ads';

const HOME_KEY = 'd314fd5429ea21791b7f1ec47f7cec0d';
const HOME_URL = 'https://czernik.org/22/d314fd5429ea21791b7f1ec47f7cec0d';
const NEWS_KEY = 'ec7ff35ac8710886d8367b7ad4b57539';
const NEWS_URL = 'https://czernik.org/22/ec7ff35ac8710886d8367b7ad4b57539';

test('default Adsterra web ad slots stay empty until publisher validation and official codes', () => {
  assert.equal(DEFAULT_WEB_AD_SLOTS.home_banner.publisherValidated, false);
  assert.equal(DEFAULT_WEB_AD_SLOTS.home_banner.enabled, false);
  assert.equal(DEFAULT_WEB_AD_SLOTS.home_banner.formatLabel, 'iframe 320 × 50');
  assert.deepEqual(getWebAdSlotDimensions('home_banner'), { width: 320, height: 50 });

  assert.equal(DEFAULT_WEB_AD_SLOTS.news_inline.publisherValidated, false);
  assert.equal(DEFAULT_WEB_AD_SLOTS.news_inline.enabled, false);
  assert.equal(DEFAULT_WEB_AD_SLOTS.news_inline.formatLabel, 'iframe 468 × 60');
  assert.deepEqual(getWebAdSlotDimensions('news_inline'), { width: 468, height: 60 });

  assert.equal(canRenderLiveWebAd(DEFAULT_WEB_AD_SLOTS.home_banner, true), false);
  assert.equal(canRenderLiveWebAd(DEFAULT_WEB_AD_SLOTS.news_inline, true), false);
});

test('canRenderLiveWebAd activates only when online, validated, enabled, and valid matching Adsterra codes exist', () => {
  const unvalidated = {
    ...DEFAULT_WEB_AD_SLOTS.home_banner,
    publisherValidated: false,
    enabled: true,
    zoneKey: HOME_KEY,
    scriptUrl: HOME_URL,
  };
  assert.equal(canRenderLiveWebAd(unvalidated, true), false);

  const disabled = {
    ...DEFAULT_WEB_AD_SLOTS.home_banner,
    publisherValidated: true,
    enabled: false,
    zoneKey: HOME_KEY,
    scriptUrl: HOME_URL,
  };
  assert.equal(canRenderLiveWebAd(disabled, true), false);

  const validHomeSlot = {
    ...DEFAULT_WEB_AD_SLOTS.home_banner,
    publisherValidated: true,
    enabled: true,
    zoneKey: HOME_KEY,
    scriptUrl: HOME_URL,
  };
  assert.equal(canRenderLiveWebAd(validHomeSlot, true), true);
  assert.equal(canRenderLiveWebAd(validHomeSlot, false), false);

  const validNewsSlot = {
    ...DEFAULT_WEB_AD_SLOTS.news_inline,
    publisherValidated: true,
    enabled: true,
    zoneKey: NEWS_KEY,
    scriptUrl: NEWS_URL,
  };
  assert.equal(canRenderLiveWebAd(validNewsSlot, true), true);

  const mismatchedSlot = {
    ...DEFAULT_WEB_AD_SLOTS.home_banner,
    publisherValidated: true,
    enabled: true,
    zoneKey: HOME_KEY,
    scriptUrl: NEWS_URL,
  };
  assert.equal(canRenderLiveWebAd(mismatchedSlot, true), false);

  const numericZoneSlot = {
    ...DEFAULT_WEB_AD_SLOTS.home_banner,
    publisherValidated: true,
    enabled: true,
    zoneKey: '28451934',
    scriptUrl: HOME_URL,
  };
  assert.equal(canRenderLiveWebAd(numericZoneSlot, true), true);

  const urlEmbeddedKeySlot = {
    ...DEFAULT_WEB_AD_SLOTS.news_inline,
    publisherValidated: true,
    enabled: true,
    zoneKey: '',
    scriptUrl: NEWS_URL,
  };
  assert.equal(canRenderLiveWebAd(urlEmbeddedKeySlot, true), true);
  assert.equal(extractAdsterraHexKey(NEWS_URL), NEWS_KEY);
});

test('buildAdsterraIframeHtml generates isolated 320x50 and 468x60 dark-transparent iframe payloads only for valid HTTPS tags', () => {
  const homeHtml = buildAdsterraIframeHtml('home_banner', HOME_KEY, HOME_URL);
  assert.ok(homeHtml);
  assert.match(homeHtml, /<meta name="color-scheme" content="dark">/);
  assert.match(homeHtml, /color-scheme:dark/);
  assert.match(homeHtml, /"width":320/);
  assert.match(homeHtml, /"height":50/);
  assert.match(homeHtml, /"format":"iframe"/);
  assert.match(homeHtml, /d314fd5429ea21791b7f1ec47f7cec0d/);

  const newsHtml = buildAdsterraIframeHtml('news_inline', NEWS_KEY, NEWS_URL);
  assert.ok(newsHtml);
  assert.match(newsHtml, /<meta name="color-scheme" content="dark">/);
  assert.match(newsHtml, /"width":468/);
  assert.match(newsHtml, /"height":60/);
  assert.match(newsHtml, /ec7ff35ac8710886d8367b7ad4b57539/);

  assert.equal(buildAdsterraIframeHtml('home_banner', HOME_KEY, 'http://bad.example.com/ad.js'), null);
  assert.equal(buildAdsterraIframeHtml('home_banner', '', 'https://example.com/no-key.js'), null);
});

test('sanitizeSafeHttpsUrl strictly enforces https URLs and blocks javascript/http XSS vectors', () => {
  assert.equal(
    sanitizeSafeHttpsUrl('https://partner.example.com/promo'),
    'https://partner.example.com/promo'
  );
  assert.equal(sanitizeSafeHttpsUrl(HOME_URL), HOME_URL);
  assert.equal(sanitizeSafeHttpsUrl(NEWS_URL), NEWS_URL);
  assert.equal(sanitizeSafeHttpsUrl('http://partner.example.com'), null);
  assert.equal(sanitizeSafeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeSafeHttpsUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(sanitizeSafeHttpsUrl('https://localhost/ad.js'), null);
  assert.equal(sanitizeSafeHttpsUrl('https://czernik.org/22/<script>'), null);
  assert.equal(sanitizeSafeHttpsUrl('not-a-url'), null);
});

test('validateWebAdSlotDraft validates home_banner and news_inline independently and blocks mixing or incomplete activation', () => {
  const missingValidation = validateWebAdSlotDraft({
    id: 'home_banner',
    publisherValidated: false,
    enabled: true,
    zoneKey: HOME_KEY,
    scriptUrl: HOME_URL,
  });
  assert.equal(missingValidation.valid, false);

  const missingCode = validateWebAdSlotDraft({
    id: 'home_banner',
    publisherValidated: true,
    enabled: true,
    zoneKey: HOME_KEY,
    scriptUrl: '',
  });
  assert.equal(missingCode.valid, false);

  const badScript = validateWebAdSlotDraft({
    id: 'news_inline',
    publisherValidated: true,
    enabled: true,
    zoneKey: NEWS_KEY,
    scriptUrl: 'http://insecure.example.com/ad.js',
  });
  assert.equal(badScript.valid, false);

  const mismatchedKeyAndUrl = validateWebAdSlotDraft({
    id: 'home_banner',
    publisherValidated: true,
    enabled: true,
    zoneKey: HOME_KEY,
    scriptUrl: NEWS_URL,
  });
  assert.equal(mismatchedKeyAndUrl.valid, false);
  assert.equal(doesAdsterraScriptMatchKey(HOME_KEY, HOME_URL), true);
  assert.equal(doesAdsterraScriptMatchKey(HOME_KEY, NEWS_URL), false);

  const savedHome = validateWebAdSlotDraft(
    {
      id: 'home_banner',
      publisherValidated: true,
      enabled: true,
      zoneKey: HOME_KEY,
      scriptUrl: HOME_URL,
    },
    { id: 'news_inline', zoneKey: NEWS_KEY, scriptUrl: NEWS_URL }
  );
  assert.equal(savedHome.valid, true);
  assert.equal(savedHome.normalized?.id, 'home_banner');
  assert.equal(savedHome.normalized?.zoneKey, HOME_KEY);
  assert.equal(savedHome.normalized?.scriptUrl, HOME_URL);

  const savedNews = validateWebAdSlotDraft(
    {
      id: 'news_inline',
      publisherValidated: true,
      enabled: true,
      zoneKey: NEWS_KEY,
      scriptUrl: NEWS_URL,
    },
    { id: 'home_banner', zoneKey: HOME_KEY, scriptUrl: HOME_URL }
  );
  assert.equal(savedNews.valid, true);
  assert.equal(savedNews.normalized?.id, 'news_inline');
  assert.equal(savedNews.normalized?.zoneKey, NEWS_KEY);
  assert.equal(savedNews.normalized?.scriptUrl, NEWS_URL);

  const duplicateAcrossSlots = validateWebAdSlotDraft(
    {
      id: 'news_inline',
      publisherValidated: true,
      enabled: true,
      zoneKey: HOME_KEY,
      scriptUrl: HOME_URL,
    },
    { id: 'home_banner', zoneKey: HOME_KEY, scriptUrl: HOME_URL }
  );
  assert.equal(duplicateAcrossSlots.valid, false);

  const okEmpty = validateWebAdSlotDraft({
    id: 'home_banner',
    publisherValidated: false,
    enabled: false,
    zoneKey: '',
    scriptUrl: '',
  });
  assert.equal(okEmpty.valid, true);
  assert.equal(isValidAdsterraZoneKey('ab12_cd34'), true);
  assert.equal(isValidAdsterraZoneKey(HOME_KEY), true);
  assert.equal(isValidAdsterraZoneKey(NEWS_KEY), true);
  assert.equal(isValidAdsterraZoneKey('bad<script>'), false);
});

test('validateSponsorDraft enforces safe URLs and bounds, and getActivePartners sorts active sponsors', () => {
  const bad = validateSponsorDraft({
    name: 'A',
    tagline: 'Test',
    description: '',
    targetUrl: 'javascript:alert(1)',
    logoUrl: '',
    badgeLabel: 'Partenaire',
    placement: 'partners_section',
    active: true,
    priority: 1,
  });
  assert.equal(bad.valid, false);

  const good = validateSponsorDraft({
    name: 'Canal+ Sport',
    tagline: 'Diffuseur officiel des grandes compétitions',
    description: 'Suivez les matchs en direct.',
    targetUrl: 'https://www.canalplus.com/sport',
    logoUrl: 'https://www.canalplus.com/logo.png',
    badgeLabel: 'Sponsor officiel',
    placement: 'partners_section',
    active: true,
    priority: 1,
  });
  assert.equal(good.valid, true);
  assert.equal(good.normalized?.name, 'Canal+ Sport');

  const list: SponsorAd[] = [
    {
      id: 's2',
      name: 'Zeta Sport',
      tagline: 'Partenaire',
      description: '',
      targetUrl: 'https://zeta.example.com',
      logoUrl: '',
      badgeLabel: 'Partenaire officiel',
      placement: 'partners_section',
      category: 'Commerce & Distribution',
      promoOffer: '',
      whatsapp: '',
      offerTier: 'bronze',
      startDate: '',
      endDate: '',
      active: true,
      priority: 5,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 's3',
      name: 'Inactive Co',
      tagline: '',
      description: '',
      targetUrl: 'https://inactive.example.com',
      logoUrl: '',
      badgeLabel: 'Partenaire officiel',
      placement: 'partners_section',
      category: 'Autre',
      promoOffer: '',
      whatsapp: '',
      offerTier: 'custom',
      startDate: '',
      endDate: '',
      active: false,
      priority: 1,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 's1',
      name: 'Alpha Equipement',
      tagline: 'Équipementier',
      description: '',
      targetUrl: 'https://alpha.example.com',
      logoUrl: '',
      badgeLabel: 'Partenaire officiel',
      placement: 'partners_section',
      category: 'Équipementier sportif',
      promoOffer: '-10% sur les maillots',
      whatsapp: '+22370000000',
      offerTier: 'gold',
      startDate: '',
      endDate: '',
      active: true,
      priority: 2,
      createdAt: '',
      updatedAt: '',
    },
  ];
  const active = getActivePartners(list);
  assert.deepEqual(
    active.map((s) => s.id),
    ['s1', 's2']
  );
});

test('splitNewsForInlineAdSlot places inline ad slot cleanly between news groups', () => {
  assert.deepEqual(splitNewsForInlineAdSlot([]), { top: [], bottom: [], hasInlineSlot: false });
  const six = [1, 2, 3, 4, 5, 6];
  assert.deepEqual(splitNewsForInlineAdSlot(six), {
    top: [1, 2, 3],
    bottom: [4, 5, 6],
    hasInlineSlot: true,
  });
  const three = [1, 2, 3];
  assert.deepEqual(splitNewsForInlineAdSlot(three), {
    top: [1, 2],
    bottom: [3],
    hasInlineSlot: true,
  });
});

test('isAdminEmail authorizes exclusively verified admin account coulibalydjouma199@gmail.com and blocks ordinary users', () => {
  assert.equal(ADMIN_EMAIL, 'coulibalydjouma199@gmail.com');
  assert.equal(isAdminEmail('coulibalydjouma199@gmail.com', true), true);
  assert.equal(isAdminEmail('CoulibalyDjouma199@gmail.com', true), true);
  assert.equal(isAdminEmail('coulibalydjouma199@gmail.com', false), false);
  assert.equal(isAdminEmail('coulibalydjouma@gmail.com', true), false);
  assert.equal(isAdminEmail('user@gmail.com', true), false);
  assert.equal(isAdminEmail('other@example.com', true), false);
  assert.equal(isAdminEmail(null, true), false);
  assert.match(buildSponsorDocId('Équipement Mali +!'), /^[a-z0-9_-]+$/);
});

test('formatFirestoreWriteError converts structured permission-denied JSON into clear French guidance', () => {
  const jsonErr = new Error(
    JSON.stringify({
      error: '7 PERMISSION_DENIED: Missing or insufficient permissions.',
      operationType: 'write',
      path: 'ad_slots/home_banner',
      authInfo: { email: 'coulibalydjouma199@gmail.com' },
    })
  );
  const formatted = formatFirestoreWriteError(jsonErr);
  assert.match(formatted, /Permission Firestore refusée/);
  assert.match(formatted, /ad_slots\/home_banner/);
  assert.match(formatted, /coulibalydjouma199@gmail\.com/);
});

