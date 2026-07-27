"""
schemas.py — Pydantic schemas (request/response models) for BenefitPulse APIs.

These are the data-transfer objects (DTOs) that FastAPI uses for
request validation and JSON serialization. Separate from ORM models.
"""

from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, EmailStr

from models import BenefitType, ClaimStatus


# ─── CardTier ─────────────────────────────────────────────────────────────────

class CardTierOut(BaseModel):
    id: int
    name: str
    policies: Dict[str, Any]

    class Config:
        from_attributes = True


# ─── User ─────────────────────────────────────────────────────────────────────

class UserOut(BaseModel):
    id: int
    name: str
    email: str
    card_number: str
    card_tier: CardTierOut

    class Config:
        from_attributes = True


# ─── Transaction ──────────────────────────────────────────────────────────────

class TransactionCreate(BaseModel):
    """Payload to POST /api/transactions — simulates an incoming card swipe."""
    user_id: int
    merchant_name: str
    merchant_category: str          # e.g. "ELECTRONICS", "AIRLINES", "RETAIL"
    amount: float
    currency: str = "USD"
    description: Optional[str] = None
    extra_metadata: Optional[Dict[str, Any]] = None


class TransactionOut(BaseModel):
    id: int
    user_id: int
    merchant_name: str
    merchant_category: str
    amount: float
    currency: str
    transaction_date: datetime
    description: Optional[str]
    processed: bool

    class Config:
        from_attributes = True


class TransactionWithClaimsOut(TransactionOut):
    """Extended transaction response that includes any auto-generated claims."""
    claims_generated: List[int] = []   # List of Claim IDs created by the Rule Engine


# ─── Claim ────────────────────────────────────────────────────────────────────

class ClaimOut(BaseModel):
    id: int
    user_id: int
    transaction_id: int
    benefit_type: BenefitType
    status: ClaimStatus
    prefilled_data: Dict[str, Any]
    created_at: datetime
    confirmed_at: Optional[datetime]
    notes: Optional[str]

    # Nested relations for dashboard rendering
    transaction: Optional[TransactionOut] = None

    class Config:
        from_attributes = True


class ClaimConfirmRequest(BaseModel):
    """Payload for POST /api/claims/{id}/confirm"""
    notes: Optional[str] = None   # Optional member notes


class ClaimConfirmResponse(BaseModel):
    message: str
    claim: ClaimOut


# ─── Seed & Utility ───────────────────────────────────────────────────────────

class SeedResponse(BaseModel):
    message: str
    user_id: int
    card_tier: str
