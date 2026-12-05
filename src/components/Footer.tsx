import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Logo from './Logo';
import LanguageSelector from './LanguageSelector';
import { normalizeLanguage } from '../utils/formatLocaleDate';
import { buildLocalizedPath } from '../utils/localeRouting';
import {
  Mail,
  Twitter,
  Instagram,
  Youtube,
  Linkedin,
  Shield,
  FileText,
  Lock,
  BarChart3,
  PenTool,
  Droplets,
  Sparkles,
  ArrowRight,
  ExternalLink,
  MessageCircle,
  CheckCircle2,
  Scale,
  ShieldCheck
} from 'lucide-react';

interface FooterProps {
  light?: boolean;
}

const Footer: React.FC<FooterProps> = ({ light = false }) => {
  const { t, i18n } = useTranslation(['common', 'landing']);
  const activeLang = normalizeLanguage(i18n.resolvedLanguage || i18n.language);
  const lPath = (path: string) => buildLocalizedPath(path, activeLang);
  const currentYear = new Date().getFullYear();

  return (
    <footer style={{
      background: light ? '#f8fafc' : '#0a0f1d',
      color: light ? '#1e293b' : '#f8fafc',
      borderTop: light ? '1px solid #e2e8f0' : '1px solid rgba(255, 255, 255, 0.08)',
      padding: '5rem 2rem 2.5rem',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
        
        {/* Top Feature Highlights Bar */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
          gap: '1.5rem',
          paddingBottom: '3.5rem',
          marginBottom: '3.5rem',
          borderBottom: light ? '1px solid #e2e8f0' : '1px solid rgba(255, 255, 255, 0.08)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ background: 'rgba(99, 102, 241, 0.15)', color: '#818cf8', padding: '0.75rem', borderRadius: '12px' }}>
              <Lock size={22} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: light ? '#0f172a' : 'white' }}>Zero-Knowledge E2EE</div>
              <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Client-side AES-256 encrypted vaults</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#34d399', padding: '0.75rem', borderRadius: '12px' }}>
              <BarChart3 size={22} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: light ? '#0f172a' : 'white' }}>Page-by-Page Tracking</div>
              <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Real-time dwell time & open alerts</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ background: 'rgba(245, 158, 11, 0.15)', color: '#fbbf24', padding: '0.75rem', borderRadius: '12px' }}>
              <PenTool size={22} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: light ? '#0f172a' : 'white' }}>Legally Binding E-Sign</div>
              <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>ESIGN, eIDAS & IT Act 2000 valid</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ background: 'rgba(14, 165, 233, 0.15)', color: '#38bdf8', padding: '0.75rem', borderRadius: '12px' }}>
              <MessageCircle size={22} />
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: '0.95rem', color: light ? '#0f172a' : 'white' }}>WhatsApp & Mobile Sign</div>
              <div style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Instant link sharing & mobile touch sign</div>
            </div>
          </div>
        </div>

        {/* Master Navigation Link Columns */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '2.5rem',
          marginBottom: '4rem'
        }}>
          
          {/* Col 1: Product */}
          <div>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#818cf8', marginBottom: '1.25rem' }}>
              Product
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.9rem' }}>
              <li><Link to="/pricing" style={linkStyle(light)}>Pricing Plans ($0 / ₹0 Free Tier)</Link></li>
              <li><Link to="/dataroom" style={linkStyle(light)}>Virtual Data Room</Link></li>
              <li><Link to="/document-sharing" style={linkStyle(light)}>Document Sharing</Link></li>
              <li><Link to="/security" style={{ ...linkStyle(light), color: '#818cf8', fontWeight: 600 }}>Trust & Security Hub</Link></li>
              <li><Link to="/transparency" style={{ ...linkStyle(light), color: '#38bdf8', fontWeight: 600 }}>Public Transparency Report</Link></li>
              <li><Link to="/integrations" style={linkStyle(light)}>Integrations</Link></li>
            </ul>
          </div>

          {/* Col 2: Competitor Alternatives */}
          <div>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#38bdf8', marginBottom: '1.25rem' }}>
              Alternatives
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.9rem' }}>
              <li><Link to="/docsend-alternative" style={linkStyle(light)}>DocSend Alternative</Link></li>
              <li><Link to="/alternatives/docusign-alternative" style={linkStyle(light)}>DocuSign Alternative</Link></li>
              <li><Link to="/alternatives/pandadoc-alternative" style={linkStyle(light)}>PandaDoc Alternative</Link></li>
              <li><Link to="/alternatives/leegality-alternative-indianLegal" style={linkStyle(light)}>Leegality Alternative</Link></li>
              <li><Link to="/alternatives/spotdraft-alternative-indianLegal" style={linkStyle(light)}>SpotDraft Alternative</Link></li>
              <li><Link to="/alternatives" style={{ ...linkStyle(light), color: '#818cf8', fontWeight: 600 }}>Browse All Alternatives →</Link></li>
            </ul>
          </div>

          {/* Col 3: Free Interactive Tools */}
          <div>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#34d399', marginBottom: '1.25rem' }}>
              Free Tools
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.9rem' }}>
              <li><Link to="/tools/pitch-deck-analyzer" style={linkStyle(light)}>Pitch Deck Analyzer</Link></li>
              <li><Link to="/tools/nda-generator" style={linkStyle(light)}>Free NDA Generator</Link></li>
              <li><Link to="/tools/vdr-cost-calculator" style={linkStyle(light)}>VDR Cost Calculator</Link></li>
              <li><Link to="/tools/pdf-watermarking-tool" style={linkStyle(light)}>PDF Watermark Tool</Link></li>
              <li><Link to="/tools/esign-compliance-checker" style={linkStyle(light)}>E-Sign Compliance Checker</Link></li>
              <li><Link to="/tools" style={{ ...linkStyle(light), color: '#34d399', fontWeight: 600 }}>Explore All Free Tools →</Link></li>
            </ul>
          </div>

          {/* Col 4: Legal Templates (Global & India) */}
          <div>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#fbbf24', marginBottom: '1.25rem' }}>
              Legal Templates
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.9rem' }}>
              <li><Link to="/templates/nda-format-india-template" style={linkStyle(light)}>Mutual NDA Agreement</Link></li>
              <li><Link to="/templates/safe-note-india-template" style={linkStyle(light)}>Startup SAFE Note</Link></li>
              <li><Link to="/templates/freelancer-contract-india-template" style={linkStyle(light)}>Contractor & IP Agreement</Link></li>
              <li><Link to="/templates/rent-agreement-india-template" style={linkStyle(light)}>11-Month Rent Agreement</Link></li>
              <li><Link to="/templates/offer-letter-india-ctc-template" style={linkStyle(light)}>CTC Offer Letter Template</Link></li>
              <li><Link to="/templates/ca-engagement-letter-india-template" style={linkStyle(light)}>CA Audit Engagement Letter</Link></li>
              <li><Link to="/templates" style={{ ...linkStyle(light), color: '#fbbf24', fontWeight: 600 }}>View 100+ Templates →</Link></li>
            </ul>
          </div>

          {/* Col 5: Solutions by Industry */}
          <div>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#f472b6', marginBottom: '1.25rem' }}>
              Solutions
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.9rem' }}>
              <li><Link to="/industry/startup-pitch-deck-tracking-india" style={linkStyle(light)}>Indian Startups & VC</Link></li>
              <li><Link to="/industry/chartered-accountant-document-portal-india" style={linkStyle(light)}>Chartered Accountants & Tax</Link></li>
              <li><Link to="/industry/rent-agreement-india-online" style={linkStyle(light)}>Legal & Real Estate</Link></li>
              <li><Link to="/industry/offer-letter-format-india-ctc" style={linkStyle(light)}>HR & Employee Onboarding</Link></li>
              <li><Link to="/solutions/fundraising" style={linkStyle(light)}>M&A & Deal Rooms</Link></li>
              <li><Link to="/solutions" style={{ ...linkStyle(light), color: '#f472b6', fontWeight: 600 }}>Browse All Solutions →</Link></li>
            </ul>
          </div>

          {/* Col 6: Company & Legal */}
          <div>
            <h4 style={{ fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#a78bfa', marginBottom: '1.25rem' }}>
              Company & Legal
            </h4>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.9rem' }}>
              <li><Link to="/privacy" style={linkStyle(light)}>Privacy Policy (DPDP Act)</Link></li>
              <li><Link to="/terms" style={linkStyle(light)}>Terms of Service (IT Act)</Link></li>
              <li><Link to="/refund-policy" style={linkStyle(light)}>Refund & Cancellation (No-Refund Policy)</Link></li>
              <li><Link to="/contact" style={{ ...linkStyle(light), color: '#34d399', fontWeight: 600 }}>Contact & Grievance</Link></li>
              <li><Link to="/sitemap-directory" style={{ ...linkStyle(light), fontWeight: 700, color: '#818cf8' }}>📁 Master Site Directory</Link></li>
              <li><Link to="/blog" style={linkStyle(light)}>Document Security Blog</Link></li>
            </ul>
          </div>
        </div>

        {/* Master Directory Jump Bar */}
        <div style={{
          background: light ? 'white' : 'rgba(255, 255, 255, 0.03)',
          border: light ? '1px solid #e2e8f0' : '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '16px',
          padding: '1.5rem 2rem',
          marginBottom: '3rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '1rem'
        }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: '1rem', color: light ? '#0f172a' : 'white', marginBottom: '0.25rem' }}>
              Looking for a specific agreement, competitor comparison, or compliance hub?
            </div>
            <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
              Explore our complete indexed directory of 1,500+ free resources, legal templates, and comparison matrices.
            </div>
          </div>
          <Link
            to="/sitemap-directory"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
              color: 'white',
              padding: '0.65rem 1.25rem',
              borderRadius: '10px',
              fontWeight: 600,
              fontSize: '0.9rem',
              textDecoration: 'none',
              boxShadow: '0 4px 12px rgba(99, 102, 241, 0.25)'
            }}
          >
            Open Resource Directory (1,500+ Pages) <ArrowRight size={16} />
          </Link>
        </div>

        {/* Global Security Standards & Dual Compliance Box */}
        <div style={{
          background: light ? '#f1f5f9' : 'rgba(15, 23, 42, 0.6)',
          border: light ? '1px solid #cbd5e1' : '1px solid rgba(255, 255, 255, 0.06)',
          borderRadius: '12px',
          padding: '1.25rem 1.75rem',
          marginBottom: '2.5rem',
          fontSize: '0.82rem',
          color: '#94a3b8',
          lineHeight: '1.6'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: light ? '#1e293b' : '#f8fafc', fontWeight: 700, marginBottom: '0.5rem' }}>
            <span>🌐</span> Global Security Standards & Statutory Compliance (GDPR, DPDP Act, ESIGN & IT Act)
          </div>
          <div>
            Electronic signatures and audit trails executed via DocTransfer conform to the US ESIGN Act (2000), EU eIDAS Regulation 910/2014, UK Electronic Communications Act, and Section 5, 10A, and 65B of the Indian IT Act 2000. Browser-side Zero-Knowledge AES-256 encryption protects user confidentiality in compliance with GDPR, CCPA, and the Digital Personal Data Protection (DPDP) Act 2023. Compliance & India Grievance Officer: Roushan Kumar (<a href="mailto:roushan@doctransfer.online" style={{ color: '#818cf8' }}>roushan@doctransfer.online</a>). Response SLA: 24-48 hours.
          </div>
        </div>

        {/* Bottom Social & Copyright Bar */}
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: '2rem',
          borderTop: light ? '1px solid #e2e8f0' : '1px solid rgba(255, 255, 255, 0.08)',
          gap: '1.5rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
            <Logo size={28} light={!light} />
            <span style={{ fontSize: '0.85rem', color: '#64748b' }}>
              {t('common:footer.copyright', { year: currentYear })}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', fontSize: '0.85rem', color: '#94a3b8', flexWrap: 'wrap' }}>
            <LanguageSelector variant={light ? 'light' : 'dark'} />
            <div style={{ display: 'flex', gap: '1rem' }}>
              <Link to={lPath('/privacy')} style={{ color: '#94a3b8', textDecoration: 'none' }}>{t('common:footer.privacy')}</Link>
              <Link to={lPath('/terms')} style={{ color: '#94a3b8', textDecoration: 'none' }}>{t('common:footer.terms')}</Link>
              <Link to={lPath('/refund-policy')} style={{ color: '#94a3b8', textDecoration: 'none' }}>{t('common:footer.refund')}</Link>
              <Link to={lPath('/contact')} style={{ color: '#94a3b8', textDecoration: 'none' }}>{t('common:footer.contact')}</Link>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <a href="https://x.com/Roushan71262" target="_blank" rel="noopener noreferrer" style={socialIconStyle}><Twitter size={15} /></a>
              <a href="https://www.linkedin.com/in/doctransfer-0a2291314/" target="_blank" rel="noopener noreferrer" style={socialIconStyle}><Linkedin size={15} /></a>
              <a href="https://www.youtube.com/@doctransfer144" target="_blank" rel="noopener noreferrer" style={socialIconStyle}><Youtube size={15} /></a>
              <a href="https://www.instagram.com/doctransfer2227/" target="_blank" rel="noopener noreferrer" style={socialIconStyle}><Instagram size={15} /></a>
            </div>
          </div>
        </div>

      </div>
    </footer>
  );
};

const linkStyle = (light: boolean): React.CSSProperties => ({
  color: light ? '#64748b' : '#94a3b8',
  textDecoration: 'none',
  transition: 'color 0.2s ease',
  display: 'inline-block'
});

const socialIconStyle: React.CSSProperties = {
  background: 'rgba(255, 255, 255, 0.05)',
  border: '1px solid rgba(255, 255, 255, 0.1)',
  padding: '0.45rem',
  borderRadius: '8px',
  color: 'white',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  textDecoration: 'none'
};

export default Footer;
