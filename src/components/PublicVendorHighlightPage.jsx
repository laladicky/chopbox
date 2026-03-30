import { Ghost, BoxSelect, Zap } from 'lucide-react';
import './PublicLandingPage.css';

export default function PublicVendorHighlightPage({ onBackHome, onOpenAuth }) {
  return (
    <main className="public-shell page-wrap">
      <header className="home-header">
        <div className="home-logo" onClick={onBackHome} style={{ cursor: "pointer" }}>
          <div className="home-logo-block">CB</div>
          <span>ChopBox</span>
        </div>
        <nav className="home-nav hide-mobile">
          <button type="button" className="text-link" onClick={onBackHome}>Home</button>
        </nav>
        <div className="home-header-actions">
          <button type="button" className="primary compact-button" onClick={onOpenAuth}>
            Become a Vendor
          </button>
        </div>
      </header>

      <section className="cbx-hero-home" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginTop: '2rem', background: 'transparent', boxShadow: 'none', border: 'none', minHeight: 'auto' }}>
        <p className="eyebrow">Vendors</p>
        <h1 style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>Built for Kitchen Operations</h1>
        <p className="hero-copy" style={{ maxWidth: 640, marginBottom: '3rem' }}>
          ChopBox removes the stress from campus delivery so you can focus on cooking. Say goodbye to cancelled orders and stalled riders.
        </p>

        <div className="grid-list" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem', width: '100%', maxWidth: '1000px', textAlign: 'left' }}>
          
          <div className="ops-card section-card" style={{ background: 'var(--cbx-surface)', borderRadius: '3rem', padding: '2.5rem', border: '1px solid var(--cbx-border)'}}>
            <div style={{ background: 'rgba(230, 110, 80, 0.1)', display: 'inline-flex', padding: '1rem', borderRadius: '50%', marginBottom: '1.5rem' }}>
              <Ghost size={28} style={{ color: '#E66E50' }} />
            </div>
            <h3>Zero Ghost Orders</h3>
            <p className="muted" style={{ marginTop: '0.5rem', lineHeight: '1.6' }}>Students pay with pre-locked Meal Credits. Every order that enters your kitchen is already funded. Unpaid or 'pay-on-delivery' ghosts are eliminated.</p>
          </div>

          <div className="ops-card section-card" style={{ background: 'var(--cbx-surface)', borderRadius: '3rem', padding: '2.5rem', border: '1px solid var(--cbx-border)'}}>
            <div style={{ background: 'rgba(74, 93, 78, 0.1)', display: 'inline-flex', padding: '1rem', borderRadius: '50%', marginBottom: '1.5rem' }}>
              <BoxSelect size={28} style={{ color: 'var(--cbx-color-primary)' }} />
            </div>
            <h3>Batch Processing</h3>
            <p className="muted" style={{ marginTop: '0.5rem', lineHeight: '1.6' }}>Our routing engine groups student orders going to the same halls automatically. Riders take more food at once, clearing your pickup counter faster.</p>
          </div>

          <div className="ops-card section-card" style={{ background: 'var(--cbx-surface)', borderRadius: '3rem', padding: '2.5rem', border: '1px solid var(--cbx-border)'}}>
            <div style={{ background: 'rgba(185, 133, 43, 0.1)', display: 'inline-flex', padding: '1rem', borderRadius: '50%', marginBottom: '1.5rem' }}>
              <Zap size={28} style={{ color: '#B9852B' }} />
            </div>
            <h3>Fast Onboarding</h3>
            <p className="muted" style={{ marginTop: '0.5rem', lineHeight: '1.6' }}>Apply via our public portal, pass our KYC screening, and get approved within 24 hours. Connect your bank once and start earning directly.</p>
          </div>

        </div>
      </section>
    </main>
  );
}
