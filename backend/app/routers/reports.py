"""Отчётность для администратора: статистика использования и экспорт CSV/Excel."""
from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import require_admin
from ..models import User
from ..services import reports as rep

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/usage")
def usage(start: datetime, end: datetime, building: Optional[str] = None,
          db: Session = Depends(get_db), _: User = Depends(require_admin)):
    return rep.usage_stats(db, start, end, building)


@router.get("/usage/export")
def usage_export(start: datetime, end: datetime, fmt: str = Query("xlsx"),
                 building: Optional[str] = None,
                 db: Session = Depends(get_db), _: User = Depends(require_admin)):
    rows = rep.usage_stats(db, start, end, building)
    if fmt == "csv":
        data = rep.to_csv(rows)
        return Response(content=data, media_type="text/csv",
                        headers={"Content-Disposition": 'attachment; filename="usage.csv"'})
    data = rep.to_xlsx(rows)
    return Response(
        content=data,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="usage.xlsx"'},
    )
