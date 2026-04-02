export type UserRole = "Admin" | "Receptionist" | "Staff";
export type RoomType = "Standard" | "Deluxe" | "Suite" | "Family Room";
export type RoomStatus = "Available" | "Occupied" | "Reserved" | "Maintenance";
export type HousekeepingStatus = "Dirty" | "Clean" | "Inspected" | "Out of Service";
export type BookingStatus =
  | "Pending"
  | "Confirmed"
  | "Checked-in"
  | "Checked-out"
  | "Cancelled";
export type PaymentStatus = "Paid" | "Unpaid" | "Partial";
export type PaymentMethod = "Cash" | "Card" | "Online";
export type ShiftType = "Morning" | "Evening" | "Night" | "Rotating";
export type StaffStatus = "Active" | "On Leave" | "Inactive";
export type TaskType = "Housekeeping" | "Maintenance" | "Inspection";
export type TaskPriority = "Low" | "Medium" | "High" | "Urgent";
export type TaskStatus = "Open" | "In Progress" | "Blocked" | "Completed";
export type ApprovalType = "Refund" | "Discount" | "Room Block" | "Night Audit";
export type ApprovalStatus = "Pending" | "Approved" | "Rejected";
export type InvoiceLineItemCategory = "Charge" | "Fee" | "Discount" | "Credit";
export type Permission = string;
export type NotificationSeverity = "Info" | "Success" | "Warning" | "Critical";
export type ShiftSessionStatus = "Open" | "Handed Over" | "Closed";
export type NightAuditStatus = "Completed" | "Needs Review";
export type FileAssetCategory = "guest_id_document" | "invoice_attachment" | "task_photo";
export type MessageChannel = "email" | "sms" | "whatsapp";
export type MessageDeliveryStatus = "Queued" | "Sent" | "Failed";

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  permissions: Permission[];
}

