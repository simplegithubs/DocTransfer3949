import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useUser, useAuth } from './components/auth';
import { useGeoCurrency } from './hooks/useGeoCurrency';
import LanguageSelector from './components/LanguageSelector';
import Logo from './components/Logo';
import SEO from './components/SEO';
import {
    ArrowLeft,
    Check,
    Loader2,
    Zap,
    Briefcase,
    CreditCard,
    FolderLock,
    Lock,
    ChevronRight,
    RefreshCw,
    Clock,
    CheckCircle2,
    Sparkles,
    ShieldCheck,
    Building,
    Globe
} from 'lucide-react';
import { supabase } from './lib/supabase';

export type CheckoutCurrency = 'INR' | 'USD' | 'AED' | 'EUR' | 'GBP';

interface CurrencyPricing {
    monthly: number;
}

interface PlanConfig {
    name: string;
    shortName: string;
    pricing: Record<CheckoutCurrency, CurrencyPricing>;
    color: string;
    icon: any;
    features: string[];
    gradient: string;
    paddlePriceId: string;
}

interface PaddlePreviewTotals {
    subtotal: string;
    tax: string;
    total: string;
    currencyCode: string;
}

const CURRENCY_CONFIG: Record<CheckoutCurrency, { symbol: string; label: string; flag: string; previewCountry: string }> = {
    INR: { symbol: '₹', label: 'INR (₹)', flag: '🇮🇳', previewCountry: 'IN' },
    USD: { symbol: '$', label: 'USD ($)', flag: '🇺🇸', previewCountry: 'US' },
    AED: { symbol: 'AED ', label: 'AED (د.إ)', flag: '🇦🇪', previewCountry: 'AE' },
    EUR: { symbol: '€', label: 'EUR (€)', flag: '🇪🇺', previewCountry: 'DE' },
    GBP: { symbol: '£', label: 'GBP (£)', flag: '🇬🇧', previewCountry: 'GB' }
};

const PLAN_CONFIGS: Record<string, PlanConfig> = {
    pro: {
        name: 'Pro Dealmaker Plan',
        shortName: 'Pro',
        pricing: {
            INR: { monthly: 999 },
            USD: { monthly: 29 },
            AED: { monthly: 109 },
            EUR: { monthly: 27 },
            GBP: { monthly: 23 }
        },
        color: '#3b82f6',
        icon: Zap,
        gradient: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
        paddlePriceId: import.meta.env.VITE_PADDLE_PRO_PRICE_ID || 'pri_01m953feb20ackez1m5e6x839z',
        features: [
            '100 Shared deal links per month',
            '50MB max file size (PDF, Decks, Images & Video)',
            'Strict DRM: Block Print (Ctrl+P) & Copy (Ctrl+C)',
            'Pre-Flight Click-Through NDA Gate (4 templates)',
            '1-Click Sector Presets (Dubai RE, M&A, VC)',
            'Custom Deal Vanity Slug (/view/slug)',
            'Full Attention Heatmaps & Page-by-Page Analytics',
            'Self-Destruct Timers & Remote Kill Switch'
        ]
    },
    standard: {
        name: 'Pro Dealmaker Plan',
        shortName: 'Pro',
        pricing: {
            INR: { monthly: 999 },
            USD: { monthly: 29 },
            AED: { monthly: 109 },
            EUR: { monthly: 27 },
            GBP: { monthly: 23 }
        },
        color: '#3b82f6',
        icon: Zap,
        gradient: 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
        paddlePriceId: import.meta.env.VITE_PADDLE_PRO_PRICE_ID || 'pri_01m953feb20ackez1m5e6x839z',
        features: [
            '100 Shared deal links per month',
            '50MB max file size (PDF, Decks, Images & Video)',
            'Strict DRM: Block Print (Ctrl+P) & Copy (Ctrl+C)',
            'Pre-Flight Click-Through NDA Gate (4 templates)',
            '1-Click Sector Presets (Dubai RE, M&A, VC)',
            'Custom Deal Vanity Slug (/view/slug)',
            'Full Attention Heatmaps & Page-by-Page Analytics',
            'Self-Destruct Timers & Remote Kill Switch'
        ]
    },
    business: {
        name: 'Business & Agency Suite',
        shortName: 'Business',
        pricing: {
            INR: { monthly: 2499 },
            USD: { monthly: 79 },
            AED: { monthly: 290 },
            EUR: { monthly: 74 },
            GBP: { monthly: 63 }
        },
        color: '#8b5cf6',
        icon: Briefcase,
        gradient: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
        paddlePriceId: import.meta.env.VITE_PADDLE_BUSINESS_PRICE_ID || 'pri_01m953sankj01qm7bgbe7e17bp',
        features: [
            'Everything in Pro Plan included',
            '1,000 Shared deal links & 250MB uploads',
            '5 Included Team Member Seats',
            'White-Label CNAME Domain (deals.yourfirm.com)',
            'Verified Broker License Seal (DLD ORN, RERA, UK, EU)',
            'Active Sessions Manager & Real-Time Kill Switch',
            'Territory Geo-Fencing (UAE, India, UK, EU, US)',
            'Instant WhatsApp & Email Lead Alerts (Dwell >60s)',
            'Global B2B Tax Invoicing (GST 18%, UAE TRN, EU VAT)'
        ]
    },
    dataroom: {
        name: 'Virtual Data Room (VDR) Enterprise',
        shortName: 'VDR',
        pricing: {
            INR: { monthly: 6999 },
            USD: { monthly: 199 },
            AED: { monthly: 730 },
            EUR: { monthly: 185 },
            GBP: { monthly: 159 }
        },
        color: '#10b981',
        icon: FolderLock,
        gradient: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
        paddlePriceId: import.meta.env.VITE_PADDLE_DATAROOM_PRICE_ID || 'pri_01m954qteavr2xk0fvkj9e7qg7',
        features: [
            'Everything in Business Suite included',
            'Unlimited Deal Rooms & 2GB file upload size',
            '15 Team seats + Unlimited Diligence Guests',
            'Zero-Knowledge Client-Side AES-256 Vault Mode',
            'Multi-Party Isolated Bidder Chinese Walls',
            'VDR Diligence Folder Hierarchy (01_Legal, 02_Fin)',
            'Due Diligence Q&A Inquiry Workflow',
            'Bates numbering & 1-Click ZIP Archive export',
            'DIFC-LCIA / English Law / Indian Arbitration seals',
            '99.99% Enterprise Uptime SLA with 24/7 Concierge'
        ]
    },
    single_deal: {
        name: '90-Day Single-Deal VDR Pass',
        shortName: '90-Day Pass',
        pricing: {
            INR: { monthly: 9999 },
            USD: { monthly: 299 },
            AED: { monthly: 1098 },
            EUR: { monthly: 279 },
            GBP: { monthly: 239 }
        },
        color: '#4f46e5',
        icon: FolderLock,
        gradient: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
        paddlePriceId: import.meta.env.VITE_PADDLE_SINGLE_DEAL_PRICE_ID || 'pri_01m954qvce2fmtkedff19aap7p',
        features: [
            '90 Days of complete Virtual Data Room power for 1 deal',
            'Multi-party Chinese walls & isolated bidder permissions',
            'Strict DRM defense: print lockout, screenshot protection',
            'Due diligence Q&A module & resolution tracking',
            'Real-time WhatsApp & email hot-lead telemetry',
            'Post-closing compliance Bates ZIP archive export',
            'One-time payment — zero recurring auto-renewal'
        ]
    }
};

