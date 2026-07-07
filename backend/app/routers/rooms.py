"""Маршруты управления помещениями: CRUD для администратора, просмотр для всех ролей."""
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user, require_admin
from ..models import User, Room, RoomType
from ..schemas import RoomCreate, RoomUpdate, RoomOut, EQUIPMENT_CODES
from ..audit import log_action

router = APIRouter(prefix="/api/rooms", tags=["rooms"])


def _validate_equipment(equipment: List[str]):
    bad = [e for e in equipment if e not in EQUIPMENT_CODES]
    if bad:
        raise HTTPException(status_code=400, detail=f"Неизвестное оборудование: {bad}")


@router.get("", response_model=List[RoomOut])
def list_rooms(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
    buildings: Optional[List[str]] = Query(default=None),
    room_type: Optional[RoomType] = None,
    min_capacity: Optional[int] = None,
    equipment: Optional[List[str]] = Query(default=None),
    include_blocked: bool = True,
):
    """Список помещений с фильтрами (корпус, тип, вместимость, оборудование)."""
    q = db.query(Room)
    if buildings:
        q = q.filter(Room.building.in_(buildings))
    if room_type:
        q = q.filter(Room.room_type == room_type)
    if min_capacity is not None:
        q = q.filter(Room.capacity >= min_capacity)
    if not include_blocked:
        q = q.filter(Room.is_blocked == False)  # noqa: E712
    rooms = q.order_by(Room.building, Room.name).all()
    if equipment:
        rooms = [r for r in rooms if all(e in (r.equipment or []) for e in equipment)]
    return rooms


@router.get("/buildings", response_model=List[str])
def list_buildings(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    rows = db.query(Room.building).distinct().all()
    return sorted({r[0] for r in rows})


@router.get("/{room_id}", response_model=RoomOut)
def get_room(room_id: int, db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    room = db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Помещение не найдено")
    return room


@router.post("", response_model=RoomOut, status_code=201)
def create_room(data: RoomCreate, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    _validate_equipment(data.equipment)
    room = Room(**data.model_dump())
    db.add(room)
    db.flush()
    log_action(db, admin.id, "create_room", "room", room.id, {"name": room.name})
    db.commit()
    db.refresh(room)
    return room


@router.patch("/{room_id}", response_model=RoomOut)
def update_room(room_id: int, data: RoomUpdate, db: Session = Depends(get_db),
                admin: User = Depends(require_admin)):
    room = db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Помещение не найдено")
    payload = data.model_dump(exclude_unset=True)
    if "equipment" in payload and payload["equipment"] is not None:
        _validate_equipment(payload["equipment"])
    for k, v in payload.items():
        setattr(room, k, v)
    log_action(db, admin.id, "update_room", "room", room.id)
    db.commit()
    db.refresh(room)
    return room


@router.delete("/{room_id}", status_code=204)
def delete_room(room_id: int, db: Session = Depends(get_db), admin: User = Depends(require_admin)):
    room = db.get(Room, room_id)
    if not room:
        raise HTTPException(status_code=404, detail="Помещение не найдено")
    db.delete(room)
    log_action(db, admin.id, "delete_room", "room", room_id)
    db.commit()
