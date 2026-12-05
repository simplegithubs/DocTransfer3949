export const SUPPORTED_LANGUAGES = ['en', 'de', 'fr', 'es'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

const LOCALE_MAP: Record<SupportedLanguage, string> = {
    en: 'en-US',
    de: 'de-DE',
    fr: 'fr-FR',
    es: 'es-ES',
};

/**
 * Normalizes any BCP-47 language tag (e.g. "es-ES", "de-AT") to a supported base code.
 */
export function normalizeLanguage(lang?: string | null): SupportedLanguage {
    if (!lang) return 'en';
    const base = lang.toLowerCase().split('-')[0];
    if (base === 'de' || base === 'fr' || base === 'es' || base === 'en') {
        return base;
    }
    return 'en';
}

/**
 * Resolves the active UI/SEO language to an Intl formatting locale.
 */
export function getLocaleForLanguage(lang?: string | null): string {
    if (lang) {
        return LOCALE_MAP[normalizeLanguage(lang)];
    }
    if (typeof document !== 'undefined') {
        const docLang = document.documentElement.lang?.toLowerCase().split('-')[0];
        if (docLang === 'de' || docLang === 'fr' || docLang === 'es') {
            return LOCALE_MAP[docLang];
        }
    }
    if (typeof window !== 'undefined') {
        try {
            const stored = window.localStorage.getItem('dt_lang');
            if (stored === 'de' || stored === 'fr' || stored === 'es' || stored === 'en') {
                return LOCALE_MAP[stored];
            }
        } catch {
            // Ignore storage access restrictions
        }
        if (typeof navigator !== 'undefined' && navigator.language) {
            return navigator.language;
        }
    }
    return 'en-US';
}

/**
 * Formats a date using the active DocTransfer UI language or browser locale.
 */
export function formatLocaleDate(
    dateInput: Date | string | number = new Date(),
    lang?: string | null,
    options?: Intl.DateTimeFormatOptions
): string {
    const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(date.getTime())) {
        return '';
    }
    const locale = getLocaleForLanguage(lang);
    return date.toLocaleDateString(locale, options);
}
