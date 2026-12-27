from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal, Optional

from pydantic import BaseModel, Field, StringConstraints, model_validator

# Matches NUMERIC(12, 2) and VARCHAR(100) in schema.sql.
Amount = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)]
Category = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
RecordType = Literal["income", "expense"]
# A field named "date" with a default hides the type inside the class body, so the
# type needs another name there.
OptionalDate = Optional[date]


class RecordCreate(BaseModel):
    amount: Amount
    type: RecordType
    category: Category
    date: date
    notes: Optional[str] = None


class RecordUpdate(BaseModel):
    """Only the fields that are sent change. Notes is the only one that can be cleared."""

    amount: Optional[Amount] = None
    type: Optional[RecordType] = None
    category: Optional[Category] = None
    date: OptionalDate = None
    notes: Optional[str] = None

    @model_validator(mode="after")
    def required_fields_keep_a_value(self) -> "RecordUpdate":
        cleared = [
            field for field in self.model_fields_set if field != "notes" and getattr(self, field) is None
        ]
        if cleared:
            raise ValueError(f"{', '.join(sorted(cleared))} cannot be empty")
        return self


class RecordResponse(BaseModel):
    id: int
    user_id: int
    amount: Decimal
    type: Literal["income", "expense"]
    category: str
    date: date
    notes: Optional[str] = None
    is_deleted: bool
    created_at: datetime
    updated_at: datetime


class RecordFilter(BaseModel):
    type: Optional[Literal["income", "expense"]] = None
    category: Optional[str] = Field(default=None, min_length=1, max_length=100)
    from_date: Optional[date] = None
    to_date: Optional[date] = None
    page: int = Field(default=1, ge=1)
    limit: int = Field(default=20, ge=1, le=100)
