import { ArrowRight, ShieldCheck, Lock, CheckCircle2, Landmark } from 'lucide-react';
import './PublicLandingPage.css';

export default function PublicProcessPage({ onBackHome, onOpenAuth }) {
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
            Get Started
          </button>
        </div>
      </header>

      <section className="cbx-hero-home" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', marginTop: '2rem', background: 'transparent', boxShadow: 'none', border: 'none', minHeight: 'auto' }}>
        <p className="eyebrow">The System</p>
        <h1 style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>How the Iron Gate Works</h1>
        <p className="hero-copy" style={{ maxWidth: 640, marginBottom: '2rem' }}>
          ChopBox relies on a closed-loop economy to ensure food allowances stay permanently dedicated to campus meals.
        </p>

        <div className="process-diagram" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%', maxWidth: 500 }}>
          <div className="ops-card section-card" style={{ background: 'var(--cbx-surface)', borderRadius: '3rem', padding: '2rem', border: '1px solid var(--cbx-border)'}}>
            <ShieldCheck size={28} style={{ color: 'var(--cbx-color-primary)', marginBottom: '1rem' }} />
            <h3>1. Identity Verification</h3>
            <p className="muted" style={{ margin: 0 }}>Users register as verified students, accredited vendors, or vetted riders.</p>
          </div>
          
          <ArrowRight size={24} style={{ margin: '0 auto', color: 'var(--cbx-text-muted)', transform: 'rotate(90deg)' }} />

          <div className="ops-card section-card" style={{ background: 'var(--cbx-surface)', borderRadius: '3rem', padding: '2rem', border: '1px solid var(--cbx-border)'}}>
            <Landmark size={28} style={{ color: 'var(--cbx-color-primary)', marginBottom: '1rem' }} />
            <h3>2. GHS Deposit</h3>
            <p className="muted" style={{ margin: 0 }}>Parents or students deposit GHS via Paystack or Mobile Money.</p>
          </div>

          <ArrowRight size={24} style={{ margin: '0 auto', color: 'var(--cbx-text-muted)', transform: 'rotate(90deg)' }} />

          <div className="ops-card section-card" style={{ background: 'var(--cbx-color-primary)', color: '#fff', borderRadius: '3rem', padding: '2rem', border: '1px solid rgba(0,0,0,0.2)'}}>
            <Lock size={28} style={{ color: '#fff', marginBottom: '1rem' }} />
            <h3 style={{ color: '#fff' }}>3. The Iron Gate</h3>
            <p style={{ color: 'rgba(255,255,255,0.8)', margin: 0 }}>Funds are strictly converted 1.00 GHS = 1.00 Locked Meal Credit (MC).</p>
          </div>

          <ArrowRight size={24} style={{ margin: '0 auto', color: 'var(--cbx-text-muted)', transform: 'rotate(90deg)' }} />

          <div className="ops-card section-card" style={{ background: 'var(--cbx-surface)', borderRadius: '3rem', padding: '2rem', border: '1px solid var(--cbx-border)'}}>
            <CheckCircle2 size={28} style={{ color: 'var(--cbx-color-primary)', marginBottom: '1rem' }} />
            <h3>4. Institutional Purchase</h3>
            <p className="muted" style={{ margin: 0 }}>MC is spent exclusively at vetted campus vendors within the closed-loop.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
