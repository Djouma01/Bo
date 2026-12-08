import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_COMMERCIAL_OFFERS,
  buildRequestDocId,
  buildWhatsAppUrl,
  executeSubmitPartnershipRequest,
  formatFcfaAmount,
  formatPartnerValidityFr,
  getPaymentStatusLabel,
  getRequestStatusLabel,
  isPartnerCurrentlyValid,
  normalizeWhatsAppNumber,
  validateCommercialOfferDraft,
  validateGooglePartnershipAuth,
  validatePartnerContractDraft,
  validatePartnershipRequestDraft,
} from './partners';
import { getActivePartners, isAdminEmail, validateSponsorDraft, type SponsorAd } from './ads';

test('WhatsApp normalizer and URL builder produce safe wa.me links and reject invalid inputs', () => {
  assert.equal(normalizeWhatsAppNumber('+223 70 12 34 56'), '22370123456');
  assert.equal(normalizeWhatsAppNumber('0022370123456'), '22370123456');
  assert.equal(normalizeWhatsAppNumber('12345'), '');
  assert.equal(
    buildWhatsAppUrl('+223 70 12 34 56', 'Bonjour MALI SCORE'),
    'https://wa.me/22370123456?text=Bonjour%20MALI%20SCORE'
  );
  assert.equal(buildWhatsAppUrl('javascript:alert(1)'), null);
});

test('partner validity window and getActivePartners enforce startDate and endDate accurately', () => {
  assert.equal(
    isPartnerCurrentlyValid(
      { active: true, targetUrl: 'https://partner.ml', startDate: '2026-12-01', endDate: '2026-12-31' },
      '2026-12-08'
    ),
    true
  );
  assert.equal(
    isPartnerCurrentlyValid(
      { active: true, targetUrl: 'https://partner.ml', startDate: '2026-12-10', endDate: '2026-12-31' },
      '2026-12-08'
    ),
    false
  );
  assert.equal(
    isPartnerCurrentlyValid(
      { active: true, targetUrl: 'https://partner.ml', startDate: '2026-11-01', endDate: '2026-12-07' },
      '2026-12-08'
    ),
    false
  );
  assert.equal(
    formatPartnerValidityFr('2026-12-08', '2027-03-08'),
    'Valable du 08/12/2026 au 08/03/2027'
  );

  const list: SponsorAd[] = [
    {
      id: 'expired',
      name: 'Expired Co',
      tagline: '',
      description: '',
      targetUrl: 'https://expired.ml',
      logoUrl: '',
      badgeLabel: 'Partenaire officiel',
      placement: 'partners_section',
      category: 'Commerce',
      promoOffer: '',
      whatsapp: '+22370000001',
      offerTier: 'bronze',
      startDate: '2026-01-01',
      endDate: '2026-11-30',
      active: true,
      priority: 1,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'valid',
      name: 'Bamako Mobile',
      tagline: '',
      description: 'Opérateur leader',
      targetUrl: 'https://bamakomobile.ml',
      logoUrl: '',
      badgeLabel: 'Partenaire officiel',
      placement: 'partners_section',
      category: 'Télécommunications',
      promoOffer: '-20% sur les pass data',
      whatsapp: '+22370000002',
      offerTier: 'gold',
      startDate: '2026-12-01',
      endDate: '2027-01-31',
      active: true,
      priority: 2,
      createdAt: '',
      updatedAt: '',
    },
  ];

  const active = getActivePartners(list, '2026-12-08');
  assert.deepEqual(
    active.map((p) => p.id),
    ['valid']
  );
});

