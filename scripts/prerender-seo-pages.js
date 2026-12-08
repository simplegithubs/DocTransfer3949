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
  const topLevelMatch = content.match(new RegExp(`^\\s{2,6}(?:["'])?slug(?:["'])?:\\s*['"]${escaped}['"]`, 'm'));
  const slugPropMatch = topLevelMatch || content.match(new RegExp(`(?:["'])?slug(?:["'])?:\\s*['"]${escaped}['"]`));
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

function parseNamedSections(block, arrayField) {
  const idx = block.search(new RegExp(`(?:["'])?${arrayField}(?:["'])?:\\s*\\[`));
  if (idx === -1) return [];
  const startBracket = block.indexOf('[', idx);
  let depth = 0;
  let endBracket = startBracket;
  for (let i = startBracket; i < block.length; i++) {
    if (block[i] === '[') depth++;
    if (block[i] === ']') depth--;
    if (depth === 0) { endBracket = i; break; }
  }
  const slice = block.slice(startBracket, endBracket + 1);
  const items = [];
  const pairRegex = /(?:["'])?(?:title|feature)(?:["'])?:\s*(["'`])((?:\\.|(?!\1).)*)\1[\s\r\n]*,[\s\r\n]*(?:["'])?(?:text|content|description)(?:["'])?:\s*(["'`])((?:\\.|(?!\3).)*)\3/g;
  let m;
  while ((m = pairRegex.exec(slice)) !== null) {
    items.push({
      title: m[2].replace(/\\'/g, "'").replace(/\\n/g, ' ').trim(),
      text: m[4].replace(/\\'/g, "'").replace(/\\n/g, ' ').trim(),
    });
  }
  return items;
}

function parseStringArray(block, arrayField) {
  const idx = block.search(new RegExp(`(?:["'])?${arrayField}(?:["'])?:\\s*\\[`));
  if (idx === -1) return [];
  const startBracket = block.indexOf('[', idx);
  let depth = 0;
  let endBracket = startBracket;
  for (let i = startBracket; i < block.length; i++) {
    if (block[i] === '[') depth++;
    if (block[i] === ']') depth--;
    if (depth === 0) { endBracket = i; break; }
  }
  const slice = block.slice(startBracket, endBracket + 1);
  const items = [];
  const strRegex = /^\s*(["'])((?:\\.|(?!\1).)*)\1/gm;
  let m;
  while ((m = strRegex.exec(slice)) !== null) {
    items.push(m[2].replace(/\\'/g, "'").trim());
  }
  return items;
}

function parseComparisonRows(block) {
  const rows = [];
  const rowRegex = /(?:["'])?feature(?:["'])?:\s*(["'])((?:\\.|(?!\1).)*)\1[\s\r\n]*,[\s\r\n]*(?:["'])?(?:docsend|competitor)(?:["'])?:\s*(["'])((?:\\.|(?!\3).)*)\3[\s\r\n]*,[\s\r\n]*(?:["'])?(?:doctransfer|docTransfer)(?:["'])?:\s*(["'])((?:\\.|(?!\5).)*)\5/g;
  let m;
  while ((m = rowRegex.exec(block)) !== null) {
    rows.push({
      feature: m[2].replace(/\\'/g, "'"),
      competitor: m[4].replace(/\\'/g, "'"),
      doctransfer: m[6].replace(/\\'/g, "'"),
    });
  }
  if (rows.length === 0) {
    const revRegex = /(?:["'])?feature(?:["'])?:\s*(["'])((?:\\.|(?!\1).)*)\1[\s\r\n]*,[\s\r\n]*(?:["'])?(?:doctransfer|docTransfer)(?:["'])?:\s*(["'])((?:\\.|(?!\3).)*)\3[\s\r\n]*,[\s\r\n]*(?:["'])?(?:docsend|competitor)(?:["'])?:\s*(["'])((?:\\.|(?!\5).)*)\5/g;
    while ((m = revRegex.exec(block)) !== null) {
      rows.push({
        feature: m[2].replace(/\\'/g, "'"),
        doctransfer: m[4].replace(/\\'/g, "'"),
        competitor: m[6].replace(/\\'/g, "'"),
      });
    }
  }
  if (rows.length === 0) {
    const sideRegex = /(?:["'])?capability(?:["'])?:\s*(["'])((?:\\.|(?!\1).)*)\1[\s\r\n]*,[\s\r\n]*(?:["'])?docTransferVal(?:["'])?:\s*(["'])((?:\\.|(?!\3).)*)\3[\s\r\n]*,[\s\r\n]*(?:["'])?competitorVal(?:["'])?:\s*(["'])((?:\\.|(?!\5).)*)\5/g;
    while ((m = sideRegex.exec(block)) !== null) {
      rows.push({
        feature: m[2].replace(/\\'/g, "'"),
        doctransfer: m[4].replace(/\\'/g, "'"),
        competitor: m[6].replace(/\\'/g, "'"),
      });
    }
  }
  return rows;
}

function parseFullPageData(content, slug) {
  const block = findObjectBlockBySlug(content, slug);
  if (!block) return null;

  const result = {};

  const simpleFields = [
    'category', 'title', 'metaTitle', 'name', 'term', 'templateName',
    'verdict', 'overview', 'valueProp', 'competitorName', 'socialProof',
    'tagline', 'headline', 'subheadline', 'howToTitle', 'industryName',
    'complianceNotes', 'introduction', 'instructions', 'excerpt',
    'shortDefinition', 'fullDefinition', 'estimatedTime', 'author', 'publishedDate',
    'boilerplateTitle'
  ];
  for (const field of simpleFields) {
    const val = extractStringField(block, field);
    if (val) result[field] = val.replace(/\\'/g, "'");
  }
  if (!result.description) {
    const descVal = extractStringField(block, 'description') || extractStringField(block, 'metaDescription');
    if (descVal) result.description = descVal.replace(/\\'/g, "'");
  }

  // Extract body/template/blog/solution sections (supports both single and double quoted keys)
  const bodySections = parseNamedSections(block, 'bodySections');
  const boilerplateSections = parseNamedSections(block, 'boilerplateSections');
  const blogSections = parseNamedSections(block, 'sections');
  const painPoints = parseNamedSections(block, 'painPoints');
  const docsendLimitations = parseNamedSections(block, 'docsendLimitations');
  const keyBenefits = parseNamedSections(block, 'keyBenefits');
  const featureObjects = parseNamedSections(block, 'features');
  const howItWorks = parseNamedSections(block, 'howItWorks');

  if (bodySections.length > 0) result.bodySections = bodySections;
  if (boilerplateSections.length > 0) result.boilerplateSections = boilerplateSections;
  if (blogSections.length > 0) result.blogSections = blogSections;
  if (painPoints.length > 0) result.painPoints = painPoints;
  if (docsendLimitations.length > 0) result.docsendLimitations = docsendLimitations;
  if (keyBenefits.length > 0) result.keyBenefits = keyBenefits;
  if (featureObjects.length > 0) result.featureObjects = featureObjects;
  if (howItWorks.length > 0) result.howItWorks = howItWorks;

  const stringFeatures = parseStringArray(block, 'features');
  const stringBenefits = parseStringArray(block, 'benefits');
  if (stringFeatures.length > 0) result.stringFeatures = stringFeatures;
  if (stringBenefits.length > 0) result.stringBenefits = stringBenefits;

  const comparisonRows = parseComparisonRows(block);
  if (comparisonRows.length > 0) result.comparisonRows = comparisonRows;

  // Extract FAQs (supports multi-line & single/double-quoted keys)
  const faqs = [];
  const faqRegex = /(?:["'])?question(?:["'])?:\s*(["'])((?:\\.|(?!\1).)*)\1[\s\r\n]*,[\s\r\n]*(?:["'])?answer(?:["'])?:\s*(["'])((?:\\.|(?!\3).)*)\3/g;
  let faqMatch;
  while ((faqMatch = faqRegex.exec(block)) !== null) {
    faqs.push({
      question: faqMatch[2].replace(/\\'/g, "'").replace(/\\n/g, ' ').trim(),
      answer: faqMatch[4].replace(/\\'/g, "'").replace(/\\n/g, ' ').trim(),
    });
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
  routes.push({ path: '/dataroom', noindex: true, lang: 'en', title: 'Virtual Data Room Workspace | DocTransfer', description: 'Sign in to access your DocTransfer Virtual Data Room workspace, deal analytics, and e-signature portal.', bodyContent: 'DocTransfer Virtual Data Room Workspace. Sign in to upload encrypted documents, configure recipient watermarks, and review deal analytics.' });
  routes.push({ path: '/', lang: 'en', alternates: coreAlternates.home, title: 'DocTransfer — Free DocSend Alternative & Virtual Data Room', description: 'Share pitch decks, contracts & due diligence vaults with AES-256 encryption, dynamic watermarks, and page analytics. Free core plan.', bodyContent: 'DocTransfer is a zero-knowledge Virtual Data Room and secure document sharing platform built for startups, M&A advisors, real estate brokerages, and legal teams. Replace expensive per-seat tools with unlimited free document tracking links, dynamic recipient watermarks (stamping email, phone, and IP), click-through NDA gates, legally binding ESIGN and eIDAS e-signatures, and multi-party data rooms.' });
  routes.push({ path: '/pricing', lang: 'en', alternates: coreAlternates.pricing, title: 'DocTransfer Pricing — Free Tier & Virtual Data Rooms', description: 'Compare DocTransfer plans: Free ($0), Pro ($29/mo), Business ($79/mo), VDR Enterprise ($199/mo), and 90-Day Single-Deal Pass ($299).', bodyContent: 'DocTransfer offers institutional Virtual Data Rooms, strict DRM controls, click-through NDA gates, and unlimited free document tracking links with zero per-seat pricing traps. Start on our Free Forever tier ($0/month) with unlimited shared links, AES-256-GCM encryption, dynamic watermarks, and legally binding ESIGN/eIDAS e-signatures. Paid upgrades processed securely by Paddle.com (Merchant of Record) include Pro Dealmaker ($29/mo or ₹999/£23/€27), Business & Agency ($79/mo or ₹2,499/£63/€74), VDR Enterprise ($199/mo or ₹6,999/£159/€185), and a one-time 90-Day Single-Deal VDR Pass ($299) with a 14-day refund window.' });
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
  routes.push({ path: '/research', title: 'Document Security & Pitch Deck Benchmarks | DocTransfer Research', description: 'Empirical benchmarks on investor reading habits, NDA execution velocity, and zero-knowledge Virtual Data Room security.', bodyContent: 'DocTransfer Research & Industry Benchmarks. Independent empirical telemetry analyzing how venture capital investors read pitch decks, average slide dwell times, late-stage due diligence folder behavior, NDA gate conversion impact, and zero-knowledge cryptographic adoption across global M&A and real estate transactions.' });
  routes.push({ path: '/blog', title: 'DocTransfer Blog — Document Security & VDR Guides', description: 'Practical guides on zero-knowledge document sharing, e-signatures, click-through NDAs, and Virtual Data Room best practices.', bodyContent: 'The DocTransfer Blog. Practical playbooks on zero-knowledge encryption, e-signature enforceability under ESIGN Act and eIDAS, click-through NDA workflows, investor pitch deck tracking analytics, and lowering Virtual Data Room overhead.' });
  routes.push({ path: '/press', title: 'Press Kit & Official Trust Badges | DocTransfer', description: 'Download official DocTransfer trust badges, logos, and media resources for investor data rooms and deal portals.', bodyContent: 'DocTransfer Press Kit & Media Resources. Access verified security and trust badges, brand guidelines, zero-knowledge technical summaries, and media contact details for publications covering document security, prop-tech closings, and fundraising analytics.' });
  routes.push({ path: '/sitemap-directory', title: 'DocTransfer Public Resource & Template Directory', description: 'Browse every free legal template, competitor comparison, interactive tool, and compliance solution hosted on DocTransfer.', bodyContent: 'DocTransfer Public Resource Directory. Navigate our complete structured library of free Word and PDF templates, competitor comparisons, interactive deal calculators, security glossary definitions, and localized European legal hubs.' });
  routes.push({ path: '/privacy', title: 'Privacy Policy (GDPR & DPDP Act 2023) | DocTransfer', description: 'DocTransfer Privacy Policy explaining zero-knowledge AES-256 encryption, data processing, GDPR rights, and Paddle.com billing.', bodyContent: 'DocTransfer Privacy Policy. Confidential files uploaded into Zero-Knowledge Vaults are encrypted locally in your browser with AES-256-GCM before transmission so DocTransfer cannot inspect decrypted file contents. Payment transactions are processed by Paddle.com (Merchant of Record). Covers GDPR, UK GDPR, and India DPDP Act 2023 Data Principal rights, retention, cookies, and Grievance Officer contact details.' });
  routes.push({ path: '/terms', title: 'Terms of Service | DocTransfer', description: 'DocTransfer Terms of Service covering account rules, e-signature validity, Paddle.com billing, and acceptable use.', bodyContent: 'DocTransfer Terms of Service. Governs access to secure document tracking, Virtual Data Rooms, and electronic signature execution under the US ESIGN Act, UETA, EU eIDAS, and Indian Information Technology Act 2000. All paid subscriptions (Pro $29/mo, Business $79/mo, VDR $199/mo, 90-Day Pass $299) are processed by Paddle.com as Merchant of Record with a 14-day refund window.' });
  routes.push({ path: '/refund-policy', title: '14-Day Refund & Cancellation Policy | DocTransfer', description: 'DocTransfer 14-day money-back guarantee and subscription cancellation policy processed via Paddle.com (Merchant of Record).', bodyContent: 'DocTransfer Cancellation & Refund Policy. Every paid DocTransfer plan ($29 Pro, $79 Business, $199 VDR Enterprise, and $299 90-Day Single-Deal VDR Pass) is processed by Paddle.com as Merchant of Record and includes a full 14-day refund window from purchase date with zero restocking fees and instant self-serve subscription cancellation.' });
  routes.push({ path: '/contact', title: 'Contact Support & Grievance Redressal | DocTransfer', description: 'Contact DocTransfer support, billing inquiries via Paddle, enterprise data room setup, and Grievance Redressal Officer.', bodyContent: 'Contact DocTransfer Support & Grievance Redressal. Reach our engineering team for security disclosures, enterprise Virtual Data Room onboarding, billing or 14-day refund requests via Paddle.com, or statutory IT Rules 2021 Grievance Officer inquiries.' });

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
        const slugRegex = /^\s{2,4}(?:["'])?slug(?:["'])?:\s*['"]([^'"]+)['"]/gm;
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
    const slugRegex = /^\s{2,6}slug:\s*['"]([^'"]+)['"]/gm;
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
    const regex = /^\s{2,4}slug:\s*['"]([^'"]+)['"]/gm;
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
    const regex = /^\s{2,4}slug:\s*['"]([^'"]+)['"]/gm;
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
    const regex = /^\s{2,4}slug:\s*['"]([^'"]+)['"]/gm;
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
    const regex = /^\s{2,4}slug:\s*['"]([^'"]+)['"]/gm;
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
    const regex = /^\s{2,4}slug:\s*['"]([^'"]+)['"]/gm;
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
      const pretty = slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
      routes.push({
        path: p,
        title: slug === 'purchase-order'
          ? `Free Standard Purchase Order Form | DocTransfer`
          : `Free ${pretty} Template | DocTransfer`,
        description: `Download and customize a free ${slug.replace(/-/g, ' ')} template. Sign electronically and share securely.`,
        pageData: {
          templateName: pretty,
          introduction: `Use DocTransfer's free ${pretty} template to standardize your agreement workflow, avoid missing legal clauses, and collect legally binding signatures from any browser without forcing recipients to create an account.`,
          instructions: `1. Open the interactive ${pretty} builder on DocTransfer. 2. Enter party names, dates, commercial terms, and jurisdiction details. 3. Export a clean PDF or send a tracked signing link protected by AES-256 encryption, dynamic watermarks, and tamper-proof audit logs.`,
          boilerplateSections: [
            { title: `1. Key Provisions in a ${pretty}`, text: `A clear ${pretty} sets expectations around party responsibilities, deliverables or payment terms, confidentiality obligations, termination rights, and governing law so disputes are avoided before execution.` },
            { title: '2. Zero-Knowledge Encryption & E-Signature Validity', text: 'Documents shared and executed on DocTransfer are encrypted client-side with AES-256-GCM and sealed under US ESIGN Act, UETA, and EU eIDAS standards with IP, email, and SHA-256 hash verification.' }
          ],
          faqs: [
            { question: `Is this ${pretty} template free to download and e-sign?`, answer: `Yes. You can customize, download as PDF, and collect legally binding digital signatures on this ${pretty} completely free with zero credit card required.` },
            { question: 'Do signers need a DocTransfer account?', answer: 'No. Recipients can review and sign directly on mobile or desktop without creating an account.' }
          ]
        }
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

function normalizeYearText(text) {
  if (!text) return '';
  return text
    .replace(/\s*\((?:2024|2025|2026|2027)(?:\s+(?:Comparison|Review|Guide))?\)/gi, '')
    .replace(/\b(2024|2025|2026)\b/g, '2027')
    .replace(/\b2027\s+2027\b/g, '2027')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function buildHubLinksHtml(routePath, allRoutes) {
  if (!allRoutes || allRoutes.length === 0) return '';
  const publicRoutes = allRoutes.filter(r => !r.noindex && r.path && r.path !== '/');

  if (routePath === '/sitemap-directory') {
    const items = publicRoutes
      .map(r => {
        const label = (r.title || r.path).split(' | ')[0].split(' — ')[0];
        return `        <li><a href="${BASE_URL}${r.path}">${escapeHtml(label)}</a></li>`;
      })
      .join('\n');
    return `<h2>Complete Public Resource Directory (${publicRoutes.length} Pages)</h2>\n      <ul>\n${items}\n      </ul>`;
  }

  const hubPrefixes = [
    '/templates', '/solutions', '/tools', '/alternatives', '/comparisons',
    '/integrations', '/glossary', '/docsend-alternative', '/blog',
    '/es/plantillas', '/de/vorlagen', '/fr/modeles'
  ];
  if (hubPrefixes.includes(routePath)) {
    let children = publicRoutes.filter(r => r.path.startsWith(`${routePath}/`));
    if (routePath === '/alternatives') {
      const extraChildren = publicRoutes.filter(r =>
        r.path.startsWith('/how-to/') || r.path.startsWith('/industry/') || r.path.startsWith('/gen-z/')
      );
      children = children.concat(extraChildren);
    }
    if (children.length > 0) {
      const items = children
        .map(r => {
          const label = (r.title || r.path).split(' | ')[0].split(' — ')[0];
          return `        <li><a href="${BASE_URL}${r.path}">${escapeHtml(label)}</a></li>`;
        })
        .join('\n');
      return `<h2>All Guides & Resources (${children.length})</h2>\n      <ul>\n${items}\n      </ul>`;
    }
  }
  return '';
}

function buildSEOBodyContent(route, allRoutes = []) {
  const { title, description, pageData, expandedContent, bodyContent } = route;

  // Dedicated rich below-the-fold static crawl section on '/' (uses <h2> only; #app-hero-shell renders the single <h1>)
  if (route.path === '/') {
    return `
      <h2>Zero-Knowledge Architecture & Document Intelligence</h2>
      <p>${escapeHtml(bodyContent)}</p>
      <p>Every PDF, pitch deck, financial model, and closing binder uploaded to DocTransfer is encrypted locally inside your browser using AES-256-GCM Web Crypto before leaving your device. Senders gain second-by-second page dwell analytics, dynamic recipient watermarking, strict print and copy lockout, remote 1-click access revocation, and cryptographically sealed audit logs compliant with EU GDPR, US ESIGN Act, eIDAS, DIFC, and UAE PDPL.</p>
      <h2>Transparent Global Plans (Processed by Paddle.com)</h2>
      <ul>
        <li><strong>Free Forever ($0/mo):</strong> Unlimited document tracking links, page-by-page telemetry, dynamic watermarks, AES-256 encryption, and free ESIGN/eIDAS e-signatures.</li>
        <li><strong>Pro Dealmaker ($29/mo | ₹999 INR | £23 GBP | €27 EUR):</strong> 100 shared deal links/month, strict DRM print/copy lockout, click-through NDA gate, and self-destruct timers.</li>
        <li><strong>Business &amp; Agency ($79/mo | ₹2,499 INR | £63 GBP | €74 EUR):</strong> 1,000 deal links/month, 5 seats, white-label CNAME domain, geo-fencing, and WhatsApp hot-lead alerts.</li>
        <li><strong>VDR Enterprise ($199/mo | ₹6,999 INR | £159 GBP | €185 EUR):</strong> Unlimited Virtual Data Rooms, 2GB uploads, 15 seats + unlimited guests, isolated bidder Chinese walls, Q&amp;A, and Bates ZIP export.</li>
        <li><strong>90-Day Single-Deal VDR Pass ($299 one-time):</strong> Full Enterprise VDR for 1 transaction with zero recurring auto-renewal and a 14-day refund window.</li>
      </ul>
      <h2>Explore Deal Room Hubs, Free Tools &amp; Localized Portals</h2>
      <ul>
        <li><a href="https://www.doctransfer.app/pricing">Pricing &amp; Plans Comparison</a></li>
        <li><a href="https://www.doctransfer.app/docsend-alternative">DocSend Alternative Migration Guides</a></li>
        <li><a href="https://www.doctransfer.app/alternatives">Competitor Alternatives (DocuSign, PandaDoc, Adobe Sign, Datasite)</a></li>
        <li><a href="https://www.doctransfer.app/comparisons">Side-by-Side VDR &amp; E-Signature Comparisons</a></li>
        <li><a href="https://www.doctransfer.app/tools">11 Free Interactive Deal Tools (Pitch Deck Analyzer, NDA Generator, VDR Cost Calculator)</a></li>
        <li><a href="https://www.doctransfer.app/templates">100+ Free Legal &amp; Deal Templates (SAFE Notes, NDAs, Lease Agreements)</a></li>
        <li><a href="https://www.doctransfer.app/solutions">Industry Solutions (M&amp;A, Venture Capital, Real Estate, Legal, Healthcare)</a></li>
        <li><a href="https://www.doctransfer.app/integrations">Cloud &amp; CRM Integrations (Google Drive, Dropbox, Salesforce, HubSpot, Slack)</a></li>
        <li><a href="https://www.doctransfer.app/glossary">Document Security &amp; Compliance Glossary</a></li>
        <li><a href="https://www.doctransfer.app/blog">Security Guides &amp; Playbooks Blog</a></li>
        <li><a href="https://www.doctransfer.app/research">DocTransfer Empirical Pitch Deck Benchmarks</a></li>
        <li><a href="https://www.doctransfer.app/sitemap-directory">Complete Resource Directory (All Pages)</a></li>
        <li><a href="https://www.doctransfer.app/es">DocTransfer España (RGPD &amp; EUR)</a> · <a href="https://www.doctransfer.app/de">DocTransfer Deutschland (DSGVO &amp; EUR)</a> · <a href="https://www.doctransfer.app/fr">DocTransfer France (RGPD &amp; EUR)</a></li>
        <li><a href="https://www.doctransfer.app/privacy">Privacy Policy</a> · <a href="https://www.doctransfer.app/terms">Terms of Service</a> · <a href="https://www.doctransfer.app/refund-policy">14-Day Refund Policy</a></li>
      </ul>`;
  }

  // If static body content was provided directly (for core or localized pages)
  if (bodyContent) {
    const lang = route.lang || 'en';
    const localizedCopy = {
      es: {
        secH2: 'Seguridad Documental Zero-Knowledge y Precios Transparentes',
        secP: 'DocTransfer ofrece cifrado client-side AES-256-GCM zero-knowledge, marca de agua dinámica por destinatario (email, teléfono e IP), analítica por página, puertas NDA previas al acceso y registro de auditoría válido bajo RGPD (UE / AEPD), ESIGN y eIDAS. Planes en euros sin coste oculto por usuario: Gratis Permanente (€0), Pro Dealmaker (€27/mes), Business & Agencias (€74/mes), Data Room VDR Enterprise (€185/mes) y Pase Operación Única de 90 días (€279 pago único).',
        resH2: 'Recursos y Herramientas en Español',
        links: [
          { href: 'https://www.doctransfer.app/es/pricing', text: 'Precios DocTransfer en Euros (€0 Gratis / €27 Pro / €74 Business / €185 VDR)' },
          { href: 'https://www.doctransfer.app/es/plantillas', text: 'Plantillas Legales Gratis (Contrato de Arras, Pacto de Socios, NDA)' },
          { href: 'https://www.doctransfer.app/es/soluciones', text: 'Soluciones por Sector (Inmobiliaria, Startups, Asesorías RGPD)' },
          { href: 'https://www.doctransfer.app/es/alternativa-docsend', text: 'Alternativa Gratis a DocSend en Español' },
          { href: 'https://www.doctransfer.app/es/herramientas', text: 'Herramientas PDF Gratis Online' },
        ],
        cta: '<a href="https://www.doctransfer.app/es/pricing">Empezar Gratis</a> — Sin tarjeta de crédito y con garantía de reembolso de 14 días.',
      },
      de: {
        secH2: 'DSGVO-konforme Dokumentensicherheit, Virtuelle Datenräume & Euro-Tarife',
        secP: 'DocTransfer bietet clientseitige AES-256-GCM Zero-Knowledge-Verschlüsselung direkt im Browser, dynamische Empfänger-Wasserzeichen (E-Mail, Telefon und IP-Adresse), seitenweise Leseanalysen in Echtzeit, Click-Through-NDA-Gates sowie eIDAS- und DSGVO-konforme Audit-Protokolle (Art. 28 DSGVO). Faire Euro-Preise über Paddle.com ohne Sitzplatz-Zuschläge: Dauerhaft Kostenlos (0 €), Pro Dealmaker (27 €/Monat), Business & Agenturen (74 €/Monat), VDR Enterprise (185 €/Monat) und der 90-Tage Single-Deal VDR Pass (279 € einmalig, ohne automatische Verlängerung).',
        resH2: 'Deutsche Vorlagen, Branchenlösungen & PDF-Tools',
        links: [
          { href: 'https://www.doctransfer.app/de/pricing', text: 'DocTransfer Preise in Euro (0 € Basis / 27 € Pro / 74 € Business / 185 € VDR)' },
          { href: 'https://www.doctransfer.app/de/vorlagen', text: 'Kostenlose Vorlagen (NDA, AVV DSGVO, Beteiligungsvertrag, Maklerauftrag)' },
          { href: 'https://www.doctransfer.app/de/loesungen', text: 'Branchenlösungen für Venture Capital, M&A & Immobilien in DACH' },
          { href: 'https://www.doctransfer.app/de/docsend-alternative', text: 'Kostenlose DocSend-Alternative auf Deutsch (Vergleich & Migration)' },
          { href: 'https://www.doctransfer.app/de/tools', text: 'Kostenlose PDF- & Deal-Tools direkt im Browser' },
          { href: 'https://www.doctransfer.app/tools/pitch-deck-analyzer', text: 'Pitch Deck Analyzer & Investor-Benchmarking' },
          { href: 'https://www.doctransfer.app/tools/vdr-cost-calculator', text: 'Datenraum-Kostenrechner vs. DocSend & Datasite' },
        ],
        cta: '<a href="https://www.doctransfer.app/de/pricing">Kostenlos starten</a> — Keine Kreditkarte erforderlich. 14 Tage Geld-zurück-Garantie.',
      },
      fr: {
        secH2: 'Sécurité Documentaire Zero-Knowledge, Data Rooms RGPD & Tarifs en Euros',
        secP: 'DocTransfer assure un chiffrement client AES-256-GCM zero-knowledge, un filigrane dynamique par destinataire (email, téléphone et IP), un suivi page par page en temps réel, des clauses NDA préalables et des journaux conformes au RGPD (UE / CNIL) et au règlement eIDAS. Tarification transparente en euros via Paddle.com sans piège par utilisateur : Gratuit à Vie (0 €), Pro Dealmaker (27 €/mois), Business & Agences (74 €/mois), Data Room VDR Entreprise (185 €/mois) et Pass Transaction Unique 90 jours (279 € paiement unique).',
        resH2: 'Ressources, Modèles Juridiques et Outils en Français',
        links: [
          { href: 'https://www.doctransfer.app/fr/pricing', text: 'Tarifs DocTransfer en Euros (0 € Gratuit / 27 € Pro / 74 € Business / 185 € VDR)' },
          { href: 'https://www.doctransfer.app/fr/modeles', text: 'Modèles Juridiques Gratuits (NDA, Pacte SAS, Mandat Immobilier)' },
          { href: 'https://www.doctransfer.app/fr/solutions', text: 'Solutions Data Room RGPD par Secteur' },
          { href: 'https://www.doctransfer.app/fr/alternative-docsend', text: 'Alternative Gratuite à DocSend en Français' },
          { href: 'https://www.doctransfer.app/fr/outils', text: 'Outils PDF Gratuits en Ligne' },
        ],
        cta: '<a href="https://www.doctransfer.app/fr/pricing">Commencer Gratuitement</a> — Sans carte bancaire, garantie de remboursement de 14 jours.',
      },
    };

    const hubLinksHtml = buildHubLinksHtml(route.path, allRoutes);
    const lc = localizedCopy[lang];
    if (lc) {
      const listHtml = lc.links.map(l => `        <li><a href="${l.href}">${escapeHtml(l.text)}</a></li>`).join('\n');
      return `
    <article>
      <h1>${escapeHtml(normalizeYearText(title.split(' | ')[0].split(' - ')[0]))}</h1>
      <p>${escapeHtml(bodyContent)}</p>
      <h2>${escapeHtml(lc.secH2)}</h2>
      <p>${escapeHtml(lc.secP)}</p>
      ${hubLinksHtml}
      <h2>${escapeHtml(lc.resH2)}</h2>
      <ul>
${listHtml}
      </ul>
      <p>${lc.cta}</p>
    </article>`;
    }

    return `
    <article>
      <h1>${escapeHtml(normalizeYearText(title.split(' | ')[0].split(' - ')[0]))}</h1>
      <p>${escapeHtml(bodyContent)}</p>
      <h2>Enterprise Document Security & Virtual Data Rooms</h2>
      <p>DocTransfer delivers client-side AES-256-GCM encryption, dynamic recipient watermarking (stamping email, phone, and IP), page-by-page reader dwell time heatmaps, and court-admissible audit logs compliant with EU GDPR, DIFC, and UAE PDPL.</p>
      ${hubLinksHtml}
      <h2>Related Resources & Core Tools</h2>
      <ul>
        <li><a href="https://www.doctransfer.app/pricing">DocTransfer Pricing Plans ($0 Core / $29 Pro / $79 Business / $199 VDR)</a></li>
        <li><a href="https://www.doctransfer.app/templates">100+ Free Legal & Deal Templates (NDA, SAFE, Lease)</a></li>
        <li><a href="https://www.doctransfer.app/tools">Interactive Deal Tools (VDR Cost Calculator, PDF Watermarker)</a></li>
        <li><a href="https://www.doctransfer.app/docsend-alternative">DocSend Alternative Migration Guide</a></li>
        <li><a href="https://www.doctransfer.app/sitemap-directory">Master Site Directory</a></li>
      </ul>
      <p><a href="https://www.doctransfer.app/pricing">Get Started Free</a> — Zero expensive subscriptions. No credit card required.</p>
    </article>`;
  }

  const parts = [];
  const rawH1 = (pageData?.metaTitle || title || '').split(' | ')[0].split(' - ')[0];
  const h1Text = normalizeYearText(rawH1) + (title && title.includes('2027') && !rawH1.includes('2027') ? ' (2027)' : '');
  parts.push(`<h1>${escapeHtml(h1Text)}</h1>`);

  // Description/intro/definition paragraph
  if (expandedContent?.introduction) {
    parts.push(`<p>${escapeHtml(expandedContent.introduction)}</p>`);
  } else if (pageData?.introduction) {
    parts.push(`<p>${escapeHtml(pageData.introduction)}</p>`);
  } else if (pageData?.excerpt) {
    parts.push(`<p>${escapeHtml(pageData.excerpt)}</p>`);
  } else if (pageData?.shortDefinition) {
    parts.push(`<p>${escapeHtml(pageData.shortDefinition)}</p>`);
  } else if (pageData?.subheadline) {
    parts.push(`<p>${escapeHtml(pageData.subheadline)}</p>`);
  } else if (pageData?.tagline) {
    parts.push(`<p>${escapeHtml(pageData.tagline)}</p>`);
  } else if (description) {
    parts.push(`<p>${escapeHtml(description)}</p>`);
  }

  // Glossary full definition
  if (pageData?.fullDefinition) {
    const paras = pageData.fullDefinition.split(/\n+/).filter(Boolean);
    if (paras.length > 0) {
      parts.push(`<h2>Detailed Explanation &amp; Real-World Usage</h2>`);
      for (const para of paras) {
        parts.push(`<p>${escapeHtml(para)}</p>`);
      }
    }
  }

  // Template instructions & boilerplate clauses
  if (pageData?.instructions) {
    parts.push(`<h2>How to Customize &amp; Sign This Template</h2><p>${escapeHtml(pageData.instructions)}</p>`);
  }
  if (pageData?.boilerplateSections && pageData.boilerplateSections.length > 0) {
    parts.push(`<h2>Standard Clauses &amp; Agreement Structure</h2>`);
    for (const sec of pageData.boilerplateSections) {
      parts.push(`<h3>${escapeHtml(sec.title)}</h3><p>${escapeHtml(sec.text)}</p>`);
    }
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
  } else if (pageData?.overview) {
    parts.push(`<h2>Overview</h2><p>${escapeHtml(pageData.overview)}</p>`);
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

  if (pageData?.category === 'how-to' && pageData.howToTitle) {
    parts.push(`<h2>${escapeHtml(pageData.howToTitle)}</h2>`);
  }

  // Solution pain points, Conquest limitations, Key benefits, Features, How it works
  if (pageData?.painPoints && pageData.painPoints.length > 0) {
    parts.push(`<h2>Common Workflow Challenges Solved</h2>`);
    for (const item of pageData.painPoints) {
      parts.push(`<h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description || item.text)}</p>`);
    }
  }
  if (pageData?.docsendLimitations && pageData.docsendLimitations.length > 0) {
    parts.push(`<h2>Why Teams Switch Away from Legacy Tools</h2>`);
    for (const item of pageData.docsendLimitations) {
      parts.push(`<h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description || item.text)}</p>`);
    }
  }
  if (pageData?.keyBenefits && pageData.keyBenefits.length > 0) {
    parts.push(`<h2>Key DocTransfer Advantages</h2><ul>${pageData.keyBenefits.map(b => `<li><strong>${escapeHtml(b.title)}:</strong> ${escapeHtml(b.description || b.text)}</li>`).join('')}</ul>`);
  }
  if (pageData?.featureObjects && pageData.featureObjects.length > 0) {
    parts.push(`<h2>Key Security &amp; Analytics Capabilities</h2>`);
    for (const f of pageData.featureObjects) {
      parts.push(`<h3>${escapeHtml(f.title)}</h3><p>${escapeHtml(f.description || f.text)}</p>`);
    }
  }
  if (pageData?.stringFeatures && pageData.stringFeatures.length > 0) {
    parts.push(`<h2>Tool Features${pageData.estimatedTime ? ` (Est. ${escapeHtml(pageData.estimatedTime)})` : ''}</h2><ul>${pageData.stringFeatures.map(f => `<li>${escapeHtml(f)}</li>`).join('')}</ul>`);
  }
  if (pageData?.stringBenefits && pageData.stringBenefits.length > 0) {
    parts.push(`<h2>Integration Benefits</h2><ul>${pageData.stringBenefits.map(b => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`);
  }
  if (pageData?.howItWorks && pageData.howItWorks.length > 0) {
    parts.push(`<h2>How It Works</h2><ol>${pageData.howItWorks.map(s => `<li><strong>${escapeHtml(s.title)}:</strong> ${escapeHtml(s.description || s.text)}</li>`).join('')}</ol>`);
  }
  if (pageData?.comparisonRows && pageData.comparisonRows.length > 0) {
    const rowsHtml = pageData.comparisonRows.map(r => `<tr><td>${escapeHtml(r.feature)}</td><td>${escapeHtml(r.doctransfer)}</td><td>${escapeHtml(r.competitor)}</td></tr>`).join('');
    parts.push(`<h2>Feature &amp; Pricing Comparison</h2><table><thead><tr><th>Feature</th><th>DocTransfer</th><th>Competitor</th></tr></thead><tbody>${rowsHtml}</tbody></table>`);
  }

  // Modular bodySections / blog sections / expanded body sections
  const richSections = expandedContent?.bodySections || pageData?.bodySections || pageData?.blogSections;
  if (richSections && richSections.length > 0) {
    for (const section of richSections) {
      parts.push(`<h2>${escapeHtml(section.title)}</h2>`);
      parts.push(`<p>${escapeHtml(section.text || section.content)}</p>`);
    }
  } else if (pageData?.competitorName) {
    const comp = pageData.competitorName;
    parts.push(`<h2>Migrating from ${escapeHtml(comp)} to DocTransfer</h2>`);
    parts.push(`<p>Teams switching from ${escapeHtml(comp)} eliminate per-seat subscription overhead while gaining client-side AES-256-GCM zero-knowledge encryption, dynamic recipient watermarking, slide-by-slide reader dwell telemetry, click-through NDA gates, and ESIGN/eIDAS-compliant e-signatures. Export your existing PDFs or pitch decks, upload them in seconds, and share tracked deal links with zero recipient account friction.</p>`);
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

  // Interactive Tools conversion CTA & sibling tool links
  if (route.path && route.path.startsWith('/tools/')) {
    parts.push(`<h2>Share or Sign Your Document Free</h2>`);
    parts.push(`<p>After using this free browser utility, upload your file to <a href="https://www.doctransfer.app/pricing">DocTransfer</a> to track page-by-page viewing duration, apply dynamic email watermarks, enforce click-through NDAs, and collect ESIGN/eIDAS signatures — starting at $0 with no credit card required.</p>`);
    parts.push(`<ul>
      <li><a href="https://www.doctransfer.app/tools/pitch-deck-analyzer">Pitch Deck Analyzer</a></li>
      <li><a href="https://www.doctransfer.app/tools/nda-generator">Interactive NDA Generator</a></li>
      <li><a href="https://www.doctransfer.app/tools/vdr-cost-calculator">Virtual Data Room Cost Calculator</a></li>
      <li><a href="https://www.doctransfer.app/tools/pdf-watermarking-tool">Client-Side PDF Watermarker</a></li>
      <li><a href="https://www.doctransfer.app/tools/pdf-encryption-tool">Client-Side PDF Encryptor</a></li>
      <li><a href="https://www.doctransfer.app/tools/esign-compliance-checker">ESIGN &amp; eIDAS Compliance Checker</a></li>
    </ul>`);
  } else {
    parts.push(`<h2>Get Started with DocTransfer</h2>`);
    parts.push(`<p>DocTransfer provides legally-binding e-signatures, client-side zero-knowledge AES-256 encrypted vaults, dynamic watermarking, and real-time page-by-page viewing telemetry. <a href="https://www.doctransfer.app/pricing">Start free today</a> — $0 forever core tier with no credit card required, or upgrade seamlessly via Paddle.com ($29 Pro, $79 Business, $199 VDR Enterprise, or $299 90-Day Single-Deal Pass).</p>`);
  }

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

  // 3. SoftwareApplication schema for SaaS comparison, solution, integration & pricing pages
  const isSoftwareRelated = routePath.startsWith('/alternatives') ||
    routePath.startsWith('/comparisons') ||
    routePath.startsWith('/docsend-alternative') ||
    routePath.startsWith('/solutions') ||
    routePath.startsWith('/integrations') ||
    routePath === '/pricing' ||
    pageData?.category === 'alternatives' ||
    pageData?.category === 'comparisons';

  if (isSoftwareRelated) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      'name': 'DocTransfer',
      'url': canonicalUrl,
      'applicationCategory': 'BusinessApplication',
      'operatingSystem': 'Web, macOS, Windows, iOS, Android',
      'offers': {
        '@type': 'Offer',
        'price': '0.00',
        'priceCurrency': 'USD',
        'description': 'Free Core Tier with document tracking, dynamic watermarking, AES-256 encryption & e-signatures'
      }
    });
  }

  // 4. DigitalDocument schema for template pages
  if (routePath.startsWith('/templates/') || routePath.startsWith('/es/plantillas/') || routePath.startsWith('/de/vorlagen/') || routePath.startsWith('/fr/modeles/')) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'DigitalDocument',
      'name': title,
      'description': description,
      'url': canonicalUrl,
      'encodingFormat': 'application/pdf',
      'isAccessibleForFree': true,
      'offers': {
        '@type': 'Offer',
        'price': '0.00',
        'priceCurrency': 'USD'
      }
    });
  }

  // 5. Article schema for blog & research guides
  if (routePath.startsWith('/blog/') || routePath === '/research') {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'Article',
      'headline': title.split(' | ')[0],
      'description': description,
      'url': canonicalUrl,
      'datePublished': pageData?.publishedDate || '2026-06-15',
      'dateModified': '2026-12-08',
      'author': {
        '@type': 'Organization',
        'name': pageData?.author || 'DocTransfer Editorial Team'
      },
      'publisher': {
        '@type': 'Organization',
        'name': 'DocTransfer',
        'url': 'https://www.doctransfer.app'
      }
    });
  }

  // 6. DefinedTerm schema for glossary definitions (note: HowTo & FAQPage omitted per Google retirement)
  if (routePath.startsWith('/glossary/') && pageData?.term) {
    schemas.push({
      '@context': 'https://schema.org',
      '@type': 'DefinedTerm',
      'name': pageData.term,
      'description': pageData.shortDefinition || description,
      'url': canonicalUrl,
      'inDefinedTermSet': `${BASE_URL}/glossary`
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
      'isAccessibleForFree': true,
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

function fitTitleWithBrand(stem, suffix = ' | DocTransfer', maxChars = 60) {
  const cleanStem = normalizeYearText(stem);
  const full = `${cleanStem}${suffix}`;
  if (full.length <= maxChars) return full;
  if (cleanStem.length <= maxChars) return cleanStem;
  return full;
}

function optimizeTitleForCTR(rawTitle, category, slug) {
  let cleanName = slug
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase())
    .replace(/ Template$/i, '')
    .trim();

  // Strip old/duplicate years cleanly before formatting so a year never repeats
  let title = normalizeYearText(rawTitle || '');

  if (category === 'templates' || slug.includes('template') || slug.includes('agreement') || slug.includes('contract')) {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : `Free ${cleanName} Template`;
    base = normalizeYearText(base)
      .replace(/^DocTransfer Solution for\s*/i, '')
      .replace(/^What is\s*/i, '')
      .replace(/^Free\s+/i, '')
      .trim();
    if (!base.toLowerCase().includes('template') && !base.toLowerCase().includes('form')) base = `${base} Template`;
    return fitTitleWithBrand(`Free ${base}`);
  }

  if (category === 'alternatives' || slug.includes('alternative') || category === 'docsend-alternative') {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : cleanName;
    base = normalizeYearText(base)
      .replace(/^Best\s+/i, '')
      .replace(/^Free\s+/i, '')
      .trim();
    if (!base.toLowerCase().includes('alternative')) base = `${base} Alternative`;
    return fitTitleWithBrand(`Free ${base} (2027)`);
  }

  if (category === 'comparisons' || slug.includes('-vs-')) {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : cleanName;
    base = normalizeYearText(base).replace(/\s*Review$/i, '').trim();
    return fitTitleWithBrand(`${base} (2027 Comparison)`);
  }

  if (category === 'how-to' || slug.startsWith('how-to')) {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : cleanName;
    base = normalizeYearText(base).replace(/^How to\s+/i, '').trim();
    return fitTitleWithBrand(`How to ${base}`);
  }

  if (category === 'tools') {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : cleanName;
    return fitTitleWithBrand(`${base} (Free Tool)`);
  }

  if (category === 'industry') {
    let base = title ? title.split(' | ')[0].split(' - ')[0].trim() : cleanName;
    base = normalizeYearText(base).replace(/^DocTransfer Solution for\s*/i, '').trim();
    return fitTitleWithBrand(`${base} VDR`);
  }

  if (title) {
    return fitTitleWithBrand(title.split(' | ')[0].trim());
  }

  return fitTitleWithBrand(cleanName);
}

function optimizeDescriptionForCTR(rawDesc, category, slug) {
  const cleanName = slug.replace(/-/g, ' ');
  let desc = rawDesc ? rawDesc.trim() : `Securely share, track, and sign ${cleanName} files online with client-side AES-256 encryption and page analytics.`;
  if (desc.length < 115 && !desc.includes('Free') && !desc.includes('No credit card')) {
    desc = desc.endsWith('.') ? `${desc} Start free today.` : `${desc}. Start free today.`;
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

function generateStaticHTML(template, route, allRoutes = []) {
  const { path: routePath, title: rawTitle, description: rawDesc, pageData, lang: explicitLang, alternates, noindex } = route;
  const canonicalUrl = `${BASE_URL}${routePath === '/' ? '' : routePath}`;

  // Extract language, category and slug from routePath
  const parts = routePath.split('/').filter(Boolean);
  const pathLang = ['es', 'de', 'fr'].includes(parts[0]) ? parts[0] : 'en';
  const routeLang = explicitLang || pathLang;
  const offset = ['es', 'de', 'fr'].includes(parts[0]) ? 1 : 0;
  const category = parts[offset] || '';
  const slug = parts[offset + 1] || parts[offset] || '';

  const title = routePath === '/'
    ? 'DocTransfer — Free DocSend Alternative & Virtual Data Room'
    : (noindex || (routeLang !== 'en' && rawTitle) ? rawTitle : optimizeTitleForCTR(rawTitle, category, slug));

  const description = routePath === '/'
    ? 'Share pitch decks, contracts & due diligence vaults with AES-256 encryption, dynamic watermarks, and page analytics. Free core plan.'
    : (noindex || (routeLang !== 'en' && rawDesc) ? rawDesc : optimizeDescriptionForCTR(rawDesc, category, slug));

  let html = template;

  if (noindex) {
    html = html.replace(
      /<meta name="robots" content="[^"]*" \/>/,
      '<meta name="robots" content="noindex, nofollow" />'
    );
  }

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
  const seoBodyHtml = buildSEOBodyContent({ ...route, title, description }, allRoutes);

  // Inject hreflang alternates when configured
  if (alternates) {
    const hreflangTags = Object.entries(alternates)
      .map(([hreflang, href]) => `  <link rel="alternate" hreflang="${hreflang}" href="${href}" />`)
      .join('\n');
    html = html.replace('</head>', `${hreflangTags}\n</head>`);
  }

  // Build structured data for non-homepage public pages
  // (homepage already has its own JSON-LD in the template)
  let structuredDataHtml = '';
  if (routePath !== '/' && !noindex) {
    structuredDataHtml = buildStructuredData(route);
    // Inject structured data before </head>
    html = html.replace('</head>', `  ${structuredDataHtml}\n</head>`);
  }

  // Instant zero-JS Hero First-Paint shell for landing roots (/, /es, /de, /fr)
  // Eliminates multi-second "Loading DocTransfer..." spinner while keeping semantic SEO links below the fold.
  const isLandingRoot = routePath === '/' || routePath === '/es' || routePath === '/de' || routePath === '/fr';
  if (isLandingRoot) {
    const heroShell = buildHeroFirstPaintShell(routeLang, route, seoBodyHtml);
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
    const html = generateStaticHTML(template, route, routes);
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
