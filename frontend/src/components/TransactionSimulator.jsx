import React, { useState } from 'react';
import { createTransaction } from '../api';
import './TransactionSimulator.css';

const PRESET_TRANSACTIONS = [
  {
    label: '$800 at Best Buy',
    emoji: '💻',
    merchant_name: 'Best Buy',
    merchant_category: 'ELECTRONICS',
    amount: 800,
    description: 'Samsung 65" QLED TV',
  },
  {
    label: '$1,200 Delta Airlines',
    emoji: '✈️',
    merchant_name: 'Delta Airlines',
    merchant_category: 'AIRLINES',
    amount: 1200,
    description: 'Round-trip NYC to LAX',
  },
  {
    label: '$250 Tiffany & Co.',
    emoji: '💍',
    merchant_name: "Tiffany & Co.",
    merchant_category: 'JEWELRY',
    amount: 250,
    description: 'Silver bracelet',
  },
  {
    label: '$45 Walmart',
    emoji: '🛒',
    merchant_name: 'Walmart',
    merchant_category: 'GROCERY',
    amount: 45,
    description: 'Weekly groceries',
  },
  {
    label: '$2,500 Apple Store',
    emoji: '🍎',
    merchant_name: 'Apple Store',
    merchant_category: 'ELECTRONICS',
    amount: 2500,
    description: 'MacBook Pro 16"',
  },
  {
    label: '$180 Gap',
    emoji: '👗',
    merchant_name: 'Gap',
    merchant_category: 'CLOTHING',
    amount: 180,
    description: 'Seasonal clothing',
  },
];

const CATEGORIES = [
  'ELECTRONICS', 'AIRLINES', 'JEWELRY', 'RETAIL', 'CLOTHING',
  'FURNITURE', 'APPLIANCES', 'TRAVEL', 'GROCERY', 'RESTAURANTS',
  'HOTEL', 'LUXURY',
];

export default function TransactionSimulator({ userId, onTransactionCreated }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [showCustom, setShowCustom] = useState(false);

  const [custom, setCustom] = useState({
    merchant_name: '',
    merchant_category: 'ELECTRONICS',
    amount: '',
    description: '',
  });

  const handlePreset = async (preset) => {
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const res = await createTransaction({
        user_id: userId,
        ...preset,
      });
      setResult(res);
      onTransactionCreated();
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCustomSubmit = async (e) => {
    e.preventDefault();
    if (!custom.merchant_name || !custom.amount) return;
    setLoading(true);
    setResult(null);
    setError(null);
    try {
      const res = await createTransaction({
        user_id: userId,
        merchant_name: custom.merchant_name,
        merchant_category: custom.merchant_category,
        amount: parseFloat(custom.amount),
        description: custom.description,
      });
      setResult(res);
      onTransactionCreated();
      setCustom({ merchant_name: '', merchant_category: 'ELECTRONICS', amount: '', description: '' });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="simulator glass-card">
      <div className="sim-header">
        <div className="sim-title-row">
          <div className="sim-icon">⚡</div>
          <div>
            <h3 className="sim-title">Transaction Simulator</h3>
            <p className="sim-sub">Swipe a card to trigger the BenefitPulse Rule Engine</p>
          </div>
        </div>
        <button
          id="toggle-custom-txn"
          className={`btn btn-ghost btn-sm ${showCustom ? 'active' : ''}`}
          onClick={() => setShowCustom(v => !v)}
        >
          {showCustom ? '← Presets' : '✏️ Custom'}
        </button>
      </div>

      {!showCustom ? (
        <div className="presets-grid">
          {PRESET_TRANSACTIONS.map((p, i) => (
            <button
              key={i}
              id={`preset-txn-${i}`}
              className="preset-btn"
              onClick={() => handlePreset(p)}
              disabled={loading}
            >
              <span className="preset-emoji">{p.emoji}</span>
              <span className="preset-label">{p.label}</span>
            </button>
          ))}
        </div>
      ) : (
        <form className="custom-form" onSubmit={handleCustomSubmit}>
          <div className="custom-row">
            <div className="custom-field">
              <label className="custom-label">Merchant Name</label>
              <input
                id="custom-merchant-name"
                className="custom-input"
                placeholder="e.g. Best Buy"
                value={custom.merchant_name}
                onChange={e => setCustom(v => ({ ...v, merchant_name: e.target.value }))}
                required
              />
            </div>
            <div className="custom-field">
              <label className="custom-label">Amount (USD)</label>
              <input
                id="custom-amount"
                className="custom-input"
                type="number"
                min="1"
                step="0.01"
                placeholder="e.g. 800"
                value={custom.amount}
                onChange={e => setCustom(v => ({ ...v, amount: e.target.value }))}
                required
              />
            </div>
          </div>
          <div className="custom-row">
            <div className="custom-field">
              <label className="custom-label">Category</label>
              <select
                id="custom-category"
                className="custom-input"
                value={custom.merchant_category}
                onChange={e => setCustom(v => ({ ...v, merchant_category: e.target.value }))}
              >
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div className="custom-field">
              <label className="custom-label">Description (optional)</label>
              <input
                id="custom-description"
                className="custom-input"
                placeholder="e.g. MacBook Pro 16-inch"
                value={custom.description}
                onChange={e => setCustom(v => ({ ...v, description: e.target.value }))}
              />
            </div>
          </div>
          <button
            id="submit-custom-txn"
            type="submit"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? '⏳ Processing...' : '⚡ Swipe Card'}
          </button>
        </form>
      )}

      {/* Result */}
      {loading && (
        <div className="sim-result sim-loading">
          <div className="sim-spinner" />
          <span>Running Rule Engine...</span>
        </div>
      )}

      {result && !loading && (
        <div className={`sim-result ${result.claims_generated?.length > 0 ? 'sim-hit' : 'sim-miss'}`}>
          {result.claims_generated?.length > 0 ? (
            <>
              <span className="result-icon">🎯</span>
              <div>
                <div className="result-title">
                  {result.claims_generated.length} Benefit{result.claims_generated.length > 1 ? 's' : ''} Detected!
                </div>
                <div className="result-sub">
                  Pre-filled claim{result.claims_generated.length > 1 ? 's' : ''} ready for your approval
                </div>
              </div>
            </>
          ) : (
            <>
              <span className="result-icon">📋</span>
              <div>
                <div className="result-title">No Benefits Triggered</div>
                <div className="result-sub">This transaction doesn't match any eligible benefit rules</div>
              </div>
            </>
          )}
        </div>
      )}

      {error && !loading && (
        <div className="sim-result sim-error">
          <span>⚠️</span>
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
