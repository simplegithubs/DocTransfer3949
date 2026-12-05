import React, { Suspense, lazy, useEffect } from 'react'
import { Routes, Route, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { normalizeLanguage, type SupportedLanguage } from './utils/formatLocaleDate'
import LandingPage from './LandingPage'
import ProtectedRoute from './components/ProtectedRoute'
import AnalyticsTracker from './components/AnalyticsTracker'

const Pricing = lazy(() => import('./Pricing'))
const Checkout = lazy(() => import('./Checkout'))
const PaymentSuccess = lazy(() => import('./PaymentSuccess'))
const Dashboard = lazy(() => import('./Dashboard'))
const DataRoom = lazy(() => import('./DataRoom'))
const DocumentSharing = lazy(() => import('./DocumentSharing'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const ViewDocument = lazy(() => import('./ViewDocument'))
const SignDocument = lazy(() => import('./SignDocument'))
const TemplateRouteWrapper = lazy(() => import('./pages/TemplateRouteWrapper'))
const SEOCategoryPage = lazy(() => import('./pages/SEOCategoryPage'))
const ComparisonsDirectory = lazy(() => import('./pages/ComparisonsDirectory'))
const AlternativesDirectory = lazy(() => import('./pages/AlternativesDirectory'))
const SEOHubDirectory = lazy(() => import('./pages/SEOHubDirectory'))
const BlogDirectory = lazy(() => import('./pages/BlogDirectory'))
const BlogPostDetail = lazy(() => import('./pages/BlogPostDetail'))
const ResearchHub = lazy(() => import('./pages/ResearchHub'))
const ResearchDetail = lazy(() => import('./pages/ResearchDetail'))
const ToolsHub = lazy(() => import('./pages/tools/ToolsHub'))
const PitchDeckAnalyzer = lazy(() => import('./pages/tools/PitchDeckAnalyzer'))
const NDAGenerator = lazy(() => import('./pages/tools/NDAGenerator'))
const RentAgreementGenerator = lazy(() => import('./pages/tools/RentAgreementGenerator'))
const StampDutyCalculator = lazy(() => import('./pages/tools/StampDutyCalculator'))
const RERACarpetAreaCalculator = lazy(() => import('./pages/tools/RERACarpetAreaCalculator'))
const VDRCostCalculator = lazy(() => import('./pages/tools/VDRCostCalculator'))
const PDFWatermarkTool = lazy(() => import('./pages/tools/PDFWatermarkTool'))
const ESignComplianceChecker = lazy(() => import('./pages/tools/ESignComplianceChecker'))
const DueDiligenceScorecard = lazy(() => import('./pages/tools/DueDiligenceScorecard'))
const PDFEncryptionTool = lazy(() => import('./pages/tools/PDFEncryptionTool'))
const ReadingTimeEstimator = lazy(() => import('./pages/tools/ReadingTimeEstimator'))
const IntegrationsHub = lazy(() => import('./pages/IntegrationsHub'))
const IntegrationDetail = lazy(() => import('./pages/IntegrationDetail'))
const GlossaryHub = lazy(() => import('./pages/GlossaryHub'))
const GlossaryDetail = lazy(() => import('./pages/GlossaryDetail'))
const SolutionsHub = lazy(() => import('./pages/SolutionsHub'))
const SolutionDetail = lazy(() => import('./pages/SolutionDetail'))
const ConquestHub = lazy(() => import('./pages/ConquestHub'))
const ConquestDetail = lazy(() => import('./pages/ConquestDetail'))
const TemplatesHub = lazy(() => import('./pages/TemplatesHub'))
const PressAndBadges = lazy(() => import('./pages/PressAndBadges'))
const SecurityPage = lazy(() => import('./pages/SecurityPage'))
const TransparencyPage = lazy(() => import('./pages/TransparencyPage'))
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'))
const TermsOfService = lazy(() => import('./pages/TermsOfService'))
const RefundPolicy = lazy(() => import('./pages/RefundPolicy'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const NotFound = lazy(() => import('./pages/NotFound'))
const RealEstateClosingRoom = lazy(() => import('./components/closing-rooms/RealEstateClosingRoom'))

const LocaleLayout: React.FC<{ lang: SupportedLanguage }> = ({ lang }) => {
  const { i18n } = useTranslation();

  useEffect(() => {
    if (normalizeLanguage(i18n.language) !== lang) {
      void i18n.changeLanguage(lang);
    }
    document.documentElement.lang = lang;
  }, [lang, i18n]);

  return <Outlet />;
};

function renderToolRoutes(prefix: string) {
  return (
    <>
      <Route path={prefix} element={<ToolsHub />} />
      <Route path={`${prefix}/rent-agreement-generator`} element={<RentAgreementGenerator />} />
      <Route path={`${prefix}/stamp-duty-calculator`} element={<StampDutyCalculator />} />
      <Route path={`${prefix}/rera-carpet-area-calculator`} element={<RERACarpetAreaCalculator />} />
      <Route path={`${prefix}/pitch-deck-analyzer`} element={<PitchDeckAnalyzer />} />
      <Route path={`${prefix}/nda-generator`} element={<NDAGenerator />} />
      <Route path={`${prefix}/vdr-cost-calculator`} element={<VDRCostCalculator />} />
      <Route path={`${prefix}/pdf-watermarking-tool`} element={<PDFWatermarkTool />} />
      <Route path={`${prefix}/esign-compliance-checker`} element={<ESignComplianceChecker />} />
      <Route path={`${prefix}/due-diligence-scorecard`} element={<DueDiligenceScorecard />} />
      <Route path={`${prefix}/pdf-encryption-tool`} element={<PDFEncryptionTool />} />
      <Route path={`${prefix}/reading-time-estimator`} element={<ReadingTimeEstimator />} />
    </>
  );
}

function renderPublicRoutes(lang: SupportedLanguage) {
  const rootPath = lang === 'en' ? '/' : `/${lang}`;
  return (
    <Route path={rootPath} element={<LocaleLayout lang={lang} />}>
      <Route index element={<LandingPage />} />
      <Route path="pricing" element={<Pricing />} />
      <Route path="closing-room" element={<RealEstateClosingRoom />} />
      <Route path="closing-room/:dealId" element={<RealEstateClosingRoom />} />
      <Route path="security" element={<SecurityPage />} />
      <Route path="transparency" element={<TransparencyPage />} />
      <Route path="privacy" element={<PrivacyPolicy />} />
      <Route path="terms" element={<TermsOfService />} />
      <Route path="refund-policy" element={<RefundPolicy />} />
      <Route path="contact" element={<ContactPage />} />
      <Route path="payment-success" element={<PaymentSuccess />} />

      {/* Templates */}
      <Route path="templates" element={<TemplatesHub />} />
      <Route path="templates/:slug" element={<TemplateRouteWrapper />} />
      {lang === 'es' && (
        <>
          <Route path="plantillas" element={<TemplatesHub />} />
          <Route path="plantillas/:slug" element={<TemplateRouteWrapper />} />
        </>
      )}
      {lang === 'de' && (
        <>
          <Route path="vorlagen" element={<TemplatesHub />} />
          <Route path="vorlagen/:slug" element={<TemplateRouteWrapper />} />
        </>
      )}
      {lang === 'fr' && (
        <>
          <Route path="modeles" element={<TemplatesHub />} />
          <Route path="modeles/:slug" element={<TemplateRouteWrapper />} />
        </>
      )}

      {/* SEO Category Routes */}
      <Route path="sitemap-directory" element={<SEOHubDirectory />} />
      <Route path="comparisons" element={<ComparisonsDirectory />} />
      <Route path="alternatives" element={<AlternativesDirectory />} />
      <Route path="alternatives/:slug" element={<SEOCategoryPage category="alternatives" />} />
      <Route path="comparisons/:slug" element={<SEOCategoryPage category="comparisons" />} />
      <Route path="how-to/:slug" element={<SEOCategoryPage category="how-to" />} />
      <Route path="industry/:slug" element={<SEOCategoryPage category="industry" />} />
      <Route path="gen-z/:slug" element={<SEOCategoryPage category="gen-z" />} />

      {/* Blog & Research Routes */}
      <Route path="blog" element={<BlogDirectory />} />
      <Route path="blog/:slug" element={<BlogPostDetail />} />
      <Route path="press" element={<PressAndBadges />} />
      <Route path="research" element={<ResearchHub />} />
      <Route path="research/:slug" element={<ResearchDetail />} />

      {/* Free Tools Routes */}
      {renderToolRoutes('tools')}
      {lang === 'es' && renderToolRoutes('herramientas')}
      {lang === 'fr' && renderToolRoutes('outils')}

      {/* Integrations & Glossary Routes */}
      <Route path="integrations" element={<IntegrationsHub />} />
      <Route path="integrations/:slug" element={<IntegrationDetail />} />
      <Route path="glossary" element={<GlossaryHub />} />
      <Route path="glossary/:slug" element={<GlossaryDetail />} />

      {/* Solutions / Use Cases Routes */}
      <Route path="solutions" element={<SolutionsHub />} />
      <Route path="solutions/:slug" element={<SolutionDetail />} />
      {lang === 'es' && (
        <>
          <Route path="soluciones" element={<SolutionsHub />} />
          <Route path="soluciones/:slug" element={<SolutionDetail />} />
        </>
      )}
      {lang === 'de' && (
        <>
          <Route path="loesungen" element={<SolutionsHub />} />
          <Route path="loesungen/:slug" element={<SolutionDetail />} />
        </>
      )}

      {/* DocSend Conquest Routes */}
      <Route path="docsend-alternative" element={<ConquestHub />} />
      <Route path="docsend-alternative/:slug" element={<ConquestDetail />} />
      {lang === 'es' && (
        <>
          <Route path="alternativa-docsend" element={<ConquestHub />} />
          <Route path="alternativa-docsend/:slug" element={<ConquestDetail />} />
        </>
      )}
      {lang === 'fr' && (
        <>
          <Route path="alternative-docsend" element={<ConquestHub />} />
          <Route path="alternative-docsend/:slug" element={<ConquestDetail />} />
        </>
      )}
    </Route>
  );
}

function App() {
  return (
    <>
      <AnalyticsTracker />
      <Suspense fallback={<div style={{ minHeight: '100vh', background: '#070a14' }} />}>
        <Routes>
          {renderPublicRoutes('en')}
          {renderPublicRoutes('es')}
          {renderPublicRoutes('de')}
          {renderPublicRoutes('fr')}

          <Route path="/checkout" element={<Checkout />} />

          {/* Public Viewer & E-Sign Routes */}
          <Route path="/view/:shareLink" element={<ViewDocument />} />
          <Route path="/sign/:signingLink" element={<SignDocument />} />

          {/* Application Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dataroom"
            element={
              <ProtectedRoute>
                <DataRoom />
              </ProtectedRoute>
            }
          />
          <Route
            path="/document-sharing"
            element={
              <ProtectedRoute>
                <DocumentSharing />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={<SettingsPage />}
          />

          {/* Catch-all 404 */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  )
}

export default App
