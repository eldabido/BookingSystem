"""Зависимости FastAPI: получение текущего пользователя и проверка ролей."""
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from .database import get_db
from .security import decode_token
from .models import User, Role

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="api/auth/login", auto_error=True)


def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    cred_exc = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Не удалось проверить токен",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token(token)
    if not payload or "sub" not in payload:
        raise cred_exc
    user = db.query(User).filter(User.email == payload["sub"]).first()
    if not user or not user.is_active:
        raise cred_exc
    return user


def require_roles(*roles: Role):
    """Фабрика зависимости: пускает только пользователей с указанными ролями."""
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="Недостаточно прав")
        return user
    return checker


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != Role.admin:
        raise HTTPException(status_code=403, detail="Требуются права администратора")
    return user


def can_moderate_building(user: User, building: str) -> bool:
    """Может ли пользователь модерировать бронирования в данном корпусе."""
    if user.role == Role.admin:
        return True
    if user.role == Role.moderator:
        return building in user.building_codes
    return False
