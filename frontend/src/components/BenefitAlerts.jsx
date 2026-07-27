import React from 'react';
import './BenefitAlerts.css';

const BENEFIT_CONFIG = {
  PURCHASE_PROTECTION: {
    label: 'Purchase Protection',
    icon: '🛡️',
    gradient: 'linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)',
    accent: '#3B82F6',
  },
  RETURN_PROTECTION: {
    label: 'Return Protection',
    icon: '↩️',
    gradient: 'linear-gradient(135deg, #065f46 0%, #10b981 100%)',
    accent: '#10B981',
  },
  TRAVEL_DELAY: {
    label: 'Travel Delay Coverage',
    icon: '✈️',
    gradient: 'linear-gradient(135deg, #92400e 0%, #f59e0b 100%)',
    accent: '#F59E0B',
  },
  EXTENDED_WARRANTY: {
    label: 'Extended Warranty',
    icon: '🔧',
    gradient: 'linear-gradient(135deg, #4c1d95 0%, #7c3aed 100%)',
    accent: '#7C3AED',
  },
};

function formatCurrency(val) {
  return `$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
}

export default function BenefitAlerts({ claims, onClaimClick, onConfirm, onReject }) {
  const pending = claims.filter(c => c.status === 'PENDING');

  if (pending.length === 0) return null;

  return (
    <div className="benefit-alerts-section">
      <div className="alerts-header">
        <div className="alerts-header-left">
          <div className="alerts-dot" />
          <h2 className="alerts-title">Benefits Detected</h2>
          <span className="alerts-count">{pending.length}</span>
        </div>
        <div className="alerts-subtitle">
          These claims have been pre-filled — confirm with one tap
        </div>
      </div>

      {/* Pipeline Steps */}
      <div className="pipeline-steps">
        {['Detect', 'Match', 'Pre-fill', 'Confirm'].map((step, i) => (
          <React.Fragment key={step}>
            <div className={`pipeline-step ${i === 3 ? 'pipeline-step-active' : 'pipeline-step-done'}`}>
              <div className="pipeline-step-num">{i < 3 ? '✓' : i + 1}</div>
              <div className="pipeline-step-label">{step}</div>
            </div>
            {i < 3 && <div className="pipeline-arrow">›</div>}
          </React.Fragment>
        ))}
      </div>

      <div className="alerts-list">
        {pending.map((claim, idx) => {
          const config = BENEFIT_CONFIG[claim.benefit_type] || BENEFIT_CONFIG.PURCHASE_PROTECTION;
          const d = claim.prefilled_data || {};

          return (
            <div
              key={claim.id}
              id={`claim-alert-${claim.id}`}
              className="alert-card"
              style={{ animationDelay: `${idx * 80}ms` }}
            >
              {/* Card header band */}
              <div className="alert-band" style={{ background: config.gradient }} />

              <div className="alert-body">
                {/* Left: icon + info */}
                <div className="alert-left">
                  <div className="alert-icon" style={{ background: `${config.accent}20`, color: config.accent }}>
                    {config.icon}
                  </div>
                  <div className="alert-info">
                    <div className="alert-benefit-name" style={{ color: config.accent }}>
                      {config.label}
                    </div>
                    <div className="alert-merchant">{d.merchant || 'Unknown Merchant'}</div>
                    <div className="alert-meta">
                      <span>Purchased {d.purchase_date}</span>
                      <span>·</span>
                      <span>{formatCurrency(d.purchase_amount)}</span>
                    </div>
                  </div>
                </div>

                {/* Right: coverage + actions */}
                <div className="alert-right">
                  <div className="alert-coverage">
                    <div className="coverage-label">Coverage</div>
                    <div className="coverage-amount" style={{ color: config.accent }}>
                      {formatCurrency(d.coverage_amount)}
                    </div>
                  </div>
                  <div className="alert-actions">
                    <button
                      id={`confirm-claim-${claim.id}`}
                      className="btn btn-success btn-sm"
                      onClick={() => onConfirm(claim.id)}
                    >
                      ✓ Confirm & Submit
                    </button>
                    <button
                      id={`view-claim-${claim.id}`}
                      className="btn btn-ghost btn-sm"
                      onClick={() => onClaimClick(claim)}
                    >
                      View Details
                    </button>
                    <button
                      id={`dismiss-claim-${claim.id}`}
                      className="btn btn-danger btn-sm"
                      onClick={() => onReject(claim.id)}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
