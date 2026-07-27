import React, { useState } from 'react';
import './ClaimModal.css';

const BENEFIT_CONFIG = {
  PURCHASE_PROTECTION: {
    label: 'Purchase Protection',
    icon: '🛡️',
    gradient: 'linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%)',
    accent: '#3B82F6',
    description: 'Covers eligible items against damage and theft.',
  },
  RETURN_PROTECTION: {
    label: 'Return Protection',
    icon: '↩️',
    gradient: 'linear-gradient(135deg, #064e3b 0%, #10b981 100%)',
    accent: '#10B981',
    description: 'Reimburses you if the merchant refuses a return.',
  },
  TRAVEL_DELAY: {
    label: 'Travel Delay Coverage',
    icon: '✈️',
    gradient: 'linear-gradient(135deg, #78350f 0%, #f59e0b 100%)',
    accent: '#F59E0B',
    description: 'Covers meals and lodging if your trip is delayed.',
  },
  EXTENDED_WARRANTY: {
    label: 'Extended Warranty',
    icon: '🔧',
    gradient: 'linear-gradient(135deg, #3b0764 0%, #7c3aed 100%)',
    accent: '#7C3AED',
    description: "Extends the manufacturer's warranty on eligible items.",
  },
};

function formatCurrency(val) {
  return `$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
}

function FieldRow({ label, value, highlight }) {
  return (
    <div className={`field-row ${highlight ? 'field-highlight' : ''}`}>
      <div className="field-label">{label}</div>
      <div className="field-value">{value}</div>
    </div>
  );
}

export default function ClaimModal({ claim, onConfirm, onReject, onClose, loading }) {
  const [notes, setNotes] = useState('');

  if (!claim) return null;

  const config = BENEFIT_CONFIG[claim.benefit_type] || BENEFIT_CONFIG.PURCHASE_PROTECTION;
  const d = claim.prefilled_data || {};

  const isPending = claim.status === 'PENDING';

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-box claim-modal">

        {/* Gradient Header */}
        <div className="claim-modal-header" style={{ background: config.gradient }}>
          <div className="claim-modal-icon">{config.icon}</div>
          <div>
            <div className="claim-modal-benefit">{config.label}</div>
            <div className="claim-modal-sub">{config.description}</div>
          </div>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        {/* Status Banner */}
        {!isPending && (
          <div className={`claim-status-banner ${claim.status.toLowerCase()}`}>
            {claim.status === 'CONFIRMED' && '✅ Claim Confirmed & Submitted'}
            {claim.status === 'REJECTED'  && '❌ Claim Dismissed'}
          </div>
        )}

        {/* Pre-filled Form */}
        <div className="claim-form">
          <div className="claim-form-title">
            <span className="auto-label">⚡ Auto-Generated Claim Form</span>
          </div>

          <div className="field-grid">
            <FieldRow label="Member Name"     value={d.member_name || '—'} />
            <FieldRow label="Card"            value={`${d.card_tier} •••• ${d.card_last4}`} />
            <FieldRow label="Merchant"        value={d.merchant || '—'} />
            <FieldRow label="Category"        value={d.merchant_category || '—'} />
            <FieldRow label="Purchase Date"   value={d.purchase_date || '—'} />
            <FieldRow label="Purchase Amount" value={formatCurrency(d.purchase_amount)} />
            <FieldRow
              label="Coverage Amount"
              value={formatCurrency(d.coverage_amount)}
              highlight
            />
            {d.coverage_days    && <FieldRow label="Coverage Period" value={`${d.coverage_days} days from purchase`} />}
            {d.return_window_days && <FieldRow label="Return Window" value={`${d.return_window_days} days`} />}
            {d.min_delay_hours  && <FieldRow label="Delay Threshold" value={`${d.min_delay_hours}+ hours`} />}
            {d.extra_years      && <FieldRow label="Warranty Extension" value={`+${d.extra_years} year(s)`} />}
          </div>

          <div className="claim-description-box">
            <div className="description-label">What's covered</div>
            <p className="description-text">{d.description}</p>
          </div>

          {/* Notes field (only if pending) */}
          {isPending && (
            <div className="notes-field">
              <label className="notes-label" htmlFor="claim-notes">
                Notes (optional)
              </label>
              <textarea
                id="claim-notes"
                className="notes-input"
                placeholder="Add any additional details about this claim..."
                value={notes}
                onChange={e => setNotes(e.target.value)}
                rows={3}
              />
            </div>
          )}
        </div>

        {/* Action Buttons */}
        {isPending && (
          <div className="modal-actions">
            <button
              id={`modal-confirm-${claim.id}`}
              className="btn btn-success btn-lg"
              onClick={() => onConfirm(claim.id, notes)}
              disabled={loading}
            >
              {loading ? '⏳ Submitting...' : '✓ Confirm & Submit Claim'}
            </button>
            <button
              id={`modal-reject-${claim.id}`}
              className="btn btn-danger"
              onClick={() => onReject(claim.id)}
              disabled={loading}
            >
              Dismiss
            </button>
            <button
              className="btn btn-ghost"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
          </div>
        )}

        {!isPending && (
          <div className="modal-actions">
            <button className="btn btn-ghost btn-lg" onClick={onClose}>Close</button>
          </div>
        )}
      </div>
    </div>
  );
}
