import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import * as pdfjsLib from 'pdfjs-dist';
import { supabase } from './lib/supabase';
import { comparePassword, rateLimiter } from './lib/security';
import {
    FileText,
    Download,
    AlertCircle,
    Lock as LockIcon,
    Package,
    ArrowRight,
    ExternalLink,
    Flame,
    ShieldCheck,
    Video,
    Music,
    Image as ImageIcon,
    Table,
    Archive,
    Mail,
    Smartphone,
    MessageCircle,
    ZoomIn,
    ZoomOut,
    RotateCcw,
    Loader2,
    Scale,
    FileLock,
    ShieldAlert,
    MapPin,
    Globe
} from 'lucide-react';
import { logDocumentView, logDocumentDownload, logPasswordVerification, logEmailVerification, getGeolocation, getUserIP } from './lib/auditLogger';
import WatermarkOverlay from './components/WatermarkOverlay';
import { applyPdfWatermark, applyImageWatermark } from './lib/watermarkGenerator';
import WebcamGate from './components/WebcamGate';
import { getPreviewType, getExtension } from './lib/fileTypes';
import { decryptFile } from './lib/encryption';
import SEO from './components/SEO';
import { BASE_URL } from './lib/seo';
import { formatWhatsAppShareUrl } from './lib/shareUrl';
import DocTransferViewerBadge from './components/DocTransferViewerBadge';
import LanguageSelector from './components/LanguageSelector';
import RealEstateViewerActionBar from './components/RealEstateViewerActionBar';
import { dispatchLeadAlert } from './services/leadAlertService';

// Initialize PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

interface DocumentData {
    id: string;
    name: string;
    file_path: string;
    file_size: number;
    file_type: string;
    storage_type?: string;
    google_drive_link?: string;
    password?: string;
    allow_download: boolean;
    expires_at?: string;
    screenshot_protection: boolean;
    email_verification: boolean;
    allowed_email?: string;
    require_phone_otp?: boolean;
    require_phone_verification?: boolean;
    allowed_phone?: string;
    apply_watermark?: boolean;
    // Encryption fields
    is_encrypted?: boolean;
    is_vault_file?: boolean;
    encryption_key?: string;
    encryption_iv?: string;
    original_file_type?: string;
    watermark_config?: {
        text: string;
        color: string;
        opacity: number;
        fontSize: number;
        rotation: number;
        layout: 'single' | 'tiled';
        require_nda?: boolean;
        nda_type?: 'standard' | 'real_estate' | 'hotel_mna' | 'startup';
        strict_drm?: boolean;
        allowed_countries?: string[];
        lead_alerts?: {
            notify_on_open?: boolean;
            notify_on_dwell?: boolean;
        };
        category?: string;
    };
    require_snapshot: boolean;
    scan_status?: 'pending' | 'clean' | 'infected' | 'error';
    max_views?: number;
    view_count?: number;
    burn_after_reading?: boolean;
    share_link?: string; // Added for bundle listing
    user_id?: string;
}

interface BundleData {
    id: string;
    name: string;
    share_link: string;
    created_at: string;
    password?: string;
    expires_at?: string;
    require_email_verification: boolean;
    allowed_email?: string;
    user_id?: string;
}

const PHONE_COUNTRY_CODES = [
    { code: '+971', flag: '🇦🇪', label: 'UAE (+971)' },
    { code: '+44', flag: '🇬🇧', label: 'UK (+44)' },
    { code: '+1', flag: '🇺🇸', label: 'USA/CA (+1)' },
    { code: '+65', flag: '🇸🇬', label: 'Singapore (+65)' },
    { code: '+33', flag: '🇫🇷', label: 'France (+33)' },
    { code: '+91', flag: '🇮🇳', label: 'India (+91)' },
];

