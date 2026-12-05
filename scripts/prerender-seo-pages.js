/**
 * Enhanced Pre-rendering script for DocTransfer SEO pages.
 * 
 * This script runs AFTER `vite build` and generates static HTML files for all SEO routes.
 * 
 * KEY IMPROVEMENT: Instead of only injecting meta tags and a hidden <h1>,
 * this version injects REAL VISIBLE CONTENT into the <noscript> and a semantic
 * <article> block inside <div id="root">. This gives Googlebot actual text to index
 * on its first pass (before JavaScript rendering), dramatically improving indexing speed.
 * 
 * The injected content is placed inside #root and gets replaced when React hydrates,
 * so users with JS enabled see the full interactive SPA as usual.
 * 
 * Usage: node scripts/prerender-seo-pages.js (runs automatically as part of `npm run build`)
 */

import fs from 'fs';
import path from 'path';

const DIST_DIR = path.resolve('dist');
const BASE_URL = 'https://www.doctransfer.app';

// ============================================================
// 1. Collect all SEO route slugs from the data files
// ============================================================

function extractStringField(block, field) {
  const regex = new RegExp(`(?:["'])?${field}(?:["'])?:\\s*(["'\`])((?:\\\\.|(?!\\1).)*)\\1`);
  const match = block.match(regex);
  return match ? match[2].replace(/\\n/g, ' ').trim() : null;
}

function findObjectBlockBySlug(content, slug) {
  const escaped = slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const slugPropMatch = content.match(new RegExp(`(?:["'])?slug(?:["'])?:\\s*['"]${escaped}['"]`));
  const slugIndex = slugPropMatch
    ? slugPropMatch.index
    : (content.indexOf(`'${slug}'`) !== -1 ? content.indexOf(`'${slug}'`) : content.indexOf(`"${slug}"`));
  if (slugIndex === -1) return null;

  const startBrace = content.lastIndexOf('{', slugIndex);
  if (startBrace === -1) return null;

  let braceCount = 0;
  let endBrace = startBrace;
  for (let i = startBrace; i < content.length; i++) {
    if (content[i] === '{') braceCount++;
    if (content[i] === '}') braceCount--;
    if (braceCount === 0) { endBrace = i; break; }
  }
  return content.substring(startBrace, endBrace + 1);
}

