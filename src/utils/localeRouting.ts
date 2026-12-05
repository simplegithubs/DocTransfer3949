import { normalizeLanguage, type SupportedLanguage } from './formatLocaleDate';

export const LOCALIZED_PREFIXES = ['es', 'de', 'fr'] as const;

const PUBLIC_ROUTE_ROOTS = new Set([
    '',
    'pricing',
    'closing-room',
    'security',
    'transparency',
    'privacy',
    'terms',
    'refund-policy',
    'contact',
    'payment-success',
    'templates',
    'sitemap-directory',
    'comparisons',
    'alternatives',
    'how-to',
    'industry',
    'gen-z',
    'blog',
    'press',
    'research',
    'tools',
    'integrations',
    'glossary',
    'solutions',
    'docsend-alternative',
    // Localized SEO segment aliases
    'plantillas',
    'soluciones',
    'alternativa-docsend',
    'herramientas',
    'vorlagen',
    'loesungen',
    'modeles',
    'alternative-docsend',
    'outils',
]);

const SEGMENT_TO_CANONICAL: Record<string, string> = {
    plantillas: 'templates',
    vorlagen: 'templates',
    modeles: 'templates',
    soluciones: 'solutions',
    loesungen: 'solutions',
    'alternativa-docsend': 'docsend-alternative',
    'alternative-docsend': 'docsend-alternative',
    herramientas: 'tools',
    outils: 'tools',
};

const CANONICAL_TO_LOCALIZED: Record<SupportedLanguage, Record<string, string>> = {
    en: {},
    es: {
        templates: 'plantillas',
        solutions: 'soluciones',
        'docsend-alternative': 'alternativa-docsend',
        tools: 'herramientas',
    },
    de: {
        templates: 'vorlagen',
        solutions: 'loesungen',
        'docsend-alternative': 'docsend-alternative',
        tools: 'tools',
    },
    fr: {
        templates: 'modeles',
        solutions: 'solutions',
        'docsend-alternative': 'alternative-docsend',
        tools: 'outils',
    },
};

/**
 * Extracts the URL language prefix (if any) and normalized canonical base path.
 */
export function extractLocaleFromPath(pathname: string): {
    lang: SupportedLanguage;
    hasPrefix: boolean;
    basePath: string;
} {
    const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
    const segments = cleanPath.split('/').filter(Boolean);

    let lang: SupportedLanguage = 'en';
    let hasPrefix = false;

    if (segments.length > 0 && LOCALIZED_PREFIXES.includes(segments[0] as (typeof LOCALIZED_PREFIXES)[number])) {
        lang = normalizeLanguage(segments[0]);
        hasPrefix = true;
        segments.shift();
    }

    if (segments.length > 0 && SEGMENT_TO_CANONICAL[segments[0]]) {
        segments[0] = SEGMENT_TO_CANONICAL[segments[0]];
    }

    const basePath = segments.length > 0 ? `/${segments.join('/')}` : '/';
    return { lang, hasPrefix, basePath };
}

/**
 * Checks whether a path belongs to public marketing/SEO pages eligible for URL language prefixes.
 */
export function isPrefixRoutedPublicPath(pathname: string): boolean {
    const { basePath } = extractLocaleFromPath(pathname);
    const firstSegment = basePath.split('/').filter(Boolean)[0] || '';
    return PUBLIC_ROUTE_ROOTS.has(firstSegment);
}

/**
 * Builds the localized URL for any target language while keeping canonical segment aliases intact.
 */
export function buildLocalizedPath(pathname: string, targetLang: SupportedLanguage): string {
    const { basePath } = extractLocaleFromPath(pathname);
    const segments = basePath.split('/').filter(Boolean);

    if (segments.length > 0) {
        const mapped = CANONICAL_TO_LOCALIZED[targetLang]?.[segments[0]];
        if (mapped) {
            segments[0] = mapped;
        }
    }

    const canonicalPart = segments.length > 0 ? `/${segments.join('/')}` : '';
    if (targetLang === 'en') {
        return canonicalPart || '/';
    }

    return `/${targetLang}${canonicalPart}`;
}