const ViewDocument: React.FC = () => {
    const { t } = useTranslation(['translation', 'viewer']);
    const { shareLink } = useParams<{ shareLink: string }>();
    const [document, setDocument] = useState<DocumentData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [passwordInput, setPasswordInput] = useState('');
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [downloading, setDownloading] = useState(false);

    // Bundle State
    const [isBundle, setIsBundle] = useState(false);
    const [bundleData, setBundleData] = useState<BundleData | null>(null);
    const [bundleDocs, setBundleDocs] = useState<DocumentData[]>([]);

    // Email Verification State
    const [email, setEmail] = useState('');
    const [verificationCode, setVerificationCode] = useState('');
    const [sentCode, setSentCode] = useState<string | null>(null);
    const [isEmailVerified, setIsEmailVerified] = useState(false);
    const [showCodeInput, setShowCodeInput] = useState(false);

    // Phone OTP Verification State (+91 India)
    const [phone, setPhone] = useState('');
    const [phoneCountryCode, setPhoneCountryCode] = useState('+971');
    const [phoneOtp, setPhoneOtp] = useState('');
    useEffect(() => {
        if (document?.allowed_phone) {
            const match = PHONE_COUNTRY_CODES.find(c => document.allowed_phone?.startsWith(c.code));
            if (match) {
                setPhoneCountryCode(match.code);
            }
        }
    }, [document?.allowed_phone]);


    const [sentPhoneOtp, setSentPhoneOtp] = useState<string | null>(null);
    const [isPhoneVerified, setIsPhoneVerified] = useState(false);
    const [showPhoneOtpInput, setShowPhoneOtpInput] = useState(false);
    const [phoneError, setPhoneError] = useState<string | null>(null);

    // Pre-Flight NDA Acceptance State & Strict DRM
    const [isNdaAccepted, setIsNdaAccepted] = useState(false);
    const [ndaAgreedCheckbox, setNdaAgreedCheckbox] = useState(false);
    const [geoBlocked, setGeoBlocked] = useState<{ isBlocked: boolean; detectedCountry?: string; allowedList?: string[] }>({ isBlocked: false });

    // Strict DRM Defense: Blocks Print, Copy, Save, and Inspect
    useEffect(() => {
        if (!document?.watermark_config?.strict_drm) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (
                (e.ctrlKey || e.metaKey) &&
                (e.key === 'p' || e.key === 'P' || e.key === 'c' || e.key === 'C' || e.key === 's' || e.key === 'S' || e.key === 'u' || e.key === 'U')
            ) {
                e.preventDefault();
                e.stopPropagation();
            }
            if (e.key === 'F12') {
                e.preventDefault();
            }
        };

        const handleContextMenu = (e: MouseEvent) => {
            e.preventDefault();
        };

        window.addEventListener('keydown', handleKeyDown, true);
        window.addEventListener('contextmenu', handleContextMenu, true);
        return () => {
            window.removeEventListener('keydown', handleKeyDown, true);
            window.removeEventListener('contextmenu', handleContextMenu, true);
        };
    }, [document]);

    // Biometric/Snapshot State
    const [isSnapshotVerified, setIsSnapshotVerified] = useState(false);
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);

    // Receiver Email Gate State (mandatory before download)
    const [receiverEmail, setReceiverEmail] = useState('');
    const [isReceiverEmailSubmitted, setIsReceiverEmailSubmitted] = useState(false);
    const [showEmailModal, setShowEmailModal] = useState(false);


    // Watermark State
    const [watermarkedUrl, setWatermarkedUrl] = useState<string | null>(null);
    const [viewerIp, setViewerIp] = useState<string>('Unknown IP');
    const [isWatermarking, setIsWatermarking] = useState(false);
    const hasTracked = useRef(false);
    const trackingCleanupRef = useRef<(() => void) | null>(null);


    const [branding, setBranding] = useState<{
        logo_url?: string;
        brand_color?: string;
        site_url?: string;
        remove_branding?: boolean;
        agency_name?: string;
        rera_reg_no?: string;
        whatsapp_number?: string;
        display_rera_badge?: boolean;
    } | null>(null);

    // Encryption State
    const [decryptionKey, setDecryptionKey] = useState<string | null>(null);
    const [decryptedUrl, setDecryptedUrl] = useState<string | null>(null);
    const [isDecrypting, setIsDecrypting] = useState(false);

    // Mobile-Responsive PDF Rendering State
    const [pdfPages, setPdfPages] = useState<string[]>([]);
    const [isLoadingPdf, setIsLoadingPdf] = useState(false);
    const [pdfError, setPdfError] = useState<string | null>(null);
    const [pdfScale, setPdfScale] = useState(1.0);

    useEffect(() => {
        // Reset tracking state when loading a new shareLink
        hasTracked.current = false;
        
        fetchDocument();
        fetchViewerIp();
        
        // Extract encryption key from hash
        const hashParams = new URLSearchParams(window.location.hash.substring(1));
        const key = hashParams.get('key');
        if (key) setDecryptionKey(key);

        return () => {
            if (trackingCleanupRef.current) {
                trackingCleanupRef.current();
                trackingCleanupRef.current = null;
            }
        };
    }, [shareLink]);

    useEffect(() => {
        const requiresPhone = document?.require_phone_otp || (document as any)?.require_phone_verification;
        const requiresNda = document?.watermark_config?.require_nda;
        if (document?.is_encrypted && decryptionKey && isAuthenticated && 
            (document.email_verification ? isEmailVerified : true) && 
            (requiresPhone ? isPhoneVerified : true) && 
            (requiresNda ? isNdaAccepted : true) && 
            (document.require_snapshot ? isSnapshotVerified : true)) {
            handleDecryption();
        }
    }, [document, decryptionKey, isAuthenticated, isEmailVerified, isPhoneVerified, isNdaAccepted, isSnapshotVerified]);

    // Re-run watermarking once phone is verified to apply recipient's phone number into watermark
    useEffect(() => {
        if (document && document.apply_watermark && isPhoneVerified) {
            const previewType = getPreviewType(getExtension(document.name));
            if ((previewType === 'pdf' || previewType === 'image') && !document.is_encrypted) {
                handleDocumentWatermarking(document);
            }
        }
    }, [isPhoneVerified]);

    // Load PDF using PDF.js when document is authenticated & previewable
    useEffect(() => {
        if (!document) return;
        const fileExt = getExtension(document.name);
        const previewType = getPreviewType(fileExt);
        const requiresPhone = document?.require_phone_otp || (document as any)?.require_phone_verification;

        const requiresNda = document?.watermark_config?.require_nda;
        const canPreview = isAuthenticated &&
            (document.email_verification ? isEmailVerified : true) &&
            (requiresPhone ? isPhoneVerified : true) &&
            (requiresNda ? isNdaAccepted : true) &&
            (document.require_snapshot ? isSnapshotVerified : true) &&
            (!document.is_encrypted || (document.is_encrypted && !!decryptedUrl));

        if (canPreview && previewType === 'pdf') {
            loadPdfDocument();
        }
    }, [document, isAuthenticated, isEmailVerified, isPhoneVerified, isSnapshotVerified, decryptedUrl, watermarkedUrl]);

    const loadPdfDocument = async () => {
        if (!document) return;
        setIsLoadingPdf(true);
        setPdfError(null);

        try {
            let pdfData: ArrayBuffer | null = null;

            if (watermarkedUrl) {
                const res = await fetch(watermarkedUrl);
                pdfData = await res.arrayBuffer();
            } else if (decryptedUrl) {
                const res = await fetch(decryptedUrl);
                pdfData = await res.arrayBuffer();
            } else if (document.file_path) {
                const { data, error } = await supabase.storage
                    .from('documents')
                    .download(document.file_path);
                if (error) throw error;
                pdfData = await data.arrayBuffer();
            }

            if (!pdfData) throw new Error('No PDF content available');

            const pdf = await pdfjsLib.getDocument({ data: pdfData }).promise;
            const pages: string[] = [];

            for (let i = 1; i <= pdf.numPages; i++) {
                const page = await pdf.getPage(i);
                // Scale 1.8 for crisp rendering on retina mobile viewports
                const viewport = page.getViewport({ scale: 1.8 });
                const canvas = window.document.createElement('canvas');
                const context = canvas.getContext('2d');
                canvas.height = viewport.height;
                canvas.width = viewport.width;

                if (context) {
                    await page.render({ canvasContext: context, canvas, viewport }).promise;
                    pages.push(canvas.toDataURL('image/jpeg', 0.9));
                }
            }

            setPdfPages(pages);
        } catch (err: any) {
            console.error('PDF.js rendering error:', err);
            setPdfError('Failed to load PDF pages in browser. You can download the file below.');
        } finally {
            setIsLoadingPdf(false);
        }
    };

    const handleDecryption = async () => {
        if (!document || !decryptionKey || !document.encryption_iv || decryptedUrl) return;
        
        setIsDecrypting(true);
        try {
            const { data, error } = await supabase.storage
                .from('documents')
                .download(document.file_path);

            if (error) throw error;

            const decryptedBuffer = await decryptFile(data, decryptionKey, document.encryption_iv);
            const blob = new Blob([decryptedBuffer], { type: document.file_type });
            const url = URL.createObjectURL(blob);
            setDecryptedUrl(url);
        } catch (err) {
            console.error('Decryption failed:', err);
            setError('Failed to decrypt document. The encryption key might be missing or invalid.');
        } finally {
            setIsDecrypting(false);
        }
    };

    const fetchViewerIp = async () => {
        try {
            const response = await fetch('https://api.ipify.org?format=json');
            const data = await response.json();
            if (data.ip) setViewerIp(data.ip);
        } catch (e) {
            console.warn('Failed to fetch viewer IP:', e);
        }
    };

    const fetchDocument = async () => {
        try {
            // 1. Try to find Single Document
            const { data: docData, error: docError } = await supabase
                .from('documents')
                .select('*')
                .eq('share_link', shareLink)
                .maybeSingle();

            // Log any Supabase error (e.g. RLS policy blocking anon access)
            if (docError) {
                console.error('[ViewDocument] Supabase error fetching document:', docError);
                // PGRST116 = no rows, which is fine for maybeSingle
                // Other codes indicate permission/RLS issues
                if (docError.code !== 'PGRST116') {
                    setError('Unable to load document. This may be a permissions issue. Please try again or contact support.');
                    return;
                }
            }

            if (docData) {
                setDocument(docData);
                handleDocLoaded(docData);
                return;
            }

            // 2. If not found, try to find Bundle
            const { data: bundle, error: bundleError } = await supabase
                .from('document_bundles')
                .select('*')
                .eq('share_link', shareLink)
                .maybeSingle();

            if (bundleError) {
                console.error('[ViewDocument] Supabase error fetching bundle:', bundleError);
                if (bundleError.code !== 'PGRST116') {
                    setError('Unable to load document bundle. This may be a permissions issue. Please try again or contact support.');
                    return;
                }
            }

            if (bundle) {
                setIsBundle(true);
                setBundleData(bundle);

                // Fetch docs in bundle
                const { data: docs } = await supabase
                    .from('documents')
                    .select('*')
                    .eq('bundle_id', bundle.id)
                    .order('created_at', { ascending: true });

                if (docs) setBundleDocs(docs);

                handleBundleLoaded(bundle);
                return;
            }

            throw new Error('Not found');

        } catch (err: any) {
            console.error('Error fetching resource:', err);
            setError('Link is invalid or has expired.');
        } finally {
            setLoading(false);
        }
    };


    const handleDocLoaded = (data: DocumentData) => {
        // Fetch branding settings - first check local offline/preview cache
        const localSettingsStr = localStorage.getItem('doctransfer_branding_settings');
        if (localSettingsStr) {
            try {
                const parsed = JSON.parse(localSettingsStr);
                setBranding((prev) => ({ ...prev, ...parsed }));
            } catch (e) {
                console.warn('Failed to parse local branding cache:', e);
            }
        }

        if (data.user_id) {
            supabase
                .from('branding_settings')
                .select('logo_url, brand_color, site_url, remove_branding, agency_name, rera_reg_no, whatsapp_number, display_rera_badge')
                .eq('user_id', data.user_id)
                .single()
                .then(({ data: brandingData }) => {
                    if (brandingData) setBranding((prev) => ({ ...prev, ...brandingData }));
                    
                    // Apply Watermarking if enabled - do it after branding fetch to ensure order
                    const previewType = getPreviewType(getExtension(data.name));
                    if (data.apply_watermark && (previewType === 'pdf' || previewType === 'image') && !data.is_encrypted) {
                        handleDocumentWatermarking(data);
                    }
                });
        }

        // Start basic view tracking
        trackView(data.id);

        // Increment Secure View Count
        supabase.rpc('increment_view_count', { doc_id: data.id }).then(({ error }) => {
            if (error) console.error('Failed to increment view count:', error);
        });

        // Log to audit system
        logDocumentView(data.id, {
            metadata: {
                viewer_agent: navigator.userAgent
            }
        });

        // SECURITY: Check Geofencing Territory Allowlist
        if (data.watermark_config?.allowed_countries && data.watermark_config.allowed_countries.length > 0) {
            const allowed = data.watermark_config.allowed_countries.map(c => c.toUpperCase());
            getUserIP().then(async (ip) => {
                try {
                    const geo = await getGeolocation(ip);
                    if (geo?.countryCode && !allowed.includes(geo.countryCode.toUpperCase())) {
                        setGeoBlocked({
                            isBlocked: true,
                            detectedCountry: geo.country || geo.countryCode,
                            allowedList: data.watermark_config?.allowed_countries
                        });
                    }
                } catch (e) {
                    console.warn('Geofencing check warning:', e);
                }
            });
        }

        // SECURITY: Check Malware Scan Status
        if (data.scan_status === 'infected') {
            setError('This file has been flagged as malicious and cannot be accessed.');
            return;
        }

        // Check Max Views (Burn After Reading Fail-safe)
        if (data.max_views && (data.view_count || 0) >= data.max_views) {
            setError(`This document is self-destructed. The view limit (${data.max_views}) has been reached.`);
            return;
        }

        // Check for expiration
        if (data.expires_at) {
            const expirationDate = new Date(data.expires_at);
            const now = new Date();
            expirationDate.setHours(23, 59, 59, 999);

            if (now > expirationDate) {
                setError('This link has expired.');
                return;
            }
        }

        // Auto-authenticate logic
        if ((!data.password || data.password === '') && !data.email_verification && !data.require_phone_otp && !data.require_phone_verification) {
            setIsAuthenticated(true);
        }
    };

    const handleDocumentWatermarking = async (data: any) => {
        setIsWatermarking(true);
        try {
            console.log('Applying interior watermark...');
            const { data: fileData, error: downloadError } = await supabase.storage
                .from('documents')
                .download(data.file_path);

            if (downloadError) throw downloadError;

            const watermarkConfig = data.watermark_config || {
                text: 'CONFIDENTIAL',
                color: '#ff0000',
                opacity: 0.2,
                fontSize: 24,
                rotation: -45,
                layout: 'tiled'
            };

            const previewType = getPreviewType(getExtension(data.name));
            let processedUrl = '';

            const formattedPhone = isPhoneVerified ? (phone.startsWith('+') ? phone : `${phoneCountryCode} ${phone.replace(/[^0-9]/g, '')}`) : undefined;

            if (previewType === 'pdf') {
                const processedPdf = await applyPdfWatermark(
                    await fileData.arrayBuffer(),
                    watermarkConfig,
                    {
                        email: isEmailVerified ? email : undefined,
                        phone: formattedPhone,
                        rera_id: branding?.rera_reg_no,
                        agency: branding?.agency_name,
                        ip: viewerIp,
                        date: new Date().toLocaleDateString('en-IN')
                    }
                );
                const blob = new Blob([processedPdf as BlobPart], { type: 'application/pdf' });
                processedUrl = URL.createObjectURL(blob);
            } else if (previewType === 'image') {
                const processedImageBlob = await applyImageWatermark(
                    fileData,
                    watermarkConfig,
                    {
                        email: isEmailVerified ? email : undefined,
                        phone: formattedPhone,
                        rera_id: branding?.rera_reg_no,
                        agency: branding?.agency_name,
                        ip: viewerIp,
                        date: new Date().toLocaleDateString('en-IN')
                    }
                );
                processedUrl = URL.createObjectURL(processedImageBlob);
            }

            if (processedUrl) {
                setWatermarkedUrl(processedUrl);
                console.log('✓ Interior watermark applied successfully');
            }
        } catch (err) {
            console.error('Failed to apply interior watermark:', err);
        } finally {
            setIsWatermarking(false);
        }
    };

    const handleBundleLoaded = (data: BundleData) => {
        // Fetch branding - first check local offline/preview cache
        const localSettingsStr = localStorage.getItem('doctransfer_branding_settings');
        if (localSettingsStr) {
            try {
                const parsed = JSON.parse(localSettingsStr);
                setBranding((prev) => ({ ...prev, ...parsed }));
            } catch (e) {
                console.warn('Failed to parse local branding cache:', e);
            }
        }

        if (data.user_id) {
            supabase
                .from('branding_settings')
                .select('logo_url, brand_color, site_url, remove_branding, agency_name, rera_reg_no, whatsapp_number, display_rera_badge')
                .eq('user_id', data.user_id)
                .single()
                .then(({ data: brandingData }) => {
                    if (brandingData) setBranding((prev) => ({ ...prev, ...brandingData }));
                });
        }

        // Check Expiration
        if (data.expires_at) {
            const expirationDate = new Date(data.expires_at);
            const now = new Date();
            expirationDate.setHours(23, 59, 59, 999);

            if (now > expirationDate) {
                setError('This bundle link has expired.');
                return;
            }
        }

        // Auto-authenticate logic
        if ((!data.password || data.password === '') && !data.require_email_verification) {
            setIsAuthenticated(true);
        }
    };

    // Track View Logic
    const trackView = async (documentId: string) => {
        if (hasTracked.current) return;
        hasTracked.current = true;
        
        try {
            // Await IP address fetch synchronously to guarantee availability before session creation
            let ip = null;
            try {
                const response = await fetch('https://api.ipify.org?format=json');
                const data = await response.json();
                if (data.ip) {
                    ip = data.ip;
                    setViewerIp(data.ip); // Sync state for watermark etc.
                }
            } catch (e) {
                console.warn('Failed to fetch viewer IP inside trackView:', e);
            }

            // Retrieve geolocation from IP address using the imported getGeolocation
            let geoData = null;
            if (ip) {
                try {
                    geoData = await getGeolocation(ip);
                } catch (e) {
                    console.warn('Failed to fetch geolocation in trackView:', e);
                }
            }

            // Create unique session token (since table requires non-null, unique session_token)
            const sessionToken = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;

            // Create Session
            const { data: sessionData, error: sessionError } = await supabase
                .from('document_access_sessions')
                .insert({
                    document_id: documentId,
                    session_token: sessionToken,
                    user_agent: navigator.userAgent,
                    ip_address: ip,
                    geolocation: geoData
                })
                .select('id')
                .single();

            if (sessionError) {
                console.error('Session creation failed:', sessionError);
                return;
            }

            if (sessionData) {
                setCurrentSessionId(sessionData.id);

                // Dispatch real-time open alert
                dispatchLeadAlert({
                    eventType: 'document_opened',
                    documentId,
                    documentName: document?.name || 'Property Document',
                    viewerIp: ip || undefined
                });

                // 2. Track View (Initial Page 1)
                const { data: viewData, error: viewError } = await supabase
                    .from('document_view_tracking')
                    .insert({
                        session_id: sessionData.id,
                        document_id: documentId,
                        page_number: 1,
                        ip_address: ip,
                        user_agent: navigator.userAgent
                    })
                    .select('id')
                    .single();

                if (viewData && !viewError) {
                    // Start Heartbeat for Duration
                    const startTime = Date.now();
                    const heartbeatInterval = setInterval(async () => {
                        const duration = Math.round((Date.now() - startTime) / 1000);
                        if (duration > 0 && duration % 5 === 0) { // Update every 5 seconds
                            await supabase
                                .from('document_view_tracking')
                                .update({ duration_seconds: duration })
                                .eq('id', viewData.id);

                            // Trigger Hot Lead Dwell Alert if threshold reached
                            if (duration >= 60) {
                                dispatchLeadAlert({
                                    eventType: 'hot_lead_dwell',
                                    documentId,
                                    documentName: document?.name || 'Property Document',
                                    durationSeconds: duration,
                                    viewerIp: ip || undefined
                                });
                            }
                        }
                    }, 5000);

                    // Cleanup
                    const cleanup = () => {
                        clearInterval(heartbeatInterval);
                        const finalDuration = Math.round((Date.now() - startTime) / 1000);
                        supabase
                            .from('document_view_tracking')
                            .update({ duration_seconds: finalDuration })
                            .eq('id', viewData.id)
                            .then(() => { });
                        window.removeEventListener('beforeunload', cleanup);
                    };

                    window.addEventListener('beforeunload', cleanup);
                    trackingCleanupRef.current = cleanup;
                }
            }
        } catch (err) {
            console.error('Error tracking view:', err);
        }
    };

    const handlePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const target = isBundle ? bundleData : document;

        if (target?.password && await comparePassword(passwordInput, target.password)) {
            setIsAuthenticated(true);
            if (document) await logPasswordVerification(document.id, true); // Log for single doc
        } else {
            if (document) await logPasswordVerification(document.id, false);
            alert('Incorrect password');
        }
    };

    const handleSendCode = (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) return;

        // Rate limiting: Only allow one code every 60 seconds per email
        const rateCheck = rateLimiter.check(email, 1, 60000);
        if (!rateCheck.allowed) {
            alert(`Please wait ${rateCheck.waitTime} seconds before requesting a new code.`);
            return;
        }

        const target = isBundle ? bundleData : document;

        // Check if specific email is required
        const targetAllowedEmail = target?.allowed_email?.trim().toLowerCase();
        const inputEmail = email.trim().toLowerCase();

        if (targetAllowedEmail && targetAllowedEmail !== inputEmail) {
            alert('Access denied. This document is not shared with this email address.');
            return;
        }

        // Generate verification code
        const code = Math.floor(100000 + Math.random() * 900000).toString();
        setSentCode(code);
        setShowCodeInput(true);

        // TODO: In production, integrate real email service (Resend/SendGrid/AWS SES)
        alert(`Verification code sent to ${email}. Check your email. (DEMO MODE: Your code is ${code})`);

        // Development only - show code in console
        if (import.meta.env.DEV) {
            console.log(`[DEV ONLY] Verification code: ${code}`);
        }
    };

    const handleVerifyCode = (e: React.FormEvent) => {
        e.preventDefault();
        if (verificationCode === sentCode) {
            setIsEmailVerified(true);
            if (document) logEmailVerification(document.id, email, true);
        } else {
            if (document) logEmailVerification(document.id, email, false);
            alert('Invalid code');
        }
    };

    const handleSendPhoneOtp = (e: React.FormEvent) => {
        e.preventDefault();
        setPhoneError(null);
        const cleanDigits = phone.replace(/[^0-9]/g, '');
        if (cleanDigits.length < 7) {
            setPhoneError('Please enter a valid mobile number (at least 7 digits).');
            return;
        }

        const enteredFull = `${phoneCountryCode}${cleanDigits}`;
        const formatted = `${phoneCountryCode} ${cleanDigits}`;

        // Check if document is locked to a specific phone number
        if (document?.allowed_phone) {
            const cleanAllowed = document.allowed_phone.replace(/[^0-9]/g, '');
            const cleanEntered = enteredFull.replace(/[^0-9]/g, '');
            const isMatch = cleanEntered === cleanAllowed ||
                (cleanAllowed.length >= 7 && cleanEntered.endsWith(cleanAllowed.slice(-7))) ||
                (cleanDigits.length >= 7 && cleanAllowed.endsWith(cleanDigits));
            if (!isMatch) {
                const masked = cleanAllowed.length >= 4 ? `...${cleanAllowed.slice(-4)}` : 'designated recipient';
                setPhoneError(`Access Denied: This confidential document is locked specifically for mobile number ending in ${masked}. Please contact the sender for access.`);
                return;
            }
        }

        const rateCheck = rateLimiter.check(formatted, 1, 30000);
        if (!rateCheck.allowed) {
            setPhoneError(`Please wait ${rateCheck.waitTime} seconds before requesting a new OTP.`);
            return;
        }

        const code = Math.floor(100000 + Math.random() * 900000).toString();
        setSentPhoneOtp(code);
        setShowPhoneOtpInput(true);

        alert(`Security OTP sent to ${formatted}.\n\n[DEMO/TEST OTP]: ${code}`);
        if (import.meta.env.DEV) {
            console.log(`[PHONE OTP GATE] Phone OTP for ${formatted}: ${code}`);
        }
    };

    const handleVerifyPhoneOtp = (e: React.FormEvent) => {
        e.preventDefault();
        setPhoneError(null);
        if (phoneOtp.trim() === sentPhoneOtp) {
            setIsPhoneVerified(true);
            const cleanDigits = phone.replace(/[^0-9]/g, '');
            const formatted = `${phoneCountryCode} ${cleanDigits}`;
            
            if (document) {
                dispatchLeadAlert({
                    eventType: 'document_opened',
                    documentId: document.id,
                    documentName: document.name,
                    viewerEmail: isEmailVerified ? email : undefined,
                    viewerPhone: formatted,
                    viewerIp: viewerIp
                });
            }
        } else {
            setPhoneError('Invalid OTP code. Please enter the correct 6-digit verification code.');
        }
    };


    const handleSnapshotSuccess = async (url: string) => {
        setIsSnapshotVerified(true);
        if (currentSessionId) {
            await supabase
                .from('document_access_sessions')
                .update({ snapshot_url: url })
                .eq('id', currentSessionId);
        }
    };

    const handleReceiverEmailSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!receiverEmail.trim()) return;
        setIsReceiverEmailSubmitted(true);
        setShowEmailModal(false);
        // Trigger download after email is submitted
        setTimeout(() => {
            handleDownload();
        }, 100);
    };

    const handleDownloadClick = () => {
        if (isReceiverEmailSubmitted) {
            handleDownload();
        } else {
            setShowEmailModal(true);
        }
    };

    const handleDownload = async () => {
        if (!document) return;
        setDownloading(true);

        try {
            console.log('=== DOWNLOAD DEBUG START ===');
            console.log('Document:', {
                name: document.name,
                storage_type: document.storage_type,
                file_type: document.file_type,
                original_file_type: document.original_file_type,
                is_encrypted: document.is_encrypted,
                has_encryption_key: !!document.encryption_key,
                has_encryption_iv: !!document.encryption_iv
            });

            // Track receiver download in document_downloads table
            if (receiverEmail) {
                try {
                    await supabase
                        .from('document_downloads')
                        .insert({
                            document_id: document.id,
                            receiver_email: receiverEmail.trim().toLowerCase(),
                            ip_address: viewerIp,
                            user_agent: navigator.userAgent
                        });
                    console.log('✓ Download tracked for:', receiverEmail);
                } catch (trackErr) {
                    console.error('Failed to track download:', trackErr);
                }
            }

            // Check if it's a Google Drive link
            if (document.storage_type === 'google_drive' && document.google_drive_link) {
                // Redirect to Google Drive
                window.location.href = document.google_drive_link;
                return;
            }

            // Handle Supabase storage download
            console.log('Downloading from storage:', document.file_path);
            
            let blob: Blob;
            
            if (document.is_encrypted && decryptedUrl) {
                // Already decrypted for preview
                const response = await fetch(decryptedUrl);
                blob = await response.blob();
            } else if (document.is_encrypted && decryptionKey && document.encryption_iv) {
                // Decrypt on the fly
                console.log('Decrypting on the fly for download...');
                const { data, error } = await supabase.storage
                    .from('documents')
                    .download(document.file_path);
                
                if (error) throw error;
                
                const decryptedBuffer = await decryptFile(data, decryptionKey, document.encryption_iv);
                blob = new Blob([decryptedBuffer], { type: document.file_type });
            } else {
                try {
                    const { data, error } = await supabase.storage
                        .from('documents')
                        .download(document.file_path);

                    if (error) {
                        console.warn('Storage .download() error, attempting publicUrl fallback:', error);
                        const { data: publicUrlData } = supabase.storage
                            .from('documents')
                            .getPublicUrl(document.file_path);
                        if (publicUrlData?.publicUrl) {
                            const res = await fetch(publicUrlData.publicUrl);
                            if (!res.ok) throw new Error(`HTTP ${res.status}: Failed to download file`);
                            blob = await res.blob();
                        } else {
                            throw error;
                        }
                    } else {
                        blob = data;
                    }
                } catch (storageErr) {
                    // Final attempt: check if active preview url can be fetched
                    const fallbackUrl = watermarkedUrl || decryptedUrl || supabase.storage.from('documents').getPublicUrl(document.file_path).data?.publicUrl;
                    if (fallbackUrl) {
                        const res = await fetch(fallbackUrl);
                        if (!res.ok) throw storageErr;
                        blob = await res.blob();
                    } else {
                        throw storageErr;
                    }
                }
            }

            console.log('✓ Blob ready, size:', blob.size, 'bytes');

            // Verify blob has content
            if (blob.size === 0) {
                console.error('Error: Downloaded blob is empty');
                alert('Error: Downloaded file is empty.');
                return;
            }

            console.log('Creating download link...');
            
            // Create download link
            const url = watermarkedUrl || window.URL.createObjectURL(blob);
            const a = window.document.createElement('a');
            a.href = url;
            a.download = document.name;
            window.document.body.appendChild(a);
            a.click();

            console.log('✓ Download triggered');

            // Cleanup
            if (!watermarkedUrl) {
                window.URL.revokeObjectURL(url);
            }
            window.document.body.removeChild(a);

            console.log('✓ Download triggered');

            // BURN AFTER READING CHECK
            if (document.burn_after_reading) {
                await burnDocument();
            }

            console.log('=== DOWNLOAD DEBUG END ===');
        } catch (err: any) {
            console.error('Download error:', err);
            console.error('Error details:', {
                message: err.message,
                stack: err.stack
            });
            alert(`Failed to download file: ${err.message || 'Unknown error'}`);
        } finally {
            if (document) {
                logDocumentDownload(document.id, {
                    userEmail: receiverEmail || email || undefined,
                    metadata: { storageType: document.storage_type }
                });
            }
            setDownloading(false);
        }
    };

    const burnDocument = async () => {
        if (!document) return;

        try {
            console.log('🔥 Initiating Burn After Reading sequence...');

            // 1. Delete file from storage
            const { error: storageError } = await supabase.storage
                .from('documents')
                .remove([document.file_path]);

            if (storageError) {
                console.error('Failed to delete file from storage:', storageError);
                // Continue to delete record anyway to prevent access
            }

            // 2. Delete document record
            const { error: dbError } = await supabase
                .from('documents')
                .delete()
                .eq('id', document.id);

            if (dbError) {
                console.error('Failed to delete document record:', dbError);
            }

            // 3. UI Feedback
            alert('This message will self-destruct... \n\nFile has been incinerated as per "Burn After Reading" protocol.');
            setError('This document has been burned and is no longer available.');
            setDocument(null);

        } catch (err) {
            console.error('Error burning document:', err);
        }
    };

    // Determine targets
    const targetData = isBundle ? bundleData : document;

    if (loading) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f9fafb' }}>
                <SEO 
                    title={targetData ? `View: ${targetData.name}` : 'View Document'} 
                    description="Securely view documents shared via DocTransfer."
                    url={`${window.location.origin}/view/${shareLink}`}
                />
                <div className="animate-spin" style={{ width: '32px', height: '32px', border: '3px solid #e5e7eb', borderTopColor: '#4f46e5', borderRadius: '50%' }}></div>
            </div>
        );
    }

    if (error) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f9fafb', padding: '1rem' }}>
                <div style={{ background: 'white', padding: '2rem', borderRadius: '16px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)', maxWidth: '400px', width: '100%', textAlign: 'center' }}>
                    <div style={{ width: '64px', height: '64px', background: '#fee2e2', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                        <AlertCircle size={32} color="#dc2626" />
                    </div>
                    <h1 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#111827', marginBottom: '0.5rem' }}>{t('view.accessDenied')}</h1>
                    <p style={{ color: '#6b7280' }}>{error}</p>
                </div>
            </div>
        );
    }

    if (geoBlocked.isBlocked) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: '1.5rem' }}>
                <div style={{ background: 'white', padding: '2.5rem', borderRadius: '24px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', maxWidth: '480px', width: '100%', textAlign: 'center', border: '1px solid #e2e8f0' }}>
                    <div style={{ width: '72px', height: '72px', background: '#f0fdfa', border: '2px solid #ccfbf1', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
                        <MapPin size={36} color="#0d9488" />
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: '#ccfbf1', color: '#0f766e', padding: '0.2rem 0.75rem', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, marginBottom: '0.75rem' }}>
                        <ShieldAlert size={13} />
                        Territory Border Control Enforced
                    </div>
                    <h1 style={{ fontSize: '1.4rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.5rem' }}>
                        Access Restricted by Jurisdiction
                    </h1>
                    <p style={{ color: '#64748b', fontSize: '0.9rem', lineHeight: '1.5', marginBottom: '1.5rem' }}>
                        This confidential data room has strict geographic boundary controls enabled. Your connection originates from <strong>{geoBlocked.detectedCountry || 'an unauthorized location'}</strong>, which is not permitted.
                    </p>
                    <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '1.5rem', textAlign: 'left' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.4rem' }}>
                            Authorized Jurisdictions Only:
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                            {geoBlocked.allowedList?.map(c => (
                                <span key={c} style={{ background: '#ffffff', border: '1px solid #cbd5e1', color: '#0f172a', fontSize: '0.8rem', fontWeight: 600, padding: '0.2rem 0.6rem', borderRadius: '6px' }}>
                                    {c}
                                </span>
                            ))}
                        </div>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: '#94a3b8', margin: 0 }}>
                        If you represent an institutional investor or authorized diligence party, contact the deal team to whitelist your corporate IP address.
                    </p>
                </div>
            </div>
        );
    }


    // Auth Checks (Password, Email, and Indian Phone OTP Gate)
    const requiresEmail = isBundle
        ? bundleData?.require_email_verification
        : document?.email_verification;
    const requiresPhone = !isBundle && (document?.require_phone_otp || (document as any)?.require_phone_verification);

    if (targetData?.password && !isAuthenticated) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f9fafb', padding: '1rem' }}>
                <div style={{ background: 'white', padding: '2.5rem', borderRadius: '24px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', maxWidth: '440px', width: '100%' }}>
                    {branding?.logo_url && (
                        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '2rem' }}>
                            <img src={branding.logo_url} alt="Logo" style={{ height: '40px', objectFit: 'contain' }} />
                        </div>
                    )}
                    <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                        <div style={{ width: '64px', height: '64px', background: '#eff6ff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                            <LockIcon size={32} color="#3b82f6" />
                        </div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#111827', marginBottom: '0.5rem' }}>
                            {t('view.passwordTitle')}
                        </h1>
                        <p style={{ color: '#6b7280' }}>
                            {isBundle ? "This document bundle is secured." : t('view.passwordDesc')}
                        </p>
                    </div>
                    <form onSubmit={handlePasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        <input
                            type="password"
                            value={passwordInput}
                            onChange={(e) => setPasswordInput(e.target.value)}
                            placeholder={t('view.passwordPlaceholder')}
                            style={{ width: '100%', padding: '0.875rem', borderRadius: '12px', border: '1px solid #e5e7eb', fontSize: '1rem', outline: 'none' }}
                            required
                        />
                        <button type="submit" style={{ width: '100%', padding: '0.875rem', background: branding?.brand_color || '#2563eb', color: 'white', border: 'none', borderRadius: '12px', fontWeight: '600', fontSize: '1rem', cursor: 'pointer' }}>
                            {t('view.unlock')}
                        </button>
                    </form>
                </div>
            </div>
        );
    }

    if (requiresEmail && !isEmailVerified) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f9fafb', padding: '1rem' }}>
                <div style={{ background: 'white', padding: '2.5rem', borderRadius: '24px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', maxWidth: '440px', width: '100%' }}>
                    {branding?.logo_url && (
                        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '2rem' }}>
                            <img src={branding.logo_url} alt="Logo" style={{ height: '40px', objectFit: 'contain' }} />
                        </div>
                    )}
                    <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                        <div style={{ width: '64px', height: '64px', background: '#eff6ff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                            <Mail size={32} color="#3b82f6" />
                        </div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#111827', marginBottom: '0.5rem' }}>
                            {t('view.emailTitle')}
                        </h1>
                        <p style={{ color: '#6b7280' }}>
                            {t('view.passwordDesc')}
                        </p>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {!showCodeInput ? (
                            <form onSubmit={handleSendCode} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder={t('view.emailPlaceholder')}
                                    style={{ width: '100%', padding: '0.875rem', borderRadius: '12px', border: '1px solid #e5e7eb', fontSize: '1rem', outline: 'none' }}
                                    required
                                />
                                <button type="submit" style={{ width: '100%', padding: '0.875rem', background: branding?.brand_color || '#2563eb', color: 'white', border: 'none', borderRadius: '12px', fontWeight: '600', fontSize: '1rem', cursor: 'pointer' }}>
                                    {t('view.sendCode')}
                                </button>
                            </form>
                        ) : (
                            <form onSubmit={handleVerifyCode} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <input
                                    type="text"
                                    value={verificationCode}
                                    onChange={(e) => setVerificationCode(e.target.value)}
                                    placeholder="Enter 6-digit code"
                                    style={{ width: '100%', padding: '0.875rem', borderRadius: '12px', border: '1px solid #e5e7eb', fontSize: '1rem', outline: 'none', textAlign: 'center', letterSpacing: '0.25rem' }}
                                    required
                                />
                                <button type="submit" style={{ width: '100%', padding: '0.875rem', background: '#10b981', color: 'white', border: 'none', borderRadius: '12px', fontWeight: '600', fontSize: '1rem', cursor: 'pointer' }}>
                                    {t('view.verify')}
                                </button>
                                <button type="button" onClick={() => setShowCodeInput(false)} style={{ background: 'transparent', border: 'none', color: '#6b7280', cursor: 'pointer', fontSize: '0.875rem' }}>
                                    {t('view.changeEmail')}
                                </button>
                            </form>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    if (requiresPhone && !isPhoneVerified) {
        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: '1rem' }}>
                <div style={{ background: 'white', padding: '2.5rem', borderRadius: '24px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', maxWidth: '440px', width: '100%', border: '1px solid #e2e8f0' }}>
                    {branding?.logo_url && (
                        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem' }}>
                            <img src={branding.logo_url} alt="Logo" style={{ height: '40px', objectFit: 'contain' }} />
                        </div>
                    )}
                    <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                        <div style={{ width: '64px', height: '64px', background: '#ecfdf5', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
                            <Smartphone size={32} color="#059669" />
                        </div>
                        <h1 style={{ fontSize: '1.4rem', fontWeight: '700', color: '#0f172a', marginBottom: '0.4rem' }}>
                            {t('viewer:gates.phoneTitle')}
                        </h1>
                        <p style={{ color: '#64748b', fontSize: '0.875rem', lineHeight: 1.5 }}>
                            {t('viewer:gates.phonePrompt')}
                        </p>
                        {branding?.display_rera_badge && branding?.rera_reg_no && (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '3px 10px', borderRadius: '9999px', fontSize: '0.72rem', fontWeight: 700, marginTop: '0.75rem' }}>
                                <ShieldCheck size={13} /> RERA Verified: {branding.rera_reg_no}
                            </div>
                        )}
                        {document?.allowed_phone && (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: '#fef3c7', color: '#92400e', border: '1px solid #fcd34d', padding: '4px 12px', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: 700, marginTop: '0.65rem' }}>
                                🔒 Protected for recipient ending in ...{document.allowed_phone.replace(/[^0-9]/g, '').slice(-4)}
                            </div>
                        )}
                    </div>

                    {phoneError && (
                        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '0.65rem 0.85rem', borderRadius: '10px', fontSize: '0.82rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <AlertCircle size={15} /> {phoneError}
                        </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {!showPhoneOtpInput ? (
                            <form onSubmit={handleSendPhoneOtp} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                                        {t('viewer:gates.phoneLabel')}
                                    </label>
                                    <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '12px', overflow: 'hidden', background: '#f8fafc' }}>
                                        <select
                                            value={phoneCountryCode}
                                            onChange={(e) => setPhoneCountryCode(e.target.value)}
                                            style={{
                                                padding: '0.875rem 0.65rem',
                                                fontWeight: 700,
                                                fontSize: '0.9rem',
                                                color: '#334155',
                                                border: 'none',
                                                borderRight: '1px solid #cbd5e1',
                                                background: '#f1f5f9',
                                                cursor: 'pointer',
                                                outline: 'none'
                                            }}
                                        >
                                            {PHONE_COUNTRY_CODES.map((item) => (
                                                <option key={item.code} value={item.code}>
                                                    {item.flag} {item.code}
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            type="tel"
                                            maxLength={15}
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value.replace(/[^0-9]/g, ''))}
                                            placeholder="50 123 4567"
                                            style={{ flex: 1, padding: '0.875rem', border: 'none', fontSize: '1rem', outline: 'none', background: 'white' }}
                                            required
                                            autoFocus
                                        />
                                    </div>
                                </div>
                                <button type="submit" style={{ width: '100%', padding: '0.875rem', background: '#059669', color: 'white', border: 'none', borderRadius: '12px', fontWeight: '600', fontSize: '0.95rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
                                    {t('viewer:gates.phoneSendOtp')} <ArrowRight size={16} />
                                </button>
                            </form>
                        ) : (
                            <form onSubmit={handleVerifyPhoneOtp} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                <div>
                                    <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                                        {t('viewer:gates.phoneEnterOtp', { code: phoneCountryCode, phone })}
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={6}
                                        value={phoneOtp}
                                        onChange={(e) => setPhoneOtp(e.target.value.replace(/[^0-9]/g, ''))}
                                        placeholder="0 0 0 0 0 0"
                                        style={{ width: '100%', padding: '0.875rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '1.25rem', outline: 'none', textAlign: 'center', letterSpacing: '0.35rem', fontWeight: 700, background: '#f8fafc' }}
                                        required
                                        autoFocus
                                    />
                                </div>
                                <button type="submit" style={{ width: '100%', padding: '0.875rem', background: '#059669', color: 'white', border: 'none', borderRadius: '12px', fontWeight: '600', fontSize: '0.95rem', cursor: 'pointer' }}>
                                    {t('viewer:gates.phoneVerifyBtn')}
                                </button>
                                <button type="button" onClick={() => { setShowPhoneOtpInput(false); setPhoneError(null); }} style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', fontSize: '0.82rem' }}>
                                    {t('viewer:gates.phoneChange')}
                                </button>
                            </form>
                        )}
                        <p style={{ margin: 0, fontSize: '0.72rem', color: '#94a3b8', textAlign: 'center', lineHeight: 1.4 }}>
                            🔒 {t('viewer:gates.phoneWatermarkNote')}
                        </p>
                    </div>
                </div>
            </div>
        );
    }

    // Pre-Flight Click-Through NDA & Confidentiality Acceptance Gate
    const requiresNda = document?.watermark_config?.require_nda;
    if (requiresNda && !isNdaAccepted) {
        const ndaType = document?.watermark_config?.nda_type || 'standard';
        let ndaTitle = 'Mutual Non-Disclosure & Confidentiality Agreement';
        let ndaCategory = 'Global Legal Standards • eIDAS & UAE PDPL Neutral Jurisdiction';
        let ndaClauses: string[] = [];

        if (ndaType === 'real_estate') {
            ndaTitle = 'Luxury Real Estate Off-Plan & Deal Exclusivity Disclaimer';
            ndaCategory = 'Broker Exclusivity & Anti-Circumvention Mandate (Dubai / Global)';
            ndaClauses = [
                '1. PROPRIETARY DEAL DATA: The pricing models, floor plans, unreleased inventory sheets, and developer commercial concessions provided in this deal room are strictly confidential and proprietary.',
                '2. ANTI-CIRCUMVENTION & LEAD REGISTRATION: The recipient acknowledges the disclosing broker/agency representation mandate and agrees not to circumvent, deal directly with project sponsors, or share pricing with competing brokers for a period of 90 days.',
                '3. RECIPIENT TRACEABILITY: Access is strictly recorded. The recipient agrees that any leaked pricing sheets or screenshots will constitute immediate grounds for civil injunctive relief and liquidated damages.'
            ];
        } else if (ndaType === 'hotel_mna') {
            ndaTitle = 'Hotel & Resort Asset Diligence Non-Disclosure Agreement';
            ndaCategory = 'Institutional Hospitality M&A Standards';
            ndaClauses = [
                '1. EVALUATION SCOPE: All historical RevPAR metrics, trailing 12-month P&Ls, STR benchmarks, employee registers, and operator term sheets are disclosed solely for evaluating an asset acquisition.',
                '2. PROHIBITION OF DIRECT CONTACT: The recipient agrees not to contact property on-site management, brand hotel operators, or local municipality officers without prior written consent.',
                '3. RETURN OR DESTRUCTION: Upon termination of acquisition discussions, all electronic copies, financial models, and derivative analyses must be permanently purged.'
            ];
        } else if (ndaType === 'startup') {
            ndaTitle = 'Startup Teaser & Proprietary IP Disclaimer';
            ndaCategory = 'Cross-Border Venture Capital & Angel Syndicate Terms';
            ndaClauses = [
                '1. PROPRIETARY TECHNOLOGY & PROJECTIONS: This pitch deck, cap table overview, and business strategy are proprietary intellectual property of the company.',
                '2. NON-DISCLOSURE: The investor/viewer agrees to keep all commercial discussions, valuation figures, and technical roadmaps confidential.',
                '3. NO OFFER TO SELL: This presentation is for informational evaluation purposes only and does not constitute a public solicitation of securities in any jurisdiction.'
            ];
        } else {
            ndaTitle = 'Cross-Border Mutual Non-Disclosure Agreement';
            ndaCategory = 'Standard International Deal Room Confidentiality Terms';
            ndaClauses = [
                '1. DEFINITION OF CONFIDENTIAL INFORMATION: Includes all software code, financial projections, customer data, and trade secrets accessed through this DocTransfer deal room.',
                '2. STANDARD OF CARE: The recipient agrees to protect confidential materials with the same degree of care used for its own confidential data, but not less than reasonable care.',
                '3. GOVERNING LAW & JURISDICTION: This electronic agreement is enforceable under the US ESIGN Act, EU eIDAS regulation, and international electronic transactions frameworks.'
            ];
        }

        return (
            <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', padding: '1.5rem' }}>
                <div style={{ background: 'white', padding: '2.5rem', borderRadius: '24px', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)', maxWidth: '580px', width: '100%', border: '1px solid #e2e8f0' }}>
                    <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
                        <div style={{ width: '60px', height: '60px', background: '#f5f3ff', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem', color: '#7c3aed' }}>
                            <Scale size={30} />
                        </div>
                        <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', margin: '0 0 0.4rem' }}>
                            {ndaTitle}
                        </h1>
                        <span style={{ fontSize: '0.72rem', background: '#ede9fe', color: '#6d28d9', padding: '0.2rem 0.65rem', borderRadius: '6px', fontWeight: 700 }}>
                            {ndaCategory}
                        </span>
                        <p style={{ color: '#64748b', fontSize: '0.85rem', marginTop: '0.75rem', lineHeight: 1.5 }}>
                            {t('viewer:gates.ndaConfirmIntro')} <strong>{document?.name || 'this document'}</strong>.
                        </p>
                    </div>

                    <div style={{ maxHeight: '200px', overflowY: 'auto', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem', fontSize: '0.8rem', color: '#334155', lineHeight: 1.6, marginBottom: '1.25rem' }}>
                        {ndaClauses.map((clause, i) => (
                            <p key={i} style={{ margin: i === 0 ? 0 : '0.6rem 0 0 0' }}>{clause}</p>
                        ))}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', marginBottom: '1.5rem' }}>
                        <input
                            type="checkbox"
                            id="nda-agree-check"
                            checked={ndaAgreedCheckbox}
                            onChange={(e) => setNdaAgreedCheckbox(e.target.checked)}
                            style={{ marginTop: '0.25rem', width: '16px', height: '16px', cursor: 'pointer' }}
                        />
                        <label htmlFor="nda-agree-check" style={{ fontSize: '0.82rem', color: '#475569', lineHeight: 1.4, cursor: 'pointer' }}>
                            {t('viewer:gates.ndaCheckbox')}
                        </label>
                    </div>

                    <button
                        onClick={() => setIsNdaAccepted(true)}
                        disabled={!ndaAgreedCheckbox}
                        style={{
                            width: '100%',
                            padding: '0.85rem',
                            background: ndaAgreedCheckbox ? '#7c3aed' : '#cbd5e1',
                            color: 'white',
                            border: 'none',
                            borderRadius: '12px',
                            fontWeight: 700,
                            fontSize: '0.95rem',
                            cursor: ndaAgreedCheckbox ? 'pointer' : 'not-allowed',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '0.5rem',
                            boxShadow: ndaAgreedCheckbox ? '0 4px 12px rgba(124, 58, 237, 0.3)' : 'none',
                            transition: 'all 0.2s'
                        }}
                    >
                        {t('viewer:gates.ndaAccept')} <ArrowRight size={16} />
                    </button>
                </div>
            </div>
        );
    }

    // --- BUNDLE VIEW ---
    if (isBundle && bundleData) {
        return (
            <div style={{ minHeight: '100vh', background: '#f3f4f6', padding: '2rem' }}>
                <SEO 
                    title={`Bundle: ${bundleData.name}`} 
                    description="Securely view document bundles shared via DocTransfer."
                    url={`${BASE_URL}/view/${shareLink}`}
                />
                <div style={{ maxWidth: '800px', margin: '0 auto' }}>
                    {/* Bundle Header */}
                    <div style={{ background: 'white', padding: '2rem', borderRadius: '16px', marginBottom: '1.5rem', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
                        {branding?.logo_url && (
                            <img src={branding.logo_url} alt="Logo" style={{ height: '32px', marginBottom: '1.5rem' }} />
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
                            <div style={{ background: '#ecfdf5', padding: '0.75rem', borderRadius: '10px' }}>
                                <Package size={32} color="#059669" />
                            </div>
                            <div>
                                <h1 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#111827' }}>{bundleData.name}</h1>
                                <p style={{ color: '#6b7280', fontSize: '0.875rem' }}>
                                    {bundleDocs.length} files • Created {new Date(bundleData.created_at).toLocaleDateString()}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Files List */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                        {bundleDocs.map((doc) => (
                            <div key={doc.id} style={{
                                background: 'white',
                                padding: '1.25rem',
                                borderRadius: '12px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                                transition: 'transform 0.2s, box-shadow 0.2s',
                                cursor: 'pointer',
                                border: '1px solid transparent'
                            }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = 'translateY(-2px)';
                                    e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0,0,0,0.1)';
                                    e.currentTarget.style.borderColor = '#e5e7eb';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = 'none';
                                    e.currentTarget.style.boxShadow = '0 1px 2px rgba(0,0,0,0.05)';
                                    e.currentTarget.style.borderColor = 'transparent';
                                }}
                                onClick={() => {
                                    // Navigate to individual document view
                                    window.open(`${window.location.origin}/view/${doc.share_link}`, '_blank');
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                                    <div style={{
                                        width: '48px',
                                        height: '48px',
                                        background: '#f3f4f6',
                                        borderRadius: '8px',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center'
                                    }}>
                                        <FileText size={24} color="#6b7280" />
                                    </div>
                                    <div>
                                        <h3 style={{ fontSize: '1rem', fontWeight: '600', color: '#1f2937', marginBottom: '0.25rem' }}>{doc.name}</h3>
                                        <p style={{ fontSize: '0.75rem', color: '#9ca3af' }}>{(doc.file_size / 1024).toFixed(2)} KB</p>
                                    </div>
                                </div>
                                <div style={{
                                    width: '40px',
                                    height: '40px',
                                    borderRadius: '50%',
                                    background: '#f9fafb',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center'
                                }}>
                                    <ExternalLink size={20} color="#6b7280" />
                                </div>
                            </div>
                        ))}
                    </div>

                    {!branding?.remove_branding && (
                        <div style={{ marginTop: '2rem', textAlign: 'center' }}>
                            <a
                                href="https://www.doctransfer.app/?utm_source=doc_viewer&utm_medium=bundle_footer_link"
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.45rem',
                                    color: '#4f46e5',
                                    fontSize: '0.8rem',
                                    fontWeight: '600',
                                    textDecoration: 'none',
                                    background: 'rgba(79, 70, 229, 0.08)',
                                    padding: '0.4rem 0.85rem',
                                    borderRadius: '20px',
                                    border: '1px solid rgba(79, 70, 229, 0.2)'
                                }}
                            >
                                <span>Powered by <strong>DocTransfer</strong></span>
                                <span style={{ opacity: 0.5 }}>•</span>
                                <span>Create Deal Room Free →</span>
                            </a>
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // --- SINGLE DOC VIEW (Existing + Interface) ---
    // At this point, we assume it's NOT a bundle, so 'document' must be present 
    // unless loading failed (handled above) or not initialized.
    if (!document) return null;

    const formattedViewerPhone = isPhoneVerified ? (phone.startsWith('+') ? phone : `${phoneCountryCode} ${phone.replace(/[^0-9]/g, '')}`) : undefined;

    return (
        <div 
            className={document?.watermark_config?.strict_drm ? 'strict-drm-active' : ''}
            style={{
                minHeight: '100vh',
                background: '#f3f4f6',
                display: 'flex',
                flexDirection: 'column'
            }}
            onContextMenu={document?.watermark_config?.strict_drm ? (e) => e.preventDefault() : undefined}
        >
            {document?.watermark_config?.strict_drm && (
                <style>{`
                    @media print {
                        body * { display: none !important; }
                        html:after { content: "Document printing is strictly prohibited by security policy."; display: block !important; padding: 2rem; font-size: 20px; color: red; font-family: sans-serif; }
                    }
                    .strict-drm-active {
                        -webkit-user-select: none !important;
                        -moz-user-select: none !important;
                        -ms-user-select: none !important;
                        user-select: none !important;
                    }
                `}</style>
            )}
            <SEO 
                title={`View: ${document.name}`} 
                description="Securely view documents shared via DocTransfer."
                url={`${BASE_URL}/view/${shareLink}`}
            />
            {/* Watermark Overlay */}
            {document.watermark_config && (
                <WatermarkOverlay
                    config={document.watermark_config}
                    viewerInfo={{
                        email: isEmailVerified ? email : undefined,
                        phone: formattedViewerPhone,
                        rera_id: branding?.rera_reg_no,
                        agency: branding?.agency_name,
                        ip: viewerIp,
                        date: new Date().toLocaleDateString('en-IN')
                    }}
                />
            )}

            {/* Content Container */}
            <div style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                padding: '2rem'
            }}>
                <div style={{
                    background: 'white',
                    borderRadius: '24px',
                    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
                    width: '100%',
                    maxWidth: '1000px',
                    overflow: 'hidden',
                    position: 'relative'
                }}>

                    {/* Header */}
                    <div style={{
                        padding: '1.25rem 1.5rem',
                        borderBottom: '1px solid #f3f4f6',
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '1rem',
                        background: 'white'
                    }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', minWidth: '200px' }}>
                            {branding?.logo_url ? (
                                <img src={branding.logo_url} alt="Logo" style={{ height: '32px' }} />
                            ) : (
                                <div style={{
                                    width: '40px',
                                    height: '40px',
                                    background: branding?.brand_color || '#4f46e5',
                                    borderRadius: '10px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0
                                }}>
                                    <FileText size={20} color="white" />
                                </div>
                            )}
                            <div style={{ overflow: 'hidden' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    <h2 style={{ fontSize: '1.05rem', fontWeight: '700', color: '#111827', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '300px' }}>
                                        {document.name}
                                    </h2>
                                    {branding?.display_rera_badge && branding?.rera_reg_no && (
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '1px 7px', borderRadius: '9999px', fontSize: '0.68rem', fontWeight: 700 }}>
                                            <ShieldCheck size={11} /> RERA: {branding.rera_reg_no}
                                        </span>
                                    )}
                                    {document.watermark_config?.strict_drm && (
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', background: '#fff7ed', color: '#c2410c', border: '1px solid #ffedd5', padding: '1px 7px', borderRadius: '9999px', fontSize: '0.68rem', fontWeight: 700 }}>
                                            <FileLock size={11} /> Strict DRM Active
                                        </span>
                                    )}
                                    {document.watermark_config?.require_nda && isNdaAccepted && (
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', background: '#f5f3ff', color: '#6d28d9', border: '1px solid #ddd6fe', padding: '1px 7px', borderRadius: '9999px', fontSize: '0.68rem', fontWeight: 700 }}>
                                            <Scale size={11} /> NDA Accepted
                                        </span>
                                    )}
                                    {document.watermark_config?.allowed_countries && document.watermark_config.allowed_countries.length > 0 && (
                                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', background: '#f0fdfa', color: '#0f766e', border: '1px solid #ccfbf1', padding: '1px 7px', borderRadius: '9999px', fontSize: '0.68rem', fontWeight: 700 }}>
                                            <MapPin size={11} /> Geo-Fenced
                                        </span>
                                    )}
                                </div>
                                <p style={{ fontSize: '0.78rem', color: '#6b7280', margin: '0.2rem 0 0 0' }}>
                                    {branding?.agency_name ? `${branding.agency_name} • ` : ''}{(document.file_size / 1024 / 1024).toFixed(2)} MB • {document.file_type}
                                </p>
                            </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                            <LanguageSelector variant="light" />
                            {branding?.whatsapp_number && (
                                <button
                                    onClick={() => {
                                        const clean = branding.whatsapp_number!.replace(/[^0-9]/g, '');
                                        const msg = encodeURIComponent(`Hi ${branding.agency_name || 'Team'}, I am reviewing "${document.name}" and have a query.`);
                                        window.open(`https://wa.me/${clean}?text=${msg}`, '_blank');
                                    }}
                                    style={{
                                        padding: '0.65rem 1rem',
                                        background: '#047857',
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '8px',
                                        fontWeight: 600,
                                        fontSize: '0.85rem',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.45rem',
                                        boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                                    }}
                                    title="Chat directly with broker on WhatsApp"
                                >
                                    <MessageCircle size={16} /> {t('viewer:toolbar.contactBroker')}
                                </button>
                            )}
                            {/* WhatsApp Share Quick Button */}
                            <button
                                onClick={() => {
                                    const shareUrl = window.location.href;
                                    window.open(formatWhatsAppShareUrl(shareUrl, document.name), '_blank');
                                }}
                                style={{
                                    padding: '0.65rem 1rem',
                                    background: '#25D366',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '8px',
                                    fontWeight: 600,
                                    fontSize: '0.85rem',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.4rem',
                                    boxShadow: '0 2px 6px rgba(37, 211, 102, 0.25)',
                                    transition: 'all 0.2s'
                                }}
                                title="Share this document on WhatsApp"
                            >
                                <MessageCircle size={16} /> {t('viewer:toolbar.share')}
                            </button>

                            {document.allow_download !== false ? (
                                <button
                                    id="view-download-button"
                                    onClick={handleDownloadClick}
                                    disabled={downloading || isWatermarking}
                                    style={{
                                        padding: '0.65rem 1.25rem',
                                        background: (downloading || isWatermarking) ? '#9ca3af' : (branding?.brand_color || '#4f46e5'),
                                        color: 'white',
                                        border: 'none',
                                        borderRadius: '8px',
                                        fontWeight: '600',
                                        fontSize: '0.85rem',
                                        cursor: (downloading || isWatermarking) ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.4rem',
                                        transition: 'all 0.2s',
                                        boxShadow: '0 2px 6px rgba(79, 70, 229, 0.2)'
                                    }}
                                    title="Download this document"
                                >
                                    {downloading ? (
                                        <>
                                            <Loader2 size={16} className="animate-spin" /> {t('viewer:toolbar.downloading')}
                                        </>
                                    ) : isWatermarking ? (
                                        <>
                                            <Loader2 size={16} className="animate-spin" /> {t('viewer:toolbar.watermarking')}
                                        </>
                                    ) : (
                                        <>
                                            <Download size={16} /> {t('viewer:toolbar.download')}
                                        </>
                                    )}
                                </button>
                            ) : (
                                <button
                                    disabled
                                    style={{
                                        padding: '0.65rem 1rem',
                                        background: '#f1f5f9',
                                        color: '#94a3b8',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: '8px',
                                        fontWeight: '600',
                                        fontSize: '0.82rem',
                                        cursor: 'not-allowed',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '0.4rem'
                                    }}
                                    title="Downloads disabled by sender for security"
                                >
                                    <LockIcon size={14} /> Download Disabled
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Snapshot Gate */}
                    {document.require_snapshot && !isSnapshotVerified ? (
                        <div style={{ padding: '4rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f9fafb', minHeight: '400px' }}>
                            <WebcamGate
                                documentName={document.name}
                                onVerified={handleSnapshotSuccess}
                            />
                        </div>
                    ) : (() => {
                        /* Document Preview Area */
                        const fileExt = getExtension(document.name);
                        const previewType = getPreviewType(fileExt);
                        const activePreviewUrl = watermarkedUrl || decryptedUrl || (document.file_path ? supabase.storage.from('documents').getPublicUrl(document.file_path).data.publicUrl : null);
                        const isPreviewSupported = ['pdf', 'image', 'video', 'audio'].includes(previewType);
                        const showInlinePreview = isPreviewSupported && (!document.is_encrypted || (document.is_encrypted && !!decryptedUrl));

                        // Get file icon based on type
                        const getFileIconForType = () => {
                            if (document.is_encrypted) return <LockIcon size={48} color="#4f46e5" />;
                            switch (previewType) {
                                case 'video': return <Video size={48} color="#4f46e5" />;
                                case 'audio': return <Music size={48} color="#4f46e5" />;
                                case 'image': return <ImageIcon size={48} color="#4f46e5" />;
                                default:
                                    if (['xlsx', 'xls', 'csv', 'tsv', 'ods'].includes(fileExt)) return <Table size={48} color="#4f46e5" />;
                                    if (['zip', 'kml', 'kmz'].includes(fileExt)) return <Archive size={48} color="#4f46e5" />;
                                    return <FileText size={48} color="#4f46e5" />;
                            }
                        };

                        return (
                            <div style={{
                                background: '#f8fafc',
                                padding: showInlinePreview ? '1.5rem 1rem' : '4rem 2rem',
                                display: 'flex',
                                flexDirection: 'column',
                                justifyContent: 'center',
                                alignItems: 'center',
                                minHeight: '450px',
                                position: 'relative'
                            }}>
                                {/* Multi-Page PDF Canvas Preview */}
                                {showInlinePreview && previewType === 'pdf' && (
                                    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                        
                                        {/* Zoom & Page Count Toolbar */}
                                        <div style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            width: '100%',
                                            maxWidth: '900px',
                                            background: '#ffffff',
                                            border: '1px solid #e2e8f0',
                                            borderRadius: '10px',
                                            padding: '0.5rem 1rem',
                                            marginBottom: '1.25rem',
                                            boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                                            flexWrap: 'wrap',
                                            gap: '0.5rem'
                                        }}>
                                            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>
                                                {isLoadingPdf ? 'Loading PDF pages...' : `${pdfPages.length} Pages • Multi-Page Reader`}
                                            </span>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                                <button
                                                    onClick={() => setPdfScale(prev => Math.max(0.7, prev - 0.15))}
                                                    disabled={isLoadingPdf || pdfScale <= 0.7}
                                                    style={{ padding: '0.35rem 0.6rem', border: '1px solid #cbd5e1', background: 'white', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                                                    title="Zoom Out"
                                                >
                                                    <ZoomOut size={14} />
                                                </button>
                                                <span style={{ fontSize: '0.78rem', fontWeight: 700, minWidth: '42px', textAlign: 'center', color: '#1e293b' }}>
                                                    {Math.round(pdfScale * 100)}%
                                                </span>
                                                <button
                                                    onClick={() => setPdfScale(prev => Math.min(1.6, prev + 0.15))}
                                                    disabled={isLoadingPdf || pdfScale >= 1.6}
                                                    style={{ padding: '0.35rem 0.6rem', border: '1px solid #cbd5e1', background: 'white', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center' }}
                                                    title="Zoom In"
                                                >
                                                    <ZoomIn size={14} />
                                                </button>
                                                <button
                                                    onClick={() => setPdfScale(1.0)}
                                                    style={{ padding: '0.35rem 0.5rem', border: '1px solid #cbd5e1', background: 'white', borderRadius: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', fontSize: '0.72rem', color: '#64748b' }}
                                                    title="Reset Scale"
                                                >
                                                    <RotateCcw size={12} />
                                                </button>
                                            </div>
                                        </div>

                                        {/* Loading State */}
                                        {isLoadingPdf && (
                                            <div style={{ padding: '4rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', color: '#6366f1' }}>
                                                <Loader2 size={36} className="animate-spin" />
                                                <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#475569' }}>
                                                    Rendering high-resolution document pages for mobile & web...
                                                </span>
                                            </div>
                                        )}

                                        {/* Rendered Canvas Pages */}
                                        {!isLoadingPdf && pdfPages.length > 0 && (
                                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', gap: '1.5rem' }}>
                                                {pdfPages.map((pageDataUrl, idx) => (
                                                    <div
                                                        key={idx}
                                                        style={{
                                                            width: '100%',
                                                            maxWidth: `${Math.min(900 * pdfScale, 1100)}px`,
                                                            position: 'relative',
                                                            transition: 'max-width 0.2s ease',
                                                            borderRadius: '8px',
                                                            overflow: 'hidden'
                                                        }}
                                                    >
                                                        <img
                                                            src={pageDataUrl}
                                                            alt={`Page ${idx + 1}`}
                                                            style={{
                                                                width: '100%',
                                                                height: 'auto',
                                                                display: 'block',
                                                                borderRadius: '8px',
                                                                boxShadow: '0 6px 20px rgba(0,0,0,0.08)',
                                                                border: '1px solid #e2e8f0',
                                                                background: 'white'
                                                            }}
                                                        />
                                                        <div style={{
                                                            position: 'absolute',
                                                            bottom: '10px',
                                                            right: '10px',
                                                            background: 'rgba(15, 23, 42, 0.75)',
                                                            color: 'white',
                                                            fontSize: '0.7rem',
                                                            fontWeight: 700,
                                                            padding: '2px 8px',
                                                            borderRadius: '4px',
                                                            backdropFilter: 'blur(4px)'
                                                        }}>
                                                            Page {idx + 1} of {pdfPages.length}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                         {/* PDF Error Fallback */}
                                        {!isLoadingPdf && pdfPages.length === 0 && (
                                            <div style={{ width: '100%', maxWidth: '900px', height: '650px', borderRadius: '12px', overflow: 'hidden', border: '1px solid #e2e8f0', background: 'white' }}>
                                                {activePreviewUrl ? (
                                                    <iframe
                                                        src={activePreviewUrl}
                                                        style={{ width: '100%', height: '100%', border: 'none' }}
                                                        title={document.name}
                                                    />
                                                ) : (
                                                    <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                                                        <AlertCircle size={40} color="#ef4444" style={{ marginBottom: '1rem' }} />
                                                        <p style={{ fontSize: '1rem', fontWeight: 600, color: '#1e293b', marginBottom: '0.5rem' }}>Browser preview unavailable</p>
                                                        <p style={{ fontSize: '0.875rem', color: '#64748b', marginBottom: '1.5rem', maxWidth: '320px' }}>You can download the original file to view it on your device.</p>
                                                        {document.allow_download !== false && (
                                                            <button
                                                                onClick={handleDownloadClick}
                                                                disabled={downloading || isWatermarking}
                                                                style={{
                                                                    padding: '0.75rem 1.5rem',
                                                                    background: branding?.brand_color || '#4f46e5',
                                                                    color: 'white',
                                                                    border: 'none',
                                                                    borderRadius: '10px',
                                                                    fontWeight: 600,
                                                                    fontSize: '0.9rem',
                                                                    cursor: 'pointer',
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    gap: '0.5rem',
                                                                    boxShadow: '0 4px 12px rgba(79, 70, 229, 0.25)'
                                                                }}
                                                            >
                                                                <Download size={18} /> {downloading ? 'Downloading...' : 'Download Document'}
                                                            </button>
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* Image Preview */}
                                {showInlinePreview && previewType === 'image' && activePreviewUrl && (
                                    <div style={{ maxWidth: '100%', maxHeight: '600px', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }}>
                                        <img
                                            src={activePreviewUrl}
                                            alt={document.name}
                                            style={{ maxWidth: '100%', maxHeight: '600px', objectFit: 'contain' }}
                                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                                        />
                                    </div>
                                )}

                                {/* Video Preview */}
                                {showInlinePreview && previewType === 'video' && activePreviewUrl && (
                                    <div style={{ width: '100%', maxWidth: '800px', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }}>
                                        <video
                                            controls
                                            style={{ width: '100%', maxHeight: '500px' }}
                                            src={activePreviewUrl}
                                        >
                                            Your browser does not support video playback.
                                        </video>
                                    </div>
                                )}

                                {/* Audio Preview */}
                                {showInlinePreview && previewType === 'audio' && activePreviewUrl && (
                                    <div style={{ width: '100%', maxWidth: '500px', padding: '2rem', background: 'white', borderRadius: '16px', boxShadow: '0 8px 24px rgba(0,0,0,0.08)' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1rem' }}>
                                            <div style={{ padding: '1rem', background: '#f3f4f6', borderRadius: '12px' }}>
                                                <Music size={32} color="#4f46e5" />
                                            </div>
                                            <div>
                                                <h3 style={{ fontSize: '1rem', fontWeight: '600', color: '#111827' }}>{document.name}</h3>
                                                <p style={{ fontSize: '0.8rem', color: '#6b7280' }}>Audio File</p>
                                            </div>
                                        </div>
                                        <audio
                                            controls
                                            style={{ width: '100%' }}
                                            src={activePreviewUrl}
                                        >
                                            Your browser does not support audio playback.
                                        </audio>
                                    </div>
                                )}

                                {/* Icon display for non-previewable types */}
                                {!showInlinePreview && (
                                    <div style={{
                                        display: 'flex',
                                        flexDirection: 'column',
                                        alignItems: 'center',
                                        gap: '1.25rem'
                                    }}>
                                        <div style={{
                                            width: '90px',
                                            height: '90px',
                                            background: 'white',
                                            borderRadius: '20px',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            boxShadow: '0 12px 24px rgba(0, 0, 0, 0.08)',
                                            border: '1px solid #e0e7ff'
                                        }}>
                                            {getFileIconForType()}
                                        </div>
                                        <p style={{ fontSize: '0.92rem', color: '#64748b', textAlign: 'center', margin: 0, fontWeight: 500 }}>
                                            {document.is_encrypted
                                                ? 'Secure encrypted file • Download to access'
                                                : `${fileExt.toUpperCase()} file (${(document.file_size / 1024 / 1024).toFixed(2)} MB)`}
                                        </p>
                                        {document.allow_download !== false && (
                                            <button
                                                onClick={handleDownloadClick}
                                                disabled={downloading || isWatermarking}
                                                style={{
                                                    padding: '0.75rem 1.75rem',
                                                    background: branding?.brand_color || '#4f46e5',
                                                    color: 'white',
                                                    border: 'none',
                                                    borderRadius: '12px',
                                                    fontWeight: 600,
                                                    fontSize: '0.92rem',
                                                    cursor: (downloading || isWatermarking) ? 'not-allowed' : 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    gap: '0.5rem',
                                                    boxShadow: '0 4px 14px rgba(79, 70, 229, 0.3)',
                                                    transition: 'all 0.2s'
                                                }}
                                            >
                                                {downloading ? (
                                                    <>
                                                        <Loader2 size={18} className="animate-spin" /> Downloading...
                                                    </>
                                                ) : (
                                                    <>
                                                        <Download size={18} /> Download Document
                                                    </>
                                                )}
                                            </button>
                                        )}
                                    </div>
                                )}

                                {/* Decrypting Overlay */}
                                {isDecrypting && (
                                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.85)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 50, backdropFilter: 'blur(4px)' }}>
                                        <div className="animate-spin" style={{ width: '32px', height: '32px', border: '3px solid #e5e7eb', borderTopColor: '#4f46e5', borderRadius: '50%', marginBottom: '1rem' }}></div>
                                        <p style={{ fontWeight: '600', color: '#4f46e5' }}>Decrypting secure content...</p>
                                    </div>
                                )}

                                {/* Missing Key UI */}
                                {document.is_encrypted && !decryptionKey && !isDecrypting && (
                                    <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,0.95)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 60, padding: '2rem', textAlign: 'center' }}>
                                        <div style={{ padding: '1.5rem', background: '#fee2e2', borderRadius: '50%', marginBottom: '1.5rem' }}>
                                            <AlertCircle size={48} color="#dc2626" />
                                        </div>
                                        <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#111827', marginBottom: '0.5rem' }}>Encrypted Content</h3>
                                        <p style={{ color: '#6b7280', maxWidth: '300px' }}>This document is encrypted with AES-256. You need the full secure link with the encryption key to view it.</p>
                                    </div>
                                )}
                            </div>
                        );
                    })()}

                    {document.burn_after_reading && (
                        <div style={{ marginTop: '1.5rem', padding: '1rem', background: '#fff7ed', border: '1px solid #ffedd5', borderRadius: '12px', color: '#c2410c', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <Flame size={20} />
                            <span><strong>Burn After Reading:</strong> This file will be deleted permanently after the first view/download.</span>
                        </div>
                    )}

                </div>

                {/* Branding Footer */}
                {branding?.agency_name && (
                    <div style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.85rem', color: '#6b7280', flexWrap: 'wrap' }}>
                        <span>Presented by <strong>{branding.agency_name}</strong></span>
                        {branding.display_rera_badge && branding.rera_reg_no && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', padding: '2px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 600 }}>
                                <ShieldCheck size={13} /> RERA: {branding.rera_reg_no}
                            </span>
                        )}
                    </div>
                )}
                {branding?.site_url && (
                    <a href={branding.site_url} target="_blank" rel="noopener noreferrer" style={{ marginTop: '0.75rem', color: '#9ca3af', textDecoration: 'none', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        Visit {new URL(branding.site_url).hostname} <ArrowRight size={14} />
                    </a>
                )}
                {!branding?.remove_branding && (
                    <div style={{ marginTop: '1rem', textAlign: 'center' }}>
                        <a
                            href="https://www.doctransfer.app/?utm_source=doc_viewer&utm_medium=sidebar_secured_link"
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                                color: '#6366f1',
                                textDecoration: 'none',
                                fontSize: '0.78rem',
                                fontWeight: '600',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '0.35rem'
                            }}
                        >
                            <span>Secured by <strong>DocTransfer</strong></span>
                            <ArrowRight size={12} />
                        </a>
                    </div>
                )}
            </div>

            {/* Email Gate Modal */}
            {showEmailModal && (
                <div
                    onClick={() => setShowEmailModal(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(0, 0, 0, 0.5)',
                        backdropFilter: 'blur(4px)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 9999,
                        animation: 'fadeIn 0.2s ease'
                    }}
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            background: 'white',
                            borderRadius: '20px',
                            padding: '2.5rem',
                            maxWidth: '440px',
                            width: '90%',
                            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                            animation: 'slideUp 0.3s ease'
                        }}
                    >
                        {/* Modal Header */}
                        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                            <div style={{
                                width: '64px',
                                height: '64px',
                                background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                                borderRadius: '16px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                margin: '0 auto 1rem'
                            }}>
                                <Mail size={28} color="white" />
                            </div>
                            <h3 style={{ fontSize: '1.25rem', fontWeight: '700', color: '#111827', marginBottom: '0.5rem' }}>
                                Enter your email to download
                            </h3>
                            <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>
                                Please provide your email address to proceed with the download
                            </p>
                        </div>

                        {/* Email Form */}
                        <form onSubmit={handleReceiverEmailSubmit}>
                            <input
                                type="email"
                                value={receiverEmail}
                                onChange={(e) => setReceiverEmail(e.target.value)}
                                placeholder="you@example.com"
                                required
                                autoFocus
                                style={{
                                    width: '100%',
                                    padding: '0.875rem 1rem',
                                    borderRadius: '12px',
                                    border: '2px solid #e5e7eb',
                                    fontSize: '1rem',
                                    outline: 'none',
                                    transition: 'border-color 0.2s',
                                    marginBottom: '1rem',
                                    boxSizing: 'border-box'
                                }}
                                onFocus={(e) => e.currentTarget.style.borderColor = '#4f46e5'}
                                onBlur={(e) => e.currentTarget.style.borderColor = '#e5e7eb'}
                            />
                            <button
                                type="submit"
                                style={{
                                    width: '100%',
                                    padding: '0.875rem',
                                    background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: '12px',
                                    fontWeight: '700',
                                    fontSize: '1rem',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: '0.5rem',
                                    transition: 'all 0.2s',
                                    boxShadow: '0 4px 14px -3px rgba(79, 70, 229, 0.4)'
                                }}
                            >
                                <Download size={18} />
                                Download File
                            </button>
                        </form>

                        {/* Cancel */}
                        <button
                            onClick={() => setShowEmailModal(false)}
                            style={{
                                width: '100%',
                                padding: '0.75rem',
                                background: 'transparent',
                                color: '#6b7280',
                                border: 'none',
                                borderRadius: '10px',
                                fontWeight: '500',
                                fontSize: '0.875rem',
                                cursor: 'pointer',
                                marginTop: '0.5rem',
                                transition: 'color 0.2s'
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* PLG Document Viewer Viral Badge (hidden if white-labeled) */}
            {!branding?.remove_branding && <DocTransferViewerBadge />}

            {/* Indian Real Estate Broker Inquiry & Cost Calculation Bar */}
            <RealEstateViewerActionBar documentName={document?.name} brokerPhone={branding?.whatsapp_number} />

            {/* Modal animations */}
            <style>{`
                @keyframes fadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes slideUp {
                    from { opacity: 0; transform: translateY(20px) scale(0.95); }
                    to { opacity: 1; transform: translateY(0) scale(1); }
                }
            `}</style>
        </div>
    );
};
export default ViewDocument;
