from datetime import date

from pydantic import BaseModel


class SummaryMetric(BaseModel):
    label: str
    value: float | int
    delta: float | None = None


class TrendPoint(BaseModel):
    label: str
    bookings: int
    revenue: float


class DashboardSummary(BaseModel):
    total_rooms: int
    available_rooms: int
    occupied_rooms: int
    reserved_rooms: int
    total_guests: int
    today_check_ins: int
    today_check_outs: int
    monthly_revenue: float
    open_tasks: int = 0
    pending_approvals: int = 0


class RoomStatusSnapshot(BaseModel):
    status: str
    count: int


class DashboardResponse(BaseModel):
    summary: DashboardSummary
    booking_trend: list[TrendPoint]
    recent_bookings: list[dict]
    room_status_overview: list[RoomStatusSnapshot]
    notifications: list[dict]
    task_snapshot: list[dict] = []


class OccupancyPoint(BaseModel):
    period: str
    occupancy_rate: float
    total_bookings: int


class RevenuePoint(BaseModel):
    period: str
    revenue: float


class TopRoomType(BaseModel):
    room_type: str
    reservations: int


class GuestTrendPoint(BaseModel):
    period: date
    guests: int


class ReportsResponse(BaseModel):
    occupancy: list[OccupancyPoint]
    revenue: list[RevenuePoint]
    top_room_types: list[TopRoomType]
    guest_trends: list[GuestTrendPoint]
    forecast: list[dict]
    metrics: dict
    department_revenue: list[dict]
