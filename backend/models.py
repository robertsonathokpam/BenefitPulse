"""
models.py — SQLAlchemy ORM Models for BenefitPulse.

Entities:
  - User:        A card member (name, email, card tier).
  - CardTier:    A card product with its benefit policies (JSON).
  - Transaction: A financial transaction on the member's card.
  - Claim:       An auto-generated, pre-filled benefit claim.
"""

import enum
from datetime import datetime

from sqlalchemy import (
    Column, Integer, String, Float, DateTime,
    ForeignKey, Enum, JSON, Boolean, Text
)
from sqlalchemy.orm import relationship

from database import Base


# ─── Enums ────────────────────────────────────────────────────────────────────

class ClaimStatus(str, enum.Enum):
    PENDING   = "PENDING"    # Auto-generated, waiting for member approval
    CONFIRMED = "CONFIRMED"  # Member approved with one click
    REJECTED  = "REJECTED"   # Member dismissed
    SUBMITTED = "SUBMITTED"  # Forwarded to insurer (post-PoC step)


class BenefitType(str, enum.Enum):
    PURCHASE_PROTECTION  = "PURCHASE_PROTECTION"
    RETURN_PROTECTION    = "RETURN_PROTECTION"
    TRAVEL_DELAY         = "TRAVEL_DELAY"
    EXTENDED_WARRANTY    = "EXTENDED_WARRANTY"


# ─── CardTier ──────────────────────────────────────────────────────────────────

class CardTier(Base):
    """
    Represents a card product (e.g., Gold, Platinum, Centurion).
    Each tier carries a JSON policy blob describing all its benefits,
    thresholds, and eligible merchant categories.

    Example policy structure:
    {
      "PURCHASE_PROTECTION": {
        "min_amount": 50.0,
        "max_amount": 10000.0,
        "merchant_categories": ["ELECTRONICS", "APPLIANCES", "JEWELRY"],
        "coverage_days": 120,
        "max_coverage_amount": 10000.0
      },
      "TRAVEL_DELAY": {
        "min_delay_hours": 6,
        "max_reimbursement": 500.0,
        "eligible_merchant_categories": ["AIRLINES", "TRAVEL"]
      },
      ...
    }
    """
    __tablename__ = "card_tiers"

    id         = Column(Integer, primary_key=True, index=True)
    name       = Column(String(100), unique=True, nullable=False)  # "Gold", "Platinum"
    policies   = Column(JSON, nullable=False)                       # Benefit policy rules
    created_at = Column(DateTime, default=datetime.utcnow)

    users = relationship("User", back_populates="card_tier")

    def __repr__(self):
        return f"<CardTier name={self.name}>"


# ─── User ──────────────────────────────────────────────────────────────────────

class User(Base):
    """
    A card member. Linked to a CardTier which determines their benefits.
    """
    __tablename__ = "users"

    id           = Column(Integer, primary_key=True, index=True)
    name         = Column(String(200), nullable=False)
    email        = Column(String(200), unique=True, nullable=False)
    card_number  = Column(String(20), nullable=False)   # Last 4 digits only (PoC)
    card_tier_id = Column(Integer, ForeignKey("card_tiers.id"), nullable=False)
    created_at   = Column(DateTime, default=datetime.utcnow)

    card_tier    = relationship("CardTier", back_populates="users")
    transactions = relationship("Transaction", back_populates="user")
    claims       = relationship("Claim", back_populates="user")

    def __repr__(self):
        return f"<User name={self.name} email={self.email}>"


# ─── Transaction ───────────────────────────────────────────────────────────────

class Transaction(Base):
    """
    Represents a single card swipe / online purchase.
    The Rule Engine scans every Transaction against CardTier policies.

    merchant_category is a normalized category code (e.g., "ELECTRONICS")
    used by the Rule Engine for benefit matching.
    """
    __tablename__ = "transactions"

    id                  = Column(Integer, primary_key=True, index=True)
    user_id             = Column(Integer, ForeignKey("users.id"), nullable=False)
    merchant_name       = Column(String(200), nullable=False)   # e.g. "Best Buy"
    merchant_category   = Column(String(100), nullable=False)   # e.g. "ELECTRONICS"
    amount              = Column(Float, nullable=False)          # USD
    currency            = Column(String(10), default="USD")
    transaction_date    = Column(DateTime, default=datetime.utcnow)
    description         = Column(Text, nullable=True)
    # Metadata captured at swipe time (product type, etc.)
    extra_metadata      = Column(JSON, nullable=True)
    # Has the Rule Engine already processed this transaction?
    processed           = Column(Boolean, default=False)

    user   = relationship("User", back_populates="transactions")
    claims = relationship("Claim", back_populates="transaction")

    def __repr__(self):
        return f"<Transaction merchant={self.merchant_name} amount={self.amount}>"


# ─── Claim ─────────────────────────────────────────────────────────────────────

class Claim(Base):
    """
    An auto-generated, pre-filled benefit claim.

    Lifecycle:
      Transaction → Rule Engine → Claim(PENDING)
                                       ↓ member taps Confirm
                                   Claim(CONFIRMED) → (post-PoC) → Claim(SUBMITTED)

    prefilled_data holds the JSON payload that would be sent to an insurer:
    {
      "member_name": "Alex Johnson",
      "card_last4": "3421",
      "merchant": "Best Buy",
      "purchase_date": "2024-01-15",
      "purchase_amount": 800.0,
      "benefit_triggered": "PURCHASE_PROTECTION",
      "coverage_amount": 800.0,
      "description": "Item purchased at Best Buy is eligible for ..."
    }
    """
    __tablename__ = "claims"

    id              = Column(Integer, primary_key=True, index=True)
    user_id         = Column(Integer, ForeignKey("users.id"), nullable=False)
    transaction_id  = Column(Integer, ForeignKey("transactions.id"), nullable=False)
    benefit_type    = Column(Enum(BenefitType), nullable=False)
    status          = Column(Enum(ClaimStatus), default=ClaimStatus.PENDING, nullable=False)
    prefilled_data  = Column(JSON, nullable=False)    # The pre-filled form payload
    created_at      = Column(DateTime, default=datetime.utcnow)
    confirmed_at    = Column(DateTime, nullable=True)  # Timestamp of member's 1-tap confirm
    notes           = Column(Text, nullable=True)      # Optional member notes on confirm

    user        = relationship("User", back_populates="claims")
    transaction = relationship("Transaction", back_populates="claims")

    def __repr__(self):
        return f"<Claim id={self.id} benefit={self.benefit_type} status={self.status}>"
