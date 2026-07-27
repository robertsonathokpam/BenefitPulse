/**
 * api.js — Centralized API client for BenefitPulse.
 * All calls to the FastAPI backend go through here.
 */

const BASE_URL = "http://localhost:8000";

async function request(path, options = {}) {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "API error");
  }

  return res.json();
}

// ── Users ────────────────────────────────────────────────────────────────────
export const fetchUsers = () => request("/api/users");
export const fetchUser = (userId) => request(`/api/users/${userId}`);

// ── Transactions ──────────────────────────────────────────────────────────────
export const fetchTransactions = (userId) =>
  request(`/api/transactions?user_id=${userId}`);

export const createTransaction = (payload) =>
  request("/api/transactions", {
    method: "POST",
    body: JSON.stringify(payload),
  });

// ── Claims ────────────────────────────────────────────────────────────────────
export const fetchPendingClaims = (userId) =>
  request(`/api/claims/pending?user_id=${userId}`);

export const fetchAllClaims = (userId) =>
  request(`/api/claims?user_id=${userId}`);

export const confirmClaim = (claimId, notes = "") =>
  request(`/api/claims/${claimId}/confirm`, {
    method: "POST",
    body: JSON.stringify({ notes }),
  });

export const rejectClaim = (claimId) =>
  request(`/api/claims/${claimId}/reject`, {
    method: "POST",
    body: JSON.stringify({ notes: "Dismissed by member" }),
  });
