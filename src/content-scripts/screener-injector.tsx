import { lazy, Suspense, useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import indexStyle from '../index.css?inline';

// Lazy-load the full React app so the content script loader stays tiny
const App = lazy(() => import('../sidepanel/App'));

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center h-full bg-zinc-950">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-zinc-700 border-t-emerald-500 rounded-full animate-spin" />
        <p className="text-xs text-zinc-500 font-medium">Loading Screener Companion…</p>
      </div>
    </div>
  );
}

function OverlayContainer() {
  const [isOpen, setIsOpen] = useState(false);

  // Pre-import the module after 1 second so first open is fast
  useEffect(() => {
    const timer = setTimeout(() => {
      import('../sidepanel/App').catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  // Close on Escape key
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  return (
    <>
      <style>{indexStyle}</style>

      {/* Floating Action Button — always visible on screener pages */}
      <button
        id="sc-compare-btn"
        onClick={() => setIsOpen(true)}
        style={{
          position: 'fixed',
          bottom: '24px',
          right: '24px',
          height: '48px',
          padding: '0 20px',
          borderRadius: '24px',
          background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)',
          color: 'white',
          border: 'none',
          boxShadow: '0 4px 20px rgba(16, 185, 129, 0.35)',
          cursor: 'pointer',
          zIndex: 99999,
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          fontFamily: "'Inter', system-ui, sans-serif",
          fontWeight: 600,
          fontSize: '14px',
          transition: 'transform 0.15s ease, box-shadow 0.15s ease',
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)';
          (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 8px 28px rgba(16, 185, 129, 0.5)';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)';
          (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 4px 20px rgba(16, 185, 129, 0.35)';
        }}
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
        Compare
      </button>

      {/* Fullscreen Glassmorphic Overlay */}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999999,
            backgroundColor: 'rgba(0, 0, 0, 0.72)',
            backdropFilter: 'blur(12px)',
            WebkitBackdropFilter: 'blur(12px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            fontFamily: "'Inter', system-ui, sans-serif",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <div
            style={{
              background: '#09090b',
              border: '1px solid rgba(63, 63, 70, 0.8)',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '1280px',
              height: '88vh',
              maxHeight: '860px',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 25px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.03)',
            }}
          >
            <Suspense fallback={<LoadingSpinner />}>
              <App onClose={() => setIsOpen(false)} />
            </Suspense>
          </div>
        </div>
      )}
    </>
  );
}

function initOverlay() {
  if (document.getElementById('screener-companion-root')) return;

  const container = document.createElement('div');
  container.id = 'screener-companion-root';
  container.style.cssText = 'position:fixed;bottom:0;right:0;width:0;height:0;overflow:visible;z-index:999999;';
  document.body.appendChild(container);

  const shadow = container.attachShadow({ mode: 'open' });
  const mountPoint = document.createElement('div');
  shadow.appendChild(mountPoint);

  createRoot(mountPoint).render(<OverlayContainer />);
}

if (document.readyState === 'complete' || document.readyState === 'interactive') {
  initOverlay();
} else {
  window.addEventListener('DOMContentLoaded', initOverlay);
}
