"""add_monitor_owner_id

Revision ID: c3d4e5f6a7b8
Revises: b2f3a4c5d6e7
Create Date: 2026-12-26 23:16:00.000000

"""

import secrets
from collections.abc import Sequence

import bcrypt
import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c3d4e5f6a7b8"
down_revision: str | Sequence[str] | None = "b2f3a4c5d6e7"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

LEGACY_OWNER_EMAIL = "legacy-data@localhost"


def upgrade() -> None:
    """
    Safely add non-nullable monitors.owner_id FK in three steps:
    1. Add nullable column, foreign key, and index.
    2. Backfill pre-existing NULL rows with a non-loginable fallback account.
    3. Alter column to NOT NULL.
    """
    op.add_column("monitors", sa.Column("owner_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "fk_monitors_owner_id_users",
        "monitors",
        "users",
        ["owner_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index(op.f("ix_monitors_owner_id"), "monitors", ["owner_id"], unique=False)

    conn = op.get_bind()
    null_count = conn.execute(
        sa.text("SELECT COUNT(*) FROM monitors WHERE owner_id IS NULL")
    ).scalar_one()

    if null_count > 0:
        fallback_id = conn.execute(
            sa.text("SELECT id FROM users WHERE email = :email"),
            {"email": LEGACY_OWNER_EMAIL},
        ).scalar_one_or_none()

        if fallback_id is None:
            unusable_hash = bcrypt.hashpw(secrets.token_bytes(32), bcrypt.gensalt()).decode("utf-8")
            fallback_id = conn.execute(
                sa.text(
                    "INSERT INTO users (email, hashed_password, is_active) "
                    "VALUES (:email, :hashed_password, false) "
                    "RETURNING id"
                ),
                {"email": LEGACY_OWNER_EMAIL, "hashed_password": unusable_hash},
            ).scalar_one()

        conn.execute(
            sa.text("UPDATE monitors SET owner_id = :owner_id WHERE owner_id IS NULL"),
            {"owner_id": fallback_id},
        )

    op.alter_column("monitors", "owner_id", existing_type=sa.Integer(), nullable=False)


def downgrade() -> None:
    """Drop owner_id index, FK constraint, and column; leave fallback user intact."""
    op.drop_index(op.f("ix_monitors_owner_id"), table_name="monitors")
    op.drop_constraint("fk_monitors_owner_id_users", "monitors", type_="foreignkey")
    op.drop_column("monitors", "owner_id")
