"""
seed.py — Seeds the SQLite database with demo data for the PoC.

Creates:
  - 3 CardTiers: Gold, Platinum, Centurion (each with different benefit policies)
  - 2 demo Users, one on Gold, one on Platinum
"""

from database import SessionLocal, engine, Base
from models import CardTier, User

def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    # Skip seeding if data already exists
    if db.query(CardTier).first():
        db.close()
        return

    # ── Card Tiers with Benefit Policies ─────────────────────────────────────
    gold = CardTier(
        name="Gold",
        policies={
            "PURCHASE_PROTECTION": {
                "min_amount": 50.0,
                "max_amount": 10000.0,
                "merchant_categories": [
                    "ELECTRONICS", "COMPUTERS", "TECH", "APPLIANCES",
                    "JEWELRY", "JEWELLERY", "WATCHES"
                ],
                "coverage_days": 90,
                "max_coverage_amount": 1000.0,
            },
            "RETURN_PROTECTION": {
                "min_amount": 25.0,
                "max_return_amount": 300.0,
                "return_window_days": 90,
                "merchant_categories": [
                    "ELECTRONICS", "RETAIL", "CLOTHING", "DEPARTMENT_STORE",
                    "JEWELRY", "COMPUTERS"
                ],
            },
        },
    )

    platinum = CardTier(
        name="Platinum",
        policies={
            "PURCHASE_PROTECTION": {
                "min_amount": 50.0,
                "max_amount": 10000.0,
                "merchant_categories": [
                    "ELECTRONICS", "COMPUTERS", "TECH", "APPLIANCES",
                    "JEWELRY", "JEWELLERY", "WATCHES", "RETAIL",
                    "DEPARTMENT_STORE", "CLOTHING", "FURNITURE"
                ],
                "coverage_days": 120,
                "max_coverage_amount": 10000.0,
            },
            "RETURN_PROTECTION": {
                "min_amount": 25.0,
                "max_return_amount": 500.0,
                "return_window_days": 90,
                "merchant_categories": [
                    "ELECTRONICS", "RETAIL", "CLOTHING", "DEPARTMENT_STORE",
                    "JEWELRY", "COMPUTERS", "FURNITURE", "APPLIANCES"
                ],
            },
            "TRAVEL_DELAY": {
                "min_ticket_amount": 100.0,
                "min_delay_hours": 6,
                "max_reimbursement": 500.0,
                "eligible_merchant_categories": [
                    "AIRLINES", "AIRLINE", "FLIGHTS", "AVIATION",
                    "TRAVEL", "AIR_TRAVEL"
                ],
            },
            "EXTENDED_WARRANTY": {
                "min_amount": 100.0,
                "extra_years": 1,
                "merchant_categories": [
                    "ELECTRONICS", "COMPUTERS", "APPLIANCES", "TECH"
                ],
            },
        },
    )

    centurion = CardTier(
        name="Centurion",
        policies={
            "PURCHASE_PROTECTION": {
                "min_amount": 25.0,
                "max_amount": 50000.0,
                "merchant_categories": [
                    "ELECTRONICS", "COMPUTERS", "TECH", "APPLIANCES",
                    "JEWELRY", "JEWELLERY", "WATCHES", "RETAIL",
                    "DEPARTMENT_STORE", "CLOTHING", "FURNITURE",
                    "LUXURY", "SPORTING_GOODS"
                ],
                "coverage_days": 180,
                "max_coverage_amount": 50000.0,
            },
            "RETURN_PROTECTION": {
                "min_amount": 10.0,
                "max_return_amount": 1000.0,
                "return_window_days": 180,
                "merchant_categories": [
                    "ELECTRONICS", "RETAIL", "CLOTHING", "DEPARTMENT_STORE",
                    "JEWELRY", "COMPUTERS", "FURNITURE", "APPLIANCES",
                    "LUXURY", "SPORTING_GOODS"
                ],
            },
            "TRAVEL_DELAY": {
                "min_ticket_amount": 50.0,
                "min_delay_hours": 3,
                "max_reimbursement": 1500.0,
                "eligible_merchant_categories": [
                    "AIRLINES", "AIRLINE", "FLIGHTS", "AVIATION",
                    "TRAVEL", "AIR_TRAVEL", "HOTEL", "HOTELS", "CRUISE"
                ],
            },
            "EXTENDED_WARRANTY": {
                "min_amount": 50.0,
                "extra_years": 2,
                "merchant_categories": [
                    "ELECTRONICS", "COMPUTERS", "APPLIANCES", "TECH", "LUXURY"
                ],
            },
        },
    )

    db.add_all([gold, platinum, centurion])
    db.flush()   # Flush to get IDs before creating users

    # ── Demo Users ───────────────────────────────────────────────────────────
    users = [
        User(
            name="Alex Johnson",
            email="alex.johnson@example.com",
            card_number="374251001234",  # Last 4: 1234
            card_tier_id=platinum.id,
        ),
        User(
            name="Maria Chen",
            email="maria.chen@example.com",
            card_number="374251005678",  # Last 4: 5678
            card_tier_id=gold.id,
        ),
    ]
    db.add_all(users)
    db.commit()
    db.close()
    print("[OK] Database seeded successfully.")


if __name__ == "__main__":
    seed_database()
