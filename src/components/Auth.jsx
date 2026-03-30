import AuthScreen from './AuthScreen';
import './PublicLandingPage.css';

export default function Auth(props) {
  return (
    <div className="auth-split-layout" style={{ display: 'flex', minHeight: '100vh', background: 'var(--cbx-surface)' }}>
      {/* Container override to center the auth-shell cleanly */}
      <div className="auth-form-side" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', overflowY: 'auto' }}>
         <AuthScreen {...props} />
      </div>
      
      {/* Right panel: Premium imagery */}
      <div className="auth-hero-side hide-mobile" style={{ flex: 1.2, background: 'var(--cbx-color-primary)', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', color: '#fff', padding: '4rem', borderRadius: '3rem 0 0 3rem', boxShadow: '-10px 0 30px rgba(0,0,0,0.1)' }}>
        <h2 style={{ fontSize: '3.5rem', color: '#eff3f0', marginBottom: '1rem', fontWeight: 700, fontStyle: 'italic', letterSpacing: '-0.02em', textAlign: 'center' }}>The Iron Gate.</h2>
        <p style={{ fontSize: '1.25rem', color: 'rgba(239, 243, 240, 0.8)', maxWidth: '440px', textAlign: 'center', lineHeight: 1.6 }}>Keep food money focused purely on campus meals with ChopBox's strict 1:1 Meal Credit conversion system.</p>
      </div>
    </div>
  );
}
