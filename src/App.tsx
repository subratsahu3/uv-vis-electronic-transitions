import { useState } from 'react';
import { Zap } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CompUvVisPanel } from './components/CompUvVisPanel';

export function App() {
  const [resetCounter, setResetCounter] = useState(0);

  return (
    <ErrorBoundary moduleName="UV-Visible Electronic Transition Prediction" onReset={() => setResetCounter((c) => c + 1)}>
      <div className="app-shell">
        <header className="app-header">
          <div className="header-inner">
            <div className="brand">
              <div className="brand-icon">
                <Zap size={21} />
              </div>
              <div>
                <h1 className="brand-title">UV-Visible Electronic Transition Prediction</h1>
                <p className="brand-subtitle">π-MO eigensolver, HOMO–LUMO gaps, oscillator strengths & solvatochromic shifts</p>
              </div>
            </div>
            <div className="status-pill" title="100% client-side offline-ready workbench">
              <span className="status-dot" />
              24/7 OFFLINE READY
            </div>
          </div>
        </header>

        <main className="main-content">
          <ErrorBoundary
            key={resetCounter}
            moduleName="UV-Visible Electronic Transition Prediction"
            onReset={() => setResetCounter((c) => c + 1)}
          >
            <CompUvVisPanel />
          </ErrorBoundary>
        </main>

        <footer className="app-footer">
          UV-Visible Electronic Transition Prediction · Deployed on GitHub Pages · 100% Client-Side Numerical &amp; Analytical Workbench
        </footer>
      </div>
    </ErrorBoundary>
  );
}

export default App;
