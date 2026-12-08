import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  X,
  Plus,
  Pencil,
  Trash2,
  ShieldAlert,
  ShieldCheck,
  LogIn,
  LogOut,
  Handshake,
  Globe,
  CheckCircle2,
  Power,
  Inbox,
  Award,
  MessageCircle,
  Mail,
  MousePointerClick,
  Check,
  Ban,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  formatFirestoreWriteError,
  getWebAdSlotDimensions,
  isAdminEmail,
  validateWebAdSlotDraft,
  type SponsorAd,
  type SponsorDraftInput,
  type SponsorPlacement,
  type WebAdSlotConfig,
  type WebAdSlotId,
} from '../lib/ads';
import {
  PARTNER_CATEGORIES,
  buildWhatsAppUrl,
  formatFcfaAmount,
  formatPartnerValidityFr,
  getPartnershipTypeLabel,
  getPaymentStatusLabel,
  getRequestStatusLabel,
  getTodayYmd,
  isPartnerCurrentlyValid,
  type CommercialOffer,
  type CommercialOfferId,
  type PartnerClickStats,
  type PartnerContract,
  type PartnershipRequest,
  type PartnershipRequestStatus,
  type PartnershipTierId,
  type PaymentStatus,
} from '../lib/partners';
import { BRAND_LOGO_SRC, BRAND_NAME, BRAND_SLOGAN } from '../lib/brand';

interface AdminAdsModalProps {
  onClose: () => void;
  user: User | null;
  authLoading: boolean;
  onSignInGoogle: () => Promise<User | null | void>;
  onSignOut: () => Promise<void>;
  sponsors: SponsorAd[];
  offers: Record<CommercialOfferId, CommercialOffer>;
  requests: PartnershipRequest[];
  contracts: Record<string, PartnerContract>;
  clickStats: Record<string, PartnerClickStats>;
  webAdSlots: Record<WebAdSlotId, WebAdSlotConfig>;
  onSaveSponsor: (
    draft: SponsorDraftInput,
    contractDraft: { contractAmount: number | string; paymentStatus: PaymentStatus; notes?: string },
    existing?: SponsorAd
  ) => Promise<void>;
  onToggleSponsorActive: (sponsor: SponsorAd, nextActive: boolean) => Promise<void>;
  onDeleteSponsor: (sponsorId: string) => Promise<void>;
  onUpdateRequestStatus: (
    requestId: string,
    status: PartnershipRequestStatus
  ) => Promise<void>;
  onDeleteRequest: (requestId: string) => Promise<void>;
  onSaveCommercialOffer: (draft: {
    id: CommercialOfferId;
    name: string;
    priceFcfa: number | string;
    periodLabel: string;
    tagline: string;
    benefits: string[];
    highlighted: boolean;
    active: boolean;
  }) => Promise<void>;
  onSaveWebAdSlot: (input: {
    id: WebAdSlotId;
    publisherValidated: boolean;
    enabled: boolean;
    zoneKey: string;
    scriptUrl: string;
  }) => Promise<void>;
}

interface PartnerEditorState extends SponsorDraftInput {
  contractAmount: number | string;
  paymentStatus: PaymentStatus;
  contractNotes: string;
}

const EMPTY_FORM: PartnerEditorState = {
  name: '',
  tagline: '',
  description: '',
  targetUrl: '',
  logoUrl: '',
  badgeLabel: 'Partenaire officiel',
  placement: 'partners_section',
  category: PARTNER_CATEGORIES[0],
  promoOffer: '',
  whatsapp: '',
  offerTier: 'silver',
  startDate: '',
  endDate: '',
  active: true,
  priority: 1,
  contractAmount: 35000,
  paymentStatus: 'unpaid',
  contractNotes: '',
};

