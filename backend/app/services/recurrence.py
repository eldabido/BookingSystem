"""Развёртывание правила повторения в список конкретных интервалов времени."""
from datetime import datetime, timedelta
from typing import List, Tuple

from ..schemas import RecurrenceRule


def expand_occurrences(
    start: datetime, end: datetime, rule: RecurrenceRule
) -> List[Tuple[datetime, datetime]]:
    """Еженедельное повторение по выбранным дням недели до даты `until` (включительно).
    Возвращает список пар (start, end). Длительность каждого экземпляра равна (end - start)."""
    duration = end - start
    occurrences: List[Tuple[datetime, datetime]] = []
    weekdays = set(rule.weekdays)

    # Идём по дням от даты начала до until.
    cursor = start
    # Ограничение безопасности: максимум 366 дней.
    max_day = min(rule.until, start + timedelta(days=366))
    while cursor.date() <= max_day.date():
        if cursor.weekday() in weekdays:
            s = cursor.replace(hour=start.hour, minute=start.minute, second=0, microsecond=0)
            occurrences.append((s, s + duration))
        cursor += timedelta(days=1)

    # Гарантируем, что исходная дата включена, даже если её день недели не выбран.
    if not occurrences or occurrences[0][0] != start:
        if start.weekday() in weekdays or not occurrences:
            occurrences.insert(0, (start, end))
    # Удаляем дубликаты, сортируем.
    uniq = sorted(set(occurrences), key=lambda x: x[0])
    return uniq
