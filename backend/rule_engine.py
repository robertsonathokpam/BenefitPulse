"""
rule_engine.py — The BenefitPulse Rule Engine.

This is the CORE intelligence of BenefitPulse. It takes a Transaction
and the member's CardTier policies, then evaluates every benefit rule
to determine which protections are triggered.

Pipeline:
  Transaction → [evaluate_purchase_protection]  → Claim | None
             → [evaluate_return_protection]     → Claim | None
             → [evaluate_travel_delay]          → Claim | None
             → [evaluate_extended_warranty]     → Claim | None

All matched benefits generate a pre-filled Claim (status=PENDING)
for the member to confirm with one tap.
"""

import logging
from datetime import datetime
from typing import List, Optional

from sqlalchemy.orm import Session

from models import BenefitType, Claim, ClaimStatus, Transaction, User

logger = logging.getLogger(__name__)


# ─── Merchant Category Mappings ───────────────────────────────────────────────
# Normalize merchant category strings to canonical codes the engine understands.
# In production this would come from a Visa/Mastercard MCC (Merchant Category Code) lookup.

ELECTRONICS_KEYWORDS = {"ELECTRONICS", "COMPUTERS", "TECH", "APPLIANCES", "GADGETS"}
JEWELRY_KEYWORDS     = {"JEWELRY", "JEWELLERY", "WATCHES", "LUXURY"}
RETAIL_KEYWORDS      = {"RETAIL", "DEPARTMENT_STORE", "SHOPPING", "CLOTHING", "FURNITURE"}
AIRLINE_KEYWORDS     = {"AIRLINES", "AIRLINE", "FLIGHTS", "AVIATION", "AIR_TRAVEL"}
TRAVEL_KEYWORDS      = {"TRAVEL", "HOTEL", "HOTELS", "CAR_RENTAL", "CRUISE", "TOURISM"}
RETURN_KEYWORDS      = ELECTRONICS_KEYWORDS | RETAIL_KEYWORDS | JEWELRY_KEYWORDS


def _normalize_category(category: str) -> str:
    """Upper-case and strip the category string for consistent matching."""
    return category.upper().strip().replace(" ", "_")


def _matches_categories(category: str, valid_categories: set) -> bool:
    """Return True if the normalized category is in the valid set."""
    return _normalize_category(category) in valid_categories


# ─── Pre-fill Builder ─────────────────────────────────────────────────────────

def _build_prefilled_data(
    user: User,
    transaction: Transaction,
    benefit_type: BenefitType,
    coverage_amount: float,
    description: str,
    extra: Optional[dict] = None,
) -> dict:
    """
    Construct the pre-filled claim payload that the member sees in the UI.
    This is what would be sent to an insurer after the member confirms.
    """
    payload = {
        "member_name":        user.name,
        "card_last4":         user.card_number[-4:],
        "card_tier":          user.card_tier.name,
        "merchant":           transaction.merchant_name,
        "merchant_category":  transaction.merchant_category,
        "purchase_date":      transaction.transaction_date.strftime("%Y-%m-%d"),
        "purchase_amount":    transaction.amount,
        "currency":           transaction.currency,
        "benefit_triggered":  benefit_type.value,
        "coverage_amount":    round(coverage_amount, 2),
        "description":        description,
        "auto_generated_at":  datetime.utcnow().isoformat(),
    }
    if extra:
        payload.update(extra)
    return payload


# ─── Individual Benefit Evaluators ────────────────────────────────────────────

def evaluate_purchase_protection(
    user: User, transaction: Transaction, policy: dict
) -> Optional[dict]:
    """
    Purchase Protection Rule:
    Triggers when:
      1. Transaction amount >= policy['min_amount']  (default $50)
      2. Transaction amount <= policy['max_amount']  (default $10,000)
      3. Merchant category is in the eligible list
         (electronics, jewelry, appliances, etc.)

    Coverage: reimburses up to 'max_coverage_amount' if item is
    damaged or stolen within 'coverage_days' days of purchase.
    """
    category = _normalize_category(transaction.merchant_category)
    eligible_categories = {
        c.upper() for c in policy.get("merchant_categories", [])
    }

    min_amount = policy.get("min_amount", 50.0)
    max_amount = policy.get("max_amount", 10_000.0)

    if category not in eligible_categories:
        logger.debug(
            f"[RuleEngine] PURCHASE_PROTECTION: category '{category}' not eligible."
        )
        return None

    if not (min_amount <= transaction.amount <= max_amount):
        logger.debug(
            f"[RuleEngine] PURCHASE_PROTECTION: amount ${transaction.amount} "
            f"outside range [${min_amount}, ${max_amount}]."
        )
        return None

    coverage_amount = min(transaction.amount, policy.get("max_coverage_amount", 10_000.0))
    coverage_days   = policy.get("coverage_days", 120)

    logger.info(
        f"[RuleEngine] [MATCH] PURCHASE_PROTECTION triggered for "
        f"${transaction.amount} at {transaction.merchant_name}"
    )
    return {
        "benefit_type":    BenefitType.PURCHASE_PROTECTION,
        "coverage_amount": coverage_amount,
        "description": (
            f"Your purchase of ${transaction.amount:.2f} at {transaction.merchant_name} "
            f"qualifies for Purchase Protection. Items are covered against damage or theft "
            f"for up to {coverage_days} days from purchase date."
        ),
        "extra": {"coverage_days": coverage_days},
    }