function addDaysToYmd(baseYmd: string, days: number): string {
  const [y, m, d] = baseYmd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export const AdminAdsModal: React.FC<AdminAdsModalProps> = ({
  onClose,
  user,
  authLoading,
  onSignInGoogle,
  onSignOut,
  sponsors,
  offers,
  requests,
  contracts,
  clickStats,
  webAdSlots,
  onSaveSponsor,
  onToggleSponsorActive,
  onDeleteSponsor,
  onUpdateRequestStatus,
  onDeleteRequest,
  onSaveCommercialOffer,
  onSaveWebAdSlot,
}) => {
  const [section, setSection] = useState<'sponsors' | 'requests' | 'offers' | 'adsterra'>(
    'sponsors'
  );
  const [editingSponsor, setEditingSponsor] = useState<SponsorAd | null>(null);
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [form, setForm] = useState<PartnerEditorState>(EMPTY_FORM);
  const [savingSponsor, setSavingSponsor] = useState<boolean>(false);
  const [sponsorError, setSponsorError] = useState<string | null>(null);
  const [sponsorSuccess, setSponsorSuccess] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [requestFilter, setRequestFilter] = useState<'all' | PartnershipRequestStatus>('all');
  const [requestNotice, setRequestNotice] = useState<string | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);

  const isAdmin = isAdminEmail(user?.email, user?.emailVerified);
  const pendingRequestsCount = requests.filter((r) => r.status === 'pending').length;

  const totalClicksAll = Object.values(clickStats).reduce(
    (sum, st) => sum + (st.websiteClicks || 0) + (st.whatsappClicks || 0),
    0
  );
  const activeValidCount = sponsors.filter((sp) => isPartnerCurrentlyValid(sp)).length;

  const handleGoogleSignIn = async () => {
    setAuthNotice(null);
    try {
      const signedInUser = await onSignInGoogle();
      if (!signedInUser) {
        setAuthNotice(
          'Connexion Google annulée ou fenêtre fermée avant la validation. Cliquez à nouveau pour vous connecter.'
        );
      }
    } catch (err: any) {
      setAuthNotice(err?.message || 'Connexion Google impossible pour le moment.');
    }
  };

  const openCreateForm = () => {
    const today = getTodayYmd();
    setEditingSponsor(null);
    setForm({
      ...EMPTY_FORM,
      priority: sponsors.length + 1,
      startDate: today,
      endDate: addDaysToYmd(today, 30),
    });
    setSponsorError(null);
    setSponsorSuccess(null);
    setFormOpen(true);
  };

  const openEditForm = (sp: SponsorAd) => {
    const contract = contracts[sp.id];
    setEditingSponsor(sp);
    setForm({
      id: sp.id,
      name: sp.name,
      tagline: sp.tagline,
      description: sp.description,
      targetUrl: sp.targetUrl,
      logoUrl: sp.logoUrl,
      badgeLabel: sp.badgeLabel || 'Partenaire officiel',
      placement: sp.placement,
      category: sp.category || PARTNER_CATEGORIES[0],
      promoOffer: sp.promoOffer || '',
      whatsapp: sp.whatsapp || '',
      offerTier: sp.offerTier || 'custom',
      startDate: sp.startDate || '',
      endDate: sp.endDate || '',
      active: sp.active,
      priority: sp.priority,
      contractAmount: contract?.contractAmount ?? 0,
      paymentStatus: contract?.paymentStatus ?? 'unpaid',
      contractNotes: contract?.notes ?? '',
    });
    setSponsorError(null);
    setSponsorSuccess(null);
    setFormOpen(true);
  };

  const handleAcceptAndPrefillPartner = async (req: PartnershipRequest) => {
    setRequestError(null);
    setRequestNotice(null);
    setBusyId(req.id);
    try {
      await onUpdateRequestStatus(req.id, 'accepted');
      const today = getTodayYmd();
      setEditingSponsor(null);
      setForm({
        ...EMPTY_FORM,
        name: req.companyName,
        tagline: `${req.sector} · ${req.city}, ${req.country}`,
        description: req.message.slice(0, 280),
        targetUrl: 'https://',
        logoUrl: req.logoUrl || '',
        badgeLabel: 'Partenaire officiel',
        placement: 'partners_section',
        category: req.sector || PARTNER_CATEGORIES[0],
        promoOffer: '',
        whatsapp: req.whatsapp,
        offerTier: req.partnershipType,
        startDate: today,
        endDate: addDaysToYmd(today, 30),
        active: true,
        priority: sponsors.length + 1,
        contractAmount: req.monthlyBudget || 0,
        paymentStatus: 'unpaid',
        contractNotes: `Responsable : ${req.contactName} (${req.email})`,
      });
      setSponsorError(null);
      setSponsorSuccess(
        `Demande de « ${req.companyName} » acceptée. Complétez l'URL du site web puis enregistrez pour publier.`
      );
      setFormOpen(true);
      setSection('sponsors');
    } catch (err: any) {
      setRequestError(formatFirestoreWriteError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleRequestStatus = async (req: PartnershipRequest, status: PartnershipRequestStatus) => {
    setRequestError(null);
    setRequestNotice(null);
    setBusyId(req.id);
    try {
      await onUpdateRequestStatus(req.id, status);
      setRequestNotice(
        `Demande de « ${req.companyName} » marquée : ${getRequestStatusLabel(status)}.`
      );
    } catch (err: any) {
      setRequestError(formatFirestoreWriteError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteRequest = async (reqId: string) => {
    setRequestError(null);
    setRequestNotice(null);
    setBusyId(reqId);
    try {
      await onDeleteRequest(reqId);
      setConfirmDeleteId(null);
      setRequestNotice('Demande supprimée.');
    } catch (err: any) {
      setRequestError(formatFirestoreWriteError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSponsorError(null);
    setSponsorSuccess(null);
    setSavingSponsor(true);
    try {
      await onSaveSponsor(
        {
          id: form.id,
          name: form.name,
          tagline: form.tagline,
          description: form.description,
          targetUrl: form.targetUrl,
          logoUrl: form.logoUrl,
          badgeLabel: form.badgeLabel,
          placement: form.placement,
          category: form.category,
          promoOffer: form.promoOffer,
          whatsapp: form.whatsapp,
          offerTier: form.offerTier,
          startDate: form.startDate,
          endDate: form.endDate,
          active: form.active,
          priority: form.priority,
        },
        {
          contractAmount: form.contractAmount,
          paymentStatus: form.paymentStatus,
          notes: form.contractNotes,
        },
        editingSponsor ?? undefined
      );
      setFormOpen(false);
      setEditingSponsor(null);
      setForm(EMPTY_FORM);
      setSponsorSuccess(
        editingSponsor
          ? 'Partenaire et contrat mis à jour avec succès.'
          : 'Nouveau partenaire officiel enregistré.'
      );
    } catch (err: any) {
      setSponsorError(formatFirestoreWriteError(err));
    } finally {
      setSavingSponsor(false);
    }
  };

  const handleToggle = async (sp: SponsorAd) => {
    setSponsorError(null);
    setSponsorSuccess(null);
    setBusyId(sp.id);
    try {
      await onToggleSponsorActive(sp, !sp.active);
    } catch (err: any) {
      setSponsorError(formatFirestoreWriteError(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (sponsorId: string) => {
    setSponsorError(null);
    setSponsorSuccess(null);
    setBusyId(sponsorId);
    try {
      await onDeleteSponsor(sponsorId);
      setConfirmDeleteId(null);
      setSponsorSuccess('Partenaire supprimé.');
    } catch (err: any) {
      setSponsorError(formatFirestoreWriteError(err));
    } finally {
      setBusyId(null);
    }
  };

  const filteredRequests =
    requestFilter === 'all'
      ? requests
      : requests.filter((r) => r.status === requestFilter);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-ads-modal-title"
      data-testid="admin-ads-modal"
    >
      <div className="w-full sm:max-w-4xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0F0F16] border border-white/10 overflow-hidden shadow-2xl">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#14B53A] via-[#FCD116] to-[#CE1126] shrink-0" />
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8 shrink-0">
          <div className="min-w-0">
            <h2 id="admin-ads-modal-title" className="text-base font-semibold text-white truncate">
              Administration · {BRAND_NAME}
            </h2>
            <p className="text-xs text-zinc-400 truncate">
              Partenaires officiels, demandes, offres commerciales et régie Adsterra
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le panneau administrateur"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/8 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Authentication Gate */}
          {!user ? (
            <div className="rounded-2xl bg-[#151520] border border-emerald-500/25 p-6 text-center space-y-4">
              <img
                src={BRAND_LOGO_SRC}
                alt={`Logo ${BRAND_NAME}`}
                className="w-16 h-16 rounded-2xl object-cover mx-auto border border-emerald-500/40"
              />
              <div className="space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  {BRAND_NAME} · {BRAND_SLOGAN}
                </p>
                <h3 className="text-base font-semibold text-white flex items-center justify-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                  Connexion administrateur requise
                </h3>
                <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
                  Connectez-vous avec le compte Google administrateur ({ADMIN_EMAIL}) pour gérer les partenaires officiels, consulter les demandes et contrats, éditer les offres ou configurer Adsterra.
                </p>
              </div>
              {authNotice && (
                <p
                  role="status"
                  className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-xl px-3 py-2 max-w-md mx-auto"
                >
                  {authNotice}
                </p>
              )}
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>{authLoading ? 'Connexion...' : 'Se connecter avec Google'}</span>
              </button>
            </div>
          ) : !isAdmin ? (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-5 space-y-3">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-amber-200">
                    Accès réservé à l&apos;administrateur
                  </h3>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Vous êtes actuellement connecté en tant que{' '}
                    <strong className="text-white">{user.email}</strong>. Seul le compte administrateur vérifié{' '}
                    <span className="font-mono text-amber-300">{ADMIN_EMAIL}</span> est autorisé à gérer les partenaires, les paiements et la régie publicitaire.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignOut}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white/8 hover:bg-white/12 text-xs font-medium text-white inline-flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Se déconnecter et changer de compte</span>
              </button>
            </div>
          ) : (
            <>
              {/* Admin Status Bar */}
              <div className="rounded-2xl bg-[#151520] border border-emerald-500/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="text-zinc-200">
                    Administrateur vérifié :{' '}
                    <strong className="text-white">{user.email}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Déconnexion</span>
                </button>
              </div>

              {/* Section Switcher */}
              <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-white/8 no-scrollbar">
                <button
                  type="button"
                  onClick={() => setSection('sponsors')}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    section === 'sponsors'
                      ? 'bg-[#14B53A] text-white'
                      : 'bg-[#151520] border border-white/8 text-zinc-300 hover:text-white'
                  }`}
                >
                  <Handshake className="w-4 h-4" />
                  <span>Partenaires ({sponsors.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSection('requests')}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    section === 'requests'
                      ? 'bg-[#14B53A] text-white'
                      : 'bg-[#151520] border border-white/8 text-zinc-300 hover:text-white'
                  }`}
                >
                  <Inbox className="w-4 h-4" />
                  <span>
                    Demandes ({requests.length}
                    {pendingRequestsCount > 0 ? ` · ${pendingRequestsCount} en attente` : ''})
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setSection('offers')}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    section === 'offers'
                      ? 'bg-[#14B53A] text-white'
                      : 'bg-[#151520] border border-white/8 text-zinc-300 hover:text-white'
                  }`}
                >
                  <Award className="w-4 h-4" />
                  <span>Offres (3)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSection('adsterra')}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    section === 'adsterra'
                      ? 'bg-[#14B53A] text-white'
                      : 'bg-[#151520] border border-white/8 text-zinc-300 hover:text-white'
                  }`}
                >
                  <Globe className="w-4 h-4" />
                  <span>Régie Web (Adsterra)</span>
                </button>
              </div>

              {/* 1. PARTENAIRES OFFICIELS + CONTRATS + CLICS */}
              {section === 'sponsors' && (
                <div className="space-y-4">
                  {/* KPI Strip */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl bg-[#151520] border border-white/8 p-3">
                      <p className="text-[11px] text-zinc-400">Partenaires actifs</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                        {activeValidCount} / {sponsors.length}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#151520] border border-white/8 p-3">
                      <p className="text-[11px] text-zinc-400">Demandes en attente</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-[#FCD116] mt-0.5">
                        {pendingRequestsCount}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#151520] border border-white/8 p-3">
                      <p className="text-[11px] text-zinc-400">Clics totaux générés</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-emerald-300 mt-0.5">
                        {totalClicksAll}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Partenaires officiels &amp; suivi contrats
                      </h3>
                      <p className="text-xs text-zinc-400">
                        Ajoutez un partenaire, définissez ses dates, montant, paiement et suivez ses clics.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openCreateForm}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-[#14B53A] hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Ajouter un partenaire</span>
                    </button>
                  </div>

                  {sponsorError && (
                    <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
                      {sponsorError}
                    </div>
                  )}

                  {sponsorSuccess && (
                    <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200">
                      {sponsorSuccess}
                    </div>
                  )}

                  {formOpen && (
                    <form
                      onSubmit={handleSubmitSponsor}
                      className="p-4 rounded-2xl bg-[#151520] border border-emerald-500/35 space-y-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-white">
                          {editingSponsor
                            ? `Modifier « ${editingSponsor.name} »`
                            : 'Nouveau partenaire officiel'}
                        </h4>
                        <button
                          type="button"
                          onClick={() => setFormOpen(false)}
                          className="text-xs text-zinc-400 hover:text-white"
                        >
                          Annuler
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Nom de l&apos;entreprise *</span>
                          <input
                            type="text"
                            required
                            maxLength={80}
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            placeholder="Ex. Orange Mali"
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Catégorie d&apos;activité *</span>
                          <select
                            value={form.category || PARTNER_CATEGORIES[0]}
                            onChange={(e) => setForm({ ...form, category: e.target.value })}
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm"
                          >
                            {PARTNER_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Badge officiel</span>
                          <input
                            type="text"
                            maxLength={32}
                            value={form.badgeLabel}
                            onChange={(e) => setForm({ ...form, badgeLabel: e.target.value })}
                            placeholder="Partenaire officiel"
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Offre commerciale</span>
                          <select
                            value={form.offerTier || 'custom'}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                offerTier: e.target.value as PartnershipTierId,
                              })
                            }
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm"
                          >
                            <option value="bronze">Offre Bronze ({formatFcfaAmount(offers.bronze.priceFcfa)}/mois)</option>
                            <option value="silver">Offre Argent ({formatFcfaAmount(offers.silver.priceFcfa)}/mois)</option>
                            <option value="gold">Offre Or ({formatFcfaAmount(offers.gold.priceFcfa)}/mois)</option>
                            <option value="custom">Partenariat sur mesure</option>
                          </select>
                        </label>
                      </div>

                      <label className="block space-y-1 text-xs">
                        <span className="text-zinc-300 font-medium">Offre promotionnelle affichée</span>
                        <input
                          type="text"
                          maxLength={140}
                          value={form.promoOffer || ''}
                          onChange={(e) => setForm({ ...form, promoOffer: e.target.value })}
                          placeholder="Ex. -15% sur tous les achats avec le code MALISCORE"
                          className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                        />
                      </label>

                      <label className="block space-y-1 text-xs">
                        <span className="text-zinc-300 font-medium">Description de l&apos;entreprise</span>
                        <textarea
                          rows={2}
                          maxLength={280}
                          value={form.description}
                          onChange={(e) => setForm({ ...form, description: e.target.value })}
                          placeholder="Présentation de l'entreprise et de ses services..."
                          className="w-full p-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Site web (https://) *</span>
                          <input
                            type="url"
                            required
                            maxLength={500}
                            value={form.targetUrl}
                            onChange={(e) => setForm({ ...form, targetUrl: e.target.value })}
                            placeholder="https://partenaire.com"
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Numéro WhatsApp</span>
                          <input
                            type="tel"
                            maxLength={32}
                            value={form.whatsapp || ''}
                            onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                            placeholder="+223 70 00 00 00"
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Logo (URL https://)</span>
                          <input
                            type="url"
                            maxLength={500}
                            value={form.logoUrl}
                            onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                            placeholder="https://partenaire.com/logo.png"
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Date de début</span>
                          <input
                            type="date"
                            value={form.startDate || ''}
                            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Date de fin</span>
                          <input
                            type="date"
                            value={form.endDate || ''}
                            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Montant contrat (FCFA)</span>
                          <input
                            type="number"
                            min={0}
                            max={100000000}
                            value={form.contractAmount}
                            onChange={(e) =>
                              setForm({ ...form, contractAmount: e.target.value })
                            }
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm font-mono tabular-nums"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Statut du paiement</span>
                          <select
                            value={form.paymentStatus}
                            onChange={(e) =>
                              setForm({
                                ...form,
                                paymentStatus: e.target.value as PaymentStatus,
                              })
                            }
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm"
                          >
                            <option value="unpaid">Non payé</option>
                            <option value="deposit_received">Acompte reçu</option>
                            <option value="paid">Payé</option>
                          </select>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <label className="space-y-1 text-xs sm:col-span-1">
                          <span className="text-zinc-300 font-medium">Priorité (1 = premier)</span>
                          <input
                            type="number"
                            min={1}
                            max={999}
                            value={form.priority}
                            onChange={(e) =>
                              setForm({ ...form, priority: Number(e.target.value || 1) })
                            }
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm"
                          />
                        </label>

                        <label className="space-y-1 text-xs sm:col-span-1">
                          <span className="text-zinc-300 font-medium">Note privée contrat</span>
                          <input
                            type="text"
                            maxLength={300}
                            value={form.contractNotes}
                            onChange={(e) => setForm({ ...form, contractNotes: e.target.value })}
                            placeholder="Réf. facture / contact interne"
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm"
                          />
                        </label>

                        <label className="min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 flex items-center justify-between gap-2 text-xs text-zinc-200 cursor-pointer">
                          <span>Actif immédiatement</span>
                          <input
                            type="checkbox"
                            checked={form.active}
                            onChange={(e) => setForm({ ...form, active: e.target.checked })}
                            className="w-4 h-4 accent-emerald-500"
                          />
                        </label>
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setFormOpen(false)}
                          className="min-h-[40px] px-4 py-2 rounded-xl bg-white/6 hover:bg-white/10 text-xs font-medium text-zinc-300"
                        >
                          Annuler
                        </button>
                        <button
                          type="submit"
                          disabled={savingSponsor}
                          className="min-h-[40px] px-5 py-2 rounded-xl bg-[#14B53A] hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold"
                        >
                          {savingSponsor ? 'Enregistrement...' : 'Enregistrer'}
                        </button>
                      </div>
                    </form>
                  )}

                  {sponsors.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-[#151520] border border-white/8 text-center text-xs text-zinc-400">
                      Aucun partenaire enregistré pour l&apos;instant. Cliquez sur « Ajouter un partenaire » ou acceptez une demande reçue.
                    </div>
                  ) : (
                    <ul className="space-y-2.5">
                      {sponsors.map((sp) => {
                        const contract = contracts[sp.id];
                        const stats = clickStats[sp.id];
                        const siteClicks = stats?.websiteClicks ?? 0;
                        const waClicks = stats?.whatsappClicks ?? 0;
                        const isCurrentlyLive = isPartnerCurrentlyValid(sp);
                        const paymentStatus: PaymentStatus = contract?.paymentStatus || 'unpaid';

                        return (
                          <li
                            key={sp.id}
                            className="p-3.5 rounded-2xl bg-[#151520] border border-white/8 flex flex-col gap-3"
                          >
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                              <div className="min-w-0 space-y-1.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-sm font-semibold text-white truncate">
                                    {sp.name}
                                  </span>
                                  <span
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                                      isCurrentlyLive
                                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                        : sp.active
                                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                        : 'bg-zinc-700/30 text-zinc-400 border border-white/10'
                                    }`}
                                  >
                                    {isCurrentlyLive
                                      ? 'Actif'
                                      : sp.active
                                      ? 'Hors dates'
                                      : 'Désactivé'}
                                  </span>
                                  <span className="text-[11px] font-mono text-zinc-500">
                                    #{sp.priority}
                                  </span>
                                  {sp.category && (
                                    <span className="text-[11px] text-zinc-400">
                                      · {sp.category}
                                    </span>
                                  )}
                                </div>

                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
                                  <span>{formatPartnerValidityFr(sp.startDate, sp.endDate)}</span>
                                  <span>·</span>
                                  <span className="font-mono text-zinc-200 tabular-nums">
                                    Contrat : {formatFcfaAmount(contract?.contractAmount ?? 0)}
                                  </span>
                                  <span
                                    className={`font-semibold ${
                                      paymentStatus === 'paid'
                                        ? 'text-emerald-300'
                                        : paymentStatus === 'deposit_received'
                                        ? 'text-[#FCD116]'
                                        : 'text-rose-300'
                                    }`}
                                  >
                                    ({getPaymentStatusLabel(paymentStatus)})
                                  </span>
                                </div>

                                <div className="flex items-center gap-3 text-[11px] text-zinc-300 font-mono tabular-nums">
                                  <span className="inline-flex items-center gap-1 text-emerald-300">
                                    <MousePointerClick className="w-3.5 h-3.5" aria-hidden="true" />
                                    Clics : {siteClicks + waClicks}
                                  </span>
                                  <span className="text-zinc-400">Site : {siteClicks}</span>
                                  <span className="text-zinc-400">WhatsApp : {waClicks}</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                <button
                                  type="button"
                                  disabled={busyId === sp.id}
                                  onClick={() => handleToggle(sp)}
                                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                                    sp.active
                                      ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/30'
                                      : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/30'
                                  }`}
                                >
                                  <Power className="w-3.5 h-3.5" />
                                  <span>{sp.active ? 'Désactiver' : 'Activer'}</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => openEditForm(sp)}
                                  aria-label={`Modifier ${sp.name}`}
                                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Modifier</span>
                                </button>

                                {confirmDeleteId === sp.id ? (
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={busyId === sp.id}
                                      onClick={() => handleDelete(sp.id)}
                                      className="min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
                                    >
                                      Confirmer
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-white/6 text-xs text-zinc-300"
                                    >
                                      Non
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(sp.id)}
                                    aria-label={`Supprimer ${sp.name}`}
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-300 inline-flex items-center gap-1.5"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Supprimer</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {/* 2. DEMANDES REÇUES */}
              {section === 'requests' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Demandes de partenariat reçues
                      </h3>
                      <p className="text-xs text-zinc-400">
                        Acceptez, refusez ou contactez directement les entreprises candidates.
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {(
                        [
                          { id: 'all', label: 'Toutes' },
                          { id: 'pending', label: 'En attente' },
                          { id: 'accepted', label: 'Acceptées' },
                          { id: 'rejected', label: 'Refusées' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setRequestFilter(tab.id)}
                          className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-medium transition-colors ${
                            requestFilter === tab.id
                              ? 'bg-[#14B53A] text-white'
                              : 'bg-[#151520] border border-white/10 text-zinc-300'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {requestError && (
                    <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
                      {requestError}
                    </div>
                  )}

                  {requestNotice && (
                    <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs text-emerald-200">
                      {requestNotice}
                    </div>
                  )}

                  {filteredRequests.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-[#151520] border border-white/8 text-center text-xs text-zinc-400">
                      Aucune demande de partenariat dans cette catégorie pour le moment.
                    </div>
                  ) : (
                    <ul className="space-y-3">
                      {filteredRequests.map((req) => {
                        const waUrl = buildWhatsAppUrl(
                          req.whatsapp,
                          `Bonjour ${req.contactName}, suite à votre demande de partenariat pour ${req.companyName} sur MALI SCORE...`
                        );
                        return (
                          <li
                            key={req.id}
                            className="p-4 rounded-2xl bg-[#151520] border border-white/8 space-y-3"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h4 className="text-sm font-semibold text-white">
                                    {req.companyName}
                                  </h4>
                                  <span
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                                      req.status === 'accepted'
                                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                        : req.status === 'rejected'
                                        ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                    }`}
                                  >
                                    {getRequestStatusLabel(req.status)}
                                  </span>
                                </div>
                                <p className="text-xs text-zinc-300">
                                  Responsable : <strong className="text-white">{req.contactName}</strong> ·{' '}
                                  {req.city}, {req.country} · {req.sector}
                                </p>
                                <p className="text-xs text-zinc-400">
                                  {getPartnershipTypeLabel(req.partnershipType)} · Budget envisagé :{' '}
                                  <span className="font-mono text-emerald-300 tabular-nums">
                                    {formatFcfaAmount(req.monthlyBudget)}/mois
                                  </span>
                                </p>
                              </div>

                              <div className="text-[11px] font-mono text-zinc-500">
                                {req.createdAt
                                  ? new Date(req.createdAt).toLocaleDateString('fr-FR')
                                  : ''}
                              </div>
                            </div>

                            <p className="text-xs text-zinc-300 leading-relaxed bg-[#09090E] rounded-xl p-3 border border-white/6">
                              {req.message}
                            </p>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                {waUrl && (
                                  <a
                                    href={waUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#14B53A]/15 hover:bg-[#14B53A]/25 border border-[#14B53A]/35 text-emerald-200 text-xs font-medium inline-flex items-center gap-1.5"
                                  >
                                    <MessageCircle className="w-3.5 h-3.5" />
                                    <span>Contacter WhatsApp</span>
                                  </a>
                                )}
                                <a
                                  href={`mailto:${req.email}`}
                                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/6 hover:bg-white/12 text-zinc-200 text-xs font-medium inline-flex items-center gap-1.5"
                                >
                                  <Mail className="w-3.5 h-3.5" />
                                  <span>E-mail</span>
                                </a>
                              </div>

                              <div className="flex items-center gap-2 flex-wrap">
                                <button
                                  type="button"
                                  disabled={busyId === req.id}
                                  onClick={() => handleAcceptAndPrefillPartner(req)}
                                  className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#14B53A] hover:bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Accepter &amp; créer fiche</span>
                                </button>

                                {req.status !== 'rejected' && (
                                  <button
                                    type="button"
                                    disabled={busyId === req.id}
                                    onClick={() => handleRequestStatus(req, 'rejected')}
                                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-200 text-xs font-medium inline-flex items-center gap-1.5"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                    <span>Refuser</span>
                                  </button>
                                )}

                                {confirmDeleteId === req.id ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteRequest(req.id)}
                                      className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-rose-600 text-xs font-semibold text-white"
                                    >
                                      Confirmer
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="min-h-[36px] px-2 py-1.5 rounded-xl bg-white/6 text-xs text-zinc-300"
                                    >
                                      Non
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(req.id)}
                                    aria-label={`Supprimer la demande de ${req.companyName}`}
                                    className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              )}

              {/* 3. OFFRES COMMERCIALES (Bronze, Argent, Or) */}
              {section === 'offers' && (
                <div className="space-y-4">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      Offres commerciales modifiables
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Modifiez les tarifs mensuels (FCFA) et les avantages affichés aux entreprises pour Bronze, Argent et Or.
                    </p>
                  </div>

                  {(['bronze', 'silver', 'gold'] as CommercialOfferId[]).map((offerId) => (
                    <CommercialOfferEditorCard
                      key={offerId}
                      offer={offers[offerId]}
                      onSave={onSaveCommercialOffer}
                    />
                  ))}
                </div>
              )}

              {/* 4. RÉGIE WEB ADSTERRA (CONSERVÉE INTACTE) */}
              {section === 'adsterra' && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-emerald-950/25 border border-emerald-500/25 text-xs text-zinc-300 leading-relaxed">
                    <strong className="text-white">Mode sécurisé Adsterra :</strong> Aucune publicité réelle ne s&apos;affiche ni aucun script externe n&apos;est chargé tant que votre compte éditeur n&apos;est pas marqué <strong>validé</strong> avec vos codes officiels. En attendant, les emplacements restent vides.
                  </div>

                  {(['home_banner', 'news_inline'] as WebAdSlotId[]).map((slotId) => {
                    const otherSlotId: WebAdSlotId =
                      slotId === 'home_banner' ? 'news_inline' : 'home_banner';
                    return (
                      <AdSlotEditorCard
                        key={slotId}
                        slot={webAdSlots[slotId]}
                        otherSlot={webAdSlots[otherSlotId]}
                        onSave={onSaveWebAdSlot}
                      />
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const CommercialOfferEditorCard: React.FC<{
  offer: CommercialOffer;
  onSave: AdminAdsModalProps['onSaveCommercialOffer'];
}> = ({ offer, onSave }) => {
  const [name, setName] = useState(offer.name);
  const [priceFcfa, setPriceFcfa] = useState(String(offer.priceFcfa));
  const [periodLabel, setPeriodLabel] = useState(offer.periodLabel);
  const [tagline, setTagline] = useState(offer.tagline);
  const [benefitsText, setBenefitsText] = useState(offer.benefits.join('\n'));
  const [highlighted, setHighlighted] = useState(offer.highlighted);
  const [active, setActive] = useState(offer.active);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setName(offer.name);
    setPriceFcfa(String(offer.priceFcfa));
    setPeriodLabel(offer.periodLabel);
    setTagline(offer.tagline);
    setBenefitsText(offer.benefits.join('\n'));
    setHighlighted(offer.highlighted);
    setActive(offer.active);
  }, [offer]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      await onSave({
        id: offer.id,
        name,
        priceFcfa,
        periodLabel,
        tagline,
        benefits: benefitsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
        highlighted,
        active,
      });
      setSavedMsg(`${name} mise à jour.`);
    } catch (err: any) {
      setError(formatFirestoreWriteError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 rounded-2xl bg-[#151520] border border-white/8 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-white">
          {offer.name}{' '}
          <span className="font-mono text-xs text-[#FCD116]">
            ({formatFcfaAmount(Number(priceFcfa) || 0)}/mois)
          </span>
        </h4>
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-zinc-300 font-medium">Nom de l&apos;offre</span>
          <input
            type="text"
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[38px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-xs"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-300 font-medium">Tarif mensuel (FCFA)</span>
          <input
            type="number"
            required
            min={0}
            max={50000000}
            value={priceFcfa}
            onChange={(e) => setPriceFcfa(e.target.value)}
            className="w-full min-h-[38px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-xs font-mono tabular-nums"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-300 font-medium">Libellé période</span>
          <input
            type="text"
            required
            maxLength={32}
            value={periodLabel}
            onChange={(e) => setPeriodLabel(e.target.value)}
            className="w-full min-h-[38px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-xs"
          />
        </label>
      </div>

      <label className="block space-y-1 text-xs">
        <span className="text-zinc-300 font-medium">Description courte</span>
        <input
          type="text"
          maxLength={140}
          value={tagline}
          onChange={(e) => setTagline(e.target.value)}
          className="w-full min-h-[38px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-xs"
        />
      </label>

      <label className="block space-y-1 text-xs">
        <span className="text-zinc-300 font-medium">
          Avantages inclus (1 par ligne, max 8)
        </span>
        <textarea
          rows={3}
          value={benefitsText}
          onChange={(e) => setBenefitsText(e.target.value)}
          className="w-full p-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-xs"
        />
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-4 text-xs text-zinc-300">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="w-4 h-4 accent-emerald-500"
            />
            <span>Offre visible</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={highlighted}
              onChange={(e) => setHighlighted(e.target.checked)}
              className="w-4 h-4 accent-emerald-500"
            />
            <span>Recommandée</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[36px] px-4 py-1.5 rounded-xl bg-[#14B53A] hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold"
        >
          {saving ? 'Sauvegarde...' : 'Enregistrer'}
        </button>
      </div>
    </form>
  );
};

const AdSlotEditorCard: React.FC<{
  slot: WebAdSlotConfig;
  otherSlot: WebAdSlotConfig;
  onSave: AdminAdsModalProps['onSaveWebAdSlot'];
}> = ({ slot, otherSlot, onSave }) => {
  const [publisherValidated, setPublisherValidated] = useState(slot.publisherValidated);
  const [enabled, setEnabled] = useState(slot.enabled);
  const [zoneKey, setZoneKey] = useState(slot.zoneKey);
  const [scriptUrl, setScriptUrl] = useState(slot.scriptUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    setPublisherValidated(slot.publisherValidated);
    setEnabled(slot.enabled);
    setZoneKey(slot.zoneKey);
    setScriptUrl(slot.scriptUrl);
  }, [
    slot.id,
    slot.publisherValidated,
    slot.enabled,
    slot.zoneKey,
    slot.scriptUrl,
    slot.updatedAt,
  ]);

  const dims = getWebAdSlotDimensions(slot.id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);

    const check = validateWebAdSlotDraft(
      {
        id: slot.id,
        publisherValidated,
        enabled,
        zoneKey,
        scriptUrl,
      },
      otherSlot
    );

    if (!check.valid || !check.normalized) {
      setError(check.error || 'Configuration Adsterra invalide.');
      return;
    }

    setSaving(true);
    try {
      await onSave(check.normalized);
      setSavedMsg(
        `Configuration « ${slot.label} » (${dims.width} × ${dims.height}) enregistrée.`
      );
    } catch (err: any) {
      setError(formatFirestoreWriteError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      data-testid={`ad-slot-form-${slot.id}`}
      className="p-4 rounded-2xl bg-[#151520] border border-white/8 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-white">{slot.label}</h4>
          <p className="text-[11px] text-zinc-400">
            Emplacement : <span className="font-mono text-zinc-300">{slot.id}</span> · Régie : Adsterra · Format :{' '}
            <strong className="text-zinc-200">{slot.formatLabel}</strong> ({dims.width} × {dims.height})
          </p>
        </div>
        <span
          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
            slot.publisherValidated && slot.enabled
              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              : 'bg-zinc-700/30 text-zinc-300 border border-white/10'
          }`}
        >
          {slot.publisherValidated && slot.enabled ? 'Actif' : 'Emplacement vide'}
        </span>
      </div>

      {error && (
        <div
          role="alert"
          className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200 leading-relaxed"
        >
          {error}
        </div>
      )}
      {savedMsg && (
        <div
          role="status"
          className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200"
        >
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-zinc-300 font-medium">Clé Adsterra ({slot.id})</span>
          <input
            type="text"
            maxLength={64}
            value={zoneKey}
            onChange={(e) => setZoneKey(e.target.value)}
            placeholder={
              slot.id === 'home_banner'
                ? 'Clé Adsterra Bannière accueil'
                : 'Clé Adsterra Entre actualités'
            }
            className="w-full min-h-[38px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
          />
        </label>

        <label className="space-y-1 text-xs">
          <span className="text-zinc-300 font-medium">URL script officiel (https://...)</span>
          <input
            type="url"
            maxLength={500}
            value={scriptUrl}
            onChange={(e) => setScriptUrl(e.target.value)}
            placeholder="https://..."
            className="w-full min-h-[38px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-emerald-500"
          />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={publisherValidated}
              onChange={(e) => {
                const checked = e.target.checked;
                setPublisherValidated(checked);
                if (!checked) setEnabled(false);
              }}
              className="w-4 h-4 accent-emerald-500"
            />
            <span>Compte éditeur validé</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              disabled={!publisherValidated}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4 accent-emerald-500 disabled:opacity-40"
            />
            <span>Activer l&apos;emplacement</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[36px] px-4 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold"
        >
          {saving ? 'Sauvegarde...' : 'Enregistrer'}
        </button>
      </div>
    </form>
  );
};
