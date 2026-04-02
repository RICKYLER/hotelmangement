import type {
  ApprovalType,
  HousekeepingStatus,
  PaymentMethod,
  RoomStatus,
  RoomType,
  ShiftType,
  TaskPriority,
  TaskStatus,
  TaskType,
  UserRole,
} from "@/lib/types";


export const roomTypes: RoomType[] = ["Standard", "Deluxe", "Suite", "Family Room"];
export const roomStatuses: RoomStatus[] = ["Available", "Occupied", "Reserved", "Maintenance"];
export const housekeepingStatuses: HousekeepingStatus[] = ["Dirty", "Clean", "Inspected", "Out of Service"];
export const paymentMethods: PaymentMethod[] = ["Cash", "Card", "Online"];
export const roles: UserRole[] = ["Admin", "Receptionist", "Staff"];
export const shifts: ShiftType[] = ["Morning", "Evening", "Night", "Rotating"];
export const taskTypes: TaskType[] = ["Housekeeping", "Maintenance", "Inspection"];
export const taskPriorities: TaskPriority[] = ["Low", "Medium", "High", "Urgent"];
export const taskStatuses: TaskStatus[] = ["Open", "In Progress", "Blocked", "Completed"];
export const approvalTypes: ApprovalType[] = ["Refund", "Discount", "Room Block", "Night Audit"];