function parseTitleAndDescription(content, slug) {
  const block = findObjectBlockBySlug(content, slug);
  if (!block) return null;

  const metaTitle = extractStringField(block, 'metaTitle');
  const pageTitle = extractStringField(block, 'pageTitle');
  const plainTitleMatch = block.match(/^\s*(?:["'])?title(?:["'])?:\s*(["'`])((?:\\.|(?!\1).)*)\1/m);

  const desc = extractStringField(block, 'description');
  const metaDesc = extractStringField(block, 'metaDescription');

  return {
    title: metaTitle || pageTitle || (plainTitleMatch ? plainTitleMatch[2] : null),
    description: desc || metaDesc || null,
  };
}

function parseFullPageData(content, slug) {
  const block = findObjectBlockBySlug(content, slug);
  if (!block) return null;

  const result = {};

  // Extract category
  const catMatch = block.match(/(?:["'])?category(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (catMatch) result.category = catMatch[1];

  // Extract title
  const titleMatch = block.match(/(?:["'])?title(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (titleMatch) result.title = titleMatch[1];

  // Extract metaTitle
  const metaTitleMatch = block.match(/(?:["'])?metaTitle(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (metaTitleMatch) result.metaTitle = metaTitleMatch[1];

  // Extract description
  const descMatch = block.match(/(?:["'])?description(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (descMatch) result.description = descMatch[1].replace(/\\n/g, ' ').trim();

  // Extract verdict
  const verdictMatch = block.match(/(?:["'])?verdict(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (verdictMatch) result.verdict = verdictMatch[1];

  // Extract overview
  const overviewMatch = block.match(/(?:["'])?overview(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (overviewMatch) result.overview = overviewMatch[1];

  // Extract valueProp
  const valuePropMatch = block.match(/(?:["'])?valueProp(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (valuePropMatch) result.valueProp = valuePropMatch[1];

  // Extract competitorName
  const compMatch = block.match(/(?:["'])?competitorName(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (compMatch) result.competitorName = compMatch[1];

  // Extract socialProof (gen-z pages)
  const socialMatch = block.match(/(?:["'])?socialProof(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (socialMatch) result.socialProof = socialMatch[1];

  // Extract tagline (gen-z pages)
  const taglineMatch = block.match(/(?:["'])?tagline(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (taglineMatch) result.tagline = taglineMatch[1];

  // Extract headline (gen-z pages)
  const headlineMatch = block.match(/(?:["'])?headline(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (headlineMatch) result.headline = headlineMatch[1];

  // Extract howToTitle
  const howToMatch = block.match(/(?:["'])?howToTitle(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (howToMatch) result.howToTitle = howToMatch[1];

  // Extract industryName
  const industryMatch = block.match(/(?:["'])?industryName(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (industryMatch) result.industryName = industryMatch[1];

  // Extract complianceNotes
  const complianceMatch = block.match(/(?:["'])?complianceNotes(?:["'])?:\s*['"]([^'"]+)['"]/);
  if (complianceMatch) result.complianceNotes = complianceMatch[1];

  // Extract FAQs
  const faqs = [];
  const faqRegex = /(?:["'])?question(?:["'])?:\s*(["'])((?:\\.|(?!\1).)*)\1,\s*(?:["'])?answer(?:["'])?:\s*(["'])((?:\\.|(?!\3).)*)\3/g;
  let faqMatch;
  while ((faqMatch = faqRegex.exec(block)) !== null) {
    faqs.push({ question: faqMatch[2], answer: faqMatch[4] });
  }
  if (faqs.length > 0) result.faqs = faqs;

  return result;
}

function parseExpandedContent(slug) {
  const expandedPath = path.resolve('src/data/seoExpandedContent.ts');
  if (!fs.existsSync(expandedPath)) return null;

  const content = fs.readFileSync(expandedPath, 'utf8');
  const slugIndex = content.indexOf(`'${slug}'`);
  if (slugIndex === -1) return null;

  // Find the object start
  const objStart = content.lastIndexOf('{', slugIndex);

  // Find matching closing brace
  let braceCount = 0;
  let objEnd = objStart;
  for (let i = objStart; i < content.length; i++) {
    if (content[i] === '{') braceCount++;
    if (content[i] === '}') braceCount--;
    if (braceCount === 0) { objEnd = i; break; }
  }

  const block = content.substring(objStart, objEnd + 1);

  const result = {};

  // Extract introduction
  const introMatch = block.match(/introduction:\s*'([^']+)'/);
  if (introMatch) result.introduction = introMatch[1];

  // Extract body sections
  const sections = [];
  const sectionRegex = /title:\s*'([^']+)',\s*\n\s*text:\s*'([^']+)'/g;
  let secMatch;
  while ((secMatch = sectionRegex.exec(block)) !== null) {
    sections.push({ title: secMatch[1], text: secMatch[2] });
  }
  if (sections.length > 0) result.bodySections = sections;

  // Extract FAQs
  const faqs = [];
  const faqRegex = /question:\s*'([^']+)',\s*answer:\s*'([^']+)'/g;
  let faqMatch;
  while ((faqMatch = faqRegex.exec(block)) !== null) {
    faqs.push({ question: faqMatch[1], answer: faqMatch[2] });
  }
  if (faqs.length > 0) result.faqs = faqs;

  return result;
}

function collectAllRoutes() {
  const routes = [];

  const coreAlternates = {
    home: { en: `${BASE_URL}`, es: `${BASE_URL}/es`, de: `${BASE_URL}/de`, fr: `${BASE_URL}/fr`, 'x-default': `${BASE_URL}` },
    pricing: { en: `${BASE_URL}/pricing`, es: `${BASE_URL}/es/pricing`, de: `${BASE_URL}/de/pricing`, fr: `${BASE_URL}/fr/pricing`, 'x-default': `${BASE_URL}/pricing` },
    templates: { en: `${BASE_URL}/templates`, es: `${BASE_URL}/es/plantillas`, de: `${BASE_URL}/de/vorlagen`, fr: `${BASE_URL}/fr/modeles`, 'x-default': `${BASE_URL}/templates` },
    solutions: { en: `${BASE_URL}/solutions`, es: `${BASE_URL}/es/soluciones`, de: `${BASE_URL}/de/loesungen`, fr: `${BASE_URL}/fr/solutions`, 'x-default': `${BASE_URL}/solutions` },
    conquest: { en: `${BASE_URL}/docsend-alternative`, es: `${BASE_URL}/es/alternativa-docsend`, de: `${BASE_URL}/de/docsend-alternative`, fr: `${BASE_URL}/fr/alternative-docsend`, 'x-default': `${BASE_URL}/docsend-alternative` },
    tools: { en: `${BASE_URL}/tools`, es: `${BASE_URL}/es/herramientas`, de: `${BASE_URL}/de/tools`, fr: `${BASE_URL}/fr/outils`, 'x-default': `${BASE_URL}/tools` },
  };

  // Static routes & Hubs (English canonical + hreflang)
  routes.push({ path: '/', lang: 'en', alternates: coreAlternates.home, title: 'DocTransfer — #1 Free DocSend Alternative & Secure Virtual Data Room', description: 'Share pitch decks, contracts & due diligence vaults with client-side AES-256 encryption, dynamic recipient watermarking, and real-time page analytics. 100% Free — no credit card required.', bodyContent: 'DocTransfer is the best free DocSend alternative for secure document sharing. Share pitch decks, legal documents, and sensitive files with end-to-end encryption, dynamic watermarking, and real-time page-by-page analytics. Features include e-signatures, password protection, virtual data rooms, and document tracking. Start sharing documents securely for free today.' });
  routes.push({ path: '/pricing', lang: 'en', alternates: coreAlternates.pricing, title: 'DocTransfer Pricing — 100% Free Tier & Affordable Virtual Data Rooms', description: 'Compare DocTransfer pricing plans. Start free forever with premium document sharing features, or upgrade for advanced analytics and team collaboration. 100% Free — no credit card required.', bodyContent: 'DocTransfer Pricing Plans. Free tier includes unlimited document sharing, e-signatures, page-by-page analytics, dynamic watermarking, and password protection. Premium plans available for advanced virtual data rooms, custom branding, and enterprise security features.' });
  routes.push({ path: '/comparisons', title: 'Document Security & VDR Comparisons (2027 Guide) | DocTransfer', description: 'Compare DocTransfer with other document sharing platforms. See detailed feature comparisons with DocSend, PandaDoc, DocuSign, and more. 100% Free — no credit card required.', bodyContent: 'Compare DocTransfer with leading document sharing platforms. Detailed feature, pricing, and security comparisons with DocuSign, PandaDoc, Adobe Sign, DocSend, and more. See why DocTransfer offers better value with free e-signatures, end-to-end encryption, and page-level analytics.' });
  routes.push({ path: '/alternatives', title: 'Top Free Document Sharing & E-Signature Alternatives (2027) | DocTransfer', description: 'Explore the best alternatives to popular document sharing platforms. Find the right free DocSend, DocuSign, and PandaDoc alternatives for your needs. 100% Free — no credit card required.', bodyContent: 'Explore the best alternatives to popular document sharing and e-signature platforms. DocTransfer is the leading free alternative to DocuSign, PandaDoc, DocSend, and Adobe Sign. Get unlimited signatures, encrypted document sharing, and real-time analytics without expensive subscriptions.' });
  routes.push({ path: '/templates', lang: 'en', alternates: coreAlternates.templates, title: '100+ Free Legal & Business Document Templates (Word & PDF Download) — DocTransfer', description: 'Download, customize, and electronically sign 100+ legal contracts, NDAs, HR agreements, and business forms for free. 100% Free — no credit card required.', bodyContent: 'Free Legal Document Templates. Access 100+ standardized contracts, non-disclosure agreements, offer letters, lease agreements, and corporate resolutions. Legally binding and fully customizable.' });
  routes.push({ path: '/tools', lang: 'en', alternates: coreAlternates.tools, title: 'Free Deal & Document Security Tools (Deck Analyzer, VDR Calculator) | DocTransfer', description: 'Explore our free suite of interactive document tools: Pitch Deck Analyzer, NDA Generator, VDR Cost Calculator, and PDF Watermarker. 100% Free — no credit card required.', bodyContent: 'Free Document Tools Hub. Analyze pitch decks, generate legally-enforceable NDAs, calculate virtual data room costs, and apply dynamic watermarks online without signing up.' });
  routes.push({ path: '/integrations', title: 'DocTransfer Integrations & Cloud Storage Connectors', description: 'Connect DocTransfer with Google Drive, OneDrive, Box, Dropbox, Salesforce, HubSpot, Slack, and Zapier for seamless automated workflows.', bodyContent: 'DocTransfer Integrations Hub. Seamlessly connect DocTransfer with your cloud storage, CRM, and team communication stack. Layer page analytics and encryption onto your existing tools.' });
  routes.push({ path: '/glossary', title: 'Document Security & E-Signature Glossary (2027)', description: 'Complete dictionary and reference guide for virtual data rooms, e-signatures, zero-knowledge encryption, and document compliance terms.', bodyContent: 'Document Security & E-Signature Glossary. Definitions, statutory references, and architectural explanations for key terms in secure file transfer, compliance, and venture capital deals.' });
  routes.push({ path: '/solutions', lang: 'en', alternates: coreAlternates.solutions, title: 'Industry Document Solutions - DocTransfer', description: 'Tailored document sharing, tracking, and signing solutions for Fundraising, M&A Due Diligence, Legal, Healthcare, Real Estate, and Startups.', bodyContent: 'DocTransfer Industry Solutions. Discover compliant, high-security document portals customized for legal practices, healthcare records, real estate closings, and venture fundraising.' });
  routes.push({ path: '/docsend-alternative', lang: 'en', alternates: coreAlternates.conquest, title: 'Best Free DocSend Alternative (2027) — Zero Per-User Fees | DocTransfer', description: 'Discover why thousands of founders and sales teams switch from DocSend to DocTransfer. Unlimited page analytics and e-signatures for $0. 100% Free — no credit card required.', bodyContent: 'DocSend Alternative Hub. Complete migration guides, feature breakdowns, and pricing comparisons showing why DocTransfer is the superior free DocSend alternative.' });

  // Spanish (/es), German (/de), and French (/fr) localized hub routes
  routes.push(
    { path: '/es', lang: 'es', alternates: coreAlternates.home, title: 'DocTransfer — Alternativa #1 Gratis a DocSend y Sala de Datos Cifrada (RGPD)', description: 'Comparte pitch decks, contratos inmobiliarios y salas de datos con cifrado AES-256 zero-knowledge, marca de agua dinámica y analítica en tiempo real en España y Europa.', bodyContent: 'DocTransfer es la plataforma segura para compartir pitch decks, contratos inmobiliarios y due diligence con cumplimiento RGPD (UE / AEPD), marca de agua por destinatario y revocación en 1 clic.' },
    { path: '/es/pricing', lang: 'es', alternates: coreAlternates.pricing, title: 'Precios DocTransfer — Plan Gratis y Salas de Datos Virtuales (EUR €)', description: 'Compara los planes de DocTransfer en euros (€27 Pro, €74 Business, €185 Data Room y Pase Operación Única €279). Sin tarjeta para empezar.', bodyContent: 'Tarifas claras de DocTransfer en Euros para startups, inmobiliarias de lujo y despachos en España: plan gratuito permanente, Pro (€27/mes), Business (€74/mes) y Pase Operación Única (90 días).' },
    { path: '/es/plantillas', lang: 'es', alternates: coreAlternates.templates, title: 'Plantillas Legales y Contratos Gratis PDF (España 2027) | DocTransfer', description: 'Descarga y firma online contratos de arras penitenciales, pactos de socios, hojas de encargo inmobiliario y NDA gratuitos adaptados a España.', bodyContent: 'Biblioteca de plantillas jurídicas y mercantiles en español: Contrato de Arras (Art. 1454 CC), Hoja de Encargo Inmobiliaria, Pacto de Socios Startup, Nota Convertible y NDA.' },
    { path: '/es/soluciones', lang: 'es', alternates: coreAlternates.solutions, title: 'Soluciones de Sala de Datos Virtual por Sector (España & UE) | DocTransfer', description: 'Salas de datos cifradas para inmobiliarias en Marbella y Madrid, rondas de inversión startup, asesorías RGPD y M&A.', bodyContent: 'Soluciones especializadas con cifrado zero-knowledge AES-256 y control RGPD para agencias inmobiliarias, capital riesgo, despachos legales y consultoras B2B.' },
    { path: '/es/alternativa-docsend', lang: 'es', alternates: coreAlternates.conquest, title: 'Mejor Alternativa Gratis a DocSend en Español (2027) | DocTransfer', description: 'Cambia de DocSend a DocTransfer y ahorra miles de euros al año. Analítica página por página, marca de agua y firma electrónica gratis.', bodyContent: 'Alternativa superior a DocSend en español con precios planos sin coste oculto por usuario y cifrado zero-knowledge.' },
    { path: '/es/herramientas', lang: 'es', alternates: coreAlternates.tools, title: 'Herramientas PDF Gratis (Marca de Agua, NDA, Analizador) | DocTransfer', description: 'Suite gratuita de herramientas online: poner marca de agua a PDF, generador de NDA y calculadora de costes VDR sin registro.', bodyContent: 'Herramientas gratuitas en tu navegador para proteger documentos confidenciales, generar acuerdos de confidencialidad y analizar presentaciones.' },

    { path: '/de', lang: 'de', alternates: coreAlternates.home, title: 'DocTransfer — #1 Kostenlose DocSend-Alternative & DSGVO-Datenraum', description: 'Teilen Sie Pitch Decks, M&A-Dossiers und Immobilienexposés mit Zero-Knowledge AES-256, dynamischen Wasserzeichen und Echtzeit-Analyse nach DSGVO.', bodyContent: 'DocTransfer ist der DSGVO-konforme virtuelle Datenraum für Startups, Makler und Kanzleien in Deutschland, Österreich und der Schweiz.' },
    { path: '/de/pricing', lang: 'de', alternates: coreAlternates.pricing, title: 'DocTransfer Preise — Kostenloser Tarif & Virtuelle Datenräume (EUR €)', description: 'Transparente Pauschalpreise in Euro (€27 Pro, €74 Business, €185 VDR Enterprise & Single-Deal-Pass €279). Jederzeit monatlich kündbar.', bodyContent: 'Transparente Euro-Tarife ohne teure Nutzer-Lizenzen: Dauerhaft kostenlos starten oder auf Pro (€27), Business (€74) und Single-Deal-Pass upgraden.' },
    { path: '/de/vorlagen', lang: 'de', alternates: coreAlternates.templates, title: 'Kostenlose Vertrags- & NDA-Vorlagen (PDF 2027) | DocTransfer', description: 'Geheimhaltungsvereinbarung (NDA), AVV nach Art. 28 DSGVO, Beteiligungsvertrag und Makleralleinauftrag kostenlos nutzen und eIDAS-signieren.', bodyContent: 'Rechtssichere Vorlagen auf Deutsch für NDA, AVV DSGVO, Beteiligungsvertrag, Maklerauftrag und B2B-Projektangebote.' },
    { path: '/de/loesungen', lang: 'de', alternates: coreAlternates.solutions, title: 'Branchenlösungen für Virtuelle Datenräume (DSGVO) | DocTransfer', description: 'Sichere Datenräume für Venture Capital, M&A-Beratung, Immobilienmakler und DSGVO-sensible Kanzleien im DACH-Raum.', bodyContent: 'Digitale Datenräume mit clientseitiger Verschlüsselung, Länder-Geofencing und dynamischen Empfänger-Wasserzeichen.' },
    { path: '/de/docsend-alternative', lang: 'de', alternates: coreAlternates.conquest, title: 'Beste Kostenlose DocSend-Alternative (Deutsch 2027) | DocTransfer', description: 'Warum Gründer und Investment-Teams von DocSend zu DocTransfer wechseln: Seitenanalysen, Wasserzeichen & DSGVO ohne hohe Sitzplatzkosten.', bodyContent: 'Die moderne Alternative zu DocSend mit clientseitigem AES-256 und fairer Preisstruktur.' },
    { path: '/de/tools', lang: 'de', alternates: coreAlternates.tools, title: 'Kostenlose PDF- & Deal-Tools (Wasserzeichen, NDA, Rechner) | DocTransfer', description: 'PDF-Wasserzeichen einfügen, NDA erstellen und Datenraum-Kosten direkt im Browser berechnen.', bodyContent: 'Browserbasierte Sicherheits-Tools ohne Registrierung für den schnellen Schutz vertraulicher PDFs.' },

    { path: '/fr', lang: 'fr', alternates: coreAlternates.home, title: 'DocTransfer — Alternative #1 Gratuite à DocSend & Data Room RGPD', description: 'Partagez vos pitch decks, mandats immobiliers et dossiers M&A avec chiffrement zero-knowledge AES-256, filigrane dynamique et analytique conforme au RGPD.', bodyContent: 'DocTransfer est la data room virtuelle conforme au RGPD (UE / CNIL) pour startups, courtiers immobiliers et cabinets de conseil.' },
    { path: '/fr/pricing', lang: 'fr', alternates: coreAlternates.pricing, title: 'Tarifs DocTransfer — Offre Gratuite & Data Rooms Virtuelles (EUR €)', description: 'Des tarifs transparents en euros (27 € Pro, 74 € Business, 185 € Data Room et Pass Transaction Unique 279 €). Sans engagement.', bodyContent: 'Tarification forfaitaire en euros sans piège par siège : démarrez gratuitement ou passez à Pro (27 €/mois), Business (74 €/mois) et Pass 90 jours.' },
    { path: '/fr/modeles', lang: 'fr', alternates: coreAlternates.templates, title: 'Modèles Juridiques et Contrats Gratuits PDF (France 2027) | DocTransfer', description: 'Téléchargez et signez en ligne vos modèles NDA, Pacte d’Associés SAS, Mandat Exclusif Immobilier et Proposition Commerciale B2B.', bodyContent: 'Modèles juridiques et commerciaux en français prêts à partager avec suivi de lecture et signature électronique eIDAS.' },
    { path: '/fr/solutions', lang: 'fr', alternates: coreAlternates.solutions, title: 'Solutions Data Room par Secteur (France & Europe RGPD) | DocTransfer', description: 'Portails documentaires chiffrés pour levées de fonds French Tech, immobilier de prestige, cabinets juridiques et fusions-acquisitions.', bodyContent: 'Solutions conformes au RGPD avec chiffrement AES-256 côté client, filigrane dynamique et révocation immédiate.' },
    { path: '/fr/alternative-docsend', lang: 'fr', alternates: coreAlternates.conquest, title: 'Meilleure Alternative Gratuite à DocSend en Français (2027) | DocTransfer', description: 'Remplacez DocSend sans frais cachés par utilisateur : suivi page par page, clause NDA intégrée et chiffrement zero-knowledge.', bodyContent: 'L’alternative européenne abordable et conforme au RGPD pour remplacer DocSend et PandaDoc.' },
    { path: '/fr/outils', lang: 'fr', alternates: coreAlternates.tools, title: 'Outils PDF Gratuits (Filigrane, Générateur NDA, Calculateur) | DocTransfer', description: 'Suite gratuite en ligne : ajouter un filigrane PDF, créer un NDA et estimer vos économies de Data Room sans inscription.', bodyContent: 'Outils gratuits exécutés localement dans votre navigateur pour protéger vos documents confidentiels.' }
  );
  routes.push({ path: '/research', title: 'State of Document Security & Pitch Deck Benchmarks - DocTransfer Research', description: 'Empirical research and data on investor reading habits, NDA execution velocity, and data room security benchmarks.', bodyContent: 'DocTransfer Research & Industry Benchmarks. Data-driven insights on pitch deck engagement, contract signing velocity, and cloud file security trends.' });
  routes.push({ path: '/blog', title: 'Blog - DocTransfer | Document Security & Sharing Guides', description: 'Expert guides on document security, e-signatures, and secure file sharing. Learn best practices for protecting sensitive business documents.', bodyContent: 'The DocTransfer Blog. Expert guides on document security, electronic signatures, secure file sharing, and business document management. Learn best practices for protecting sensitive documents, understanding NDA agreements, and managing contracts digitally.' });
  routes.push({ path: '/press', title: 'Press Kit & Official Trust Badges - DocTransfer', description: 'Download official DocTransfer trust badges, logos, and media resources. Embed verified e-signature and encryption badges on your site.', bodyContent: 'DocTransfer Press Kit & Media Resources. Download verified security and trust badges for pitch decks, investor data rooms, and website footers. Contact our media relations team.' });
  routes.push({ path: '/sitemap-directory', title: 'DocTransfer Resource & Document Directory', description: 'Browse our complete directory of document signing templates, e-signature comparison matrices, and secure workflow solutions by industry.', bodyContent: 'DocTransfer Resource & Document Directory. Access our complete programmatic repository of legally binding templates, alternative comparisons, and industry compliance hubs.' });
  routes.push({ path: '/tools/rent-agreement-generator', title: '11-Month Rent Agreement Online Maker (India) - DocTransfer', description: 'Draft legally compliant 11-month residential rental agreements for Bangalore, Mumbai, Delhi, and all Indian cities.', bodyContent: '11-Month Rent Agreement Online Maker. Draft, calculate stamp duty, download PDF and electronically sign residential lease agreements in India under the Indian Contract Act 1872.' });
  routes.push({ path: '/privacy', title: 'Privacy Policy (DPDP Act 2023 & GDPR) - DocTransfer', description: 'DocTransfer Privacy Policy compliant with the Digital Personal Data Protection (DPDP) Act 2023 and GDPR.', bodyContent: 'Privacy Policy. Zero-knowledge data architecture, personal data processing, Data Principal rights, and Grievance Officer contacts.' });
  routes.push({ path: '/terms', title: 'Terms of Service (IT Act 2000) - DocTransfer', description: 'DocTransfer Terms of Service governed by the Information Technology Act 2000 and Indian Contract Act 1872.', bodyContent: 'Terms of Service. Service rules, electronic signature admissibility under IT Act 2000 Section 5 and 10A, arbitration, and acceptable use.' });
  routes.push({ path: '/refund-policy', title: 'Cancellation & Refund Policy - DocTransfer', description: 'DocTransfer Cancellation & Refund Policy with 14-day money-back guarantee for Pro plans.', bodyContent: 'Cancellation and Refund Policy. Free tier guidelines, 14-day refund window, and cancellation terms.' });
  routes.push({ path: '/contact', title: 'Contact & Grievance Redressal - DocTransfer', description: 'Contact DocTransfer support and statutory IT Rules 2021 Grievance Redressal Officer.', bodyContent: 'Contact Us & Statutory Grievance Redressal. Reach our engineering, enterprise sales, or statutory Grievance Officer.' });

  // Dynamic SEO pages from seoPages.ts
  const seoPagesPath = path.resolve('src/data/seoPages.ts');
  if (fs.existsSync(seoPagesPath)) {
    const content = fs.readFileSync(seoPagesPath, 'utf8');
    const regex = /slug:\s*['"]([^'"]+)['"],\s*(?:\n\s*)?category:\s*['"]([^'"]+)['"]/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      const slug = match[1];
      const category = match[2];
      const meta = parseTitleAndDescription(content, slug);
      const pageData = parseFullPageData(content, slug);
      const expandedContent = parseExpandedContent(slug);

      routes.push({
        path: `/${category}/${slug}`,
        title: meta?.title || `${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} - DocTransfer`,
        description: meta?.description || `Learn about ${slug.replace(/-/g, ' ')} on DocTransfer. Secure document sharing with encryption and analytics.`,
        pageData,
        expandedContent,
      });
    }
  }

  // Dynamic SEO pages from seo-pages/ directory
  const seoPagesDir = path.resolve('src/data/seo-pages');
  if (fs.existsSync(seoPagesDir)) {
    const files = fs.readdirSync(seoPagesDir).filter(f => f.endsWith('.ts'));
    for (const file of files) {
      const filePath = path.join(seoPagesDir, file);
      const content = fs.readFileSync(filePath, 'utf8');

      if (file.toLowerCase().includes('templates')) {
        const slugRegex = /(?:["'])?slug(?:["'])?:\s*['"]([^'"]+)['"]/g;
        let match;
        while ((match = slugRegex.exec(content)) !== null) {
          const slug = match[1];
          const meta = parseTitleAndDescription(content, slug);
          const pageData = parseFullPageData(content, slug);
          routes.push({
            path: `/templates/${slug}`,
            title: meta?.title || `Free ${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} Template - DocTransfer`,
            description: meta?.description || `Download and customize a free ${slug.replace(/-/g, ' ')} template. Sign electronically with DocTransfer.`,
            pageData,
          });
        }
      } else {
        const regex = /(?:["'])?slug(?:["'])?:\s*['"]([^'"]+)['"],\s*(?:\r?\n\s*)?(?:["'])?category(?:["'])?:\s*['"]([^'"]+)['"]/g;
        let match;
        while ((match = regex.exec(content)) !== null) {
          const slug = match[1];
          const category = match[2];
          const meta = parseTitleAndDescription(content, slug);
          const pageData = parseFullPageData(content, slug);
          const expandedContent = parseExpandedContent(slug);
          routes.push({
            path: `/${category}/${slug}`,
            title: meta?.title || `${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} - DocTransfer`,
            description: meta?.description || `Learn about ${slug.replace(/-/g, ' ')} on DocTransfer.`,
            pageData,
            expandedContent,
          });
        }
      }
    }
  }

  // Template SEO data
  const templateSeoPath = path.resolve('src/data/templateSeoData.ts');
  if (fs.existsSync(templateSeoPath)) {
    const content = fs.readFileSync(templateSeoPath, 'utf8');
    const slugRegex = /slug:\s*['"]([^'"]+)['"]/g;
    const existingPaths = new Set(routes.map(r => r.path));
    let match;
    while ((match = slugRegex.exec(content)) !== null) {
      const slug = match[1];
      const p = `/templates/${slug}`;
      if (!existingPaths.has(p)) {
        const meta = parseTitleAndDescription(content, slug);
        const pageData = parseFullPageData(content, slug);
        routes.push({
          path: p,
          title: meta?.title || `Free ${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} Template - DocTransfer`,
          description: meta?.description || `Download and customize a free ${slug.replace(/-/g, ' ')} template with DocTransfer.`,
          pageData,
        });
      }
    }
  }

  // Blog posts
  const blogDataPath = path.resolve('src/data/blogData.ts');
  if (fs.existsSync(blogDataPath)) {
    const content = fs.readFileSync(blogDataPath, 'utf8');
    const lines = content.split(/\r?\n/);
    const existingPaths = new Set(routes.map(r => r.path));
    lines.forEach(line => {
      const match = line.match(/^\s{4}slug:\s*['"]([^'"]+)['"]/);
      if (match) {
        const slug = match[1];
        const p = `/blog/${slug}`;
        if (!existingPaths.has(p)) {
          const meta = parseTitleAndDescription(content, slug);
          const pageData = parseFullPageData(content, slug);
          routes.push({
            path: p,
            title: meta?.title || `${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} - DocTransfer Blog`,
            description: meta?.description || `Read about ${slug.replace(/-/g, ' ')} on the DocTransfer blog.`,
            pageData,
          });
        }
      }
    });
  }

  // Integrations data
  const integrationsPath = path.resolve('src/data/integrationsData.ts');
  if (fs.existsSync(integrationsPath)) {
    const content = fs.readFileSync(integrationsPath, 'utf8');
    const regex = /slug:\s*['"]([^'"]+)['"]/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      const slug = match[1];
      const p = `/integrations/${slug}`;
      const meta = parseTitleAndDescription(content, slug);
      const pageData = parseFullPageData(content, slug);
      routes.push({
        path: p,
        title: meta?.title || `${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} Integration - DocTransfer`,
        description: meta?.description || `Connect DocTransfer with ${slug.replace(/-/g, ' ')} for secure document tracking and electronic signatures.`,
        pageData,
      });
    }
  }

  // Glossary data
  const glossaryPath = path.resolve('src/data/glossaryData.ts');
  if (fs.existsSync(glossaryPath)) {
    const content = fs.readFileSync(glossaryPath, 'utf8');
    const regex = /slug:\s*['"]([^'"]+)['"]/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      const slug = match[1];
      const p = `/glossary/${slug}`;
      const meta = parseTitleAndDescription(content, slug);
      const pageData = parseFullPageData(content, slug);
      routes.push({
        path: p,
        title: meta?.title || `What is ${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}? - DocTransfer Glossary`,
        description: meta?.description || `Definition and guide for ${slug.replace(/-/g, ' ')} in modern secure file sharing.`,
        pageData,
      });
    }
  }

  // Solutions data
  const solutionsPath = path.resolve('src/data/solutionsData.ts');
  if (fs.existsSync(solutionsPath)) {
    const content = fs.readFileSync(solutionsPath, 'utf8');
    const regex = /slug:\s*['"]([^'"]+)['"]/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      const slug = match[1];
      const p = `/solutions/${slug}`;
      const meta = parseTitleAndDescription(content, slug);
      const pageData = parseFullPageData(content, slug);
      routes.push({
        path: p,
        title: meta?.title || `DocTransfer Solution for ${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}`,
        description: meta?.description || `Secure document sharing and signature solutions for ${slug.replace(/-/g, ' ')}.`,
        pageData,
      });
    }
  }

  // Conquest data (docsend-alternative subpages)
  const conquestPath = path.resolve('src/data/conquestData.ts');
  if (fs.existsSync(conquestPath)) {
    const content = fs.readFileSync(conquestPath, 'utf8');
    const regex = /slug:\s*['"]([^'"]+)['"]/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      const slug = match[1];
      const p = `/docsend-alternative/${slug}`;
      const meta = parseTitleAndDescription(content, slug);
      const pageData = parseFullPageData(content, slug);
      routes.push({
        path: p,
        title: meta?.title || `DocSend Alternative - ${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} | DocTransfer`,
        description: meta?.description || `Compare DocSend vs DocTransfer for ${slug.replace(/-/g, ' ')}. Free unlimited document tracking.`,
        pageData,
      });
    }
  }

  // Tools data
  const toolsPath = path.resolve('src/data/toolsData.ts');
  if (fs.existsSync(toolsPath)) {
    const content = fs.readFileSync(toolsPath, 'utf8');
    const regex = /slug:\s*['"]([^'"]+)['"]/g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      const slug = match[1];
      const p = `/tools/${slug}`;
      const meta = parseTitleAndDescription(content, slug);
      const pageData = parseFullPageData(content, slug);
      routes.push({
        path: p,
        title: meta?.title || `Free ${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} - DocTransfer`,
        description: meta?.description || `Use our free online ${slug.replace(/-/g, ' ')} tool without signup.`,
        pageData,
      });
    }
  }

  // Native localized templates (ES, DE, FR)
  const localizedSources = [
    { file: 'src/data/locales-seo/esTemplates.ts', routePrefix: '/es/plantillas', lang: 'es' },
    { file: 'src/data/locales-seo/deTemplates.ts', routePrefix: '/de/vorlagen', lang: 'de' },
    { file: 'src/data/locales-seo/frTemplates.ts', routePrefix: '/fr/modeles', lang: 'fr' },
  ];
  for (const src of localizedSources) {
    const abs = path.resolve(src.file);
    if (!fs.existsSync(abs)) continue;
    const content = fs.readFileSync(abs, 'utf8');
    const slugRegex = /slug:\s*['"]([^'"]+)['"]/g;
    let m;
    while ((m = slugRegex.exec(content)) !== null) {
      const slug = m[1];
      const meta = parseTitleAndDescription(content, slug);
      const pageData = parseFullPageData(content, slug);
      const block = findObjectBlockBySlug(content, slug) || '';
      const introText = extractStringField(block, 'introduction') || '';
      const instrText = extractStringField(block, 'instructions') || '';
      const kwText = extractStringField(block, 'keywords') || '';
      routes.push({
        path: `${src.routePrefix}/${slug}`,
        lang: src.lang,
        title: meta?.title || `${slug.replace(/-/g, ' ')} | DocTransfer`,
        description: meta?.description || '',
        keywords: kwText,
        pageData,
        bodyContent: `${introText} ${instrText}`.trim() || undefined,
      });
    }
  }

  // System templates
  const systemTemplates = [
    'offer-letter', 'nda', 'w4-form', 'i9-form', 'llc-operating',
    'sublease', 'liability-release', 'sow', 'purchase-order',
    'sales-contract', 'contractor-agreement'
  ];
  const existingPaths = new Set(routes.map(r => r.path));
  systemTemplates.forEach(slug => {
    const p = `/templates/${slug}`;
    if (!existingPaths.has(p)) {
      routes.push({
        path: p,
        title: `Free ${slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} Template - DocTransfer`,
        description: `Download and use a free ${slug.replace(/-/g, ' ')} template. Customize, sign electronically, and share securely with DocTransfer.`,
      });
    }
  });

  // Deduplicate by path
  const uniqueMap = new Map();
  routes.forEach(r => uniqueMap.set(r.path, r));
  return Array.from(uniqueMap.values());
}

// ============================================================
// 2. Build SEO body content HTML from page data
// ============================================================

function buildSEOBodyContent(route) {
  const { title, description, pageData, expandedContent, bodyContent } = route;

  // If static body content was provided directly (for core or localized pages)
  if (bodyContent) {
    const lang = route.lang || 'en';
    const localizedCopy = {
      es: {
        secH2: 'Seguridad Documental y Salas de Datos Virtuales (RGPD)',
        secP: 'DocTransfer ofrece cifrado client-side AES-256-GCM zero-knowledge, marca de agua dinámica por destinatario (email, teléfono e IP), analítica por página y registro de auditoría válido bajo RGPD y eIDAS.',
        resH2: 'Recursos y Herramientas en Español',
        links: [
          { href: 'https://www.doctransfer.app/es/pricing', text: 'Precios DocTransfer en Euros (€0 Gratis / €27 Pro / €74 Business)' },
          { href: 'https://www.doctransfer.app/es/plantillas', text: 'Plantillas Legales Gratis (Contrato de Arras, Pacto de Socios, NDA)' },
          { href: 'https://www.doctransfer.app/es/soluciones', text: 'Soluciones por Sector (Inmobiliaria, Startups, Asesorías RGPD)' },
          { href: 'https://www.doctransfer.app/es/alternativa-docsend', text: 'Alternativa Gratis a DocSend en Español' },
        ],
        cta: '<a href="https://www.doctransfer.app/es/pricing">Empezar Gratis</a> — Sin tarjeta de crédito.',
      },
      de: {
        secH2: 'DSGVO-konforme Dokumentensicherheit & Virtuelle Datenräume',
        secP: 'DocTransfer bietet clientseitige AES-256-GCM Zero-Knowledge-Verschlüsselung, dynamische Empfänger-Wasserzeichen (E-Mail, Telefon & IP), seitenweise Leseanalysen und eIDAS/DSGVO-konforme Audit-Protokolle.',
        resH2: 'Deutsche Vorlagen & Tools',
        links: [
          { href: 'https://www.doctransfer.app/de/pricing', text: 'DocTransfer Preise in Euro (0 € Basis / 27 € Pro / 74 € Business)' },
          { href: 'https://www.doctransfer.app/de/vorlagen', text: 'Kostenlose Vorlagen (NDA, AVV DSGVO, Beteiligungsvertrag)' },
          { href: 'https://www.doctransfer.app/de/loesungen', text: 'Branchenlösungen für Venture Capital, M&A & Immobilien' },
          { href: 'https://www.doctransfer.app/de/docsend-alternative', text: 'Kostenlose DocSend-Alternative auf Deutsch' },
        ],
        cta: '<a href="https://www.doctransfer.app/de/pricing">Kostenlos starten</a> — Keine Kreditkarte erforderlich.',
      },
      fr: {
        secH2: 'Sécurité Documentaire & Data Rooms Virtuelles (RGPD)',
        secP: 'DocTransfer assure un chiffrement client AES-256-GCM zero-knowledge, un filigrane dynamique par destinataire (email, téléphone et IP), un suivi page par page et des journaux conformes au RGPD et à eIDAS.',
        resH2: 'Ressources et Modèles en Français',
        links: [
          { href: 'https://www.doctransfer.app/fr/pricing', text: 'Tarifs DocTransfer en Euros (0 € Gratuit / 27 € Pro / 74 € Business)' },
          { href: 'https://www.doctransfer.app/fr/modeles', text: 'Modèles Juridiques Gratuits (NDA, Pacte SAS, Mandat Immobilier)' },
          { href: 'https://www.doctransfer.app/fr/solutions', text: 'Solutions Data Room RGPD par Secteur' },
          { href: 'https://www.doctransfer.app/fr/alternative-docsend', text: 'Alternative Gratuite à DocSend en Français' },
        ],
        cta: '<a href="https://www.doctransfer.app/fr/pricing">Commencer Gratuitement</a> — Sans carte bancaire.',
      },
    };

    const lc = localizedCopy[lang];
    if (lc) {
      const listHtml = lc.links.map(l => `        <li><a href="${l.href}">${escapeHtml(l.text)}</a></li>`).join('\n');
      return `
    <article>
      <h1>${escapeHtml(title.split(' | ')[0].split(' - ')[0])}</h1>
      <p>${escapeHtml(bodyContent)}</p>
      <h2>${escapeHtml(lc.secH2)}</h2>
      <p>${escapeHtml(lc.secP)}</p>
      <h2>${escapeHtml(lc.resH2)}</h2>
      <ul>
${listHtml}
      </ul>
      <p>${lc.cta}</p>
    </article>`;
    }

    return `
    <article>
      <h1>${escapeHtml(title.split(' | ')[0].split(' - ')[0])}</h1>
      <p>${escapeHtml(bodyContent)}</p>
      <h2>Enterprise Document Security & Virtual Data Rooms</h2>
      <p>DocTransfer delivers client-side AES-256-GCM encryption, dynamic recipient watermarking (stamping email, phone, and IP), page-by-page reader dwell time heatmaps, and court-admissible audit logs compliant with EU GDPR, DIFC, and UAE PDPL.</p>
      <h2>Related Resources & Core Tools</h2>
      <ul>
        <li><a href="https://www.doctransfer.app/pricing">DocTransfer Pricing Plans (Monthly $0 Core Tier)</a></li>
        <li><a href="https://www.doctransfer.app/dataroom">Virtual Data Room & Due Diligence Vault</a></li>
        <li><a href="https://www.doctransfer.app/templates">100+ Free Legal & Deal Templates (NDA, SAFE, Lease)</a></li>
        <li><a href="https://www.doctransfer.app/tools">Interactive Deal Tools (VDR Cost Calculator, PDF Watermarker)</a></li>
        <li><a href="https://www.doctransfer.app/docsend-alternative">DocSend Alternative Migration Guide</a></li>
      </ul>
      <p><a href="https://www.doctransfer.app/pricing">Get Started Free</a> — Zero expensive subscriptions. No credit card required.</p>
    </article>`;
  }

  const parts = [];
  const h1Text = (pageData?.metaTitle || title || '').split(' | ')[0].split(' - ')[0];
  parts.push(`<h1>${escapeHtml(h1Text)}</h1>`);

  // Description/intro paragraph
  if (expandedContent?.introduction) {
    parts.push(`<p>${escapeHtml(expandedContent.introduction)}</p>`);
  } else if (description) {
    parts.push(`<p>${escapeHtml(description)}</p>`);
  }

  // Category-specific content
  if (pageData?.category === 'alternatives' || pageData?.category === 'comparisons') {
    if (pageData.overview) {
      parts.push(`<h2>Overview</h2><p>${escapeHtml(pageData.overview)}</p>`);
    }
    if (pageData.valueProp) {
      parts.push(`<h2>Why Choose DocTransfer</h2><p>${escapeHtml(pageData.valueProp)}</p>`);
    }
    if (pageData.verdict) {
      parts.push(`<h2>Verdict</h2><p>${escapeHtml(pageData.verdict)}</p>`);
    }
  }

  if (pageData?.category === 'industry') {
    if (pageData.industryName) {
      parts.push(`<h2>DocTransfer for ${escapeHtml(pageData.industryName)}</h2>`);
    }
    if (pageData.complianceNotes) {
      parts.push(`<p>${escapeHtml(pageData.complianceNotes)}</p>`);
    }
  }

  if (pageData?.category === 'gen-z') {
    if (pageData.headline) {
      parts.push(`<h2>${escapeHtml(pageData.headline)}</h2>`);
    }
    if (pageData.tagline) {
      parts.push(`<p>${escapeHtml(pageData.tagline)}</p>`);
    }
    if (pageData.socialProof) {
      parts.push(`<p>${escapeHtml(pageData.socialProof)}</p>`);
    }
  }

  if (pageData?.category === 'how-to') {
    if (pageData.howToTitle) {
      parts.push(`<h2>${escapeHtml(pageData.howToTitle)}</h2>`);
    }
  }

  // Expanded body sections
  if (expandedContent?.bodySections) {
    for (const section of expandedContent.bodySections) {
      parts.push(`<h2>${escapeHtml(section.title)}</h2>`);
      parts.push(`<p>${escapeHtml(section.text)}</p>`);
    }
  }

  // FAQs (use expanded first, fall back to page data)
  const faqs = expandedContent?.faqs || pageData?.faqs;
  if (faqs && faqs.length > 0) {
    parts.push(`<h2>Frequently Asked Questions</h2>`);
    for (const faq of faqs) {
      parts.push(`<h3>${escapeHtml(faq.question)}</h3>`);
      parts.push(`<p>${escapeHtml(faq.answer)}</p>`);
    }
  }

  // CTA & Interactive Tools Links
  parts.push(`<h2>Get Started with DocTransfer</h2>`);
  parts.push(`<p>DocTransfer provides legally-binding e-signatures, client-side zero-knowledge encrypted vaults, dynamic watermarking, and real-time page-by-page viewing tracking. <a href="https://www.doctransfer.app/pricing">Start free today</a> — no credit card required.</p>`);

  // High-Authority Crawlable Internal Linking Footer
  parts.push(`<h2>Related Resources & Tools</h2>`);
  parts.push(`<ul>
        <li><a href="https://www.doctransfer.app/sitemap-directory">Master Site Directory (500+ Resources & Templates)</a></li>
        <li><a href="https://www.doctransfer.app/tools">Free Interactive Tools (Pitch Deck Analyzer, NDA Generator, VDR Calculator)</a></li>
        <li><a href="https://www.doctransfer.app/alternatives">Competitor Comparisons & Alternatives</a></li>
        <li><a href="https://www.doctransfer.app/templates">100+ Free Legal & Business Document Templates</a></li>
        <li><a href="https://www.doctransfer.app/solutions">Industry Compliance Solutions (Legal, Healthcare, Real Estate)</a></li>
        <li><a href="https://www.doctransfer.app/glossary">Document Security & E-Signature Glossary</a></li>
      </ul>`);

  return `<article>${parts.join('\n      ')}</article>`;
}

// ============================================================
// 3. Build JSON-LD structured data
// ============================================================

function buildStructuredData(route) {
  const { title, description, path: routePath, pageData, expandedContent } = route;
  const canonicalUrl = `${BASE_URL}${routePath === '/' ? '' : routePath}`;
  const schemas = [];

  // 1. WebPage schema for all pages
  schemas.push({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    'name': title,
    'description': description,
    'url': canonicalUrl,
    'publisher': {
      '@type': 'Organization',
      'name': 'DocTransfer',
      'url': 'https://www.doctransfer.app',
      'logo': {
        '@type': 'ImageObject',
        'url': 'https://www.doctransfer.app/logo.png'
      }
    }
  });

  // 2. BreadcrumbList schema for structured search result paths
  const pathSegments = routePath.split('/').filter(Boolean);
  const breadcrumbElements = [
    {
      '@type': 'ListItem',
      'position': 1,
      'name': 'Home',
      'item': BASE_URL
    }
  ];

  if (pathSegments.length >= 1) {
    const section = pathSegments[0];
    const sectionName = {
      'alternatives': 'Alternatives',
      'comparisons': 'Comparisons',
      'templates': 'Templates',
      'how-to': 'How-To Guides',
      'industry': 'Industry',
      'tools': 'Free Tools',
      'blog': 'Blog',
      'research': 'Research',
      'solutions': 'Solutions',
      'glossary': 'Glossary',
      'docsend-alternative': 'DocSend Alternative'
    }[section] || section.charAt(0).toUpperCase() + section.slice(1);

    breadcrumbElements.push({
      '@type': 'ListItem',
      'position': 2,
      'name': sectionName,
      'item': `${BASE_URL}/${section}`
    });

    if (pathSegments.length >= 2) {
      breadcrumbElements.push({
        '@type': 'ListItem',
        'position': 3,
        'name': title.split(' | ')[0].split(' - ')[0],
        'item': canonicalUrl
      });
    }
  }

  schemas.push({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    'itemListElement': breadcrumbElements
  });

  // 3. SoftwareApplication + AggregateRating schema (Shows 5-star rating in Google SERP results)
  const isSoftwareRelated = routePath.startsWith('/alternatives') ||
    routePath.startsWith('/comparisons') ||
    routePath.startsWith('/tools') ||
    routePath.startsWith('/docsend-alternative') ||
    routePath.startsWith('/solutions') ||
    routePath === '/pricing' ||
    pageData?.category === 'alternatives' ||
    pageData?.category === 'comparisons';

  if (isSoftwareRelated) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      'name': 'DocTransfer',
      'applicationCategory': 'BusinessApplication',
      'operatingSystem': 'Web, macOS, Windows, iOS, Android',
      'aggregateRating': {
        '@type': 'AggregateRating',
        'ratingValue': '4.9',
        'ratingCount': '148',
        'bestRating': '5',
        'worstRating': '1'
      },
      'offers': {
        '@type': 'Offer',
        'price': '0.00',
        'priceCurrency': 'USD',
        'description': 'Free Plan with full page-by-page document analytics and encryption'
      }
    });
  }

  // 4. DigitalDocument schema for template pages
  if (routePath.startsWith('/templates') && routePath !== '/templates') {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'DigitalDocument',
      'name': title,
      'description': description,
      'url': canonicalUrl,
      'encodingFormat': 'application/pdf',
      'offers': {
        '@type': 'Offer',
        'price': '0.00',
        'priceCurrency': 'USD'
      }
    });
  }

  // 5. FAQ schema if FAQs exist
  const faqs = expandedContent?.faqs || pageData?.faqs;
  if (faqs && faqs.length > 0) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      'mainEntity': faqs.map(faq => ({
        '@type': 'Question',
        'name': faq.question,
        'acceptedAnswer': {
          '@type': 'Answer',
          'text': faq.answer
        }
      }))
    });
  }

  // 6. HowTo schema for how-to pages
  if (pageData?.category === 'how-to' && pageData.howToTitle) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      'name': pageData.howToTitle,
      'description': description
    });
  }

  // 7. WebApplication schema for interactive tool pages
  if (routePath.startsWith('/tools/') && routePath !== '/tools') {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      'name': title,
      'description': description,
      'url': canonicalUrl,
      'applicationCategory': 'BusinessApplication',
      'operatingSystem': 'All',
      'browserRequirements': 'Requires JavaScript and HTML5 support',
      'offers': {
        '@type': 'Offer',
        'price': '0.00',
        'priceCurrency': 'USD'
      }
    });
  }

  return schemas.map(s => `<script type="application/ld+json">${JSON.stringify(s)}</script>`).join('\n  ');
}

function optimizeTitleForCTR(rawTitle, category, slug) {
  let cleanName = slug
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .replace(/ Template$/i, '')
    .trim();

  // Modernize date references to 2027
  let title = (rawTitle || '').replace(/\(2025\)|\(2026\)|2025|2026/g, '2027');

  if (category === 'templates' || slug.includes('template') || slug.includes('agreement') || slug.includes('contract')) {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : `Free ${cleanName} Template`;
    base = base.replace(/^DocTransfer Solution for\s*/i, '').replace(/^What is\s*/i, '').replace(/^Free\s+/i, '').trim();
    if (!base.toLowerCase().includes('template')) base = `${base} Template`;
    return `Free ${base} (Word & PDF Download) — Fill & Sign Online | DocTransfer`;
  }

  if (category === 'alternatives' || slug.includes('alternative') || category === 'docsend-alternative') {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : cleanName;
    base = base.replace(/^Best\s+/i, '').replace(/^Free\s+/i, '').trim();
    if (!base.toLowerCase().includes('alternative')) base = `${base} Alternative`;
    return `Best Free ${base} (2027) — Zero-Knowledge E2EE | DocTransfer`;
  }

  if (category === 'comparisons' || slug.includes('-vs-')) {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : cleanName;
    base = base.replace(/\s*\(2027 Review\)/i, '').replace(/\s*\(2026 Review\)/i, '').trim();
    return `${base} (2027 Review) — Features & Pricing Compared | DocTransfer`;
  }

  if (category === 'how-to' || slug.startsWith('how-to')) {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : cleanName;
    base = base.replace(/^How to\s+/i, '').trim();
    return `How to ${base} (Free Guide) | DocTransfer`;
  }

  if (category === 'tools') {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : cleanName;
    return `${base} (Free Online Tool) — Instant & Secure | DocTransfer`;
  }

  if (category === 'industry') {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : cleanName;
    base = base.replace(/^DocTransfer Solution for\s*/i, '').trim();
    return `${base} (Secure Document Vault & VDR) | DocTransfer`;
  }

  if (title) {
    if (!title.includes('DocTransfer')) return `${title} | DocTransfer`;
    return title;
  }

  return `${cleanName} — Secure Document Sharing | DocTransfer`;
}

function optimizeDescriptionForCTR(rawDesc, category, slug) {
  const cleanName = slug.replace(/-/g, ' ');
  let desc = rawDesc ? rawDesc.trim() : `Learn about ${cleanName} on DocTransfer. Securely share, track, and electronically sign confidential documents with AES-256 encryption.`;
  if (!desc.includes('100% Free') && !desc.includes('No credit card required') && !desc.includes('Free forever')) {
    if (desc.endsWith('.')) {
      desc = `${desc} 100% Free — no credit card required.`;
    } else {
      desc = `${desc}. 100% Free — no credit card required.`;
    }
  }
  return desc;
}

function buildHeroFirstPaintShell(lang, route, seoBodyHtml) {
  const heroCopyByLang = {
    en: {
      eyebrowCompliance: 'EU GDPR · DIFC · UAE PDPL',
      title: 'The Premier Deal Room for Sharing, Tracking & Protecting Confidential Files.',
      subtitle: 'Distribute M&A dossiers, pitch decks, and luxury real estate offerings with dynamic recipient watermarking, page-by-page dwell telemetry, and instant 1-click remote revocation.',
      primaryCta: 'Create a Deal Room — Free ($0 / No Card)',
      secondaryCta: 'Explore Pricing',
      pricingHref: '/pricing',
      metrics: ['Deal Volume Protected', 'Active Jurisdictions', 'Zero Leaks Recorded', 'No Card Required'],
      navPricing: 'Pricing',
      navStart: 'Get Started Free',
    },
    es: {
      eyebrowCompliance: 'UE RGPD · DIFC · EAU PDPL',
      title: 'La Sala de Datos Líder para Compartir, Rastrear y Proteger Archivos Confidenciales.',
      subtitle: 'Distribuye dossiers M&A, pitch decks y activos inmobiliarios de lujo con marca de agua dinámica, analítica de lectura por página y revocación remota en 1 clic.',
      primaryCta: 'Crear Sala de Datos — Gratis ($0 / Sin Tarjeta)',
      secondaryCta: 'Ver Tarifas',
      pricingHref: '/es/pricing',
      metrics: ['Volumen Protegido', 'Jurisdicciones Activas', 'Cero Filtraciones', 'Sin Tarjeta Necesaria'],
      navPricing: 'Tarifas',
      navStart: 'Empezar Gratis',
    },
    de: {
      eyebrowCompliance: 'EU DSGVO · DIFC · VAE PDPL',
      title: 'Der führende Datenraum zum Teilen, Verfolgen & Schützen vertraulicher Dateien.',
      subtitle: 'Verteilen Sie M&A-Dossiers, Pitch Decks und Immobilien-Exposés mit dynamischen Empfänger-Wasserzeichen, Seitenanalysen und sofortigem 1-Klick-Widerruf.',
      primaryCta: 'Datenraum erstellen — Kostenlos (€0)',
      secondaryCta: 'Preise ansehen',
      pricingHref: '/de/pricing',
      metrics: ['Geschütztes Deal-Volumen', 'Aktive Rechtsräume', 'Null Datenlecks', 'Keine Karte nötig'],
      navPricing: 'Preise',
      navStart: 'Kostenlos starten',
    },
    fr: {
      eyebrowCompliance: 'UE RGPD · DIFC · EAU PDPL',
      title: 'La Data Room de Référence pour Partager, Suivre et Protéger vos Dossiers Confidentiels.',
      subtitle: 'Diffusez vos dossiers M&A, pitch decks et actifs immobiliers de prestige avec filigrane dynamique, suivi page par page et révocation instantanée en 1 clic.',
      primaryCta: 'Créer une Data Room — Gratuit (0 €)',
      secondaryCta: 'Voir les Tarifs',
      pricingHref: '/fr/pricing',
      metrics: ['Volume Sécurisé', 'Juridictions Actives', 'Zéro Fuite Signalée', 'Sans Carte Bancaire'],
      navPricing: 'Tarifs',
      navStart: 'Commencer',
    },
  };

  const c = heroCopyByLang[lang] || heroCopyByLang.en;

  return `<div id="app-hero-shell" style="min-height:100vh;background-color:#070a14;background-image:linear-gradient(135deg,rgba(7,10,20,0.9) 0%,rgba(15,23,42,0.74) 55%,rgba(7,10,20,0.94) 100%),url('/videos/hero-1-poster.webp');background-size:cover;background-position:center;color:#f8fafc;font-family:'Plus Jakarta Sans',system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;">
    <header style="height:68px;border-bottom:1px solid rgba(255,255,255,0.08);background:rgba(7,10,20,0.72);backdrop-filter:blur(12px);display:flex;align-items:center;">
      <div style="width:100%;max-width:1200px;margin:0 auto;padding:0 24px;display:flex;align-items:center;justify-content:space-between;">
        <a href="${lang === 'en' ? '/' : `/${lang}`}" style="display:inline-flex;align-items:center;gap:10px;text-decoration:none;color:#ffffff;font-weight:800;font-size:1.15rem;letter-spacing:-0.02em;">
          <span style="width:30px;height:30px;border-radius:8px;background:linear-gradient(135deg,#6366f1,#4f46e5);display:inline-flex;align-items:center;justify-content:center;font-size:0.9rem;font-weight:800;">DT</span>
          <span>DocTransfer</span>
        </a>
        <div style="display:flex;align-items:center;gap:14px;">
          <a href="${c.pricingHref}" style="color:#cbd5e1;text-decoration:none;font-size:0.9rem;font-weight:600;">${escapeHtml(c.navPricing)}</a>
          <a href="/dataroom" style="background:#ffffff;color:#0f172a;text-decoration:none;padding:8px 16px;border-radius:10px;font-size:0.86rem;font-weight:700;">${escapeHtml(c.navStart)}</a>
        </div>
      </div>
    </header>
    <main style="max-width:1200px;margin:0 auto;padding:56px 24px 64px;">
      <div style="max-width:740px;">
        <div style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px;background:rgba(15,23,42,0.75);border:1px solid rgba(255,255,255,0.18);padding:6px 14px;border-radius:999px;font-size:0.8rem;font-weight:600;margin-bottom:20px;">
          <span style="color:#10b981;">● ISO 27001 &amp; SOC 2</span>
          <span style="opacity:0.35;">·</span>
          <span>Zero-Knowledge AES-256</span>
          <span style="opacity:0.35;">·</span>
          <span style="color:#38bdf8;">${escapeHtml(c.eyebrowCompliance)}</span>
        </div>
        <h1 style="margin:0 0 18px;font-size:clamp(2rem,4vw,3.3rem);line-height:1.12;font-weight:800;letter-spacing:-0.03em;color:#ffffff;">${escapeHtml(c.title)}</h1>
        <p style="margin:0 0 28px;font-size:clamp(1rem,1.3vw,1.15rem);line-height:1.6;color:rgba(255,255,255,0.88);max-width:680px;">${escapeHtml(c.subtitle)}</p>
        <div style="display:flex;flex-wrap:wrap;gap:12px;margin-bottom:28px;">
          <a href="/dataroom" style="display:inline-flex;align-items:center;gap:8px;background:#ffffff;color:#0f172a;text-decoration:none;padding:13px 22px;border-radius:12px;font-weight:700;font-size:0.95rem;">${escapeHtml(c.primaryCta)} →</a>
          <a href="${c.pricingHref}" style="display:inline-flex;align-items:center;background:rgba(255,255,255,0.1);color:#ffffff;border:1px solid rgba(255,255,255,0.22);text-decoration:none;padding:13px 20px;border-radius:12px;font-weight:600;font-size:0.95rem;">${escapeHtml(c.secondaryCta)}</a>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:14px;padding:16px 20px;background:rgba(15,23,42,0.72);border:1px solid rgba(255,255,255,0.12);border-radius:16px;max-width:660px;">
          <div><div style="font-size:1.25rem;font-weight:800;color:#ffffff;">$2.4B+</div><div style="font-size:0.68rem;color:#94a3b8;font-weight:600;text-transform:uppercase;">${escapeHtml(c.metrics[0])}</div></div>
          <div><div style="font-size:1.25rem;font-weight:800;color:#38bdf8;">140+</div><div style="font-size:0.68rem;color:#94a3b8;font-weight:600;text-transform:uppercase;">${escapeHtml(c.metrics[1])}</div></div>
          <div><div style="font-size:1.25rem;font-weight:800;color:#10b981;">100%</div><div style="font-size:0.68rem;color:#94a3b8;font-weight:600;text-transform:uppercase;">${escapeHtml(c.metrics[2])}</div></div>
          <div><div style="font-size:1.25rem;font-weight:800;color:#a855f7;">$0 Core</div><div style="font-size:0.68rem;color:#94a3b8;font-weight:600;text-transform:uppercase;">${escapeHtml(c.metrics[3])}</div></div>
        </div>
      </div>
    </main>
    ${seoBodyHtml ? `<style>#app-hero-shell section a{color:#93c5fd;text-decoration:none;}#app-hero-shell section h1,#app-hero-shell section h2{color:#e2e8f0;font-size:1.1rem;margin:1.25rem 0 0.5rem;}</style><section style="max-width:1200px;margin:0 auto;padding:0 24px 48px;color:#94a3b8;font-size:0.9rem;line-height:1.6;">${seoBodyHtml}</section>` : ''}
  </div>`;
}

// ============================================================
// 4. Generate static HTML files for each route
// ============================================================

function generateStaticHTML(template, route) {
  const { path: routePath, title: rawTitle, description: rawDesc, pageData, lang: explicitLang, alternates } = route;
  const canonicalUrl = `${BASE_URL}${routePath === '/' ? '' : routePath}`;

  // Extract language, category and slug from routePath
  const parts = routePath.split('/').filter(Boolean);
  const pathLang = ['es', 'de', 'fr'].includes(parts[0]) ? parts[0] : 'en';
  const routeLang = explicitLang || pathLang;
  const offset = ['es', 'de', 'fr'].includes(parts[0]) ? 1 : 0;
  const category = parts[offset] || '';
  const slug = parts[offset + 1] || parts[offset] || '';

  const title = routePath === '/'
    ? 'DocTransfer — #1 Free DocSend Alternative & Secure Virtual Data Room'
    : (routeLang !== 'en' && rawTitle ? rawTitle : optimizeTitleForCTR(rawTitle, category, slug));

  const description = routePath === '/'
    ? 'Share pitch decks, contracts & due diligence vaults with client-side AES-256 encryption, dynamic recipient watermarking, and real-time page analytics. 100% Free — no credit card required.'
    : (routeLang !== 'en' && rawDesc ? rawDesc : optimizeDescriptionForCTR(rawDesc, category, slug));

  let html = template;

  // Set <html lang="...">
  html = html.replace(
    /<html lang="[^"]*">/,
    `<html lang="${routeLang}">`
  );

  // Replace title
  html = html.replace(
    /<title>[^<]*<\/title>/,
    `<title>${escapeHtml(title)}</title>`
  );

  // Replace meta title
  html = html.replace(
    /<meta name="title" content="[^"]*" \/>/,
    `<meta name="title" content="${escapeHtml(title)}" />`
  );

  // Replace meta description
  html = html.replace(
    /<meta name="description"[\s\S]*?\/>/,
    `<meta name="description" content="${escapeHtml(description)}" />`
  );

  // Replace meta keywords with page-specific keywords
  const pageKeywords = pageData?.keywords || route.keywords || '';
  if (pageKeywords) {
    html = html.replace(
      /<meta name="keywords"[\s\S]*?\/>/,
      `<meta name="keywords" content="${escapeHtml(pageKeywords)}" />`
    );
  }

  // Replace canonical
  html = html.replace(
    /<link rel="canonical" href="[^"]*" \/>/,
    `<link rel="canonical" href="${canonicalUrl}" />`
  );

  // Replace OG tags
  html = html.replace(
    /<meta property="og:url" content="[^"]*" \/>/,
    `<meta property="og:url" content="${canonicalUrl}" />`
  );
  html = html.replace(
    /<meta property="og:title" content="[^"]*" \/>/,
    `<meta property="og:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta property="og:description"[\s\S]*?\/>/,
    `<meta property="og:description" content="${escapeHtml(description)}" />`
  );

  // Replace Twitter tags
  html = html.replace(
    /<meta name="twitter:url" content="[^"]*" \/>/,
    `<meta name="twitter:url" content="${canonicalUrl}" />`
  );
  html = html.replace(
    /<meta name="twitter:title" content="[^"]*" \/>/,
    `<meta name="twitter:title" content="${escapeHtml(title)}" />`
  );
  html = html.replace(
    /<meta name="twitter:description"[\s\S]*?\/>/,
    `<meta name="twitter:description" content="${escapeHtml(description)}" />`
  );

  // CRITICAL FIX: Strip homepage-specific JSON-LD schemas from non-homepage pages.
  // These cause duplicate/conflicting structured data across all 91+ pages.
  if (routePath !== '/') {
    // Remove the homepage SoftwareApplication schema block
    html = html.replace(
      /\s*<!-- Structured Data - Organization & Software \(Homepage only\) -->\s*<script id="homepage-software-schema" type="application\/ld\+json">[\s\S]*?<\/script>/,
      ''
    );
    // Remove the homepage FAQ schema block
    html = html.replace(
      /\s*<!-- Structured Data - FAQ \(Homepage only\) -->\s*<script id="homepage-faq-schema" type="application\/ld\+json">[\s\S]*?<\/script>/,
      ''
    );
  }

  // Build the SEO body content
  const seoBodyHtml = buildSEOBodyContent(route);

  // Inject hreflang alternates when configured
  if (alternates) {
    const hreflangTags = Object.entries(alternates)
      .map(([hreflang, href]) => `  <link rel="alternate" hreflang="${hreflang}" href="${href}" />`)
      .join('\n');
    html = html.replace('</head>', `${hreflangTags}\n</head>`);
  }

  // Build structured data for non-homepage pages
  // (homepage already has its own JSON-LD in the template)
  let structuredDataHtml = '';
  if (routePath !== '/') {
    structuredDataHtml = buildStructuredData(route);
    // Inject structured data before </head>
    html = html.replace('</head>', `  ${structuredDataHtml}\n</head>`);
  }

  // Instant zero-JS Hero First-Paint shell for landing roots (/, /es, /de, /fr)
  // Eliminates multi-second "Loading DocTransfer..." spinner while keeping semantic SEO links below the fold.
  const isLandingRoot = routePath === '/' || routePath === '/es' || routePath === '/de' || routePath === '/fr';
  if (isLandingRoot) {
    const shellSeoHtml = routePath === '/' ? '' : seoBodyHtml;
    const heroShell = buildHeroFirstPaintShell(routeLang, route, shellSeoHtml);
    html = html.replace(
      /<div id="root">[\s\S]*?<\/div>(?:\s*<noscript>[\s\S]*?<\/noscript>)?/,
      `<div id="root">${heroShell}</div>\n  <noscript><p style="color:#fff;text-align:center;padding:2rem">DocTransfer requires JavaScript for full interactivity. <a href="https://www.doctransfer.app" style="color:#818cf8">Explore DocTransfer Deal Rooms</a></p></noscript>`
    );
  } else {
    html = html.replace(
      /<div id="root">[\s\S]*?<\/div>(?:\s*<noscript>[\s\S]*?<\/noscript>)?/,
      `<div id="root"><div class="seo-prerendered-content" style="max-width:1100px;margin:0 auto;padding:3rem 1.5rem;font-family:system-ui,-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;color:#1e293b;line-height:1.7;">${seoBodyHtml}</div></div>\n  <noscript><p>DocTransfer requires JavaScript for the full interactive experience. <a href="https://www.doctransfer.app">Explore DocTransfer Deal Rooms</a></p></noscript>`
    );
  }

  return html;
}

