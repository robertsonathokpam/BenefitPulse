import React, { useState, useEffect, useCallback } from 'react';
import './App.css';

import {
  fetchUsers,
  fetchTransactions,
  fetchPendingClaims,
  fetchAllClaims,
  confirmClaim,
  rejectClaim,
} from './api';

import Header             from './components/Header';
import StatsBar           from './components/StatsBar';
import BenefitAlerts      from './components/BenefitAlerts';
import TransactionFeed    from './components/TransactionFeed';
import ClaimModal         from './components/ClaimModal';
import TransactionSimulator from './components/TransactionSimulator';
import ClaimsHistory      from './components/ClaimsHistory';

// ── Active Tab Options ────────────────────────────────────────────────────────
const TABS = [
  { id: 'dashboard', label: '🏠 Dashboard' },
  { id: 'history',   label: '📋 Claims History' },
];

export default function App() {
  const [users, setUsers]               = useState([]);
  const [activeUserId, setActiveUserId] = useState(null);
  const [user, setUser]                 = useState(null);

  const [transactions, setTransactions] = useState([]);
  const [pendingClaims, setPendingClaims] = useState([]);
  const [allClaims, setAllClaims]       = useState([]);

  const [selectedClaim, setSelectedClaim] = useState(null);
  const [modalLoading, setModalLoading]   = useState(false);
  const [activeTab, setActiveTab]         = useState('dashboard');
  const [loading, setLoading]             = useState(true);
  const [toast, setToast]                 = useState(null);

  // ── Toast Helper ────────────────────────────────────────────────────────────
  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  // ── Data Fetching ───────────────────────────────────────────────────────────
  const loadData = useCallback(async (userId) => {
    if (!userId) return;
    try {
      const [txns, pending, all] = await Promise.all([
        fetchTransactions(userId),
        fetchPendingClaims(userId),
        fetchAllClaims(userId),
      ]);
      setTransactions(txns);
      setPendingClaims(pending);
      setAllClaims(all);
    } catch (e) {
      showToast(`Error loading data: ${e.message}`, 'error');
    }
  }, []);

  // Load users on mount
  useEffect(() => {
    const init = async () => {
      try {
        const u = await fetchUsers();
        setUsers(u);
        if (u.length > 0) {
          setActiveUserId(u[0].id);
          setUser(u[0]);
        }
      } catch (e) {
        showToast(`Cannot connect to API: ${e.message}`, 'error');
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  // Reload data when active user changes
  useEffect(() => {
    if (activeUserId) {
      loadData(activeUserId);
    }
  }, [activeUserId, loadData]);

  // Switch user
  const handleUserSwitch = (u) => {
    setUser(u);
    setActiveUserId(u.id);
    setTransactions([]);
    setPendingClaims([]);
    setAllClaims([]);
    setSelectedClaim(null);
  };

  // ── Claim Actions ───────────────────────────────────────────────────────────
  const handleConfirm = async (claimId, notes = '') => {
    setModalLoading(true);
    try {
      await confirmClaim(claimId, notes);
      showToast('✅ Claim confirmed and submitted!', 'success');
      setSelectedClaim(null);
      await loadData(activeUserId);
    } catch (e) {
      showToast(`Error: ${e.message}`, 'error');
    } finally {
      setModalLoading(false);
    }
  };

  const handleReject = async (claimId) => {
    setModalLoading(true);
    try {
      await rejectClaim(claimId);
      showToast('Claim dismissed.', 'info');
      setSelectedClaim(null);
      await loadData(activeUserId);
    } catch (e) {
      showToast(`Error: ${e.message}`, 'error');
    } finally {
      setModalLoading(false);
    }
  };

  // ── Loading Screen ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="app-loading">
        <div className="app-loading-content">
          <div className="app-loading-logo">⚡</div>
          <div className="app-loading-title">BenefitPulse</div>
          <div className="app-loading-spinner" />
          <div className="app-loading-sub">Connecting to Rule Engine...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      {/* Header */}
      <Header user={user} pendingCount={pendingClaims.length} />

      <main className="app-main">
        <div className="container">

          {/* User Switcher (PoC helper) */}
          {users.length > 1 && (
            <div className="user-switcher">
              <span className="user-switcher-label">Member:</span>
              {users.map(u => (
                <button
                  key={u.id}
                  id={`user-switch-${u.id}`}
                  className={`user-switch-btn ${u.id === activeUserId ? 'active' : ''}`}
                  onClick={() => handleUserSwitch(u)}
                >
                  {u.name.split(' ')[0]} · {u.card_tier.name}
                </button>
              ))}
            </div>
          )}

          {/* Stats */}
          <StatsBar transactions={transactions} claims={allClaims} />

          {/* Tabs */}
          <div className="tab-bar">
            {TABS.map(t => (
              <button
                key={t.id}
                id={`tab-${t.id}`}
                className={`tab-btn ${activeTab === t.id ? 'tab-active' : ''}`}
                onClick={() => setActiveTab(t.id)}
              >
                {t.label}
                {t.id === 'dashboard' && pendingClaims.length > 0 && (
                  <span className="tab-badge">{pendingClaims.length}</span>
                )}
              </button>
            ))}
          </div>

          {/* ── Dashboard Tab ──────────────────────────────────────────── */}
          {activeTab === 'dashboard' && (
            <div className="dashboard-grid">
              <div className="main-column">
                {/* Benefit Alerts */}
                {pendingClaims.length > 0 && (
                  <BenefitAlerts
                    claims={pendingClaims}
                    onClaimClick={setSelectedClaim}
                    onConfirm={handleConfirm}
                    onReject={handleReject}
                  />
                )}

                {/* Transaction Feed */}
                <TransactionFeed
                  transactions={transactions}
                  claims={allClaims}
                  onTransactionClick={(txn, txnClaims) => {
                    if (txnClaims.length === 1) setSelectedClaim(txnClaims[0]);
                  }}
                />
              </div>

              <div className="side-column">
                {/* Simulator */}
                <TransactionSimulator
                  userId={activeUserId}
                  onTransactionCreated={() => loadData(activeUserId)}
                />

                {/* Card Benefits Summary */}
                {user?.card_tier?.policies && (
                  <div className="benefits-summary glass-card">
                    <div className="bs-header">
                      <div className="bs-tier-badge">{user.card_tier.name}</div>
                      <h3 className="bs-title">Active Benefits</h3>
                    </div>
                    <div className="bs-list">
                      {Object.keys(user.card_tier.policies).map(key => {
                        const ICONS = {
                          PURCHASE_PROTECTION: '🛡️',
                          RETURN_PROTECTION:   '↩️',
                          TRAVEL_DELAY:        '✈️',
                          EXTENDED_WARRANTY:   '🔧',
                        };
                        return (
                          <div key={key} className="bs-item">
                            <span className="bs-icon">{ICONS[key] || '📋'}</span>
                            <span className="bs-name">
                              {key.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase())}
                            </span>
                            <span className="bs-active">Active</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── Claims History Tab ────────────────────────────────────── */}
          {activeTab === 'history' && (
            <ClaimsHistory
              claims={allClaims}
              onClaimClick={setSelectedClaim}
            />
          )}
        </div>
      </main>

      {/* Claim Detail Modal */}
      {selectedClaim && (
        <ClaimModal
          claim={selectedClaim}
          onConfirm={handleConfirm}
          onReject={handleReject}
          onClose={() => setSelectedClaim(null)}
          loading={modalLoading}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.type === 'success' && '✅ '}
          {toast.type === 'error'   && '⚠️ '}
          {toast.type === 'info'    && 'ℹ️ '}
          {toast.msg}
        </div>
      )}
    </div>
  );
}
