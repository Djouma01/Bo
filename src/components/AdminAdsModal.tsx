import React, { useState } from 'react';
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
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  isAdminEmail,
  type SponsorAd,
  type SponsorDraftInput,
  type SponsorPlacement,
  type WebAdSlotConfig,
  type WebAdSlotId,
} from '../lib/ads';

interface AdminAdsModalProps {
  onClose: () => void;
  user: User | null;
  authLoading: boolean;
  onSignInGoogle: () => Promise<void>;
  onSignOut: () => Promise<void>;
  sponsors: SponsorAd[];
  webAdSlots: Record<WebAdSlotId, WebAdSlotConfig>;
  onSaveSponsor: (draft: SponsorDraftInput, existing?: SponsorAd) => Promise<void>;
  onToggleSponsorActive: (sponsor: SponsorAd, nextActive: boolean) => Promise<void>;
  onDeleteSponsor: (sponsorId: string) => Promise<void>;
  onSaveWebAdSlot: (input: {
    id: WebAdSlotId;
    publisherValidated: boolean;
    enabled: boolean;
    zoneKey: string;
    scriptUrl: string;
  }) => Promise<void>;
}

const EMPTY_FORM: SponsorDraftInput = {
  name: '',
  tagline: '',
  description: '',
  targetUrl: '',
  logoUrl: '',
  badgeLabel: 'Sponsor officiel',
  placement: 'partners_section',
  active: true,
  priority: 1,
};

