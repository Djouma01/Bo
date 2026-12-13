export const SEO_PAGES = {
  home: {
    path: '/',
    title: 'MALI SCORE — Scores et actualités du football',
    description: 'Suivez les scores, résultats et actualités du football en direct avec MALI SCORE.',
  },
  live: {
    path: '/direct',
    title: 'Matchs en direct — MALI SCORE',
    description: 'Suivez les matchs de football en direct, les scores et les évolutions des rencontres.',
  },
  all_matches: {
    path: '/matchs',
    title: 'Tous les matchs de football — MALI SCORE',
    description: 'Retrouvez tous les matchs de football, leurs horaires, résultats et scores.',
  },
  countries: {
    path: '/pays',
    title: 'Football par pays — MALI SCORE',
    description: 'Explorez les compétitions et championnats de football par pays.',
  },
  competitions: {
    path: '/championnats',
    title: 'Championnats de football — MALI SCORE',
    description: 'Consultez les championnats de football et leurs rencontres.',
  },
  results: {
    path: '/resultats',
    title: 'Résultats du football — MALI SCORE',
    description: 'Consultez les derniers résultats et scores des matchs de football.',
  },
  standings: {
    path: '/classements',
    title: 'Classements de football — MALI SCORE',
    description: 'Consultez les classements des équipes dans les championnats de football.',
  },
  schedule: {
    path: '/calendrier',
    title: 'Calendrier des matchs — MALI SCORE',
    description: 'Retrouvez le calendrier et les dates des prochaines rencontres de football.',
  },
  stats: {
    path: '/statistiques',
    title: 'Statistiques du football — MALI SCORE',
    description: 'Découvrez les statistiques des matchs, équipes et joueurs de football.',
  },
  teams: {
    path: '/equipes',
    title: 'Équipes de football — MALI SCORE',
    description: 'Explorez les équipes de football et consultez leurs informations.',
  },
  players: {
    path: '/joueurs',
    title: 'Joueurs de football — MALI SCORE',
    description: 'Retrouvez les profils et statistiques des joueurs de football.',
  },
  notifications: {
    path: '/notifications',
    title: 'Notifications — MALI SCORE',
    description: 'Retrouvez vos alertes et notifications football sur MALI SCORE.',
  },
} as const;

export type SeoSection = keyof typeof SEO_PAGES;

export function getSectionFromPath(pathname: string): SeoSection {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';

  const entry = Object.entries(SEO_PAGES).find(
    ([, page]) => page.path === normalizedPath
  );

  return (entry?.[0] as SeoSection | undefined) ?? 'home';
}

export function getPathFromSection(section: SeoSection): string {
  return SEO_PAGES[section].path;
}

export function updateSeoMetadata(section: SeoSection): void {
  const page = SEO_PAGES[section];

  document.title = page.title;

  const updateMeta = (selector: string, content: string) => {
    const element = document.querySelector<HTMLMetaElement>(selector);
    if (element) element.content = content;
  };

  updateMeta('meta[name="description"]', page.description);
  updateMeta('meta[property="og:title"]', page.title);
  updateMeta('meta[property="og:description"]', page.description);

  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');

  if (!canonical) {
    canonical = document.createElement('link');
    canonical.rel = 'canonical';
    document.head.appendChild(canonical);
  }

  canonical.href = `${window.location.origin}${page.path}`;
}
