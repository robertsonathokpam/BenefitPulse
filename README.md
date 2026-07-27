# BenefitPulse — Card Benefit Activation Engine
### CodeStreet · American Express Hackathon

> *Turning unused card protections into claims that file themselves.*

---

## 🏗️ Project Structure

```
BenefitPulse/
├── backend/
│   ├── main.py           # FastAPI app + all API routes
│   ├── models.py         # SQLAlchemy ORM models (User, CardTier, Transaction, Claim)
│   ├── schemas.py        # Pydantic request/response schemas
│   ├── rule_engine.py    # ⚡ Core benefit matching logic
│   ├── database.py       # SQLAlchemy engine & session
│   ├── seed.py           # Demo data seeder (Gold/Platinum/Centurion tiers)
│   └── requirements.txt
│
├── frontend/
│   └── src/
│       ├── App.jsx                          # Root app, state, data fetching
│       ├── App.css                          # Layout, tabs, toast, loading
│       ├── index.css                        # Design system (tokens, utilities)
│       ├── api.js                           # API client module
│       └── components/
│           ├── Header.jsx/css               # Sticky nav, notification bell, card chip
│           ├── StatsBar.jsx/css             # KPI cards (spend, benefits, claims)
│           ├── BenefitAlerts.jsx/css        # Pending claims with pipeline steps
│           ├── TransactionFeed.jsx/css      # Recent transactions with benefit tags
│           ├── ClaimModal.jsx/css           # Pre-filled claim detail modal
│           ├── TransactionSimulator.jsx/css # Card swipe simulator
│           └── ClaimsHistory.jsx/css        # All claims history table
│
├── start_backend.ps1    # PowerShell script to start FastAPI
└── start_frontend.ps1   # PowerShell script to start Vite
```

---

## 🚀 Quick Start

### 1. Start the Backend (Terminal 1)

```powershell
# Install Python dependencies (one-time)
cd backend
python -m pip install -r requirements.txt

# Start the API server
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

API available at: **http://localhost:8000**  
Interactive docs: **http://localhost:8000/docs**

### 2. Start the Frontend (Terminal 2)

```powershell
cd frontend
npm install   # one-time
npm run dev
```

Frontend available at: **http://localhost:5173**

---

## 🧠 The Rule Engine (How it Works)

The engine lives in [`backend/rule_engine.py`](backend/rule_engine.py).

### Flow

```
POST /api/transactions
        │
        ▼
  Persist Transaction
        │
        ▼
  run_rule_engine(transaction, user)
        │
        ├──► evaluate_purchase_protection()   ──► Claim(PENDING) ?
        ├──► evaluate_return_protection()     ──► Claim(PENDING) ?
        ├──► evaluate_travel_delay()          ──► Claim(PENDING) ?
        └──► evaluate_extended_warranty()     ──► Claim(PENDING) ?
        │
        ▼
  Return [Claim IDs generated]
```

### Matching Logic (per benefit)

Each evaluator checks:
1. **Merchant Category** — Is the MCC in the eligible list for this card tier?
2. **Amount Threshold** — Is the amount within `[min_amount, max_amount]`?
3. **Card Tier Policy** — Does the card tier have this benefit enabled at all?

The rules are defined as JSON in `CardTier.policies`, so they're data-driven and extensible without code changes.

### Example: $800 at Best Buy (Platinum card)

```json
// CardTier.policies["PURCHASE_PROTECTION"]
{
  "merchant_categories": ["ELECTRONICS", ...],
  "min_amount": 50.0,
  "max_amount": 10000.0,
  "coverage_days": 120,
  "max_coverage_amount": 10000.0
}
```

→ **ELECTRONICS** ✓ | **$800** in [$50, $10,000] ✓  
→ **PURCHASE_PROTECTION triggered!** → Auto-generated Claim (PENDING)  
→ Also triggers **EXTENDED_WARRANTY** (Electronics, $800 > $100)

---

## 🔌 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/api/users` | List all members |
| `GET`  | `/api/users/{id}` | Get member profile |
| `POST` | `/api/transactions` | **Simulate card swipe + trigger Rule Engine** |
| `GET`  | `/api/transactions?user_id=1` | List transactions |
| `GET`  | `/api/claims/pending?user_id=1` | Fetch PENDING claims for dashboard |
| `GET`  | `/api/claims?user_id=1` | All claims (all statuses) |
| `POST` | `/api/claims/{id}/confirm` | **1-tap confirmation** |
| `POST` | `/api/claims/{id}/reject` | Dismiss a claim |

### Example: Simulate Best Buy swipe

```bash
curl -X POST http://localhost:8000/api/transactions \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": 1,
    "merchant_name": "Best Buy",
    "merchant_category": "ELECTRONICS",
    "amount": 800.00,
    "description": "Samsung 65 QLED TV"
  }'
```

---

## 🎨 UI Components

| Component | Purpose |
|-----------|---------|
| `Header` | Sticky nav with card tier chip, notification bell, avatar |
| `StatsBar` | 4-KPI overview (spend, detected, filed, coverage) |
| `BenefitAlerts` | Live alert cards for pending claims with pipeline viz |
| `TransactionFeed` | Recent transactions with benefit tags |
| `ClaimModal` | Pre-filled form modal with confirm/dismiss actions |
| `TransactionSimulator` | Preset + custom card swipe simulator |
| `ClaimsHistory` | Full claims history table |

---

## 🗃️ Database Schema

```
CardTier ──< User ──< Transaction ──< Claim
              policies (JSON)       benefit_type (enum)
                                    prefilled_data (JSON)
                                    status: PENDING → CONFIRMED/REJECTED
```

---

## 🎯 Demo Scenarios

| Swipe | Expected Result |
|-------|----------------|
| $800 at Best Buy (ELECTRONICS) | Purchase Protection + Extended Warranty |
| $1,200 Delta Airlines (AIRLINES) | Travel Delay Coverage |
| $250 Tiffany (JEWELRY) | Purchase Protection + Return Protection |
| $45 Walmart (GROCERY) | No benefit (category not eligible) |
| $2,500 Apple Store (ELECTRONICS) | Purchase Protection + Extended Warranty |
| $180 Gap (CLOTHING) | Return Protection |

---

*Built for CodeStreet — American Express Hackathon by Team BenefitPulse*
