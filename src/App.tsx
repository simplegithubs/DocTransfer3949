import React, { useEffect } from 'react'
import { Routes, Route, Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { normalizeLanguage, type SupportedLanguage } from './utils/formatLocaleDate'
import LandingPage from './LandingPage'
import Pricing from './Pricing'
import Checkout from './Checkout'
import PaymentSuccess from './PaymentSuccess'
import Dashboard from './Dashboard'
import DataRoom from './DataRoom'
import DocumentSharing from './DocumentSharing'
import SettingsPage from './pages/SettingsPage'
import ViewDocument from './ViewDocument'
import SignDocument from './SignDocument'
import ProtectedRoute from './components/ProtectedRoute'
import TemplateRouteWrapper from './pages/TemplateRouteWrapper'
import SEOCategoryPage from './pages/SEOCategoryPage'
import ComparisonsDirectory from './pages/ComparisonsDirectory'
import AlternativesDirectory from './pages/AlternativesDirectory'
import SEOHubDirectory from './pages/SEOHubDirectory'
import BlogDirectory from './pages/BlogDirectory'
import BlogPostDetail from './pages/BlogPostDetail'
import ResearchHub from './pages/ResearchHub'
import ResearchDetail from './pages/ResearchDetail'
import ToolsHub from './pages/tools/ToolsHub'
import PitchDeckAnalyzer from './pages/tools/PitchDeckAnalyzer'
import NDAGenerator from './pages/tools/NDAGenerator'
import RentAgreementGenerator from './pages/tools/RentAgreementGenerator'
import StampDutyCalculator from './pages/tools/StampDutyCalculator'
import RERACarpetAreaCalculator from './pages/tools/RERACarpetAreaCalculator'
import VDRCostCalculator from './pages/tools/VDRCostCalculator'
import PDFWatermarkTool from './pages/tools/PDFWatermarkTool'
import ESignComplianceChecker from './pages/tools/ESignComplianceChecker'
import DueDiligenceScorecard from './pages/tools/DueDiligenceScorecard'
import PDFEncryptionTool from './pages/tools/PDFEncryptionTool'
import ReadingTimeEstimator from './pages/tools/ReadingTimeEstimator'
import IntegrationsHub from './pages/IntegrationsHub'
import IntegrationDetail from './pages/IntegrationDetail'
import GlossaryHub from './pages/GlossaryHub'
import GlossaryDetail from './pages/GlossaryDetail'
import SolutionsHub from './pages/SolutionsHub'
import SolutionDetail from './pages/SolutionDetail'
import ConquestHub from './pages/ConquestHub'
import ConquestDetail from './pages/ConquestDetail'
import TemplatesHub from './pages/TemplatesHub'
import PressAndBadges from './pages/PressAndBadges'
import SecurityPage from './pages/SecurityPage'
import TransparencyPage from './pages/TransparencyPage'
import PrivacyPolicy from './pages/PrivacyPolicy'
import TermsOfService from './pages/TermsOfService'
import RefundPolicy from './pages/RefundPolicy'
import ContactPage from './pages/ContactPage'
import NotFound from './pages/NotFound'
import RealEstateClosingRoom from './components/closing-rooms/RealEstateClosingRoom'
import AnalyticsTracker from './components/AnalyticsTracker'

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
    </>
  )
}

export default App
