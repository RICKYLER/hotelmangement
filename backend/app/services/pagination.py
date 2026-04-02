from sqlalchemy.orm import Query


def normalize_pagination(page: int = 1, page_size: int = 20) -> tuple[int, int]:
    safe_page = max(page, 1)
    safe_page_size = min(max(page_size, 1), 100)
    return safe_page, safe_page_size


def apply_direction(column, sort_dir: str):
    return column.desc() if sort_dir.lower() == "desc" else column.asc()


def paginate_query(query: Query, page: int = 1, page_size: int = 20) -> tuple[list, int, int, int]:
    safe_page, safe_page_size = normalize_pagination(page, page_size)
    total = query.order_by(None).count()
    items = query.offset((safe_page - 1) * safe_page_size).limit(safe_page_size).all()
    return items, total, safe_page, safe_page_size
