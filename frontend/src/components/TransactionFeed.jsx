import React from 'react';
import './TransactionFeed.css';

const CATEGORY_ICONS = {
  ELECTRONICS:      '💻',
  COMPUTERS:        '🖥️',
  TECH:             '⚡',
  APPLIANCES:       '🏠',
  JEWELRY:          '💍',
  JEWELLERY:        '💍',
  WATCHES:          '⌚',
  RETAIL:           '🛍️',
  DEPARTMENT_STORE: '🏬',
  CLOTHING:         '👗',
  FURNITURE:        '🛋️',
  AIRLINES:         '✈️',
  AIRLINE:          '✈️',
  FLIGHTS:          '✈️',
  AVIATION:         '✈️',
  TRAVEL:           '🌍',
  AIR_TRAVEL:       '✈️',
  HOTEL:            '🏨',
  HOTELS:           '🏨',
  RESTAURANTS:      '🍽️',
  GAS_STATION:      '⛽',
  GROCERY:          '🛒',
  PHARMACY:         '💊',
  ENTERTAINMENT:    '🎭',
  LUXURY:           '👑',
};

const BENEFIT_LABELS = {
  PURCHASE_PROTECTION: { label: 'Purchase Protection', color: '#3B82F6', icon: '🛡️' },
  RETURN_PROTECTION:   { label: 'Return Protection',   color: '#10B981', icon: '↩️' },
  TRAVEL_DELAY:        { label: 'Travel Delay',         color: '#F59E0B', icon: '✈️' },
  EXTENDED_WARRANTY:   { label: 'Extended Warranty',   color: '#7C3AED', icon: '🔧' },
};

function getCategoryIcon(category) {
  return CATEGORY_ICONS[category?.toUpperCase()] || '💳';
}

function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatAmount(amt) {
  return `$${Number(amt).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
}

export default function TransactionFeed({ transactions, claims, onTransactionClick }) {
  // Build a map: transactionId → associated claims
  const claimMap = {};
  claims.forEach(c => {
    if (!claimMap[c.transaction_id]) claimMap[c.transaction_id] = [];
    claimMap[c.transaction_id].push(c);
  });

  if (transactions.length === 0) {
    return (
      <div className="transaction-feed">
        <div className="feed-header">
          <h2 className="feed-title">Recent Transactions</h2>
        </div>
        <div className="empty-state glass-card">
          <div className="empty-icon">💳</div>
          <div className="empty-title">No transactions yet</div>
          <div className="empty-sub">Use the simulator below to swipe your card</div>
        </div>
      </div>
    );
  }

  return (
    <div className="transaction-feed">
      <div className="feed-header">
        <h2 className="feed-title">Recent Transactions</h2>
        <span className="feed-count">{transactions.length} total</span>
      </div>

      <div className="feed-list">
        {transactions.map((txn, i) => {
          const txnClaims = claimMap[txn.id] || [];
          const hasClaims = txnClaims.length > 0;

          return (
            <div
              key={txn.id}
              id={`txn-${txn.id}`}
              className={`txn-row glass-card ${hasClaims ? 'txn-has-claims' : ''}`}
              style={{ animationDelay: `${i * 50}ms` }}
              onClick={() => hasClaims && onTransactionClick && onTransactionClick(txn, txnClaims)}
            >
              {/* Merchant Icon */}
              <div className="txn-icon">
                {getCategoryIcon(txn.merchant_category)}
              </div>

              {/* Details */}
              <div className="txn-details">
                <div className="txn-merchant">{txn.merchant_name}</div>
                <div className="txn-meta">
                  <span className="txn-category">{txn.merchant_category}</span>
                  <span className="txn-dot">·</span>
                  <span className="txn-date">{formatDate(txn.transaction_date)}</span>
                </div>
              </div>

              {/* Benefit Tags */}
              {hasClaims && (
                <div className="txn-benefits">
                  {txnClaims.map(c => {
                    const b = BENEFIT_LABELS[c.benefit_type] || {};
                    return (
                      <span
                        key={c.id}
                        className="benefit-tag"
                        style={{ '--tag-color': b.color || '#666' }}
                      >
                        {b.icon} {b.label}
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Amount */}
              <div className="txn-right">
                <div className="txn-amount">{formatAmount(txn.amount)}</div>
                <div className="txn-status">
                  {hasClaims ? (
                    <span className="txn-eligible">Benefit Detected ✦</span>
                  ) : (
                    <span className="txn-no-benefit">No Benefit</span>
                  )}
                </div>
              </div>

              {/* Arrow hint if clickable */}
              {hasClaims && (
                <div className="txn-arrow">›</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
