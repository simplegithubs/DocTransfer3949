import i18n, { type BackendModule } from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import enTranslation from './locales/en/translation.json';
import enCommon from './locales/en/common.json';
import { normalizeLanguage, SUPPORTED_LANGUAGES } from '../utils/formatLocaleDate';

const localeModules = import.meta.glob<{ default: Record<string, unknown> }>('./locales/*/*.json');

/**
 * Vite-native lazy loader for locale JSON namespaces.
 * Keeps initial bundle minimal while safely resolving chunks under nested routes.
 */
const viteLazyBackend: BackendModule = {
    type: 'backend',
    init() {
        // Configuration handled via Vite import.meta.glob
    },
    read(language, namespace, callback) {
        const lang = normalizeLanguage(language);
        const targetPath = `./locales/${lang}/${namespace}.json`;
        const fallbackPath = `./locales/en/${namespace}.json`;
        const loader = localeModules[targetPath] ?? localeModules[fallbackPath];

        if (!loader) {
            callback(new Error(`Missing i18n namespace: ${lang}/${namespace}`), false);
            return;
        }

        loader()
            .then((mod) => callback(null, mod.default))
            .catch((err: unknown) => {
                callback(err instanceof Error ? err : new Error('Failed to load locale bundle'), false);
            });
    },
};

function syncDocumentLang(lang: string): void {
    if (typeof document !== 'undefined') {
        document.documentElement.lang = normalizeLanguage(lang);
    }
}

i18n
    .use(viteLazyBackend)
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources: {
            en: {
                translation: enTranslation,
                common: enCommon,
            },
        },
        partialBundledLanguages: true,
        supportedLngs: [...SUPPORTED_LANGUAGES],
        fallbackLng: 'en',
        load: 'languageOnly',
        ns: ['translation', 'common', 'landing', 'pricing', 'viewer', 'dashboard', 'templates'],
        defaultNS: 'translation',
        fallbackNS: 'common',
        detection: {
            order: ['path', 'querystring', 'localStorage'],
            lookupFromPathIndex: 0,
            lookupQuerystring: 'lang',
            lookupLocalStorage: 'dt_lang',
            caches: [],
        },
        interpolation: {
            escapeValue: false,
        },
        react: {
            useSuspense: false,
        },
    });

syncDocumentLang(i18n.resolvedLanguage || i18n.language || 'en');
i18n.on('languageChanged', syncDocumentLang);

export default i18n;