export interface SystemUser {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RoomOperations {
  id: number;
  room_id: number;
  housekeeping_status: HousekeepingStatus;
  notes?: string | null;
  last_cleaned_at?: string | null;
  last_inspected_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Room {
  id: number;
  room_number: string;
  room_type: RoomType;
  floor: number;
  price_per_night: number;
  capacity: number;
  status: RoomStatus;
  description?: string | null;
  operations?: RoomOperations | null;
  created_at: string;
  updated_at: string;
}

export interface Guest {
  id: number;
  full_name: string;
  phone_number: string;
  email: string;
  address: string;
  id_type: string;
  id_number: string;
  vip: boolean;
  vip_tier?: string | null;
  preferences?: string | null;
  notes?: string | null;
  preferred_room_type?: string | null;
  document_url?: string | null;
  stay_count: number;
  unpaid_balance: number;
  created_at: string;
  updated_at: string;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  reservation_id: number;
  subtotal: number;
  tax_amount: number;
  service_fee_amount: number;
  extra_charges_amount: number;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  issued_at: string;
}

export interface Payment {
  id: number;
  reservation_id: number;
  invoice_id?: number | null;
  amount: number;
  payment_method: PaymentMethod;
  status: PaymentStatus;
  note?: string | null;
  reference?: string | null;
  paid_at: string;
}

export interface InvoiceLineItem {
  id: number;
  invoice_id: number;
  reservation_id: number;
  category: InvoiceLineItemCategory;
  label: string;
  description?: string | null;
  code?: string | null;
  quantity: number;
  unit_amount: number;
  amount: number;
  is_automatic: boolean;
  created_by?: number | null;
  created_at: string;
}

export interface ReservationActivity {
  id: number;
  reservation_id: number;
  actor_id?: number | null;
  actor_name?: string | null;
  event_type: string;
  title: string;
  detail: string;
  amount?: number | null;
  payload?: string | null;
  happened_at: string;
}

export interface Reservation {
  id: number;
  booking_code: string;
  guest_id: number;
  room_id: number;
  created_by?: number | null;
  check_in_date: string;
  check_out_date: string;
  guests_count: number;
  room_rate: number;
  nights: number;
  extra_charges: number;
  tax_rate: number;
  service_fee_rate: number;
  total_amount: number;
  payment_status: PaymentStatus;
  booking_status: BookingStatus;
  special_requests?: string | null;
  checked_in_at?: string | null;
  checked_out_at?: string | null;
  created_at: string;
  updated_at: string;
  guest: Guest;
  room: Room;
  invoice?: Invoice | null;
  payments: Payment[];
}

export interface ReservationLedger {
  invoice: Invoice;
  payments: Payment[];
  line_items: InvoiceLineItem[];
  activity: ReservationActivity[];
}

export interface StaffMember {
  id: number;
  user_id?: number | null;
  full_name: string;
  position: string;
  shift: ShiftType;
  contact_number: string;
  email: string;
  role: UserRole;
  status: StaffStatus;
  created_at: string;
  updated_at: string;
}

export interface OperationTask {
  id: number;
  room_id?: number | null;
  assigned_staff_id?: number | null;
  created_by?: number | null;
  task_type: TaskType;
  title: string;
  description?: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  due_at?: string | null;
  completed_at?: string | null;
  incident_notes?: string | null;
  photo_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApprovalRequest {
  id: number;
  request_type: ApprovalType;
  status: ApprovalStatus;
  resource_type: string;
  resource_id?: number | null;
  amount?: number | null;
  reason: string;
  payload?: string | null;
  requested_by?: number | null;
  reviewed_by?: number | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: number;
  actor_id?: number | null;
  actor_name?: string | null;
  action: string;
  resource_type: string;
  resource_id?: number | null;
  detail: string;
  created_at: string;
}

export interface PricingRule {
  id: number;
  room_type: RoomType;
  season_name: string;
  effective_from: string;
  effective_to: string;
  base_price: number;
  weekend_price?: number | null;
  corporate_discount_rate: number;
  early_check_in_fee: number;
  late_check_out_fee: number;
  created_at: string;
  updated_at: string;
}

export interface HotelSettings {
  id: number;
  hotel_name: string;
  address: string;
  phone_number: string;
  email: string;
  currency: string;
  tax_rate: number;
  service_fee_rate: number;
  low_availability_threshold: number;
  check_in_time: string;
  check_out_time: string;
  created_at: string;
  updated_at: string;
}

export interface DashboardSummary {
  total_rooms: number;
  available_rooms: number;
  occupied_rooms: number;
  reserved_rooms: number;
  total_guests: number;
  today_check_ins: number;
  today_check_outs: number;
  monthly_revenue: number;
  open_tasks: number;
  pending_approvals: number;
}

export interface TrendPoint {
  label: string;
  bookings: number;
  revenue: number;
}

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  description: string;
  severity: NotificationSeverity;
  resource_type?: string | null;
  resource_id?: number | null;
  read_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RoomStatusSnapshot {
  status: string;
  count: number;
}

export interface DashboardPayload {
  summary: DashboardSummary;
  booking_trend: TrendPoint[];
  recent_bookings: Array<{
    id: number;
    booking_code: string;
    guest_name: string;
    room_number: string;
    check_in_date: string;
    check_out_date: string;
    booking_status: BookingStatus;
    total_amount: number;
  }>;
  room_status_overview: RoomStatusSnapshot[];
  notifications: NotificationItem[];
  task_snapshot: Array<{
    label: string;
    count: number;
  }>;
}

export interface ReportsPayload {
  occupancy: Array<{
    period: string;
    occupancy_rate: number;
    total_bookings: number;
  }>;
  revenue: Array<{
    period: string;
    revenue: number;
  }>;
  top_room_types: Array<{
    room_type: string;
    reservations: number;
  }>;
  guest_trends: Array<{
    period: string;
    guests: number;
  }>;
  forecast: Array<{
    period: string;
    occupancy_rate: number;
  }>;
  metrics: {
    adr: number;
    revpar: number;
    cancellation_rate: number;
    forecast_peak: number;
  };
  department_revenue: Array<{
    department: string;
    revenue: number;
  }>;
}

export interface CalendarReservation {
  id: number;
  booking_code: string;
  room_id: number;
  guest_name: string;
  room_number: string;
  check_in_date: string;
  check_out_date: string;
  booking_status: BookingStatus;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  sort: {
    by: string;
    direction: string;
  };
}

export interface LiveEvent {
  id: string;
  type: string;
  topics: string[];
  payload: Record<string, unknown>;
  resource_type?: string | null;
  resource_id?: number | null;
  occurred_at?: string;
}

export interface CashReconciliationEntry {
  id: number;
  payment_method: PaymentMethod;
  expected_amount: number;
  counted_amount: number;
  variance_amount: number;
  note?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShiftHandoverNote {
  id: number;
  author_id?: number | null;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface ShiftSession {
  id: number;
  user_id: number;
  business_date: string;
  status: ShiftSessionStatus;
  opened_at: string;
  handed_over_at?: string | null;
  closed_at?: string | null;
  handover_to_user_id?: number | null;
  opening_note?: string | null;
  closing_note?: string | null;
  expected_cash_amount: number;
  counted_cash_amount: number;
  variance_amount: number;
  handover_notes: ShiftHandoverNote[];
  reconciliation_entries: CashReconciliationEntry[];
  created_at: string;
  updated_at: string;
}

export interface NightAuditSummary {
  business_date: string;
  arrivals_count: number;
  departures_count: number;
  unsettled_folios_count: number;
  unpaid_in_house_count: number;
  cash_total: number;
  card_total: number;
  online_total: number;
  variance_amount: number;
  unsettled_reservations: Array<{
    id: number;
    booking_code: string;
    guest_name: string;
    balance_due: number;
  }>;
  departures: Array<{
    id: number;
    booking_code: string;
    guest_name: string;
  }>;
  arrivals: Array<{
    id: number;
    booking_code: string;
    guest_name: string;
  }>;
}

export interface NightAuditRecord {
  id: number;
  business_date: string;
  shift_session_id?: number | null;
  executed_by?: number | null;
  status: NightAuditStatus;
  snapshot_json: string;
  arrivals_count: number;
  departures_count: number;
  unsettled_folios_count: number;
  unpaid_in_house_count: number;
  cash_total: number;
  card_total: number;
  online_total: number;
  variance_amount: number;
  review_required: boolean;
  created_at: string;
  updated_at: string;
}

export interface ReservationBoardConflict {
  reservation_id: number;
  room_id: number;
  occupied_dates: string[];
  booking_code: string;
  guest_name: string;
}

export interface ReservationBoardMoveConflict {
  conflicts: ReservationBoardConflict[];
  suggested_rooms: number[];
}

export interface FileAsset {
  id: number;
  owner_type: string;
  owner_id: number;
  category: FileAssetCategory;
  storage_provider: string;
  mime_type: string;
  size_bytes: number;
  original_name: string;
  path_or_url: string;
  uploaded_by?: number | null;
  created_at: string;
  updated_at: string;
}

export interface MessageTemplate {
  id: number;
  key: string;
  channel: MessageChannel;
  subject_template?: string | null;
  body_template: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MessagePreview {
  channel: MessageChannel;
  template_key: string;
  to_address: string;
  subject?: string | null;
  body: string;
}

export interface MessageDelivery {
  id: number;
  template_id?: number | null;
  channel: MessageChannel;
  status: MessageDeliveryStatus;
  to_address: string;
  subject?: string | null;
  rendered_body: string;
  resource_type?: string | null;
  resource_id?: number | null;
  sent_by?: number | null;
  provider_name?: string | null;
  provider_response?: string | null;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SearchGroupItem {
  id: number;
  label: string;
  subtitle: string;
  href: string;
  resource_type: string;
}

export interface SearchResponse {
  guests: SearchGroupItem[];
  reservations: SearchGroupItem[];
  rooms: SearchGroupItem[];
  staff: SearchGroupItem[];
}

export interface SavedFilter {
  id: number;
  resource: string;
  name: string;
  query: Record<string, string | number | boolean | null>;
  created_at: string;
  updated_at: string;
}

export interface SocketTokenResponse {
  socket_token: string;
  expires_in_minutes: number;
}

export interface ApiErrorPayload {
  detail?: string;
  message?: string;
}
