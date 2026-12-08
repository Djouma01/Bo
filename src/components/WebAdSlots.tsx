import React, { useMemo } from 'react';
import {
  buildAdsterraIframeHtml,
  canRenderLiveWebAd,
  getWebAdSlotDimensions,
  type WebAdSlotConfig,
  type WebAdSlotId,
} from '../lib/ads';

interface WebAdBannerSlotProps {
  slotId: WebAdSlotId;
  slotConfig: WebAdSlotConfig;
  isOnline: boolean;
  className?: string;
}

/**
 * Emplacement publicitaire Web compatible Adsterra.
 * - Si l'emplacement n'est pas validé/activé (ou hors ligne), aucun script tiers n'est chargé
 *   et l'espace réservé reste visible aux dimensions exactes (320×50 ou 468×60).
 * - Si validé + activé + en ligne, charge le tag officiel Adsterra dans un <iframe> srcDoc isolé
 *   avec `atOptions` dédié afin que document.write et les deux bannières coexistent proprement.
 */
export const WebAdBannerSlot: React.FC<WebAdBannerSlotProps> = ({
  slotId,
  slotConfig,
  isOnline,
  className = '',
}) => {
  const canRenderLive = canRenderLiveWebAd(slotConfig, isOnline);
  const dims = getWebAdSlotDimensions(slotId);

  const iframeHtml = useMemo(() => {
    if (!canRenderLive) return null;
    return buildAdsterraIframeHtml(slotId, slotConfig.zoneKey, slotConfig.scriptUrl);
  }, [canRenderLive, slotId, slotConfig.zoneKey, slotConfig.scriptUrl]);

  const ariaTitle =
    slotId === 'home_banner'
      ? "Emplacement bannière publicitaire page d'accueil"
      : 'Emplacement bannière publicitaire entre les actualités';

  const exactFrameClass =
    slotId === 'home_banner'
      ? 'w-[320px] h-[50px] max-w-full'
      : 'w-[468px] h-[60px] max-w-full';

  if (canRenderLive && iframeHtml) {
    const exactWidthClass =
      slotId === 'home_banner' ? 'w-[320px] h-[50px]' : 'w-[468px] h-[60px]';

    return (
      <section
        aria-label={ariaTitle}
        data-testid={`web-ad-slot-${slotId}`}
        data-ad-network={slotConfig.network}
        data-ad-format={`${dims.width}x${dims.height}`}
        data-ad-status="active"
        className={`w-full flex flex-col items-center justify-center ${className}`}
      >
        <div
          className={`relative ${exactFrameClass} rounded-xl bg-[#12121C] border border-white/15 overflow-hidden flex items-center justify-center shadow-sm`}
          data-adsterra-zone={slotConfig.zoneKey || undefined}
          data-adsterra-format={`${dims.width}x${dims.height}`}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center px-2 text-[10px] text-zinc-400 text-center"
          >
            Espace publicitaire · Régie web ({dims.width} × {dims.height})
          </span>
          <div className="relative z-10 w-full h-full overflow-x-auto overflow-y-hidden no-scrollbar">
            <iframe
              key={`${slotId}-${slotConfig.zoneKey}-${slotConfig.scriptUrl}`}
              title={ariaTitle}
              srcDoc={iframeHtml}
              width={dims.width}
              height={dims.height}
              loading="eager"
              sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms"
              referrerPolicy="no-referrer-when-downgrade"
              className={`block mx-auto ${exactWidthClass} border-0 bg-transparent`}
            />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={ariaTitle}
      data-testid={`web-ad-slot-${slotId}`}
      data-ad-network={slotConfig.network}
      data-ad-format={`${dims.width}x${dims.height}`}
      data-ad-status="empty-awaiting-validation"
      className={`w-full flex flex-col items-center justify-center ${className}`}
    >
      <div
        className={`${exactFrameClass} rounded-xl bg-[#12121C] border border-dashed border-emerald-500/35 px-3 flex items-center justify-center`}
      >
        <span className="text-[11px] text-zinc-300 text-center truncate">
          {!isOnline && slotConfig.publisherValidated && slotConfig.enabled
            ? `Espace publicitaire (${dims.width} × ${dims.height}) · Hors ligne`
            : `Emplacement publicitaire réservé · ${slotConfig.formatLabel}`}
        </span>
      </div>
    </section>
  );
};
