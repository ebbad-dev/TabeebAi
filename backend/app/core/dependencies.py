from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.database import get_db
from app.core.security import decode_access_token
from app.models import User

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None:
        raise HTTPException(status_code=401, detail="Not authenticated")
    payload = decode_access_token(credentials.credentials)
    if payload is None or "sub" not in payload:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    user = db.get(User, payload["sub"])
    if user is None:
        raise HTTPException(status_code=401, detail="Invalid or expired token")
    return user


def require_patient(user: User = Depends(get_current_user)) -> User:
    if user.role != "PATIENT":
        raise HTTPException(status_code=403, detail="Patients only")
    return user


def require_reception(user: User = Depends(get_current_user)) -> User:
    if user.role != "RECEPTION":
        raise HTTPException(status_code=403, detail="Reception only")
    return user
