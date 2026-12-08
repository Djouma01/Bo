import React, { useState } from 'react';
import {
  BadgeCheck,
  CalendarRange,
  Check,
  ExternalLink,
  Handshake,
  MessageCircle,
  Settings2,
  Sparkles,
  Tag,
} from 'lucide-react';
import { getActivePartners, type SponsorAd } from '../lib/ads';
import {
  buildWhatsAppUrl,
  formatFcfaAmount,
  formatPartnerValidityFr,
  getPartnershipTypeLabel,
  type CommercialOffer,
  type CommercialOfferId,
  type PartnershipTierId,
} from '../lib/partners';

interface PartnersSectionProps {
  sponsors: SponsorAd[];
  offers: Record<CommercialOfferId, CommercialOffer>;
  onOpenAdmin: () => void;
  onOpenApplication: (tier?: PartnershipTierId) => void;
  onPartnerClick: (partnerId: string, target: 'website' | 'whatsapp') => void;
}

export const PartnersSection: React.FC<PartnersSectionProps> = ({
  sponsors,
  offers,
  onOpenAdmin,
  onOpenApplication,
  onPartnerClick,
}) => {
  const activePartners = getActivePartners(sponsors);
  const activeOffers = (['bronze', 'silver', 'gold'] as CommercialOfferId[])
    .map((id) => offers[id])
    .filter((offer) => offer.active);

  return (
    <section
      id="nos-partenaires"
      aria-labelledby="nos-partenaires-title"
      data-testid="partners-section"
      className="space-y-6 pt-6 border-t border-white/8"
    >
      {/* Header Zone */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Handshake className="w-5 h-5 text-[#14B53A] shrink-0" aria-hidden="true" />
            <h2
              id="nos-partenaires-title"
              className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight"
            >
              Partenaires officiels
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-zinc-400">
            Entreprises et marques officielles qui soutiennent le football en direct sur MALI SCORE.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => onOpenApplication('silver')}
            data-testid="become-partner-button"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#14B53A] hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <Handshake className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Devenir partenaire</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            aria-label="Ouvrir l'administration des partenaires"
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-300 hover:text-white inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Settings2 className="w-3.5 h-3.5 text-[#FCD116]" aria-hidden="true" />
            <span>Admin</span>
          </button>
        </div>
      </div>

      {/* Active Official Partners Showcase */}
      {activePartners.length === 0 ? (
        <div className="rounded-2xl bg-[#12121A] border border-white/8 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-sm font-semibold text-white">
              Vitrine des partenaires officiels prête à accueillir votre marque
            </p>
            <p className="text-xs text-zinc-400 leading-relaxed max-w-2xl">
              Aucun partenaire actif n&apos;est publié pour le moment. Les entreprises approuvées s&apos;affichent ici avec leur logo, offre promotionnelle, lien WhatsApp et site officiel.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenApplication('silver')}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FCD116]/15 hover:bg-[#FCD116]/25 border border-[#FCD116]/40 text-xs font-semibold text-[#FCD116] whitespace-nowrap shrink-0 transition-colors"
          >
            Soumettre une demande
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activePartners.map((partner) => (
            <OfficialPartnerCard
              key={partner.id}
              partner={partner}
              onPartnerClick={onPartnerClick}
            />
          ))}
        </div>
      )}

      {/* Commercial Offers Showcase (Bronze, Argent, Or) */}
      {activeOffers.length > 0 && (
        <div className="space-y-3 pt-2" data-testid="commercial-offers-grid">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-1">
            <div>
              <h3 className="text-sm sm:text-base font-semibold text-white">
                Offres commerciales partenaires
              </h3>
              <p className="text-xs text-zinc-400">
                Choisissez la formule adaptée à votre visibilité mensuelle sur MALI SCORE.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 items-stretch">
            {activeOffers.map((offer) => {
              const isGold = offer.id === 'gold';
              const isSilver = offer.id === 'silver';
              const accentBorder = isGold
                ? 'border-[#FCD116]/45'
                : isSilver
                ? 'border-[#14B53A]/50'
                : 'border-white/10';
              const titleColor = isGold
                ? 'text-[#FCD116]'
                : isSilver
                ? 'text-emerald-300'
                : 'text-zinc-200';

              return (
                <article
                  key={offer.id}
                  data-testid={`commercial-offer-${offer.id}`}
                  className={`rounded-2xl bg-[#12121A] border ${accentBorder} p-4 sm:p-5 flex flex-col justify-between gap-4`}
                >
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className={`text-sm font-bold ${titleColor}`}>{offer.name}</h4>
                        {offer.highlighted && (
                          <span className="text-[11px] font-semibold text-emerald-300">
                            Recommandée
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xl font-extrabold font-mono tabular-nums text-white">
                          {formatFcfaAmount(offer.priceFcfa)}
                        </span>
                        <span className="text-xs text-zinc-400">
                          / {offer.periodLabel.replace(/^FCFA\s*\/?\s*/i, '') || 'mois'}
                        </span>
                      </div>
                      {offer.tagline && (
                        <p className="text-xs text-zinc-400 leading-relaxed">{offer.tagline}</p>
                      )}
                    </div>

                    <ul className="space-y-2 pt-2 border-t border-white/8">
                      {offer.benefits.map((benefit, idx) => (
                        <li
                          key={`${offer.id}-b-${idx}`}
                          className="flex items-start gap-2 text-xs text-zinc-300 leading-snug"
                        >
                          <Check
                            className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                              isGold ? 'text-[#FCD116]' : 'text-[#14B53A]'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{benefit}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenApplication(offer.id)}
                    className={`w-full min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      isGold
                        ? 'bg-[#FCD116] hover:bg-amber-300 text-zinc-950'
                        : isSilver
                        ? 'bg-[#14B53A] hover:bg-emerald-600 text-white'
                        : 'bg-white/8 hover:bg-white/15 text-white border border-white/10'
                    }`}
                  >
                    Choisir {offer.name}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};

const OfficialPartnerCard: React.FC<{
  partner: SponsorAd;
  onPartnerClick: (partnerId: string, target: 'website' | 'whatsapp') => void;
}> = ({ partner, onPartnerClick }) => {
  const [logoError, setLogoError] = useState(false);
  const whatsappUrl = buildWhatsAppUrl(
    partner.whatsapp,
    `Bonjour ${partner.name}, je vous contacte depuis l'application MALI SCORE.`
  );
  const validityText = formatPartnerValidityFr(partner.startDate, partner.endDate);
  const tierText =
    partner.offerTier && partner.offerTier !== 'custom'
      ? getPartnershipTypeLabel(partner.offerTier)
      : '';

  return (
    <article
      data-testid={`partner-card-${partner.id}`}
      className="rounded-2xl bg-[#12121A] border border-white/10 hover:border-[#14B53A]/50 p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors"
    >
      <div className="space-y-3">
        {/* Identity Row */}
        <div className="flex items-start gap-3">
          {partner.logoUrl && !logoError ? (
            <img
              src={partner.logoUrl}
              alt={`Logo ${partner.name}`}
              referrerPolicy="no-referrer"
              onError={() => setLogoError(true)}
              className="w-12 h-12 rounded-xl object-contain bg-white/5 border border-white/10 p-1 shrink-0"
            />
          ) : (
            <div className="w-12 h-12 rounded-xl bg-emerald-600/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Handshake className="w-5 h-5 text-[#14B53A]" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#FCD116]">
              <BadgeCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{partner.badgeLabel || 'Partenaire officiel'}</span>
            </div>

            <h3 className="text-base font-bold text-white truncate">{partner.name}</h3>

            {(partner.category || tierText) && (
              <div className="flex items-center gap-1.5 text-xs text-zinc-400 truncate">
                {partner.category && <span className="truncate">{partner.category}</span>}
                {partner.category && tierText && <span aria-hidden="true">·</span>}
                {tierText && <span className="text-zinc-300 shrink-0">{tierText}</span>}
              </div>
            )}
          </div>
        </div>

        {/* Description */}
        {(partner.description || partner.tagline) && (
          <p className="text-xs text-zinc-300 leading-relaxed">
            {partner.description || partner.tagline}
          </p>
        )}

        {/* Promotional Offer */}
        {partner.promoOffer && (
          <div className="rounded-xl bg-emerald-950/35 border border-[#14B53A]/35 px-3 py-2 flex items-start gap-2">
            <Tag className="w-3.5 h-3.5 text-[#FCD116] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#FCD116] flex items-center gap-1">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                Offre promotionnelle
              </p>
              <p className="text-xs text-white leading-snug mt-0.5">{partner.promoOffer}</p>
            </div>
          </div>
        )}

        {/* Validity Date */}
        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
          <CalendarRange className="w-3.5 h-3.5 text-zinc-500 shrink-0" aria-hidden="true" />
          <span>{validityText}</span>
        </div>
      </div>

      {/* Action Buttons: WhatsApp & Visiter le site */}
      <div className="pt-3 border-t border-white/8 grid grid-cols-1 sm:grid-cols-2 gap-2">
        {whatsappUrl && (
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => onPartnerClick(partner.id, 'whatsapp')}
            className="min-h-[44px] px-3 py-2 rounded-xl bg-[#14B53A]/15 hover:bg-[#14B53A]/25 border border-[#14B53A]/40 text-emerald-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
          >
            <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>
        )}

        <a
          href={partner.targetUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          onClick={() => onPartnerClick(partner.id, 'website')}
          className={`min-h-[44px] px-3 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/12 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
            whatsappUrl ? '' : 'sm:col-span-2'
          }`}
        >
          <span>Visiter le site</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
};
