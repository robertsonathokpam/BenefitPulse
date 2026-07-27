"""
main.py — FastAPI Application Entry Point for BenefitPulse.

API Routes:
  POST   /api/transactions             — Simulate card swipe + trigger rule engine
  GET    /api/transactions             — List all transactions for a user
  GET    /api/claims/pending           — Fetch all PENDING claims for user dashboard
  POST   /api/claims/{id}/confirm      — Member 1-tap confirmation
  POST   /api/claims/{id}/reject       — Member dismissal
  GET    /api/users/{id}               — Get user profile
  GET    /api/users                    — List all users (PoC helper)
  POST   /api/seed                     — Seed demo data
"""

import logging
from datetime import datetime
from typing import List

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session, joinedload

from database import Base, engine, get_db
from models import Claim, ClaimStatus, Transaction, User
from rule_engine import run_rule_engine
from schemas import (
    ClaimConfirmRequest,
    ClaimConfirmResponse,
    ClaimOut,
    SeedResponse,
    TransactionCreate,
    TransactionOut,
    TransactionWithClaimsOut,
    UserOut,
)
from seed import seed_database

# ─── Logging Setup ────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
)
logger = logging.getLogger(__name__)

# ─── App Initialization ───────────────────────────────────────────────────────
app = FastAPI(
    title="BenefitPulse API",
    description=(
        "Card Benefit Activation Engine — automatically detects eligible card benefits "
        "from transactions and pre-fills claim forms for 1-tap confirmation."
    ),
    version="1.0.0",
)

# ─── CORS (allow React dev server) ───────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173", "http://localhost:5174"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Create tables on startup ────────────────────────────────────────────────
@app.on_event("startup")
def startup_event():
    Base.metadata.create_all(bind=engine)
    seed_database()
    logger.info("🚀 BenefitPulse API started. DB tables ready. Seed data loaded.")


# ═══════════════════════════════════════════════════════════════════════════════
# USERS
# ═══════════════════════════════════════════════════════════════════════════════

@app.get("/api/users", response_model=List[UserOut], tags=["Users"])
def list_users(db: Session = Depends(get_db)):
    """Return all users — helpful for PoC demo switching."""
    users = db.query(User).options(joinedload(User.card_tier)).all()
    return users


@app.get("/api/users/{user_id}", response_model=UserOut, tags=["Users"])
def get_user(user_id: int, db: Session = Depends(get_db)):
    user = db.query(User).options(joinedload(User.card_tier)).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail=f"User {user_id} not found.")
    return user


# ═══════════════════════════════════════════════════════════════════════════════
# TRANSACTIONS
# ═══════════════════════════════════════════════════════════════════════════════

@app.post(
    "/api/transactions",
    response_model=TransactionWithClaimsOut,
    status_code=201,
    tags=["Transactions"],
    summary="Simulate an incoming card swipe and trigger the Rule Engine",
)
def create_transaction(payload: TransactionCreate, db: Session = Depends(get_db)):
    """
    Core endpoint: simulates an incoming card transaction.

    Flow:
      1. Validate the user exists.
      2. Persist the Transaction to the DB.
      3. Load the user's CardTier policies.
      4. Call run_rule_engine() — generates PENDING Claim(s) if benefits are triggered.
      5. Return the transaction + list of generated claim IDs.
    """
    # 1. Validate user
    user = (
        db.query(User)
        .options(joinedload(User.card_tier))
        .filter(User.id == payload.user_id)
        .first()
    )
    if not user:
        raise HTTPException(status_code=404, detail=f"User {payload.user_id} not found.")

    # 2. Persist transaction
    transaction = Transaction(
        user_id=payload.user_id,
        merchant_name=payload.merchant_name,
        merchant_category=payload.merchant_category,
        amount=payload.amount,
        currency=payload.currency,
        description=payload.description,
        extra_metadata=payload.extra_metadata,
    )
    db.add(transaction)
    db.commit()
    db.refresh(transaction)

    logger.info(
        f"📥 New transaction #{transaction.id}: ${transaction.amount} "
        f"at {transaction.merchant_name} for user #{user.id} ({user.name})"
    )

    # 3 & 4. Run the Rule Engine
    generated_claims = run_rule_engine(transaction=transaction, user=user, db=db)

    # 5. Build response
    response = TransactionWithClaimsOut(
        id=transaction.id,
        user_id=transaction.user_id,
        merchant_name=transaction.merchant_name,
        merchant_category=transaction.merchant_category,
        amount=transaction.amount,
        currency=transaction.currency,
        transaction_date=transaction.transaction_date,
        description=transaction.description,
        processed=transaction.processed,
        claims_generated=[c.id for c in generated_claims],
    )
    return response


@app.get(
    "/api/transactions",
    response_model=List[TransactionOut],
    tags=["Transactions"],
    summary="List all transactions for a user",
)
def list_transactions(
    user_id: int = Query(..., description="Member user ID"),
    db: Session = Depends(get_db),
):
    txns = (
        db.query(Transaction)
        .filter(Transaction.user_id == user_id)
        .order_by(Transaction.transaction_date.desc())
        .all()
    )
    return txns