test('validatePartnershipRequestDraft validates all 10 required/optional enterprise fields safely', () => {
  const valid = validatePartnershipRequestDraft({
    companyName: 'Mali Telecom Plus',
    contactName: 'Amadou Traoré',
    email: 'amadou@malitelecom.ml',
    whatsapp: '+223 76 11 22 33',
    country: 'Mali',
    city: 'Bamako',
    sector: 'Télécommunications',
    partnershipType: 'gold',
    monthlyBudget: 75000,
    message: 'Nous souhaitons devenir partenaire officiel Or sur MALI SCORE pendant la saison.',
    logoUrl: 'https://malitelecom.ml/logo.png',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.normalized?.companyName, 'Mali Telecom Plus');
  assert.equal(valid.normalized?.monthlyBudget, 75000);

  const badEmail = validatePartnershipRequestDraft({
    companyName: 'Mali Telecom Plus',
    contactName: 'Amadou Traoré',
    email: 'invalid-email',
    whatsapp: '+223 76 11 22 33',
    country: 'Mali',
    city: 'Bamako',
    sector: 'Télécommunications',
    partnershipType: 'silver',
    monthlyBudget: 35000,
    message: 'Message complet de présentation entreprise.',
    logoUrl: '',
  });
  assert.equal(badEmail.valid, false);

  const badLogo = validatePartnershipRequestDraft({
    companyName: 'Mali Telecom Plus',
    contactName: 'Amadou Traoré',
    email: 'amadou@malitelecom.ml',
    whatsapp: '+223 76 11 22 33',
    country: 'Mali',
    city: 'Bamako',
    sector: 'Télécommunications',
    partnershipType: 'bronze',
    monthlyBudget: 15000,
    message: 'Message complet de présentation entreprise.',
    logoUrl: 'javascript:alert(1)',
  });
  assert.equal(badLogo.valid, false);
  assert.match(buildRequestDocId('Mali Telecom +!'), /^req_mali_telecom_[a-z0-9]+$/);
});

test('default commercial offers match 15 000, 35 000, and 75 000 FCFA/mois and validators enforce bounds', () => {
  assert.equal(DEFAULT_COMMERCIAL_OFFERS.bronze.priceFcfa, 15000);
  assert.equal(DEFAULT_COMMERCIAL_OFFERS.silver.priceFcfa, 35000);
  assert.equal(DEFAULT_COMMERCIAL_OFFERS.gold.priceFcfa, 75000);
  assert.equal(formatFcfaAmount(75000), '75 000 FCFA');

  const offerOk = validateCommercialOfferDraft({
    id: 'silver',
    name: 'Offre Argent',
    priceFcfa: 40000,
    periodLabel: 'FCFA / mois',
    tagline: 'Visibilité prioritaire',
    benefits: ['Avantage 1', 'Avantage 2'],
    highlighted: true,
    active: true,
  });
  assert.equal(offerOk.valid, true);
  assert.equal(offerOk.normalized?.priceFcfa, 40000);

  const offerNoBenefits = validateCommercialOfferDraft({
    id: 'bronze',
    name: 'Offre Bronze',
    priceFcfa: 15000,
    periodLabel: 'FCFA / mois',
    tagline: 'Base',
    benefits: [],
    highlighted: false,
    active: true,
  });
  assert.equal(offerNoBenefits.valid, false);

  const contractOk = validatePartnerContractDraft({
    partnerId: 'bamako_mobile',
    contractAmount: 150000,
    paymentStatus: 'deposit_received',
    notes: 'Acompte de 50% reçu par Orange Money',
  });
  assert.equal(contractOk.valid, true);
  assert.equal(getPaymentStatusLabel('deposit_received'), 'Acompte reçu');
  assert.equal(getRequestStatusLabel('pending'), 'En attente');
});

test('validateSponsorDraft rejects endDate earlier than startDate and validates WhatsApp numbers', () => {
  const invalidDates = validateSponsorDraft({
    name: 'Entreprise Test',
    tagline: 'Partenaire',
    description: 'Description courte',
    targetUrl: 'https://test.ml',
    logoUrl: '',
    badgeLabel: 'Partenaire officiel',
    placement: 'partners_section',
    category: 'Commerce & Distribution',
    promoOffer: '-10% pour les supporters',
    whatsapp: '+223 70 00 00 00',
    offerTier: 'silver',
    startDate: '2026-12-20',
    endDate: '2026-12-01',
    active: true,
    priority: 1,
  });
  assert.equal(invalidDates.valid, false);

  const validSponsor = validateSponsorDraft({
    name: 'Entreprise Test',
    tagline: 'Partenaire',
    description: 'Description courte',
    targetUrl: 'https://test.ml',
    logoUrl: '',
    badgeLabel: 'Partenaire officiel',
    placement: 'partners_section',
    category: 'Commerce & Distribution',
    promoOffer: '-10% pour les supporters',
    whatsapp: '+223 70 00 00 00',
    offerTier: 'silver',
    startDate: '2026-12-01',
    endDate: '2026-12-31',
    active: true,
    priority: 1,
  });
  assert.equal(validSponsor.valid, true);
  assert.equal(validSponsor.normalized?.offerTier, 'silver');
});

test('partnership request submission blocks anonymous/unverified/non-Google users and allows verified Google users', async () => {
  const sampleDraft = {
    companyName: 'Mali Telecom Plus',
    contactName: 'Amadou Traoré',
    email: 'amadou@malitelecom.ml',
    whatsapp: '+223 76 11 22 33',
    country: 'Mali',
    city: 'Bamako',
    sector: 'Télécommunications',
    partnershipType: 'silver' as const,
    monthlyBudget: 35000,
    message: 'Demande de partenariat officiel avec notre entreprise basée à Bamako.',
    logoUrl: 'https://malitelecom.ml/logo.png',
  };

  let writeCount = 0;
  const mockWrite = async () => {
    writeCount += 1;
  };

  // Anonymous / null user
  assert.equal(validateGooglePartnershipAuth(null).allowed, false);
  assert.equal(
    validateGooglePartnershipAuth({
      uid: 'anon1',
      isAnonymous: true,
      emailVerified: false,
      providerData: [],
    }).allowed,
    false
  );
  await assert.rejects(
    executeSubmitPartnershipRequest(null, sampleDraft, mockWrite),
    /Google/i
  );
  await assert.rejects(
    executeSubmitPartnershipRequest(
      { uid: 'anon1', isAnonymous: true, emailVerified: true, providerData: [{ providerId: 'google.com' }] },
      sampleDraft,
      mockWrite
    ),
    /Google/i
  );

  // Unverified Google user
  await assert.rejects(
    executeSubmitPartnershipRequest(
      {
        uid: 'u2',
        email: 'user@gmail.com',
        emailVerified: false,
        isAnonymous: false,
        providerData: [{ providerId: 'google.com' }],
      },
      sampleDraft,
      mockWrite
    ),
    /vérifiée/i
  );

  // Non-Google provider (e.g. password)
  await assert.rejects(
    executeSubmitPartnershipRequest(
      {
        uid: 'u3',
        email: 'user@example.com',
        emailVerified: true,
        isAnonymous: false,
        providerData: [{ providerId: 'password' }],
      },
      sampleDraft,
      mockWrite
    ),
    /google\.com/i
  );

  assert.equal(writeCount, 0);

  // Verified Google user succeeds and writes status='pending'
  let capturedPayload: Record<string, unknown> | null = null;
  const reqId = await executeSubmitPartnershipRequest(
    {
      uid: 'google-uid-1',
      email: 'entreprise@gmail.com',
      emailVerified: true,
      isAnonymous: false,
      providerData: [{ providerId: 'google.com' }],
    },
    sampleDraft,
    async (_id, payload) => {
      writeCount += 1;
      capturedPayload = payload as Record<string, unknown>;
    }
  );

  assert.match(reqId, /^req_mali_telecom_plus_/);
  assert.equal(writeCount, 1);
  assert.equal(capturedPayload?.['status'], 'pending');
  assert.equal(capturedPayload?.['companyName'], 'Mali Telecom Plus');
});

test('admin access remains strictly restricted to verified coulibalydjouma199@gmail.com', () => {
  assert.equal(isAdminEmail('coulibalydjouma199@gmail.com', true), true);
  assert.equal(isAdminEmail('coulibalydjouma199@gmail.com', false), false);
  assert.equal(isAdminEmail('autre.utilisateur@gmail.com', true), false);
  assert.equal(isAdminEmail(null, true), false);
});

