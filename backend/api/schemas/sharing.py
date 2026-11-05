from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field


class CreateFileShareRequest(BaseModel):
    file_id: int = Field(gt=0)

    recipient_username: str = Field(min_length=1)

    permission: Literal["download"] = "download"

    expires_at: datetime | None = None


class CreateFileShareResponse(BaseModel):
    share_id: int
    file_id: int
    recipient_username: str
    permission: Literal["download"]
    expires_at: datetime | None = None