# ═══════════════════════════════════════════════════════════════════════════════
# CLAIMS
# ═══════════════════════════════════════════════════════════════════════════════

@app.get(
    "/api/claims/pending",
    response_model=List[ClaimOut],
    tags=["Claims"],
    summary="Fetch all PENDING claims for the member dashboard",
)
def get_pending_claims(
    user_id: int = Query(..., description="Member user ID"),
    db: Session = Depends(get_db),
):
    """
    Returns all auto-generated claims in PENDING status.
    These are displayed in the dashboard notification panel.
    """
    claims = (
        db.query(Claim)
        .options(joinedload(Claim.transaction))
        .filter(Claim.user_id == user_id, Claim.status == ClaimStatus.PENDING)
        .order_by(Claim.created_at.desc())
        .all()
    )
    return claims


@app.get(
    "/api/claims",
    response_model=List[ClaimOut],
    tags=["Claims"],
    summary="Fetch all claims (all statuses) for a user",
)
def get_all_claims(
    user_id: int = Query(..., description="Member user ID"),
    db: Session = Depends(get_db),
):
    claims = (
        db.query(Claim)
        .options(joinedload(Claim.transaction))
        .filter(Claim.user_id == user_id)
        .order_by(Claim.created_at.desc())
        .all()
    )
    return claims


@app.post(
    "/api/claims/{claim_id}/confirm",
    response_model=ClaimConfirmResponse,
    tags=["Claims"],
    summary="Member 1-tap claim confirmation",
)
def confirm_claim(
    claim_id: int,
    body: ClaimConfirmRequest,
    db: Session = Depends(get_db),
):
    """
    The 1-tap confirmation endpoint.

    The member has reviewed the pre-filled claim form and tapped "Confirm & Submit".
    This transitions the Claim from PENDING → CONFIRMED.

    In a production system, this would also trigger:
      - An async job to forward the claim payload to the insurer's API.
      - A push notification confirming submission.
      - An audit log entry.
    """
    claim = (
        db.query(Claim)
        .options(joinedload(Claim.transaction))
        .filter(Claim.id == claim_id)
        .first()
    )
    if not claim:
        raise HTTPException(status_code=404, detail=f"Claim {claim_id} not found.")

    if claim.status != ClaimStatus.PENDING:
        raise HTTPException(
            status_code=400,
            detail=f"Claim {claim_id} is already {claim.status.value}. Cannot confirm again.",
        )

    claim.status       = ClaimStatus.CONFIRMED
    claim.confirmed_at = datetime.utcnow()
    claim.notes        = body.notes
    db.commit()
    db.refresh(claim)

    logger.info(
        f"✅ Claim #{claim.id} CONFIRMED by user #{claim.user_id} at {claim.confirmed_at}"
    )

    return ClaimConfirmResponse(
        message="Claim confirmed and submitted successfully!",
        claim=ClaimOut.model_validate(claim),
    )


@app.post(
    "/api/claims/{claim_id}/reject",
    response_model=ClaimConfirmResponse,
    tags=["Claims"],
    summary="Member dismissal of a pre-filled claim",
)
def reject_claim(
    claim_id: int,
    body: ClaimConfirmRequest,
    db: Session = Depends(get_db),
):
    """Member taps 'Dismiss' — transitions PENDING → REJECTED."""
    claim = (
        db.query(Claim)
        .options(joinedload(Claim.transaction))
        .filter(Claim.id == claim_id)
        .first()
    )
    if not claim:
        raise HTTPException(status_code=404, detail=f"Claim {claim_id} not found.")

    if claim.status != ClaimStatus.PENDING:
        raise HTTPException(
            status_code=400,
            detail=f"Claim {claim_id} is already {claim.status.value}.",
        )

    claim.status = ClaimStatus.REJECTED
    claim.notes  = body.notes
    db.commit()
    db.refresh(claim)

    logger.info(f"❌ Claim #{claim.id} REJECTED by user #{claim.user_id}")

    return ClaimConfirmResponse(
        message="Claim dismissed.",
        claim=ClaimOut.model_validate(claim),
    )


# ═══════════════════════════════════════════════════════════════════════════════
# UTILITY
# ═══════════════════════════════════════════════════════════════════════════════

@app.post("/api/seed", response_model=SeedResponse, tags=["Utility"])
def reseed(db: Session = Depends(get_db)):
    """Re-seeds the demo database (for demo resets)."""
    from models import User
    user = db.query(User).first()
    if user:
        return SeedResponse(
            message="Database already seeded.",
            user_id=user.id,
            card_tier=user.card_tier.name,
        )
    seed_database()
    user = db.query(User).options(joinedload(User.card_tier)).first()
    return SeedResponse(
        message="Database seeded successfully.",
        user_id=user.id,
        card_tier=user.card_tier.name,
    )


@app.get("/", tags=["Health"])
def root():
    return {
        "service": "BenefitPulse API",
        "version": "1.0.0",
        "status": "running",
        "docs": "/docs",
    }
