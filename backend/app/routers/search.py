"""Поиск свободных помещений по параметрам и временному диапазону."""
from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import User, Room
from ..schemas import FreeRoomQuery, RoomOut
from ..services.conflicts import find_conflicts

router = APIRouter(prefix="/api/search", tags=["search"])


@router.post("/free-rooms", response_model=List[RoomOut])
def free_rooms(query: FreeRoomQuery, db: Session = Depends(get_db),
               _: User = Depends(get_current_user)):
    q = db.query(Room).filter(Room.is_blocked == False)  # noqa: E712
    if query.buildings:
        q = q.filter(Room.building.in_(query.buildings))
    if query.room_type:
        q = q.filter(Room.room_type == query.room_type)
    if query.min_capacity is not None:
        q = q.filter(Room.capacity >= query.min_capacity)
    rooms = q.all()

    result = []
    for room in rooms:
        if query.equipment and not all(e in (room.equipment or []) for e in query.equipment):
            continue
        if find_conflicts(db, room.id, query.start_time, query.end_time):
            continue
        result.append(room)
    return result
