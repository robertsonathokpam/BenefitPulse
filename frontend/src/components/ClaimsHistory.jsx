import React from 'react';
import './ClaimsHistory.css';

const STATUS_CONFIG = {
  PENDING:   { label: 'Pending',   class: 'badge-pending',   icon: '⏳' },
  CONFIRMED: { label: 'Confirmed', class: 'badge-confirmed', icon: '✅' },
  REJECTED:  { label: 'Dismissed', class: 'badge-rejected',  icon: '❌' },
  SUBMITTED: { label: 'Submitted', class: 'badge-confirmed', icon: '📤' },
};

const BENEFIT_ICONS = {
  PURCHASE_PROTECTION: '🛡️',
  RETURN_PROTECTION:   '↩️',
  TRAVEL_DELAY:        '✈️',
  EXTENDED_WARRANTY:   '🔧',
};

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function formatCurrency(val) {
  return `$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
}

export default function ClaimsHistory({ claims, onClaimClick }) {
  if (claims.length === 0) {
    return (
      <div className="claims-history">
        <div className="history-header">
          <h2 className="history-title">Claims History</h2>
        </div>
        <div className="empty-state glass-card">
          <div className="empty-icon">📋</div>
          <div className="empty-title">No claims yet</div>
          <div className="empty-sub">Claims will appear here once you confirm a benefit</div>
        </div>
      </div>
    );
  }

  return (
    <div className="claims-history">
      <div className="history-header">
        <h2 className="history-title">Claims History</h2>
        <span className="feed-count">{claims.length} total</span>
      </div>

      <div className="history-table-wrap glass-card">
        <table className="history-table">
          <thead>
            <tr>
              <th>Benefit</th>
              <th>Merchant</th>
              <th>Purchase</th>
              <th>Coverage</th>
              <th>Status</th>
              <th>Filed</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {claims.map(claim => {
              const s = STATUS_CONFIG[claim.status] || STATUS_CONFIG.PENDING;
              const d = claim.prefilled_data || {};
              return (
                <tr
                  key={claim.id}
                  id={`history-claim-${claim.id}`}
                  className="history-row"
                  onClick={() => onClaimClick(claim)}
                >
                  <td>
                    <div className="benefit-cell">
                      <span className="benefit-emoji">
                        {BENEFIT_ICONS[claim.benefit_type] || '📋'}
                      </span>
                      <span className="benefit-name">
                        {claim.benefit_type.replace(/_/g, ' ')}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="merchant-cell">{d.merchant || '—'}</div>
                    <div className="meta-cell">{d.merchant_category}</div>
                  </td>
                  <td>
                    <div className="amount-cell">{formatCurrency(d.purchase_amount)}</div>
                    <div className="meta-cell">{d.purchase_date}</div>
                  </td>
                  <td>
                    <div className="coverage-cell">{formatCurrency(d.coverage_amount)}</div>
                  </td>
                  <td>
                    <span className={`badge ${s.class}`}>
                      {s.icon} {s.label}
                    </span>
                  </td>
                  <td className="meta-cell">{formatDate(claim.created_at)}</td>
                  <td>
                    <button className="view-btn">View →</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