def evaluate_return_protection(
    user: User, transaction: Transaction, policy: dict
) -> Optional[dict]:
    """
    Return Protection Rule:
    Triggers when:
      1. Merchant is in a returnable goods category (electronics, retail, jewelry)
      2. Amount >= policy['min_amount']
      3. Amount <= policy['max_return_amount']

    Coverage: Amex reimburses the item if the merchant won't accept a return
    within 'return_window_days' days.
    """
    category = _normalize_category(transaction.merchant_category)
    eligible_categories = {
        c.upper() for c in policy.get("merchant_categories", [])
    }

    min_amount    = policy.get("min_amount", 25.0)
    max_amount    = policy.get("max_return_amount", 300.0)
    return_window = policy.get("return_window_days", 90)

    if category not in eligible_categories:
        logger.debug(
            f"[RuleEngine] RETURN_PROTECTION: category '{category}' not eligible."
        )
        return None

    if not (min_amount <= transaction.amount <= max_amount):
        logger.debug(
            f"[RuleEngine] RETURN_PROTECTION: amount ${transaction.amount} "
            f"outside range [${min_amount}, ${max_amount}]."
        )
        return None

    logger.info(
        f"[RuleEngine] [MATCH] RETURN_PROTECTION triggered for "
        f"${transaction.amount} at {transaction.merchant_name}"
    )
    return {
        "benefit_type":    BenefitType.RETURN_PROTECTION,
        "coverage_amount": transaction.amount,
        "description": (
            f"Your purchase of ${transaction.amount:.2f} at {transaction.merchant_name} "
            f"qualifies for Return Protection. If the merchant refuses your return within "
            f"{return_window} days, Amex will reimburse up to ${max_amount:.2f}."
        ),
        "extra": {"return_window_days": return_window, "max_return_amount": max_amount},
    }


def evaluate_travel_delay(
    user: User, transaction: Transaction, policy: dict
) -> Optional[dict]:
    """
    Travel Delay Rule:
    Triggers when:
      1. Merchant category is AIRLINES or TRAVEL
      2. Amount >= policy['min_ticket_amount']  (to filter out small service fees)

    Coverage: Reimburses reasonable expenses (meals, hotel) up to
    'max_reimbursement' if trip is delayed by >= 'min_delay_hours' hours.

    Note: In production the delay event itself triggers this claim. For the PoC,
    we pre-generate the claim at purchase time so the member knows they're covered.
    """
    category = _normalize_category(transaction.merchant_category)
    eligible_categories = {
        c.upper() for c in policy.get("eligible_merchant_categories", [])
    }

    min_ticket = policy.get("min_ticket_amount", 100.0)

    if category not in eligible_categories:
        logger.debug(
            f"[RuleEngine] TRAVEL_DELAY: category '{category}' not eligible."
        )
        return None

    if transaction.amount < min_ticket:
        logger.debug(
            f"[RuleEngine] TRAVEL_DELAY: amount ${transaction.amount} "
            f"below min ticket ${min_ticket}."
        )
        return None

    min_delay_hours  = policy.get("min_delay_hours", 6)
    max_reimbursement = policy.get("max_reimbursement", 500.0)

    logger.info(
        f"[RuleEngine] [MATCH] TRAVEL_DELAY triggered for "
        f"${transaction.amount} at {transaction.merchant_name}"
    )
    return {
        "benefit_type":    BenefitType.TRAVEL_DELAY,
        "coverage_amount": max_reimbursement,
        "description": (
            f"Your travel purchase of ${transaction.amount:.2f} at "
            f"{transaction.merchant_name} is covered by Travel Delay protection. "
            f"If your trip is delayed by {min_delay_hours}+ hours, you can be "
            f"reimbursed up to ${max_reimbursement:.2f} for meals and lodging."
        ),
        "extra": {
            "min_delay_hours":   min_delay_hours,
            "max_reimbursement": max_reimbursement,
        },
    }


