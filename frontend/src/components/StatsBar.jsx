import React from 'react';
import './StatsBar.css';

export default function StatsBar({ transactions, claims }) {
  const totalSpend = transactions.reduce((sum, t) => sum + t.amount, 0);
  const pendingClaims   = claims.filter(c => c.status === 'PENDING').length;
  const confirmedClaims = claims.filter(c => c.status === 'CONFIRMED').length;
  const totalCoverage = claims
    .filter(c => c.status === 'CONFIRMED')
    .reduce((sum, c) => sum + (c.prefilled_data?.coverage_amount || 0), 0);

  const stats = [
    {
      id: 'total-spend',
      label: 'Total Spend',
      value: `$${totalSpend.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      icon: '💳',
      color: '#3B82F6',
    },
    {
      id: 'benefits-detected',
      label: 'Benefits Detected',
      value: pendingClaims,
      icon: '🔍',
      color: '#F59E0B',
      badge: pendingClaims > 0 ? 'Action Required' : null,
    },
    {
      id: 'claims-filed',
      label: 'Claims Filed',
      value: confirmedClaims,
      icon: '✅',
      color: '#10B981',
    },
    {
      id: 'coverage-saved',
      label: 'Coverage Secured',
      value: `$${totalCoverage.toLocaleString('en-US', { minimumFractionDigits: 2 })}`,
      icon: '🛡️',
      color: '#7C3AED',
    },
  ];

  return (
    <div className="stats-bar">
      {stats.map((stat) => (
        <div className="stat-card glass-card" key={stat.id} id={`stat-${stat.id}`}>
          <div className="stat-icon" style={{ background: `${stat.color}20`, color: stat.color }}>
            {stat.icon}
          </div>
          <div className="stat-content">
            <div className="stat-value" style={{ color: stat.color }}>
              {stat.value}
            </div>
            <div className="stat-label">{stat.label}</div>
          </div>
          {stat.badge && (
            <div className="stat-badge">{stat.badge}</div>
          )}
        </div>
      ))}
    </div>
  );
}
