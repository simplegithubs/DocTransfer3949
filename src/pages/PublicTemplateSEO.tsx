import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SEO from '../components/SEO';
import LanguageSelector from '../components/LanguageSelector';
import { normalizeLanguage } from '../utils/formatLocaleDate';
import { buildLocalizedPath } from '../utils/localeRouting';
import { templateSeoData } from '../data/templateSeoData';
import { TEMPLATES } from '../components/templates/templateData';
import { generatePdfFromTemplate } from '../lib/pdfTemplateGenerator';
import { 
  FileText, 
  Clock, 
  ShieldCheck, 
  Download, 
  Sparkles, 
  ArrowRight, 
  ArrowLeft, 
  CheckCircle, 
  HelpCircle,
  UserCheck
} from 'lucide-react';
import TemplateAnimation from '../components/seo-layouts/TemplateAnimation';

const PublicTemplateSEO: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, i18n } = useTranslation(['templates', 'common']);
  const activeLang = normalizeLanguage(i18n.resolvedLanguage || i18n.language);
  const lPath = (path: string) => buildLocalizedPath(path, activeLang);
  const [isDownloading, setIsDownloading] = useState(false);

  // Fallback to home if slug doesn't exist in our SEO data
  const data = slug ? templateSeoData[slug] : null;

  // Find system template to get dynamic structure for PDF generation
  const systemTemplate = data ? TEMPLATES.find(t => t.id === data.templateId) : undefined;

  // Initialize field values state
  const [fieldValues, setFieldValues] = useState<Record<string, string>>(() => {
    const vals: Record<string, string> = {};
    if (systemTemplate) {
      systemTemplate.fields.slice(0, 3).forEach(f => {
        vals[f.id] = String(f.defaultValue || '');
      });
    }
    return vals;
  });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  if (!data) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', fontFamily: 'system-ui, sans-serif' }}>
        <h2 style={{ fontSize: '1.5rem', fontWeight: '800', color: '#1e293b', marginBottom: '1rem' }}>{t('templates:notFound')}</h2>
        <Link to={lPath('/')} style={{ color: '#4f46e5', textDecoration: 'none', fontWeight: '600' }}>{t('templates:returnHome')}</Link>
      </div>
    );
  }

  const handleFieldChange = (fieldId: string, val: string) => {
    const updated = { ...fieldValues, [fieldId]: val };
    setFieldValues(updated);
    localStorage.setItem('pendingTemplateValues', JSON.stringify(updated));
  };

  const getProcessedText = (text: string) => {
    let result = text;
    if (systemTemplate) {
      systemTemplate.fields.slice(0, 3).forEach(f => {
        const val = fieldValues[f.id];
        if (val) {
          const label = f.label;
          const searchTerms = [
            `\\[${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\]`,
            `\\[${f.id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\]`
          ];
          searchTerms.forEach(term => {
            const regex = new RegExp(term, 'gi');
            result = result.replaceAll(regex, `<span style="background: #fef08a; padding: 2px 6px; border-radius: 4px; font-weight: bold; color: #1e293b; font-family: system-ui;">${val}</span>`);
          });
        }
      });
    }
    return result;
  };

  const handleDownloadSample = async () => {
    if (!systemTemplate) return;
    setIsDownloading(true);
    try {
      // Generate content using empty or default parameters
      const defaultVals: Record<string, string> = {};
      systemTemplate.fields.forEach(f => {
        defaultVals[f.id] = String(f.defaultValue || '') || `[${f.label}]`;
      });
      const sections = systemTemplate.generateContent(defaultVals);
      const { pdfBytes } = await generatePdfFromTemplate(systemTemplate.name, sections);

      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${systemTemplate.name} - Sample.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error('Failed to generate PDF sample:', err);
      alert('Failed to generate sample PDF. Please try again.');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleUseTemplate = () => {
    navigate(`/dataroom?useTemplate=${data.templateId}`);
  };

  const getRelatedComparisons = (category?: string) => {
    switch (category) {
      case 'hr':
        return [
          { name: 'DocuSign vs DocTransfer', slug: 'docusign-vs-doctransfer' },
          { name: 'DigiSigner vs DocTransfer', slug: 'digisigner-vs-doctransfer' },
          { name: 'Adobe Sign vs DocTransfer', slug: 'adobe-sign-vs-doctransfer' }
        ];
      case 'legal':
        return [
          { name: 'DocuSign vs DocTransfer', slug: 'docusign-vs-doctransfer' },
          { name: 'HelloSign vs DocuSign vs DocTransfer', slug: 'hellosign-vs-docusign-vs-doctransfer' },
          { name: 'Adobe Sign vs DocTransfer', slug: 'adobe-sign-vs-doctransfer' }
        ];
      case 'sales':
      default:
        return [
          { name: 'PandaDoc vs DocTransfer', slug: 'pandadoc-vs-doctransfer' },
          { name: 'DocSend vs DocTransfer', slug: 'docsend-vs-doctransfer' },
          { name: 'Zoho Sign vs DocTransfer', slug: 'zoho-sign-vs-doctransfer' }
        ];
    }
  };

  // Structured Schema data for SEO (JSON-LD @graph)
  const schemas: Record<string, unknown>[] = [
    {
      "@type": "HowTo",
      "name": `How to edit and sign a ${data.templateName}`,
      "description": data.metaDescription,
      "step": [
        {
          "@type": "HowToStep",
          "name": "Prepare Details",
          "text": "Identify disclosers, recipients, and details of the transaction or agreement."
        },
        {
          "@type": "HowToStep",
          "name": "Customize Placeholders",
          "text": "Fill out key fields such as names, dates, values, and jurisdiction states."
        },
        {
          "@type": "HowToStep",
          "name": "Collect e-Signatures",
          "text": "Add electronic signature blocks and route digitally to all recipients via DocTransfer."
        }
      ],
      "totalTime": "PT4M"
    }
  ];

  if (data.faqs && data.faqs.length > 0) {
    schemas.push({
      "@type": "FAQPage",
      "mainEntity": data.faqs.map(f => ({
        "@type": "Question",
        "name": f.question,
        "acceptedAnswer": {
          "@type": "Answer",
          "text": f.answer
        }
      }))
    });
  }

  const schemaGraph = {
    "@context": "https://schema.org",
    "@graph": schemas
  };

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh', fontFamily: 'system-ui, -apple-system, sans-serif', color: '#1e293b' }}>
      <SEO
        title={data.pageTitle}
        description={data.metaDescription}
        keywords={data.keywords}
        url={`https://www.doctransfer.app${location.pathname}`}
        schema={schemaGraph}
      />

      {/* Header / Navbar */}
      <header style={{ height: '70px', background: 'white', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 1.5rem' }}>
        <Link to={lPath('/')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none', color: '#4f46e5', fontWeight: '800', fontSize: '1.25rem' }}>
          <Sparkles size={22} /> DocTransfer
        </Link>
        <LanguageSelector variant="light" />
      </header>

      <main style={{ maxWidth: '1200px', margin: '0 auto', padding: '3rem 1.5rem' }}>
        
        {/* Back Link */}
        <Link to={lPath('/templates')} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: '#64748b', textDecoration: 'none', fontSize: '0.9rem', fontWeight: '600', marginBottom: '2rem' }}>
          <ArrowLeft size={16} /> {t('templates:backToDirectory')}
        </Link>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '3rem' }} className="grid-layout">
          
          {/* Left Column: Details & Preview */}
          <div>
            {data.imageUrl ? (
              <div className="seo-hero-image-wrapper" style={{ marginBottom: '2rem', borderRadius: '20px', overflow: 'hidden', boxShadow: '0 4px 15px rgba(0,0,0,0.03)' }}>
                <img src={data.imageUrl} alt={data.imageAlt || `Free ${data.templateName} template sample`} style={{ width: '100%', maxHeight: '300px', objectFit: 'cover' }} />
              </div>
            ) : (
              <div className="seo-hero-image-wrapper" style={{ marginBottom: '2rem' }}>
                <TemplateAnimation slug={data.slug} />
              </div>
            )}
            {/* Title Banner */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', background: '#e0e7ff', border: '1px solid #c7d2fe', padding: '0.4rem 1rem', borderRadius: '9999px', fontSize: '0.75rem', fontWeight: '700', color: '#4f46e5', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1.5rem' }}>
              <FileText size={14} /> {t('templates:readyBadge')}
            </div>
            
            <h1 style={{ fontSize: 'clamp(1.75rem, 4vw, 2.5rem)', fontWeight: '800', letterSpacing: '-0.03em', lineHeight: 1.2, margin: '0 0 1.5rem 0', color: '#0f172a', overflowWrap: 'anywhere' }}>
              {t('templates:h1Title', { name: data.templateName })}
            </h1>
            
            <div style={{ fontSize: '1.1rem', color: '#475569', lineHeight: 1.6, margin: '0 0 2rem 0' }}>
              {data.introduction}
            </div>

            {/* Quick Stats Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem', marginBottom: '3rem' }}>
              <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <Clock size={20} color="#4f46e5" />
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{t('templates:estTimeLabel')}</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: '700' }}>{t('templates:estTimeValue')}</div>
                </div>
              </div>
              <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <ShieldCheck size={20} color="#10b981" />
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{t('templates:securityLabel')}</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: '700' }}>{t('templates:securityValue')}</div>
                </div>
              </div>
              <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: '16px', padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <UserCheck size={20} color="#8b5cf6" />
                <div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{t('templates:auditLabel')}</div>
                  <div style={{ fontSize: '0.95rem', fontWeight: '700' }}>{t('templates:auditValue')}</div>
                </div>
              </div>
            </div>

            {/* Live Customization Form */}
            <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: '20px', padding: '1.5rem', marginBottom: '2rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.01)' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0f172a', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Sparkles size={18} color="#4f46e5" /> {t('templates:liveCustomTitle')}
              </h3>
              <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1.25rem' }}>
                {t('templates:liveCustomDesc')}
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                {systemTemplate?.fields.slice(0, 3).map((field) => (
                  <div key={field.id} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <label style={{ fontSize: '0.8rem', fontWeight: '600', color: '#475569' }}>{field.label}</label>
                    <input
                      type={field.type === 'date' ? 'date' : field.type === 'number' ? 'number' : 'text'}
                      placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}...`}
                      value={fieldValues[field.id] || ''}
                      onChange={(e) => handleFieldChange(field.id, e.target.value)}
                      style={{
                        padding: '0.6rem 0.8rem',
                        borderRadius: '10px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.9rem',
                        outline: 'none',
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Document Content Crawlable Preview */}
            <h2 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#0f172a', marginBottom: '1rem' }}>
              {t('templates:previewTitle')}
            </h2>
            
            <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: '20px', padding: '3rem', maxHeight: '520px', overflowY: 'auto', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.02)', fontFamily: '"Times New Roman", Times, serif', marginBottom: '3rem' }}>
              <h1 style={{ fontSize: '1.5rem', textAlign: 'center', fontWeight: 'bold', margin: '0 0 1.5rem 0' }}>{data.boilerplateTitle}</h1>
              {data.boilerplateSections.map((section, idx) => (
                <div key={idx} style={{ marginBottom: '1.5rem' }}>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 'bold', margin: '1.5rem 0 0.5rem 0' }}>{section.title}</h3>
                  <p 
                    style={{ fontSize: '0.95rem', lineHeight: '1.6', textAlign: 'justify', margin: '0 0 1rem 0' }}
                    dangerouslySetInnerHTML={{ __html: getProcessedText(section.text) }}
                  />
                </div>
              ))}
              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '1.5rem', marginTop: '2.5rem', display: 'flex', justifyContent: 'space-between', fontFamily: 'system-ui' }}>
                <div>
                  <div style={{ width: '150px', height: '1px', background: '#cbd5e1', marginBottom: '0.5rem' }} />
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{t('templates:authSignature')}</span>
                </div>
                <div>
                  <div style={{ width: '150px', height: '1px', background: '#cbd5e1', marginBottom: '0.5rem' }} />
                  <span style={{ fontSize: '0.8rem', color: '#64748b' }}>{t('templates:recipSignature')}</span>
                </div>
              </div>
            </div>

            {/* How to use */}
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0f172a', marginBottom: '1rem' }}>
              {t('templates:howToTitle', { name: data.templateName })}
            </h3>
            <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: '20px', padding: '2rem', marginBottom: '3rem', lineHeight: 1.6, color: '#475569' }}>
              {data.instructions}
            </div>
          </div>

          {/* Right Column: CTA Panel */}
          <div style={{ position: 'sticky', top: '100px', alignSelf: 'start' }}>
            <div style={{ background: 'white', border: '1px solid #e2e8f0', borderRadius: '24px', padding: '2rem', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.03)' }}>
              <h3 style={{ fontSize: '1.2rem', fontWeight: '800', margin: '0 0 0.5rem 0' }}>{t('templates:getStartedTitle')}</h3>
              <p style={{ fontSize: '0.875rem', color: '#64748b', lineHeight: 1.5, margin: '0 0 1.5rem 0' }}>
                {t('templates:getStartedDesc')}
              </p>

              <button 
                onClick={handleUseTemplate}
                style={{
                  width: '100%',
                  padding: '0.9rem',
                  border: 'none',
                  borderRadius: '14px',
                  background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
                  color: 'white',
                  fontWeight: '700',
                  fontSize: '0.95rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  marginBottom: '1rem',
                  boxShadow: '0 10px 15px -3px rgba(79, 70, 229, 0.2)'
                }}
              >
                {t('templates:useSignOnline')} <ArrowRight size={16} />
              </button>

              <button 
                onClick={handleDownloadSample}
                disabled={isDownloading}
                style={{
                  width: '100%',
                  padding: '0.9rem',
                  border: '1px solid #cbd5e1',
                  borderRadius: '14px',
                  background: 'white',
                  color: '#475569',
                  fontWeight: '700',
                  fontSize: '0.95rem',
                  cursor: isDownloading ? 'wait' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  marginBottom: '2rem'
                }}
              >
                <Download size={16} /> {isDownloading ? t('templates:generatingPdf') : t('templates:downloadPdf')}
              </button>

              <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '1.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#64748b', marginBottom: '0.75rem' }}>
                  <CheckCircle size={14} color="#10b981" /> {t('templates:noCard')}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#64748b', marginBottom: '0.75rem' }}>
                  <CheckCircle size={14} color="#10b981" /> {t('templates:legallyBinding')}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#64748b' }}>
                  <CheckCircle size={14} color="#10b981" /> {t('templates:eidasCompliant')}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* FAQ Section */}
        <div style={{ marginTop: '5rem', borderTop: '1px solid #e2e8f0', paddingTop: '4rem' }}>
          <h2 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#0f172a', marginBottom: '2.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <HelpCircle size={24} color="#4f46e5" /> {t('templates:faqTitle')}
          </h2>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '2rem' }} className="faq-grid">
            {data.faqs.map((faq, idx) => (
              <div key={idx}>
                <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: '#0f172a', marginBottom: '0.5rem' }}>
                  {faq.question}
                </h3>
                <p style={{ fontSize: '0.9rem', color: '#475569', lineHeight: 1.5, margin: 0 }}>
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* References & Authoritative Sources */}
        {data.externalLinks && data.externalLinks.length > 0 && (
          <div style={{ marginTop: '4rem', borderTop: '1px solid #e2e8f0', paddingTop: '3rem' }}>
            <h3 style={{ fontSize: '1.5rem', fontWeight: '800', color: '#0f172a', marginBottom: '1.5rem' }}>
              {t('templates:referencesTitle')}
            </h3>
            <ul style={{ paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', margin: 0 }}>
              {data.externalLinks.map((link, idx) => (
                <li key={idx} style={{ fontSize: '0.95rem', color: '#475569' }}>
                  <a 
                    href={link.url} 
                    target="_blank" 
                    rel="noopener noreferrer" 
                    style={{ color: '#4f46e5', fontWeight: '600', textDecoration: 'underline' }}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Related Templates (Internal Links) */}
        {data.relatedTemplates && data.relatedTemplates.length > 0 && (
          <div style={{ marginTop: '4rem', borderTop: '1px solid #e2e8f0', paddingTop: '3rem' }}>
            <h3 style={{ fontSize: '1.5rem', fontWeight: '800', color: '#0f172a', marginBottom: '1.5rem' }}>
              {t('templates:relatedTitle')}
            </h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
              {data.relatedTemplates.map((t, idx) => (
                <Link
                  key={idx}
                  to={lPath(`/templates/${t.slug}`)}
                  style={{
                    background: 'white',
                    border: '1px solid #e2e8f0',
                    padding: '0.5rem 1rem',
                    borderRadius: '9999px',
                    color: '#4f46e5',
                    textDecoration: 'none',
                    fontSize: '0.875rem',
                    fontWeight: 500,
                    transition: 'all 0.2s ease'
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.borderColor = '#4f46e5';
                    e.currentTarget.style.backgroundColor = '#f5f3ff';
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.borderColor = '#e2e8f0';
                    e.currentTarget.style.backgroundColor = 'white';
                  }}
                >
                  {t.name}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* E-Signature Platform Comparisons */}
        <div style={{ marginTop: '4rem', borderTop: '1px solid #e2e8f0', paddingTop: '3rem' }}>
          <h3 style={{ fontSize: '1.5rem', fontWeight: '800', color: '#0f172a', marginBottom: '1.5rem' }}>
            {t('templates:comparisonsTitle')}
          </h3>
          <p style={{ fontSize: '0.95rem', color: '#64748b', marginBottom: '1.5rem', lineHeight: 1.5 }}>
            {t('templates:comparisonsDesc', { category: systemTemplate?.categoryLabel || t('templates:defaultCategory') })}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
            {getRelatedComparisons(systemTemplate?.category).map((comp, idx) => (
              <Link
                key={idx}
                to={lPath(`/comparisons/${comp.slug}`)}
                style={{
                  background: 'white',
                  border: '1px solid #e2e8f0',
                  padding: '0.65rem 1.25rem',
                  borderRadius: '9999px',
                  color: '#4f46e5',
                  textDecoration: 'none',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  transition: 'all 0.2s ease',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.borderColor = '#4f46e5';
                  e.currentTarget.style.backgroundColor = '#f5f3ff';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.borderColor = '#e2e8f0';
                  e.currentTarget.style.backgroundColor = 'white';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                {comp.name}
              </Link>
            ))}
          </div>
        </div>
      </main>

      {/* Custom Responsive CSS */}
      <style>{`
        .grid-layout {
          display: grid;
        }
        .faq-grid {
          display: grid;
        }
        @media (min-width: 768px) {
          .faq-grid {
            grid-template-columns: 1fr 1fr !important;
          }
        }
        @media (min-width: 992px) {
          .grid-layout {
            grid-template-columns: 1.6fr 1fr !important;
          }
        }
        @media (min-width: 768px) {
          header {
            padding: 0 4rem !important;
          }
          main {
            padding: 4rem 4rem !important;
          }
        }
      `}</style>
    </div>
  );
};

export default PublicTemplateSEO;