def evaluate_extended_warranty(
    user: User, transaction: Transaction, policy: dict
) -> Optional[dict]:
    """
    Extended Warranty Rule:
    Triggers when:
      1. Merchant category is electronics or appliances
      2. Amount >= policy['min_amount']

    Coverage: Extends the manufacturer's warranty by 'extra_years' year(s).
    """
    category = _normalize_category(transaction.merchant_category)
    eligible_categories = {
        c.upper() for c in policy.get("merchant_categories", [])
    }
    min_amount  = policy.get("min_amount", 100.0)
    extra_years = policy.get("extra_years", 1)

    if category not in eligible_categories:
        logger.debug(
            f"[RuleEngine] EXTENDED_WARRANTY: category '{category}' not eligible."
        )
        return None

    if transaction.amount < min_amount:
        logger.debug(
            f"[RuleEngine] EXTENDED_WARRANTY: amount ${transaction.amount} "
            f"below min ${min_amount}."
        )
        return None

    logger.info(
        f"[RuleEngine] [MATCH] EXTENDED_WARRANTY triggered for "
        f"${transaction.amount} at {transaction.merchant_name}"
    )
    return {
        "benefit_type":    BenefitType.EXTENDED_WARRANTY,
        "coverage_amount": transaction.amount,
        "description": (
            f"Your purchase of ${transaction.amount:.2f} at {transaction.merchant_name} "
            f"qualifies for Extended Warranty protection. Your manufacturer's warranty "
            f"will be extended by an additional {extra_years} year(s)."
        ),
        "extra": {"extra_years": extra_years},
    }


# ─── Evaluator Registry ───────────────────────────────────────────────────────
# Maps each BenefitType to its evaluator function and the policy key in CardTier.
BENEFIT_EVALUATORS = {
    BenefitType.PURCHASE_PROTECTION: (
        evaluate_purchase_protection,
        "PURCHASE_PROTECTION",
    ),
    BenefitType.RETURN_PROTECTION: (
        evaluate_return_protection,
        "RETURN_PROTECTION",
    ),
    BenefitType.TRAVEL_DELAY: (
        evaluate_travel_delay,
        "TRAVEL_DELAY",
    ),
    BenefitType.EXTENDED_WARRANTY: (
        evaluate_extended_warranty,
        "EXTENDED_WARRANTY",
    ),
}


# ─── Main Entry Point ─────────────────────────────────────────────────────────

def run_rule_engine(
    transaction: Transaction, user: User, db: Session
) -> List[Claim]:
    """
    Main Rule Engine entry point.

    Algorithm:
      1. Fetch the member's CardTier policies (JSON from DB).
      2. For each BenefitType in the registry:
         a. Look up the policy block for that benefit in the card tier.
         b. If the policy exists, call the evaluator function.
         c. If the evaluator returns a match, build a pre-filled Claim and persist it.
      3. Mark the transaction as processed.
      4. Return the list of generated Claims.

    Args:
        transaction: The newly created Transaction ORM object.
        user:        The member's User ORM object (with card_tier pre-loaded).
        db:          SQLAlchemy session.

    Returns:
        List of Claim objects created (may be empty if no benefits triggered).
    """
    logger.info(
        f"[RuleEngine] [SCAN] Scanning transaction #{transaction.id}: "
        f"${transaction.amount} at {transaction.merchant_name} "
        f"(category: {transaction.merchant_category})"
    )

    policies   = user.card_tier.policies   # Dict from CardTier JSON column
    new_claims: List[Claim] = []

    for benefit_type, (evaluator_fn, policy_key) in BENEFIT_EVALUATORS.items():
        # Step 1: Check if this card tier has a policy for this benefit
        policy = policies.get(policy_key)
        if not policy:
            logger.debug(
                f"[RuleEngine] No policy for {benefit_type.value} "
                f"on {user.card_tier.name} tier. Skipping."
            )
            continue

        # Step 2: Run the evaluator — returns match dict or None
        match = evaluator_fn(user, transaction, policy)

        if match is None:
            # Benefit not triggered for this transaction
            continue

        # Step 3: Build the pre-filled form data
        prefilled = _build_prefilled_data(
            user=user,
            transaction=transaction,
            benefit_type=match["benefit_type"],
            coverage_amount=match["coverage_amount"],
            description=match["description"],
            extra=match.get("extra"),
        )

        # Step 4: Create and persist the Claim
        claim = Claim(
            user_id=user.id,
            transaction_id=transaction.id,
            benefit_type=match["benefit_type"],
            status=ClaimStatus.PENDING,
            prefilled_data=prefilled,
        )
        db.add(claim)
        new_claims.append(claim)
        logger.info(
            f"[RuleEngine] [CLAIM] Created PENDING claim for "
            f"{match['benefit_type'].value} — coverage: ${match['coverage_amount']:.2f}"
        )

    # Step 5: Mark the transaction as processed to prevent duplicate scanning
    transaction.processed = True
    db.commit()

    # Refresh all new claims to get their auto-assigned IDs
    for claim in new_claims:
        db.refresh(claim)

    logger.info(
        f"[RuleEngine] [DONE] Done. {len(new_claims)} claim(s) generated "
        f"for transaction #{transaction.id}."
    )
    return new_claims
