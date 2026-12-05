import { useEffect } from 'react';
import { SUPPORTED_LANGUAGES, normalizeLanguage, type SupportedLanguage } from '../utils/formatLocaleDate';
import { buildLocalizedPath, extractLocaleFromPath, isPrefixRoutedPublicPath } from '../utils/localeRouting';

const BASE_ORIGIN = 'https://www.doctransfer.app';

interface SEOProps {
    title?: string;
    description?: string;
    keywords?: string;
    image?: string;
    url?: string;
    type?: 'website' | 'article' | 'product';
    schema?: object;
    lang?: SupportedLanguage;
    alternates?: Partial<Record<SupportedLanguage | 'x-default', string>>;
}

/**
 * SEO Component - Updates page meta tags, canonical URL, hreflang links, and structured data dynamically.
 */
const SEO: React.FC<SEOProps> = ({
    title = 'DocTransfer | Best Free DocSend Alternative',
    description = 'Stop paying for DocSend. Share documents securely with E2E encryption, page-by-page tracking, and e-signatures for free.',
    keywords = 'DocSend alternatives, free DocSend alternative, secure document sharing, virtual data room free, pitch deck tracking',
    image = 'https://www.doctransfer.app/og-image.png',
    url,
    schema,
    lang,
    alternates,
}) => {
    const fullTitle = title.includes('DocTransfer') ? title : `${title} | DocTransfer`;

    useEffect(() => {
        const currentPathname = typeof window !== 'undefined' ? window.location.pathname : '/';
        const pathInfo = extractLocaleFromPath(currentPathname);
        const resolvedLang = normalizeLanguage(lang || pathInfo.lang);

        // Sync <html lang="...">
        document.documentElement.lang = resolvedLang;

        // Compute canonical URL respecting active localized path unless overridden
        const resolvedUrl = url || `${BASE_ORIGIN}${currentPathname === '/' ? '' : currentPathname}`;

        // Update document title
        document.title = fullTitle;

        // Update meta description
        const metaDescription = document.querySelector('meta[name="description"]');
        if (metaDescription) {
            metaDescription.setAttribute('content', description);
        }

        // Update meta keywords
        const metaKeywords = document.querySelector('meta[name="keywords"]');
        if (metaKeywords) {
            metaKeywords.setAttribute('content', keywords);
        }

        // Update Open Graph tags
        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) ogTitle.setAttribute('content', fullTitle);

        const ogDescription = document.querySelector('meta[property="og:description"]');
        if (ogDescription) ogDescription.setAttribute('content', description);

        const ogImage = document.querySelector('meta[property="og:image"]');
        if (ogImage) ogImage.setAttribute('content', image);

        const ogUrl = document.querySelector('meta[property="og:url"]');
        if (ogUrl) ogUrl.setAttribute('content', resolvedUrl);

        // Update Canonical URL
        let canonicalLink = document.querySelector('link[rel="canonical"]');
        if (!canonicalLink) {
            canonicalLink = document.createElement('link');
            canonicalLink.setAttribute('rel', 'canonical');
            document.head.appendChild(canonicalLink);
        }
        canonicalLink.setAttribute('href', resolvedUrl);

        // Update hreflang <link rel="alternate"> tags for international SEO
        document.querySelectorAll('link[data-seo-hreflang="true"]').forEach((el) => el.remove());

        const computedAlternates: Partial<Record<SupportedLanguage | 'x-default', string>> = alternates || {};
        if (!alternates && isPrefixRoutedPublicPath(currentPathname)) {
            for (const code of SUPPORTED_LANGUAGES) {
                const localizedPath = buildLocalizedPath(currentPathname, code);
                computedAlternates[code] = `${BASE_ORIGIN}${localizedPath === '/' ? '' : localizedPath}`;
            }
            computedAlternates['x-default'] = computedAlternates.en;
        }

        for (const [hreflang, href] of Object.entries(computedAlternates)) {
            if (!href) continue;
            const linkEl = document.createElement('link');
            linkEl.setAttribute('rel', 'alternate');
            linkEl.setAttribute('hreflang', hreflang);
            linkEl.setAttribute('href', href);
            linkEl.setAttribute('data-seo-hreflang', 'true');
            document.head.appendChild(linkEl);
        }

        // Update Twitter tags
        const twitterTitle = document.querySelector('meta[name="twitter:title"]');
        if (twitterTitle) twitterTitle.setAttribute('content', fullTitle);

        const twitterDescription = document.querySelector('meta[name="twitter:description"]');
        if (twitterDescription) twitterDescription.setAttribute('content', description);

        const twitterImage = document.querySelector('meta[name="twitter:image"]');
        if (twitterImage) twitterImage.setAttribute('content', image);

        // Update / Add Schema Script
        if (schema) {
            let schemaScript = document.getElementById('page-schema');
            if (!schemaScript) {
                schemaScript = document.createElement('script');
                schemaScript.id = 'page-schema';
                schemaScript.setAttribute('type', 'application/ld+json');
                document.head.appendChild(schemaScript);
            }
            schemaScript.textContent = JSON.stringify(schema);
        } else {
            const existingSchema = document.getElementById('page-schema');
            if (existingSchema) existingSchema.remove();
        }

    }, [fullTitle, description, keywords, image, url, schema, lang, alternates]);

    return null;
};

export default SEO;
