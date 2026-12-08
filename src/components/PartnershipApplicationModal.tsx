import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { CheckCircle2, Handshake, LogIn, Send, ShieldCheck, X } from 'lucide-react';
import { formatFirestoreWriteError } from '../lib/ads';
import {
  PARTNER_CATEGORIES,
  formatFcfaAmount,
  getPartnershipTypeLabel,
  validateGooglePartnershipAuth,
  validatePartnershipRequestDraft,
  type CommercialOffer,
  type CommercialOfferId,
  type PartnershipRequestDraftInput,
  type PartnershipTierId,
} from '../lib/partners';
import { BRAND_LOGO_SRC, BRAND_NAME } from '../lib/brand';

interface PartnershipApplicationModalProps {
  onClose: () => void;
  user: User | null;
  authLoading: boolean;
  onSignInGoogle: () => Promise<User | null | void>;
  offers: Record<CommercialOfferId, CommercialOffer>;
  initialTier?: PartnershipTierId;
  onSubmitRequest: (draft: PartnershipRequestDraftInput) => Promise<string>;
}

export const PartnershipApplicationModal: React.FC<PartnershipApplicationModalProps> = ({
  onClose,
  user,
  authLoading,
  onSignInGoogle,
  offers,
  initialTier = 'silver',
  onSubmitRequest,
}) => {
  const defaultBudget =
    initialTier === 'bronze' || initialTier === 'silver' || initialTier === 'gold'
      ? offers[initialTier].priceFcfa
      : 35000;

  const [form, setForm] = useState<PartnershipRequestDraftInput>({
    companyName: '',
    contactName: '',
    email: user?.email || '',
    whatsapp: '',
    country: 'Mali',
    city: 'Bamako',
    sector: PARTNER_CATEGORIES[0],
    partnershipType: initialTier,
    monthlyBudget: defaultBudget,
    message: '',
    logoUrl: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  const authCheck = validateGooglePartnershipAuth(user);

  useEffect(() => {
    const budget =
      initialTier === 'bronze' || initialTier === 'silver' || initialTier === 'gold'
        ? offers[initialTier].priceFcfa
        : 35000;
    setForm((prev) => ({
      ...prev,
      partnershipType: initialTier,
      monthlyBudget: budget,
    }));
  }, [initialTier, offers]);

  useEffect(() => {
    if (user?.email) {
      setForm((prev) => (prev.email ? prev : { ...prev, email: user.email || '' }));
    }
  }, [user?.email]);

  const handleGoogleSignIn = async () => {
    setAuthNotice(null);
    setError(null);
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

  const handleSelectTier = (tier: PartnershipTierId) => {
    const suggested =
      tier === 'bronze' || tier === 'silver' || tier === 'gold'
        ? offers[tier].priceFcfa
        : form.monthlyBudget;
    setForm((prev) => ({
      ...prev,
      partnershipType: tier,
      monthlyBudget: suggested,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const check = validatePartnershipRequestDraft(form);
    if (!check.valid) {
      setError(check.error || 'Veuillez vérifier les informations saisies.');
      return;
    }

    setSubmitting(true);
    try {
      const reqId = await onSubmitRequest(form);
      setSubmittedRef(reqId);
    } catch (err: unknown) {
      setError(formatFirestoreWriteError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="partnership-application-title"
      data-testid="partnership-application-modal"
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0F0F16] border border-white/10 overflow-hidden shadow-2xl">
        <div className="h-[3px] w-full bg-gradient-to-r from-[#14B53A] via-[#FCD116] to-[#CE1126] shrink-0" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600/20 border border-emerald-500/35 flex items-center justify-center shrink-0">
              <Handshake className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2
                id="partnership-application-title"
                className="text-base font-semibold text-white truncate"
              >
                Devenir partenaire officiel · {BRAND_NAME}
              </h2>
              <p className="text-xs text-zinc-400 truncate">
                Présentez votre entreprise pour apparaître auprès des supporters
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le formulaire de partenariat"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/8 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {!authCheck.allowed ? (
            <div
              data-testid="partnership-google-auth-gate"
              className="rounded-2xl bg-[#151520] border border-emerald-500/25 p-6 text-center space-y-4"
            >
              <img
                src={BRAND_LOGO_SRC}
                alt={`Logo ${BRAND_NAME}`}
                className="w-16 h-16 rounded-2xl object-cover mx-auto border border-emerald-500/40"
              />
              <div className="space-y-2 max-w-md mx-auto">
                <h3 className="text-base font-semibold text-white flex items-center justify-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#14B53A] shrink-0" aria-hidden="true" />
                  Connexion Google obligatoire
                </h3>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                  {user
                    ? authCheck.error
                    : `Pour éviter les demandes abusives et vérifier l'identité des entreprises, la connexion avec un compte Google est obligatoire avant d'envoyer une demande de partenariat sur ${BRAND_NAME}.`}
                </p>
              </div>
              {authNotice && (
                <p
                  role="alert"
                  className="text-xs text-amber-200 bg-amber-500/15 border border-amber-500/35 rounded-xl px-3.5 py-2.5 max-w-md mx-auto leading-relaxed"
                >
                  {authNotice}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleGoogleSignIn}
                  data-testid="partnership-google-signin-btn"
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#14B53A] hover:bg-emerald-600 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>{authLoading ? 'Connexion en cours...' : 'Se connecter avec Google'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white/6 hover:bg-white/10 text-xs font-medium text-zinc-300 transition-colors"
                >
                  Fermer
                </button>
              </div>
            </div>
          ) : submittedRef ? (
            <div
              data-testid="partnership-request-confirmation"
              className="py-6 px-4 text-center space-y-4"
            >
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7 text-emerald-400" aria-hidden="true" />
              </div>
              <div className="space-y-2 max-w-md mx-auto">
                <h3 className="text-lg font-semibold text-white">
                  Demande de partenariat envoyée
                </h3>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  Merci <strong className="text-white">{form.companyName}</strong>. Votre demande a bien été enregistrée avec le statut{' '}
                  <strong className="text-amber-300">En attente</strong>.
                </p>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Notre équipe examinera votre dossier ({getPartnershipTypeLabel(form.partnershipType)} ·{' '}
                  {formatFcfaAmount(Number(form.monthlyBudget) || 0)}/mois) et vous recontactera rapidement sur WhatsApp ({form.whatsapp}) ou par e-mail.
                </p>
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-sm font-semibold transition-colors"
                >
                  Retour à {BRAND_NAME}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" data-testid="partnership-request-form">
              <div className="rounded-xl bg-[#151520] border border-emerald-500/25 px-3.5 py-2.5 flex items-center gap-2 text-xs text-zinc-300">
                <CheckCircle2 className="w-4 h-4 text-[#14B53A] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Compte Google vérifié : <strong className="text-white">{user?.email}</strong>
                </span>
              </div>
              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200 leading-relaxed"
                >
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1.5 text-xs">
                  <span className="text-zinc-200 font-medium">Nom de l&apos;entreprise *</span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={form.companyName}
                    onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                    placeholder="Ex. Mali Telecom Plus"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#151520] border border-white/10 text-white text-sm placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="text-zinc-200 font-medium">Nom du responsable *</span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={form.contactName}
                    onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                    placeholder="Ex. Amadou Traoré"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#151520] border border-white/10 text-white text-sm placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="text-zinc-200 font-medium">Adresse e-mail *</span>
                  <input
                    type="email"
                    required
                    maxLength={160}
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="contact@entreprise.ml"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#151520] border border-white/10 text-white text-sm placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="text-zinc-200 font-medium">Numéro WhatsApp *</span>
                  <input
                    type="tel"
                    required
                    maxLength={32}
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    placeholder="+223 70 00 00 00"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#151520] border border-white/10 text-white text-sm placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="text-zinc-200 font-medium">Pays *</span>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={form.country}
                    onChange={(e) => setForm({ ...form, country: e.target.value })}
                    placeholder="Mali"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#151520] border border-white/10 text-white text-sm placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="text-zinc-200 font-medium">Ville *</span>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Bamako"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#151520] border border-white/10 text-white text-sm placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="text-zinc-200 font-medium">Secteur d&apos;activité *</span>
                  <select
                    value={form.sector}
                    onChange={(e) => setForm({ ...form, sector: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#151520] border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    {PARTNER_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="text-zinc-200 font-medium">Type de partenariat souhaité *</span>
                  <select
                    value={form.partnershipType}
                    onChange={(e) => handleSelectTier(e.target.value as PartnershipTierId)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#151520] border border-white/10 text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    {(['bronze', 'silver', 'gold'] as CommercialOfferId[])
                      .filter((id) => offers[id].active)
                      .map((id) => (
                        <option key={id} value={id}>
                          {offers[id].name} ({formatFcfaAmount(offers[id].priceFcfa)}/mois)
                        </option>
                      ))}
                    <option value="custom">Partenariat sur mesure</option>
                  </select>
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="text-zinc-200 font-medium">Budget mensuel envisagé (FCFA) *</span>
                  <input
                    type="number"
                    required
                    min={0}
                    max={100000000}
                    value={form.monthlyBudget}
                    onChange={(e) => setForm({ ...form, monthlyBudget: e.target.value })}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#151520] border border-white/10 text-white text-sm font-mono tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </label>

                <label className="space-y-1.5 text-xs">
                  <span className="text-zinc-200 font-medium">
                    Logo de l&apos;entreprise (URL https://, optionnel)
                  </span>
                  <input
                    type="url"
                    maxLength={500}
                    value={form.logoUrl}
                    onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                    placeholder="https://entreprise.ml/logo.png"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#151520] border border-white/10 text-white text-sm placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </label>
              </div>

              <label className="block space-y-1.5 text-xs">
                <span className="text-zinc-200 font-medium">Message de présentation *</span>
                <textarea
                  required
                  rows={3}
                  minLength={10}
                  maxLength={1000}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Présentez votre entreprise, votre offre promotionnelle souhaitée et vos objectifs sur MALI SCORE..."
                  className="w-full p-3.5 rounded-xl bg-[#151520] border border-white/10 text-white text-sm placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </label>

              <div className="pt-2 border-t border-white/8 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-[11px] text-zinc-400">
                  Vos coordonnées restent strictement confidentielles et visibles uniquement par l&apos;administration {BRAND_NAME}.
                </p>
                <div className="flex items-center justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white/6 hover:bg-white/10 text-xs font-medium text-zinc-300"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{submitting ? 'Envoi en cours...' : 'Envoyer la demande'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
