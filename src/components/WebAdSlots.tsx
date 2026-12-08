import React, { useEffect, useRef } from 'react';
import {
  canRenderLiveWebAd,
  doesAdsterraScriptMatchKey,
  getWebAdSlotDimensions,
  sanitizeSafeHttpsUrl,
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
 * IMPORTANT : Tant que le compte éditeur n'est pas validé et les codes officiels
 * enregistrés dans l'administration, aucun script tiers ni fausse publicité n'est chargé.
 * L'emplacement reste un conteneur vide réservé.
 */
export const WebAdBannerSlot: React.FC<WebAdBannerSlotProps> = ({
  slotId,
  slotConfig,
  isOnline,
  className = '',
}) => {
  const scriptMountRef = useRef<HTMLDivElement | null>(null);
  const canRenderLive = canRenderLiveWebAd(slotConfig, isOnline);
  const safeScriptUrl = sanitizeSafeHttpsUrl(slotConfig.scriptUrl);
  const scriptMatchesKey = doesAdsterraScriptMatchKey(slotConfig.zoneKey, slotConfig.scriptUrl);
  const dims = getWebAdSlotDimensions(slotId);

  useEffect(() => {
    const container = scriptMountRef.current;
    if (!container) return;

    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }

    if (!canRenderLive || !safeScriptUrl || !scriptMatchesKey) {
      return;
    }

    const scriptEl = document.createElement('script');
    scriptEl.async = true;
    scriptEl.type = 'text/javascript';
    scriptEl.src = safeScriptUrl;
    if (slotConfig.zoneKey) {
      scriptEl.setAttribute('data-zone-key', slotConfig.zoneKey);
      scriptEl.setAttribute('data-slot-id', slotId);
      scriptEl.setAttribute('data-format', `${dims.width}x${dims.height}`);
    }
    container.appendChild(scriptEl);

    return () => {
      while (container.firstChild) {
        container.removeChild(container.firstChild);
      }
    };
  }, [canRenderLive, safeScriptUrl, scriptMatchesKey, slotConfig.zoneKey, slotId, dims.width, dims.height]);

  const ariaTitle =
    slotId === 'home_banner'
      ? "Emplacement bannière publicitaire page d'accueil"
      : 'Emplacement bannière publicitaire entre les actualités';

  const frameConstraintClass =
    slotId === 'home_banner'
      ? 'w-full max-w-[320px] min-h-[50px]'
      : 'w-full max-w-[468px] min-h-[60px]';

  if (canRenderLive && safeScriptUrl && scriptMatchesKey) {
    return (
      <section
        aria-label={ariaTitle}
        data-testid={`web-ad-slot-${slotId}`}
        data-ad-network={slotConfig.network}
        data-ad-format={`${dims.width}x${dims.height}`}
        data-ad-status="active"
        className={`w-full rounded-2xl bg-[#0E0E15] border border-white/8 px-3 py-2 flex flex-col items-center justify-center overflow-hidden ${className}`}
      >
        <div
          key={`${slotId}-${safeScriptUrl}-${slotConfig.zoneKey}`}
          ref={scriptMountRef}
          className={`${frameConstraintClass} flex items-center justify-center overflow-hidden`}
          data-adsterra-zone={slotConfig.zoneKey || undefined}
          data-adsterra-format={`${dims.width}x${dims.height}`}
        />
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
      className={`w-full rounded-2xl bg-[#0D0D14]/60 border border-dashed border-white/10 px-4 py-3 flex items-center justify-center ${
        slotId === 'home_banner' ? 'min-h-[58px]' : 'min-h-[68px]'
      } ${className}`}
    >
      <span className="text-[11px] text-zinc-500 text-center">
        Emplacement publicitaire réservé · Régie web ({slotConfig.formatLabel})
      </span>
    </section>
  );
};
