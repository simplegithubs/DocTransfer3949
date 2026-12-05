import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { normalizeLanguage, type SupportedLanguage } from '../utils/formatLocaleDate';
import { buildLocalizedPath, extractLocaleFromPath, isPrefixRoutedPublicPath } from '../utils/localeRouting';

interface LanguageOption {
    code: SupportedLanguage;
    shortLabel: string;
    nativeName: string;
}

const LANGUAGE_OPTIONS: LanguageOption[] = [
    { code: 'en', shortLabel: 'EN', nativeName: 'English' },
    { code: 'es', shortLabel: 'ES', nativeName: 'Español' },
    { code: 'de', shortLabel: 'DE', nativeName: 'Deutsch' },
    { code: 'fr', shortLabel: 'FR', nativeName: 'Français' },
];

interface LanguageSelectorProps {
    variant?: 'dark' | 'light';
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({ variant = 'dark' }) => {
    const { i18n, t } = useTranslation('common');
    const location = useLocation();
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const pathLocale = extractLocaleFromPath(location.pathname);
    const activeLang = pathLocale.hasPrefix
        ? pathLocale.lang
        : normalizeLanguage(i18n.resolvedLanguage || i18n.language);
    const activeOption = LANGUAGE_OPTIONS.find((opt) => opt.code === activeLang) || LANGUAGE_OPTIONS[0];

    useEffect(() => {
        const handleOutsideClick = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleEscape);
        };
    }, []);

    const handleSelect = (code: SupportedLanguage) => {
        setOpen(false);

        try {
            window.localStorage.setItem('dt_lang', code);
        } catch {
            // Ignore storage errors in restricted contexts
        }

        void i18n.changeLanguage(code);

        if (isPrefixRoutedPublicPath(location.pathname)) {
            const targetPath = buildLocalizedPath(location.pathname, code);
            if (targetPath !== location.pathname) {
                navigate(`${targetPath}${location.search}${location.hash}`);
            }
        }
    };

    const isLight = variant === 'light';

    return (
        <div
            ref={containerRef}
            style={{ position: 'relative', display: 'inline-block', zIndex: 120 }}
        >
            <button
                type="button"
                aria-label={t('language.label', 'Language')}
                aria-expanded={open}
                onClick={() => setOpen((prev) => !prev)}
                style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.42rem 0.7rem',
                    borderRadius: '9999px',
                    border: isLight ? '1px solid #cbd5e1' : '1px solid rgba(255, 255, 255, 0.2)',
                    background: isLight ? '#f8fafc' : 'rgba(255, 255, 255, 0.08)',
                    color: isLight ? '#1e293b' : '#f8fafc',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    whiteSpace: 'nowrap',
                }}
            >
                <Globe size={14} style={{ opacity: 0.85 }} />
                <span>{activeOption.shortLabel}</span>
                <ChevronDown size={13} style={{ opacity: 0.7, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease' }} />
            </button>

            {open && (
                <div
                    role="menu"
                    style={{
                        position: 'absolute',
                        top: 'calc(100% + 6px)',
                        right: 0,
                        minWidth: '152px',
                        background: isLight ? '#ffffff' : '#0f172a',
                        border: isLight ? '1px solid #e2e8f0' : '1px solid rgba(255, 255, 255, 0.14)',
                        borderRadius: '12px',
                        boxShadow: '0 14px 30px rgba(0, 0, 0, 0.22)',
                        padding: '0.35rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.15rem',
                    }}
                >
                    {LANGUAGE_OPTIONS.map((option) => {
                        const isSelected = option.code === activeLang;
                        return (
                            <button
                                key={option.code}
                                type="button"
                                role="menuitem"
                                onClick={() => handleSelect(option.code)}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: '0.75rem',
                                    width: '100%',
                                    padding: '0.5rem 0.65rem',
                                    borderRadius: '8px',
                                    border: 'none',
                                    background: isSelected
                                        ? (isLight ? '#eff6ff' : 'rgba(99, 102, 241, 0.22)')
                                        : 'transparent',
                                    color: isSelected
                                        ? (isLight ? '#2563eb' : '#a5b4fc')
                                        : (isLight ? '#334155' : '#e2e8f0'),
                                    fontSize: '0.84rem',
                                    fontWeight: isSelected ? 700 : 500,
                                    cursor: 'pointer',
                                    textAlign: 'left',
                                }}
                            >
                                <span>{option.nativeName}</span>
                                {isSelected && <Check size={14} />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default LanguageSelector;
