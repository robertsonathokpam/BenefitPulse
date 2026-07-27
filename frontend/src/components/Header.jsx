import React from 'react';
import './Header.css';

const TIER_COLORS = {
  Gold:       { from: '#B8860B', to: '#FFD700' },
  Platinum:   { from: '#718096', to: '#E2E8F0' },
  Centurion:  { from: '#1a1a1a', to: '#555' },
};

export default function Header({ user, pendingCount }) {
  if (!user) return null;

  const tier  = user.card_tier?.name || 'Gold';
  const color = TIER_COLORS[tier] || TIER_COLORS.Gold;
  const last4 = user.card_number?.slice(-4) || '••••';

  return (
    <header className="header">
      <div className="container">
        <div className="header-inner">
          {/* Brand */}
          <div className="header-brand">
            <div className="brand-logo">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <rect width="28" height="28" rx="8" fill="#006FCF"/>
                <path d="M7 14h14M14 7v14" stroke="white" strokeWidth="2.5" strokeLinecap="round"/>
                <circle cx="14" cy="14" r="4" fill="none" stroke="white" strokeWidth="1.5"/>
              </svg>
            </div>
            <div>
              <div className="brand-name">BenefitPulse</div>
              <div className="brand-tagline">Card Benefit Activation Engine</div>
            </div>
          </div>

          {/* Notification Bell */}
          <div className="header-actions">
            {pendingCount > 0 && (
              <div className="notif-bell" title={`${pendingCount} pending claim(s)`}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 01-3.46 0"/>
                </svg>
                <span className="notif-count">{pendingCount}</span>
              </div>
            )}

            {/* Card Chip */}
            <div className="card-chip" style={{ '--from': color.from, '--to': color.to }}>
              <div className="card-chip-tier">{tier}</div>
              <div className="card-chip-number">•••• {last4}</div>
            </div>

            {/* Avatar */}
            <div className="avatar">
              {user.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