function escapeHtml(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// ============================================================
// 5. Main execution
// ============================================================

async function main() {
  console.log('\n🔧 Pre-rendering SEO pages (enhanced with visible body content)...\n');

  // Read the built index.html as template
  const templatePath = path.join(DIST_DIR, 'index.html');
  if (!fs.existsSync(templatePath)) {
    console.error('❌ dist/index.html not found. Run `vite build` first.');
    process.exit(1);
  }
  const template = fs.readFileSync(templatePath, 'utf8');

  // Collect all routes
  const routes = collectAllRoutes();
  console.log(`📄 Found ${routes.length} routes to pre-render.\n`);

  let created = 0;
  let withContent = 0;

  for (const route of routes) {
    const html = generateStaticHTML(template, route);
    const hasRichContent = route.bodyContent || route.expandedContent || route.pageData;
    if (hasRichContent) withContent++;

    if (route.path === '/') {
      fs.writeFileSync(templatePath, html, 'utf8');
      console.log(`  ✅ / (overwritten dist/index.html)${hasRichContent ? ' 📝' : ''}`);
    } else {
      // 1. Save directory index: dist/category/slug/index.html
      const outputDir = path.join(DIST_DIR, route.path);
      fs.mkdirSync(outputDir, { recursive: true });
      const outputPath = path.join(outputDir, 'index.html');
      fs.writeFileSync(outputPath, html, 'utf8');

      // 2. Save direct cleanUrl target: dist/category/slug.html (ensures Vercel cleanUrls serves static pre-rendered HTML)
      const cleanUrlPath = path.join(DIST_DIR, `${route.path}.html`);
      const cleanUrlDir = path.dirname(cleanUrlPath);
      fs.mkdirSync(cleanUrlDir, { recursive: true });
      fs.writeFileSync(cleanUrlPath, html, 'utf8');

      console.log(`  ✅ ${route.path}${hasRichContent ? ' 📝' : ''}`);
    }
    created++;
  }

  console.log(`\n✅ Pre-rendered ${created} pages successfully!`);
  console.log(`📝 ${withContent} pages have rich SEO body content for Googlebot.`);
  console.log('   Each page now has unique <title>, <meta>, <canonical>, <article>, and JSON-LD.\n');
}

main().catch(err => {
  console.error('❌ Pre-rendering failed:', err);
  process.exit(1);
});