const SELECTABLE_PLAN_KEYS = ['pro', 'business', 'dataroom', 'single_deal'] as const;

const Checkout: React.FC = () => {
    const { t, i18n } = useTranslation('pricing');
    const [searchParams, setSearchParams] = useSearchParams();
    const geo = useGeoCurrency();
    const rawPlan = searchParams.get('plan') || 'pro';
    const planType = rawPlan === 'standard' ? 'pro' : (PLAN_CONFIGS[rawPlan] ? rawPlan : 'pro');

    const rawUrlCurrency = searchParams.get('currency')?.toUpperCase() as CheckoutCurrency | undefined;
    const validCurrencies: CheckoutCurrency[] = ['INR', 'USD', 'AED', 'EUR', 'GBP'];
    const hasExplicitUrlCurrency = Boolean(rawUrlCurrency && validCurrencies.includes(rawUrlCurrency));

    const initialCurrency: CheckoutCurrency = hasExplicitUrlCurrency && rawUrlCurrency
        ? rawUrlCurrency
        : (geo.isUSVisitor ? 'USD' : (validCurrencies.includes(geo.currency as CheckoutCurrency) ? (geo.currency as CheckoutCurrency) : 'USD'));

    const [currency, setCurrency] = useState<CheckoutCurrency>(initialCurrency);
    const [currencyBarUnlocked, setCurrencyBarUnlocked] = useState<boolean>(() => !geo.isUSVisitor || (hasExplicitUrlCurrency && rawUrlCurrency !== 'USD'));
    const billingCycle = 'monthly';

    useEffect(() => {
        if (!geo.isUSVisitor) {
            setCurrencyBarUnlocked(true);
        }
        if (hasExplicitUrlCurrency && rawUrlCurrency) {
            setCurrency(rawUrlCurrency);
        } else if (geo.isUSVisitor) {
            setCurrency('USD');
        } else {
            setCurrency(geo.currency as CheckoutCurrency);
        }
    }, [geo.isUSVisitor, geo.currency, hasExplicitUrlCurrency, rawUrlCurrency]);

    const showCurrencySwitcher = currencyBarUnlocked;

    const { user } = useUser();
    const { openAuthModal } = useAuth();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(false);
    const [paddleReady, setPaddleReady] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [previewTotals, setPreviewTotals] = useState<PaddlePreviewTotals | null>(null);

    const plan = PLAN_CONFIGS[planType] || PLAN_CONFIGS.pro;
    const PlanIcon = plan.icon;
    const isSingleDeal = planType === 'single_deal';

    const cur = CURRENCY_CONFIG[currency] || CURRENCY_CONFIG.USD;
    const isINR = currency === 'INR';

    const planPricing = plan.pricing[currency] || plan.pricing.USD;
    const monthlyRate = planPricing.monthly;
    const totalDueToday = planPricing.monthly;
    const fallbackAmountText = `${cur.symbol}${totalDueToday.toLocaleString()}`;
    const displayAmount = previewTotals?.total || fallbackAmountText;

    // User details (optional phone pre-fill without blocking)
    const userEmail = user?.email || user?.primaryEmailAddress?.emailAddress || user?.rawUser?.email || '';
    const initialPhone = (user as any)?.phone || user?.rawUser?.phone || user?.rawUser?.user_metadata?.phone || '';
    const [optionalPhone, setOptionalPhone] = useState<string>(initialPhone);

    // Load & initialize Paddle.js v2
    useEffect(() => {
        const paddleToken = import.meta.env.VITE_PADDLE_CLIENT_TOKEN || 'live_c88ff859ecf647e0a530dbcd282';

        const initPaddle = () => {
            const paddle = (window as any).Paddle;
            if (!paddle) return;
            if (!paddle.Initialized) {
                if (paddleToken.startsWith('test_') && paddle.Environment?.set) {
                    paddle.Environment.set('sandbox');
                }
                paddle.Initialize({
                    token: paddleToken,
                    eventCallback: async (event: any) => {
                        if (event?.name === 'checkout.completed') {
                            const txnId = event?.data?.transaction_id || event?.data?.id || '';
                            const custom = event?.data?.custom_data || {};
                            const completedPlan = custom.plan_type || planType;
                            const completedCycle = custom.billing_cycle || (completedPlan === 'single_deal' ? 'one_time' : billingCycle);

                            if (user?.id) {
                                try {
                                    await supabase.rpc('activate_user_subscription', {
                                        p_user_id: user.id,
                                        p_plan_type: completedPlan,
                                        p_billing_cycle: completedCycle,
                                        p_transaction_ref: txnId || 'paddle_checkout_completed'
                                    });
                                } catch (rpcErr) {
                                    console.warn('RPC activation notice:', rpcErr);
                                }
                            }

                            setLoading(false);
                            navigate(
                                `/payment-success?gateway=paddle&plan=${encodeURIComponent(completedPlan)}&cycle=${encodeURIComponent(completedCycle)}&transaction_id=${encodeURIComponent(txnId)}`
                            );
                        } else if (event?.name === 'checkout.closed') {
                            setLoading(false);
                        } else if (event?.name === 'checkout.error') {
                            setErrorMsg(event?.error?.detail || 'Paddle checkout encountered an error. Please try again.');
                            setLoading(false);
                        }
                    }
                });
            }
            setPaddleReady(true);
        };

        const scriptId = 'paddle-v2-script';
        const existingScript = document.getElementById(scriptId) as HTMLScriptElement | null;
        if (existingScript) {
            if ((window as any).Paddle) {
                initPaddle();
            } else {
                existingScript.addEventListener('load', initPaddle);
            }
            return;
        }

        const script = document.createElement('script');
        script.id = scriptId;
        script.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
        script.async = true;
        script.onload = initPaddle;
        script.onerror = () => {
            console.error('Failed to load Paddle.js SDK');
            setErrorMsg('Failed to load secure checkout SDK. Please disable ad blockers or check your connection and retry.');
        };
        document.body.appendChild(script);
    }, [billingCycle, navigate, planType, user?.id]);

    // Sync localized pricing & statutory tax from Paddle.PricePreview when available
    useEffect(() => {
        let cancelled = false;
        const paddle = (window as any).Paddle;
        if (!paddleReady || !paddle?.PricePreview) {
            setPreviewTotals(null);
            return;
        }

        (async () => {
            try {
                const res = await paddle.PricePreview({
                    items: [{ priceId: plan.paddlePriceId, quantity: 1 }],
                    address: { countryCode: cur.previewCountry }
                });
                const lineItem = res?.data?.details?.lineItems?.[0];
                if (!cancelled && lineItem?.formattedTotals) {
                    setPreviewTotals({
                        subtotal: lineItem.formattedTotals.subtotal,
                        tax: lineItem.formattedTotals.tax,
                        total: lineItem.formattedTotals.total,
                        currencyCode: res?.data?.currencyCode || currency
                    });
                }
            } catch {
                if (!cancelled) setPreviewTotals(null);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [paddleReady, plan.paddlePriceId, cur.previewCountry, currency]);

    const handlePlanSwitch = (nextPlan: string) => {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('plan', nextPlan);
        nextParams.set('currency', currency);
        setSearchParams(nextParams, { replace: true });
        setErrorMsg(null);
    };

    const handleCurrencySwitch = (nextCurrency: CheckoutCurrency) => {
        setCurrency(nextCurrency);
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('plan', planType);
        nextParams.set('currency', nextCurrency);
        setSearchParams(nextParams, { replace: true });
    };

    // Paddle Checkout Execution (1-click launch)
    const handlePaddlePayment = async () => {
        if (!user) {
            openAuthModal('sign-in');
            return;
        }

        setLoading(true);
        setErrorMsg(null);
        const effectiveCycle = isSingleDeal ? 'one_time' : billingCycle;

        try {
            const paddle = (window as any).Paddle;
            if (!paddleReady || !paddle?.Checkout?.open) {
                throw new Error('Paddle Checkout is initializing. Please wait a moment and try again.');
            }

            const paddleLocale = ['en', 'es', 'de', 'fr'].includes(i18n.language?.slice(0, 2))
                ? i18n.language.slice(0, 2)
                : 'en';

            const trimmedPhone = optionalPhone.trim();

            paddle.Checkout.open({
                settings: {
                    displayMode: 'overlay',
                    theme: 'light',
                    locale: paddleLocale,
                    allowLogout: false,
                    successUrl: `${window.location.origin}/payment-success?gateway=paddle&plan=${encodeURIComponent(planType)}&cycle=${encodeURIComponent(effectiveCycle)}`
                },
                items: [
                    {
                        priceId: plan.paddlePriceId,
                        quantity: 1
                    }
                ],
                customer: userEmail ? { email: userEmail } : undefined,
                customData: {
                    user_id: user.id,
                    plan_type: planType,
                    billing_cycle: effectiveCycle,
                    preferred_currency: currency,
                    ...(trimmedPhone ? { phone: trimmedPhone } : {})
                }
            });
        } catch (err: any) {
            console.error('Paddle checkout submission error:', err);
            setErrorMsg(err.message || 'Failed to initialize Paddle checkout. Please try again.');
            setLoading(false);
        }
    };

    const payButtonLabel = loading
        ? t('checkout.launching')
        : !user
            ? t('checkout.signInToPay', { amount: displayAmount })
            : !paddleReady
                ? t('checkout.initializingSdk')
                : t('checkout.paySecurely', { amount: displayAmount });

    return (
        <div className="checkout-page" style={{
            minHeight: '100vh',
            background: '#f8fafc',
            fontFamily: "'Inter', sans-serif"
        }}>
            <SEO
                title={`Checkout — ${plan.name} | DocTransfer`}
                description={`Subscribe to DocTransfer ${plan.name} via Paddle Checkout (Cards, PayPal, Apple Pay, Google Pay, and UPI).`}
                keywords="DocTransfer checkout, Paddle payment, secure data room checkout"
            />

            {/* Top Bar */}
            <header className="checkout-header" style={{
                padding: '1rem 2rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '1rem',
                background: 'white',
                borderBottom: '1px solid #e2e8f0'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <Link to="/pricing" style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        color: '#64748b',
                        textDecoration: 'none',
                        fontSize: '0.88rem',
                        fontWeight: 600,
                        transition: 'color 0.2s'
                    }}>
                        <ArrowLeft size={17} />
                        <span>{t('checkout.backToPlans')}</span>
                    </Link>
                    <div className="checkout-divider" style={{ width: '1px', height: '22px', background: '#e2e8f0' }} />
                    <Logo size={26} />
                </div>
                <div className="checkout-ssl-badge" style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.45rem',
                    color: '#64748b',
                    fontSize: '0.8rem',
                    fontWeight: 600
                }}>
                    <Lock size={14} color="#10b981" />
                    <span>{t('checkout.sslBadge')}</span>
                </div>
            </header>

            {/* Progress Steps */}
            <div className="checkout-steps-wrap" style={{
                background: 'white',
                borderBottom: '1px solid #e2e8f0',
                padding: '1rem 1.5rem'
            }}>
                <div className="checkout-steps-bar" style={{
                    maxWidth: '850px',
                    margin: '0 auto',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                }}>
                    {[
                        { step: 1, label: t('checkout.step1'), done: true },
                        { step: 2, label: t('checkout.step2'), done: false, active: true },
                        { step: 3, label: t('checkout.step3'), done: false }
                    ].map((s, i) => (
                        <React.Fragment key={s.step}>
                            <div className="checkout-step-item" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
                                <div className="checkout-step-circle" style={{
                                    width: '28px',
                                    height: '28px',
                                    borderRadius: '50%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    background: s.done ? '#10b981' : (s.active ? plan.color : '#e2e8f0'),
                                    color: s.done || s.active ? 'white' : '#94a3b8'
                                }}>
                                    {s.done ? <Check size={15} strokeWidth={3} /> : s.step}
                                </div>
                                <span className="checkout-step-label" style={{
                                    fontSize: '0.84rem',
                                    fontWeight: s.active ? 700 : 500,
                                    color: s.active ? '#0f172a' : (s.done ? '#10b981' : '#94a3b8')
                                }}>{s.label}</span>
                            </div>
                            {i < 2 && (
                                <div className="checkout-step-connector" style={{
                                    width: '64px',
                                    height: '2px',
                                    background: s.done ? '#10b981' : '#e2e8f0',
                                    margin: '0 0.85rem'
                                }} />
                            )}
                        </React.Fragment>
                    ))}
                </div>
            </div>

            {/* Responsive Scoped Styles */}
            <style>{`
                @keyframes checkoutSpin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
                .checkout-spin {
                    animation: checkoutSpin 1s linear infinite;
                }
                .checkout-grid {
                    display: grid;
                    grid-template-columns: 1fr 410px;
                    gap: 2.5rem;
                    align-items: start;
                }
                .checkout-mobile-summary {
                    display: none;
                }
                @media (max-width: 900px) {
                    .checkout-grid {
                        grid-template-columns: 1fr !important;
                        gap: 1.5rem !important;
                        padding: 1.5rem 1rem !important;
                    }
                    .checkout-mobile-summary {
                        display: flex !important;
                    }
                }
                .checkout-page {
                    overflow-x: hidden;
                }
                @media (max-width: 600px) {
                    .checkout-header {
                        padding: 0.85rem 1rem !important;
                    }
                    .checkout-steps-wrap {
                        padding: 0.75rem 0.5rem !important;
                    }
                    .checkout-divider,
                    .checkout-ssl-badge span {
                        display: none !important;
                    }
                    .checkout-step-item {
                        gap: 0.3rem !important;
                    }
                    .checkout-step-circle {
                        width: 22px !important;
                        height: 22px !important;
                        font-size: 0.7rem !important;
                    }
                    .checkout-step-connector {
                        width: 12px !important;
                        margin: 0 0.2rem !important;
                    }
                    .checkout-step-label {
                        font-size: 0.68rem !important;
                        white-space: nowrap;
                    }
                }
            `}</style>

            {/* Main Content */}
            <main className="checkout-grid" style={{
                maxWidth: '1140px',
                margin: '0 auto',
                padding: '2.5rem 1.5rem'
            }}>
                {/* Left Column: Payment Details */}
                <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
                        <h1 style={{ fontSize: '1.7rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                            {t('checkout.title')}
                        </h1>
                        <LanguageSelector variant="light" />
                    </div>
                    <p style={{ color: '#64748b', fontSize: '0.92rem', marginBottom: '1.25rem', lineHeight: 1.5 }}>
                        {isSingleDeal
                            ? t('checkout.subtitleOneTime', { plan: plan.name })
                            : t('checkout.subtitle', { plan: plan.name })}
                    </p>

                    {/* Mobile Above-the-Fold Summary Strip */}
                    <div className="checkout-mobile-summary" style={{
                        background: plan.gradient,
                        color: 'white',
                        borderRadius: '14px',
                        padding: '0.95rem 1.1rem',
                        marginBottom: '1.25rem',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem',
                        boxShadow: '0 6px 18px rgba(15, 23, 42, 0.12)'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                            <PlanIcon size={20} />
                            <div>
                                <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{plan.name}</div>
                                <div style={{ fontSize: '0.75rem', opacity: 0.9 }}>
                                    {isSingleDeal ? '90-Day Single Deal Access' : 'Monthly billing'}
                                </div>
                            </div>
                        </div>
                        <div style={{ fontWeight: 900, fontSize: '1.2rem', whiteSpace: 'nowrap' }}>
                            {displayAmount}
                        </div>
                    </div>

                    {userEmail ? (
                        <div style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            background: '#eff6ff',
                            color: '#1d4ed8',
                            padding: '0.45rem 0.9rem',
                            borderRadius: '10px',
                            fontSize: '0.82rem',
                            fontWeight: 600,
                            marginBottom: '1.25rem',
                            border: '1px solid #bfdbfe'
                        }}>
                            <ShieldCheck size={16} color="#2563eb" />
                            <span>Logged in as: <strong>{userEmail}</strong></span>
                        </div>
                    ) : (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '0.75rem',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            padding: '0.75rem 1rem',
                            borderRadius: '12px',
                            marginBottom: '1.25rem',
                            fontSize: '0.85rem'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#475569' }}>
                                <Lock size={16} color="#6366f1" />
                                <span>Sign in to link this subscription to your DocTransfer account</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => openAuthModal('sign-in')}
                                style={{
                                    padding: '0.4rem 0.9rem',
                                    borderRadius: '8px',
                                    background: '#4f46e5',
                                    color: 'white',
                                    fontWeight: 700,
                                    fontSize: '0.8rem',
                                    border: 'none',
                                    cursor: 'pointer'
                                }}
                            >
                                Sign In / Sign Up
                            </button>
                        </div>
                    )}

                    {errorMsg && (
                        <div style={{
                            background: '#fef2f2',
                            border: '1px solid #fecaca',
                            color: '#991b1b',
                            padding: '1rem 1.25rem',
                            borderRadius: '12px',
                            marginBottom: '1.25rem',
                            fontSize: '0.9rem'
                        }}>
                            {errorMsg}
                        </div>
                    )}

                    {/* Compact In-Page Plan Switcher */}
                    <div style={{
                        background: 'white',
                        padding: '0.9rem 1.15rem',
                        borderRadius: '14px',
                        border: '1px solid #e2e8f0',
                        marginBottom: '1rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: '0.65rem'
                    }}>
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>
                            {t('checkout.switchPlanLabel')}:
                        </span>
                        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                            {SELECTABLE_PLAN_KEYS.map((key) => {
                                const item = PLAN_CONFIGS[key];
                                const isSel = planType === key;
                                const priceEstimate = `${cur.symbol}${(item.pricing[currency] || item.pricing.USD).monthly.toLocaleString()}`;
                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() => handlePlanSwitch(key)}
                                        style={{
                                            padding: '0.35rem 0.7rem',
                                            borderRadius: '8px',
                                            border: isSel ? `1.5px solid ${item.color}` : '1px solid #e2e8f0',
                                            background: isSel ? '#f8fafc' : '#ffffff',
                                            color: isSel ? '#0f172a' : '#64748b',
                                            fontWeight: isSel ? 800 : 600,
                                            fontSize: '0.76rem',
                                            cursor: 'pointer',
                                            transition: 'all 0.15s ease'
                                        }}
                                    >
                                        {item.shortName} ({priceEstimate})
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Currency Selector Pill (Hidden for US Visitors who only see USD) */}
                    {showCurrencySwitcher && (
                        <div style={{
                            background: 'white',
                            padding: '0.9rem 1.15rem',
                            borderRadius: '14px',
                            border: '1px solid #e2e8f0',
                            marginBottom: '1.25rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '0.65rem'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Globe size={17} color="#0284c7" />
                                <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0f172a' }}>
                                    Billing Currency:
                                </span>
                            </div>
                            <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                                {(['INR', 'AED', 'EUR', 'GBP', 'USD'] as CheckoutCurrency[]).map((c) => {
                                    const isSel = currency === c;
                                    return (
                                        <button
                                            key={c}
                                            type="button"
                                            onClick={() => handleCurrencySwitch(c)}
                                            style={{
                                                padding: '0.3rem 0.65rem',
                                                borderRadius: '8px',
                                                border: isSel ? '1px solid #0284c7' : '1px solid #e2e8f0',
                                                background: isSel ? '#eff6ff' : '#ffffff',
                                                color: isSel ? '#0284c7' : '#64748b',
                                                fontWeight: isSel ? 800 : 600,
                                                fontSize: '0.76rem',
                                                cursor: 'pointer',
                                                transition: 'all 0.15s ease'
                                            }}
                                        >
                                            {CURRENCY_CONFIG[c].flag} {c}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Unified Secure Payment Gateway Card */}
                    <div style={{
                        border: '2px solid #0284c7',
                        borderRadius: '20px',
                        padding: '1.5rem 1.6rem',
                        background: '#ffffff',
                        boxShadow: '0 10px 30px rgba(2, 132, 199, 0.08)',
                        marginBottom: '1.25rem'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                                <div style={{
                                    width: '44px',
                                    height: '44px',
                                    borderRadius: '12px',
                                    background: '#f0f9ff',
                                    border: '1px solid #bae6fd',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: '#0284c7',
                                    flexShrink: 0
                                }}>
                                    <CreditCard size={22} />
                                </div>
                                <div>
                                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                                        {isINR ? 'UPI, Cards, PayPal & Wallets' : 'Card, PayPal, Apple Pay & Google Pay'}
                                    </h3>
                                    <p style={{ color: '#64748b', fontSize: '0.82rem', margin: '0.2rem 0 0' }}>
                                        {isINR
                                            ? 'Processed via Paddle.com with UPI, Cards, PayPal & automated GST invoicing'
                                            : 'Processed via Paddle.com (Merchant of Record) with automatic VAT / Sales Tax invoicing'}
                                    </p>
                                </div>
                            </div>
                            <span style={{
                                fontSize: '0.7rem',
                                fontWeight: 800,
                                background: isINR ? '#dcfce7' : '#e0f2fe',
                                color: isINR ? '#15803d' : '#0369a1',
                                padding: '3px 9px',
                                borderRadius: '6px'
                            }}>
                                {isINR ? '18% GST ITC' : (currency === 'AED' ? 'UAE / GLOBAL' : (currency === 'EUR' ? 'EU 0% REVERSE' : 'GLOBAL 3D SECURE'))}
                            </span>
                        </div>

                        {/* Payment Method Badges */}
                        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
                            {(isINR
                                ? ['UPI', 'Visa / Mastercard', 'PayPal', 'Google Pay', 'Apple Pay', 'GST Invoice']
                                : ['Visa / Mastercard', 'PayPal', 'Apple Pay', 'Google Pay', 'Auto VAT / Tax', 'Instant Activation']
                            ).map(b => (
                                <span key={b} style={{
                                    fontSize: '0.72rem',
                                    fontWeight: 700,
                                    background: '#f8fafc',
                                    color: '#334155',
                                    padding: '3px 8px',
                                    borderRadius: '6px',
                                    border: '1px solid #e2e8f0'
                                }}>{b}</span>
                            ))}
                        </div>

                        {/* B2B Tax & Invoice Info Pill (Handled inside Paddle Overlay) */}
                        <div style={{
                            display: 'flex',
                            alignItems: 'flex-start',
                            gap: '0.65rem',
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: '12px',
                            padding: '0.85rem 1rem',
                            marginBottom: '1rem',
                            fontSize: '0.8rem',
                            color: '#475569',
                            lineHeight: 1.45
                        }}>
                            <Building size={16} color="#0284c7" style={{ flexShrink: 0, marginTop: '2px' }} />
                            <div>
                                <strong style={{ color: '#0f172a' }}>Need a B2B VAT / GST / EIN tax invoice?</strong>{' '}
                                Paddle calculates regional taxes automatically and lets you add your Tax ID and company billing details directly inside the next step.
                            </div>
                        </div>

                        {/* Optional Contact Phone Field (Non-blocking) */}
                        <div style={{ marginBottom: '1.25rem' }}>
                            <label htmlFor="optionalCheckoutPhone" style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                color: '#475569',
                                marginBottom: '0.35rem'
                            }}>
                                <span>Contact Number (for account support)</span>
                                <span style={{ fontSize: '0.68rem', color: '#94a3b8', fontWeight: 600 }}>OPTIONAL</span>
                            </label>
                            <input
                                id="optionalCheckoutPhone"
                                type="tel"
                                value={optionalPhone}
                                onChange={(e) => setOptionalPhone(e.target.value)}
                                placeholder="e.g. +91 98765 43210 or +44 7700 900077"
                                style={{
                                    width: '100%',
                                    padding: '0.65rem 0.9rem',
                                    borderRadius: '10px',
                                    border: '1px solid #cbd5e1',
                                    background: '#ffffff',
                                    color: '#0f172a',
                                    fontSize: '0.86rem',
                                    fontWeight: 500,
                                    outline: 'none',
                                    boxSizing: 'border-box'
                                }}
                            />
                        </div>

                        {/* Primary Submit Button */}
                        <button
                            type="button"
                            onClick={handlePaddlePayment}
                            disabled={loading || (Boolean(user) && !paddleReady)}
                            style={{
                                width: '100%',
                                padding: '1.15rem 1.75rem',
                                borderRadius: '14px',
                                border: 'none',
                                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                                color: 'white',
                                fontWeight: 800,
                                fontSize: '1.02rem',
                                cursor: (loading || (Boolean(user) && !paddleReady)) ? 'not-allowed' : 'pointer',
                                opacity: (Boolean(user) && !paddleReady) ? 0.78 : 1,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '0.65rem',
                                boxShadow: '0 10px 25px rgba(2, 132, 199, 0.35)',
                                transition: 'all 0.2s'
                            }}
                        >
                            {(loading || (Boolean(user) && !paddleReady)) ? (
                                <Loader2 size={20} className="checkout-spin" />
                            ) : (
                                <Lock size={18} />
                            )}
                            <span>{payButtonLabel}</span>
                            {!loading && (!user || paddleReady) && <ChevronRight size={18} />}
                        </button>
                    </div>

                    {/* Legal & 14-Day Refund Notice */}
                    <div style={{
                        marginTop: '1rem',
                        padding: '0.9rem 1rem',
                        borderRadius: '12px',
                        background: '#ffffff',
                        border: '1px solid #e2e8f0',
                        fontSize: '0.78rem',
                        color: '#64748b',
                        lineHeight: 1.55,
                        textAlign: 'center'
                    }}>
                        {t('checkout.agreePrefix')}{' '}
                        <Link to="/terms" target="_blank" style={{ color: '#0284c7', fontWeight: 600, textDecoration: 'underline' }}>
                            {t('checkout.termsLink')}
                        </Link>{' '}
                        &amp;{' '}
                        <Link to="/privacy" target="_blank" style={{ color: '#0284c7', fontWeight: 600, textDecoration: 'underline' }}>
                            {t('checkout.privacyLink')}
                        </Link>
                        . {t('checkout.refundPrefix')}{' '}
                        <Link to="/refund-policy" target="_blank" style={{ color: '#0284c7', fontWeight: 600, textDecoration: 'underline' }}>
                            {t('checkout.refundLink')}
                        </Link>
                        . {isSingleDeal ? t('checkout.cancelOneTime') : t('checkout.cancelAuto')}
                    </div>

                    {/* Trust Indicators */}
                    <div style={{
                        marginTop: '1.5rem',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '1.5rem',
                        flexWrap: 'wrap'
                    }}>
                        {[
                            { icon: ShieldCheck, text: t('checkout.trustCompliance') },
                            { icon: RefreshCw, text: isSingleDeal ? t('checkout.trustOneTime') : t('checkout.trustCancel') },
                            { icon: Clock, text: t('checkout.trustInstant') }
                        ].map(item => (
                            <div key={item.text} style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.4rem',
                                color: '#64748b',
                                fontSize: '0.8rem',
                                fontWeight: 500
                            }}>
                                <item.icon size={15} color="#10b981" />
                                {item.text}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Right Column: Order Summary */}
                <div className="checkout-summary-col">
                    <div style={{
                        background: 'white',
                        borderRadius: '20px',
                        border: '1px solid #e2e8f0',
                        overflow: 'hidden',
                        boxShadow: '0 4px 20px rgba(0,0,0,0.05)'
                    }}>
                        {/* Header Banner */}
                        <div style={{
                            background: plan.gradient,
                            padding: '1.5rem 1.75rem',
                            color: 'white'
                        }}>
                            <div style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.5rem',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.08em',
                                opacity: 0.9,
                                marginBottom: '0.75rem'
                            }}>
                                <Sparkles size={14} /> {t('checkout.orderSummary')}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{
                                    width: '40px',
                                    height: '40px',
                                    borderRadius: '10px',
                                    background: 'rgba(255,255,255,0.2)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                }}>
                                    <PlanIcon size={22} />
                                </div>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                                        {plan.name}
                                    </h3>
                                    <p style={{ margin: 0, fontSize: '0.82rem', opacity: 0.85 }}>
                                        {isSingleDeal ? '90-Day Single Deal Access' : 'Monthly billing'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Line Items */}
                        <div style={{ padding: '1.5rem' }}>
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                paddingBottom: '0.75rem',
                                borderBottom: '1px solid #f1f5f9',
                                fontSize: '0.88rem',
                                color: '#475569'
                            }}>
                                <span>Subscription Plan</span>
                                <span style={{ fontWeight: 700, color: '#0f172a', textAlign: 'right' }}>{plan.name}</span>
                            </div>

                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                gap: '0.75rem',
                                padding: '0.75rem 0',
                                borderBottom: '1px solid #f1f5f9',
                                fontSize: '0.88rem',
                                color: '#475569'
                            }}>
                                <span>Merchant of Record</span>
                                <span style={{ fontWeight: 700, color: '#0284c7', textAlign: 'right' }}>
                                    Paddle.com
                                </span>
                            </div>

                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                padding: '0.75rem 0',
                                borderBottom: '1px solid #f1f5f9',
                                fontSize: '0.88rem',
                                color: '#475569'
                            }}>
                                <span>Billing Cycle</span>
                                <span style={{ fontWeight: 600, color: '#0f172a' }}>
                                    {isSingleDeal ? '90-Day Pass (One-Time)' : 'Monthly'}
                                </span>
                            </div>

                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                padding: '0.75rem 0',
                                borderBottom: '1px solid #f1f5f9',
                                fontSize: '0.88rem',
                                color: '#475569'
                            }}>
                                <span>{isSingleDeal ? 'Base Price' : 'Rate'}</span>
                                <span style={{ fontWeight: 600, color: '#0f172a' }}>
                                    {previewTotals?.subtotal || `${cur.symbol}${monthlyRate.toLocaleString()}${isSingleDeal ? '' : '/mo'}`}
                                </span>
                            </div>

                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                padding: '0.75rem 0',
                                borderBottom: '1px solid #f1f5f9',
                                fontSize: '0.84rem',
                                color: '#64748b'
                            }}>
                                <span>Regional VAT / GST</span>
                                <span style={{ fontWeight: 600, color: '#0f172a', textAlign: 'right' }}>
                                    {previewTotals?.tax || 'Calculated in Paddle Checkout'}
                                </span>
                            </div>

                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'baseline',
                                paddingTop: '1rem',
                                marginTop: '0.25rem'
                            }}>
                                <span style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.95rem' }}>
                                    {isSingleDeal ? 'Total One-Time Due' : 'Total Due Today'}
                                </span>
                                <div style={{ textAlign: 'right' }}>
                                    <span style={{ fontSize: '1.7rem', fontWeight: 900, color: '#0f172a' }}>
                                        {displayAmount}
                                    </span>
                                </div>
                            </div>

                            <div style={{
                                marginTop: '0.85rem',
                                paddingTop: '0.85rem',
                                borderTop: '1px dashed #e2e8f0',
                                fontSize: '0.75rem',
                                color: '#047857',
                                fontWeight: 600,
                                textAlign: 'center'
                            }}>
                                🛡️ {t('checkout.guaranteeNote')}
                            </div>
                        </div>
                    </div>

                    {/* Features included */}
                    <div style={{
                        background: 'white',
                        borderRadius: '16px',
                        border: '1px solid #e2e8f0',
                        padding: '1.25rem 1.5rem',
                        marginTop: '1rem',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.03)'
                    }}>
                        <h4 style={{
                            margin: '0 0 0.85rem',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            color: '#0f172a',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em'
                        }}>
                            {t('checkout.includedTitle')}
                        </h4>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            {plan.features.map((f, i) => (
                                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                    <CheckCircle2 size={15} color={plan.color} strokeWidth={2.5} style={{ flexShrink: 0 }} />
                                    <span style={{ fontSize: '0.82rem', color: '#475569', fontWeight: 500 }}>
                                        {f}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
};

export default Checkout;
