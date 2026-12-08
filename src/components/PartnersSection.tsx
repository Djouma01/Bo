import React, { useState } from 'react';
import { ExternalLink, Handshake, Settings2 } from 'lucide-react';
import { getActivePartners, type SponsorAd } from '../lib/ads';

interface PartnersSectionProps {
  sponsors: SponsorAd[];
  onOpenAdmin: () => void;
}

export const PartnersSection: React.FC<PartnersSectionProps> = ({
  sponsors,
  onOpenAdmin,
}) => {
  const activePartners = getActivePartners(sponsors);

  return (
    <section
      id="nos-partenaires"
      aria-labelledby="nos-partenaires-title"
      data-testid="partners-section"
      className="space-y-3 pt-4 border-t border-white/8"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Handshake className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
          <h2
            id="nos-partenaires-title"
            className="text-base font-semibold text-white truncate"
          >
            Nos partenaires
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenAdmin}
          className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-zinc-300 hover:text-white inline-flex items-center gap-1.5 transition-colors shrink-0"
        >
          <Settings2 className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          <span>Gérer (Admin)</span>
        </button>
      </div>

      {activePartners.length === 0 ? (
        <div className="rounded-2xl bg-[#12121A] border border-white/8 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-medium text-zinc-200">
              Espace partenaires officiels
            </p>
            <p className="text-xs text-zinc-400">
              Aucun sponsor actif pour le moment. Les partenaires approuvés apparaîtront ici dès leur activation dans le panneau administrateur.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-700/25 hover:bg-emerald-700/40 border border-emerald-500/40 text-xs font-semibold text-emerald-200 whitespace-nowrap shrink-0 transition-colors"
          >
            Ouvrir l&apos;administration
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {activePartners.map((partner) => (
            <SponsorPartnerCard key={partner.id} partner={partner} />
          ))}
        </div>
      )}
    </section>
  );
};

const SponsorPartnerCard: React.FC<{ partner: SponsorAd }> = ({ partner }) => {
  const [logoError, setLogoError] = useState(false);

  return (
    <article
      data-testid={`partner-card-${partner.id}`}
      className="rounded-2xl bg-[#12121A] border border-white/8 hover:border-emerald-500/40 p-4 flex flex-col justify-between gap-3 transition-colors"
    >
      <div className="space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {partner.logoUrl && !logoError ? (
              <img
                src={partner.logoUrl}
                alt={`Logo ${partner.name}`}
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-11 h-11 rounded-xl object-contain bg-white/5 border border-white/10 p-1 shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-xl bg-emerald-600/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Handshake className="w-5 h-5 text-emerald-300" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0">
              <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                {partner.badgeLabel || 'Sponsor officiel'}
              </span>
              <h3 className="text-sm font-semibold text-white truncate">
                {partner.name}
              </h3>
            </div>
          </div>
        </div>

        {partner.tagline && (
          <p className="text-xs font-medium text-zinc-200 leading-snug">
            {partner.tagline}
          </p>
        )}

        {partner.description && (
          <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
            {partner.description}
          </p>
        )}
      </div>

      <div className="pt-2.5 border-t border-white/6 flex items-center justify-end">
        <a
          href={partner.targetUrl}
          target="_blank"
          rel="noopener noreferrer sponsored"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
        >
          <span>Découvrir</span>
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      </div>
    </article>
  );
};
