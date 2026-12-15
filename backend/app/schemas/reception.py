from pydantic import BaseModel


class ResetResponse(BaseModel):
    message: str
    appointments_restored: int