export const AdminAdsModal: React.FC<AdminAdsModalProps> = ({
  onClose,
  user,
  authLoading,
  onSignInGoogle,
  onSignOut,
  sponsors,
  webAdSlots,
  onSaveSponsor,
  onToggleSponsorActive,
  onDeleteSponsor,
  onSaveWebAdSlot,
}) => {
  const [section, setSection] = useState<'sponsors' | 'adsterra'>('sponsors');
  const [editingSponsor, setEditingSponsor] = useState<SponsorAd | null>(null);
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [form, setForm] = useState<SponsorDraftInput>(EMPTY_FORM);
  const [savingSponsor, setSavingSponsor] = useState<boolean>(false);
  const [sponsorError, setSponsorError] = useState<string | null>(null);
  const [sponsorSuccess, setSponsorSuccess] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const isAdmin = isAdminEmail(user?.email, user?.emailVerified);

  const openCreateForm = () => {
    setEditingSponsor(null);
    setForm({ ...EMPTY_FORM, priority: sponsors.length + 1 });
    setSponsorError(null);
    setSponsorSuccess(null);
    setFormOpen(true);
  };

  const openEditForm = (sp: SponsorAd) => {
    setEditingSponsor(sp);
    setForm({
      id: sp.id,
      name: sp.name,
      tagline: sp.tagline,
      description: sp.description,
      targetUrl: sp.targetUrl,
      logoUrl: sp.logoUrl,
      badgeLabel: sp.badgeLabel,
      placement: sp.placement,
      active: sp.active,
      priority: sp.priority,
    });
    setSponsorError(null);
    setSponsorSuccess(null);
    setFormOpen(true);
  };

  const handleSubmitSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSponsorError(null);
    setSponsorSuccess(null);
    setSavingSponsor(true);
    try {
      await onSaveSponsor(form, editingSponsor ?? undefined);
      setFormOpen(false);
      setEditingSponsor(null);
      setForm(EMPTY_FORM);
      setSponsorSuccess(
        editingSponsor
          ? 'Sponsor mis à jour avec succès.'
          : 'Nouveau sponsor enregistré.'
      );
    } catch (err: any) {
      setSponsorError(err?.message || "Impossible d'enregistrer ce sponsor.");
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
      setSponsorError(err?.message || 'Impossible de modifier le statut du sponsor.');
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
      setSponsorSuccess('Sponsor supprimé.');
    } catch (err: any) {
      setSponsorError(err?.message || 'Suppression impossible.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-ads-modal-title"
      data-testid="admin-ads-modal"
    >
      <div className="w-full sm:max-w-3xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0F0F16] border border-white/10 overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/8 shrink-0">
          <div>
            <h2 id="admin-ads-modal-title" className="text-base font-semibold text-white">
              Panneau administrateur · Sponsors &amp; Régie Web
            </h2>
            <p className="text-xs text-zinc-400">
              Gestion des partenaires (« Nos partenaires ») et des emplacements Adsterra
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le panneau administrateur"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/8 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Authentication Gate */}
          {!user ? (
            <div className="rounded-2xl bg-[#151520] border border-white/10 p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-violet-600/20 border border-violet-500/35 flex items-center justify-center mx-auto">
                <ShieldCheck className="w-6 h-6 text-violet-300" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-white">
                  Connexion administrateur requise
                </h3>
                <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
                  Connectez-vous avec le compte Google administrateur ({ADMIN_EMAIL}) pour ajouter, modifier, activer ou désactiver les annonces des sponsors et configurer la régie web.
                </p>
              </div>
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignInGoogle}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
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
                    <span className="font-mono text-violet-300">{ADMIN_EMAIL}</span> est autorisé à modifier les sponsors et emplacements publicitaires.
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
                    Connecté en tant qu&apos;administrateur :{' '}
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
              <div className="flex items-center gap-2 border-b border-white/8 pb-3">
                <button
                  type="button"
                  onClick={() => setSection('sponsors')}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                    section === 'sponsors'
                      ? 'bg-violet-600 text-white'
                      : 'bg-[#151520] border border-white/8 text-zinc-300 hover:text-white'
                  }`}
                >
                  <Handshake className="w-4 h-4" />
                  <span>Sponsors (« Nos partenaires » · {sponsors.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('adsterra')}
                  className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                    section === 'adsterra'
                      ? 'bg-violet-600 text-white'
                      : 'bg-[#151520] border border-white/8 text-zinc-300 hover:text-white'
                  }`}
                >
                  <Globe className="w-4 h-4" />
                  <span>Régie Web (Adsterra)</span>
                </button>
              </div>

              {section === 'sponsors' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Annonces des sponsors
                      </h3>
                      <p className="text-xs text-zinc-400">
                        Ajoutez, modifiez, activez ou désactivez les partenaires affichés sur l&apos;accueil.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={openCreateForm}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Ajouter un sponsor</span>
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
                      className="p-4 rounded-2xl bg-[#151520] border border-violet-500/35 space-y-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-sm font-semibold text-white">
                          {editingSponsor ? `Modifier « ${editingSponsor.name} »` : 'Nouveau sponsor'}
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
                          <span className="text-zinc-300 font-medium">Nom du sponsor *</span>
                          <input
                            type="text"
                            required
                            maxLength={80}
                            value={form.name}
                            onChange={(e) => setForm({ ...form, name: e.target.value })}
                            placeholder="Ex. Orange Mali"
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-violet-500"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Libellé badge</span>
                          <input
                            type="text"
                            maxLength={32}
                            value={form.badgeLabel}
                            onChange={(e) => setForm({ ...form, badgeLabel: e.target.value })}
                            placeholder="Sponsor officiel"
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-violet-500"
                          />
                        </label>
                      </div>

                      <label className="block space-y-1 text-xs">
                        <span className="text-zinc-300 font-medium">Accroche / Slogan</span>
                        <input
                          type="text"
                          maxLength={120}
                          value={form.tagline}
                          onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                          placeholder="Partenaire officiel du football"
                          className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-violet-500"
                        />
                      </label>

                      <label className="block space-y-1 text-xs">
                        <span className="text-zinc-300 font-medium">Description</span>
                        <textarea
                          rows={2}
                          maxLength={280}
                          value={form.description}
                          onChange={(e) => setForm({ ...form, description: e.target.value })}
                          placeholder="Présentation courte de l'offre ou du partenaire..."
                          className="w-full p-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-violet-500"
                        />
                      </label>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Lien cible (https://) *</span>
                          <input
                            type="url"
                            required
                            maxLength={500}
                            value={form.targetUrl}
                            onChange={(e) => setForm({ ...form, targetUrl: e.target.value })}
                            placeholder="https://partenaire.com"
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-violet-500"
                          />
                        </label>

                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">URL Logo (https://, optionnel)</span>
                          <input
                            type="url"
                            maxLength={500}
                            value={form.logoUrl}
                            onChange={(e) => setForm({ ...form, logoUrl: e.target.value })}
                            placeholder="https://partenaire.com/logo.png"
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm focus:outline-none focus:border-violet-500"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                        <label className="space-y-1 text-xs">
                          <span className="text-zinc-300 font-medium">Emplacement</span>
                          <select
                            value={form.placement}
                            onChange={(e) =>
                              setForm({ ...form, placement: e.target.value as SponsorPlacement })
                            }
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-sm"
                          >
                            <option value="partners_section">Section « Nos partenaires »</option>
                            <option value="home_banner">Page d&apos;accueil</option>
                            <option value="news_inline">Entre les actualités</option>
                          </select>
                        </label>

                        <label className="space-y-1 text-xs">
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

                        <label className="min-h-[40px] px-3 rounded-xl bg-[#09090E] border border-white/10 flex items-center justify-between gap-2 text-xs text-zinc-200 cursor-pointer">
                          <span>Actif immédiatement</span>
                          <input
                            type="checkbox"
                            checked={form.active}
                            onChange={(e) => setForm({ ...form, active: e.target.checked })}
                            className="w-4 h-4 accent-violet-500"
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
                          className="min-h-[40px] px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold"
                        >
                          {savingSponsor ? 'Enregistrement...' : 'Enregistrer'}
                        </button>
                      </div>
                    </form>
                  )}

                  {sponsors.length === 0 ? (
                    <div className="p-6 rounded-2xl bg-[#151520] border border-white/8 text-center text-xs text-zinc-400">
                      Aucun sponsor enregistré pour l&apos;instant. Cliquez sur « Ajouter un sponsor » pour créer le premier partenaire.
                    </div>
                  ) : (
                    <ul className="space-y-2.5">
                      {sponsors.map((sp) => (
                        <li
                          key={sp.id}
                          className="p-3.5 rounded-2xl bg-[#151520] border border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-white truncate">
                                {sp.name}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                                  sp.active
                                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                    : 'bg-zinc-700/30 text-zinc-400 border border-white/10'
                                }`}
                              >
                                {sp.active ? 'Actif' : 'Désactivé'}
                              </span>
                              <span className="text-[11px] font-mono text-zinc-500">
                                #{sp.priority}
                              </span>
                            </div>
                            {sp.tagline && (
                              <p className="text-xs text-zinc-300 truncate">{sp.tagline}</p>
                            )}
                            <p className="text-[11px] font-mono text-zinc-500 truncate">
                              {sp.targetUrl}
                            </p>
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
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {section === 'adsterra' && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-2xl bg-violet-950/25 border border-violet-500/25 text-xs text-zinc-300 leading-relaxed">
                    <strong className="text-white">Mode sécurisé Adsterra :</strong> Aucune publicité réelle ne s&apos;affiche ni aucun script externe n&apos;est chargé tant que votre compte éditeur n&apos;est pas marqué <strong>validé</strong> avec vos codes officiels. En attendant, les emplacements restent vides.
                  </div>

                  {(['home_banner', 'news_inline'] as WebAdSlotId[]).map((slotId) => (
                    <AdSlotEditorCard
                      key={slotId}
                      slot={webAdSlots[slotId]}
                      onSave={onSaveWebAdSlot}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const AdSlotEditorCard: React.FC<{
  slot: WebAdSlotConfig;
  onSave: AdminAdsModalProps['onSaveWebAdSlot'];
}> = ({ slot, onSave }) => {
  const [publisherValidated, setPublisherValidated] = useState(slot.publisherValidated);
  const [enabled, setEnabled] = useState(slot.enabled);
  const [zoneKey, setZoneKey] = useState(slot.zoneKey);
  const [scriptUrl, setScriptUrl] = useState(slot.scriptUrl);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      await onSave({
        id: slot.id,
        publisherValidated,
        enabled,
        zoneKey,
        scriptUrl,
      });
      setSavedMsg('Configuration enregistrée.');
    } catch (err: any) {
      setError(err?.message || 'Erreur lors de la sauvegarde.');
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
        <div>
          <h4 className="text-sm font-semibold text-white">{slot.label}</h4>
          <p className="text-[11px] text-zinc-400">
            Régie : Adsterra · Format : {slot.formatLabel}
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
        <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200">
          {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="space-y-1 text-xs">
          <span className="text-zinc-300 font-medium">Clé de zone Adsterra (optionnel avant validation)</span>
          <input
            type="text"
            maxLength={64}
            value={zoneKey}
            onChange={(e) => setZoneKey(e.target.value)}
            placeholder="Laisser vide avant validation"
            className="w-full min-h-[38px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-violet-500"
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
            className="w-full min-h-[38px] px-3 rounded-xl bg-[#09090E] border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-violet-500"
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
              className="w-4 h-4 accent-violet-500"
            />
            <span>Compte éditeur validé</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={enabled}
              disabled={!publisherValidated}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-4 h-4 accent-violet-500 disabled:opacity-40"
            />
            <span>Activer l&apos;emplacement</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="min-h-[36px] px-4 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-semibold"
        >
          {saving ? 'Sauvegarde...' : 'Enregistrer'}
        </button>
      </div>
    </form>
  );
};
