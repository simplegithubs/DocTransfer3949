import React from 'react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import Footer from '../components/Footer';
import Logo from '../components/Logo';
import {
  CreditCard,
  AlertTriangle,
  CheckCircle2,
  ArrowLeft,
  RefreshCw,
  HelpCircle,
  ShieldAlert,
  Ban,
  Clock,
  Mail,
  Zap,
  ArrowRight
} from 'lucide-react';

const RefundPolicy: React.FC = () => {
  return (
    <div style={{
      minHeight: '100vh',
      background: '#0a0f1d',
      color: '#f8fafc',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    }}>
      <SEO
        title="Refund & Cancellation Policy | DocTransfer"
        description="Review DocTransfer's transparent 14-day refund policy, subscription cancellation terms, and Merchant of Record billing via Paddle.com."
        keywords="DocTransfer refund policy, Paddle refund, SaaS cancellation terms, 14 day refund policy, Pro plan refund, Business plan cancellation"
        url="https://www.doctransfer.app/refund-policy"
      />

      {/* Navigation Header */}
      <header style={{
        position: 'sticky',
        top: 0,
        zIndex: 50,
        background: 'rgba(10, 15, 29, 0.85)',
        backdropFilter: 'blur(16px)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        padding: '1rem 2rem'
      }}>
        <div style={{
          maxWidth: '1280px',
          margin: '0 auto',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <Logo size={28} light={true} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
            <Link to="/" style={{ color: '#94a3b8', textDecoration: 'none', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem', transition: 'color 0.2s' }}>
              <ArrowLeft size={16} /> Back to Home
            </Link>
            <Link to="/pricing">
              <button style={{
                background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
                color: 'white',
                border: 'none',
                padding: '0.5rem 1.25rem',
                borderRadius: '8px',
                fontWeight: 600,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}>
                View Pricing
              </button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Header */}
      <section style={{
        padding: '4.5rem 2rem 3rem',
        textAlign: 'center',
        background: 'radial-gradient(circle at 50% 20%, rgba(239, 68, 68, 0.12) 0%, transparent 60%)'
      }}>
        <div style={{ maxWidth: '820px', margin: '0 auto' }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
            background: 'rgba(59, 130, 246, 0.15)',
            border: '1px solid rgba(96, 165, 250, 0.3)',
            padding: '0.35rem 0.95rem',
            borderRadius: '20px',
            color: '#60a5fa',
            fontSize: '0.82rem',
            fontWeight: 700,
            marginBottom: '1.25rem'
          }}>
            <CheckCircle2 size={15} /> 14-Day Refund Policy &bull; Paddle Merchant of Record
          </div>
          <h1 style={{ fontSize: 'clamp(2rem, 4vw, 2.75rem)', fontWeight: 800, margin: '0 0 1rem', letterSpacing: '-0.02em', color: 'white' }}>
            Refund & Cancellation Policy
          </h1>
          <p style={{ color: '#94a3b8', fontSize: '1.05rem', lineHeight: '1.6', maxWidth: '650px', margin: '0 auto' }}>
            Last Updated: December 2026 • Effective Date: December 1, 2026
          </p>
        </div>
      </section>

      {/* Main Content */}
      <main style={{ maxWidth: '860px', margin: '0 auto', padding: '0 2rem 6rem' }}>
        <div style={{
          background: 'rgba(255, 255, 255, 0.02)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '20px',
          padding: '2.5rem',
          color: '#cbd5e1',
          lineHeight: '1.8',
          fontSize: '0.98rem'
        }}>

          {/* Core Notice Box: Merchant of Record & 14-Day Refund Guarantee */}
          <div style={{
            background: 'rgba(59, 130, 246, 0.08)',
            border: '1px solid rgba(96, 165, 250, 0.25)',
            borderRadius: '14px',
            padding: '1.35rem 1.6rem',
            marginBottom: '2.5rem',
            color: '#e0e7ff'
          }}>
            <div style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: '0.4rem', color: '#60a5fa', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <CheckCircle2 size={18} /> 14-Day Money-Back Guarantee & Free Tier Evaluation
            </div>
            <p style={{ margin: 0, fontSize: '0.92rem', color: '#cbd5e1', lineHeight: '1.65' }}>
              DocTransfer offers a permanent <strong>Free Plan ($0/month)</strong> alongside paid subscriptions processed securely by our Merchant of Record, <strong>Paddle.com</strong>. If you are not satisfied with your paid plan, you may request a <strong>full refund within 14 calendar days</strong> of your initial purchase in accordance with Paddle’s Buyer Terms.
            </p>
          </div>

          <h2 style={{ color: 'white', fontSize: '1.35rem', marginTop: '1.5rem', marginBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.5rem' }}>
            1. 14-Day Refund Policy & Merchant of Record
          </h2>
          <p>
            Our order process is conducted by our online reseller <strong>Paddle.com</strong>. Paddle.com is the Merchant of Record for all DocTransfer orders, handles customer billing inquiries, tax invoicing, and processes returns/refunds. All paid tiers — <strong>Pro Dealmaker ($29/month)</strong>, <strong>Business &amp; Agency Suite ($79/month)</strong>, <strong>Virtual Data Room Enterprise ($199/month)</strong>, and the <strong>90-Day Single-Deal VDR Pass ($299 one-time)</strong> — are eligible under these terms:
          </p>
          <ul style={{ paddingLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <li><strong>14-Day Initial Purchase Refund Window:</strong> You may request a full 100% refund within <strong>14 calendar days</strong> of your initial subscription purchase or one-time 90-Day Single-Deal VDR Pass purchase without any penalty.</li>
            <li><strong>How to Request a Refund:</strong> Email <a href="mailto:roushan@doctransfer.online" style={{ color: '#818cf8' }}>roushan@doctransfer.online</a> with your order reference / Paddle transaction ID, or submit a refund request directly via the receipt link issued by Paddle.com.</li>
            <li><strong>Refund Processing Timeline:</strong> Approved refunds are issued by Paddle back to your original payment method (Credit/Debit Card, PayPal, Apple Pay, or Google Pay) within 5–10 business days, depending on your card issuer.</li>
            <li><strong>Renewals &amp; Billing Errors:</strong> Renewal charges are non-refundable once the new billing cycle has commenced unless cancelled prior to renewal or resulting from a verified duplicate or post-cancellation billing error (always refunded in full).</li>
          </ul>

          <h2 style={{ color: 'white', fontSize: '1.35rem', marginTop: '2.5rem', marginBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.5rem' }}>
            2. Cancellation & Auto-Renewal Management
          </h2>
          <p>
            You have full control over your subscription at all times. You may cancel recurring billing at any point through your self-serve dashboard:
          </p>
          <ul style={{ paddingLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <li><strong>How to Cancel:</strong> Navigate to your <strong>Account Settings &rarr; Subscription</strong> and select <em>Cancel Subscription</em>. Alternatively, you may submit a cancellation request by emailing <a href="mailto:roushan@doctransfer.online" style={{ color: '#818cf8' }}>roushan@doctransfer.online</a> from your registered account email.</li>
            <li><strong>Timing of Cancellation:</strong> Cancellation must be completed at least 24 hours prior to your scheduled renewal date to prevent the next recurring charge.</li>
            <li><strong>Access Until Period End:</strong> Once cancelled, you will retain full access to your Pro or Business plan features until the end of your current paid billing period.</li>
            <li><strong>Automatic Downgrade to Free:</strong> At the conclusion of the paid billing period, your account will automatically downgrade to our permanent Free tier. Your existing documents will remain secure in accordance with our storage retention terms.</li>
          </ul>

          <h2 style={{ color: 'white', fontSize: '1.35rem', marginTop: '2.5rem', marginBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.5rem' }}>
            3. Verified Technical Billing Errors
          </h2>
          <p>
            In addition to our 14-day initial refund policy, DocTransfer and Paddle will promptly investigate and refund verified technical billing anomalies at any time, including:
          </p>
          <ul style={{ paddingLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <li><strong>Duplicate Charges:</strong> If our payment processor accidentally processes duplicate transactions for the exact same billing period, the duplicate charge will be refunded in full upon verification.</li>
            <li><strong>Post-Cancellation Charges:</strong> If you successfully cancelled your subscription prior to renewal but were subsequently billed due to a sync error, the erroneous charge will be refunded in full.</li>
            <li><strong>Reporting Window:</strong> Please notify our billing team at <a href="mailto:roushan@doctransfer.online" style={{ color: '#818cf8' }}>roushan@doctransfer.online</a> with your Paddle receipt or transaction ID.</li>
          </ul>

          <h2 style={{ color: 'white', fontSize: '1.35rem', marginTop: '2.5rem', marginBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.5rem' }}>
            4. Chargebacks and Payment Disputes
          </h2>
          <p>
            We strive to maintain fair and transparent billing for all users. You agree to contact DocTransfer customer support at <a href="mailto:roushan@doctransfer.online" style={{ color: '#818cf8' }}>roushan@doctransfer.online</a> or use Paddle’s self-serve support portal to resolve any billing question or request a refund prior to filing a dispute or chargeback with your card issuer or bank.
          </p>
          <p>
            If an unauthorized or abusive chargeback is initiated for a legitimate transaction:
          </p>
          <ul style={{ paddingLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <li>DocTransfer reserves the right to suspend access to paid features during dispute investigation.</li>
            <li>DocTransfer and Paddle may provide evidence of authorized account access, audit logs, and accepted terms to the card network.</li>
          </ul>

          <h2 style={{ color: 'white', fontSize: '1.35rem', marginTop: '2.5rem', marginBottom: '1rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.5rem' }}>
            5. Contact Information & Billing Support
          </h2>
          <p>
            If you have questions regarding this Refund & Cancellation Policy, your current subscription, or a refund request, please contact our billing desk:
          </p>
          <div style={{
            background: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '12px',
            padding: '1.25rem 1.5rem',
            marginTop: '1rem'
          }}>
            <div><strong>Business / Brand:</strong> DocTransfer</div>
            <div><strong>Merchant of Record:</strong> Paddle.com (paddle.net)</div>
            <div><strong>Billing Inquiries:</strong> <a href="mailto:roushan@doctransfer.online" style={{ color: '#818cf8' }}>roushan@doctransfer.online</a></div>
            <div><strong>Operating Hours:</strong> Monday – Saturday, 9:00 AM – 7:00 PM IST</div>
            <div><strong>Response Time:</strong> Within 24-48 business hours</div>
          </div>

          {/* Quick links to other legal pages */}
          <div style={{
            marginTop: '3rem',
            paddingTop: '2rem',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem'
          }}>
            <div style={{ color: '#94a3b8', fontSize: '0.88rem' }}>
              Related Legal Agreements:
            </div>
            <div style={{ display: 'flex', gap: '1.5rem' }}>
              <Link to="/terms" style={{ color: '#818cf8', textDecoration: 'none', fontSize: '0.9rem', fontWeight: 600 }}>
                Terms of Service &rarr;
              </Link>
              <Link to="/privacy" style={{ color: '#38bdf8', textDecoration: 'none', fontSize: '0.9rem', fontWeight: 600 }}>
                Privacy Policy &rarr;
              </Link>
              <Link to="/pricing" style={{ color: '#34d399', textDecoration: 'none', fontSize: '0.9rem', fontWeight: 600 }}>
                Pricing Plans &rarr;
              </Link>
            </div>
          </div>

        </div>
      </main>

      <Footer />
    </div>
  );
};

export default RefundPolicy;
