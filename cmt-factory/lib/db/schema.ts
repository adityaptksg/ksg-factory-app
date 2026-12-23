export * from "./auth-schema";

import { sql } from "drizzle-orm";
import {
  sqliteTable, text, integer, real, index, uniqueIndex, primaryKey,
} from "drizzle-orm/sqlite-core";
import { user } from "./auth-schema";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const id = () =>
  text("id").primaryKey().$defaultFn(() => crypto.randomUUID());

const createdAt = () =>
  integer("created_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`);

const updatedAt = () =>
  integer("updated_at", { mode: "timestamp" }).notNull().default(sql`(unixepoch())`);

/*
Conventions:
- Money = REAL, IDR, no subunits.
- "Business day" fields = TEXT 'YYYY-MM-DD' in Asia/Jakarta (no TZ drift).
- "Instant" fields = INTEGER mode:"timestamp" (epoch seconds, UTC).
- Rows marked SENSITIVE must never be selected for a SUPERVISOR session.
*/

/* ------------------------------------------------------------------ */
/* Enums (exported for UI reuse)                                       */
/* ------------------------------------------------------------------ */
export const ROLES = ["OWNER", "ADMIN", "SUPERVISOR", "EMPLOYEE"] as const;
/** Single workflow column for an order; replaces the Loop 0 per-process status columns. */
export const ORDER_STATUS = ["PENDING", "CUTTING", "STITCHING", "FINISHING", "DELIVERED"] as const;
export const PROCESS_STATUS = ["PENDING", "IN_PROGRESS", "DONE"] as const;
export const MACHINE_TYPES = [
  "SINGLE_NEEDLE",
  "OVERLOCK",
  "COVERSTITCH",
  "BUTTONHOLE",
  "CUTTING",
] as const;
export const WORKER_SECTIONS = ["CUTTING", "SEWING", "FINISHING", "QC", "PACKING", "GENERAL"] as const;
export const ATTENDANCE_STATUS = ["PRESENT", "LATE", "HALF_DAY", "LEAVE", "ABSENT"] as const;
export const LEAVE_TYPES = ["SICK", "CASUAL", "EMERGENCY", "UNPAID"] as const;
export const LEAVE_STATUS = ["PENDING", "APPROVED", "REJECTED"] as const;
export const MACHINE_STATUS = ["WORKING", "MAINTENANCE", "BROKEN"] as const;
export const WAGE_TYPES = ["DAILY", "PIECE_RATE"] as const;
export const ASSET_CONDITION = ["GOOD", "FAIR", "POOR", "DISPOSED"] as const;
export const PAYROLL_STATUS = ["DRAFT", "FINALIZED", "PAID"] as const;
export const INVOICE_STATUS = ["DRAFT", "SENT", "PARTIAL", "PAID", "VOID"] as const;
export const EXPENSE_CATEGORIES = ["Utilities", "Rent", "Machine Repair", "Supplies", "Petty Cash", "Other"] as const;

/* ------------------------------------------------------------------ */
/* 1. SETTINGS / PERMISSIONS                                           */
/* ------------------------------------------------------------------ */
export const permissions = sqliteTable("permissions", {
  key: text("key").primaryKey(),            // e.g. "orders.pricing"
  label: text("label").notNull(),
  group: text("group").notNull(),           // e.g. "Orders"
});

export const rolePermissions = sqliteTable(
  "role_permissions",
  {
    role: text("role", { enum: ROLES }).notNull(),
    permissionKey: text("permission_key")
      .notNull()
      .references(() => permissions.key, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.role, t.permissionKey] })],
);

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: id(),
    actorId: text("actor_id"),              // user.id (no FK: survives user deletion)
    actorEmail: text("actor_email"),
    action: text("action").notNull(),        // "order.update", "payroll.finalize"
    entity: text("entity").notNull(),        // "orders"
    entityId: text("entity_id"),
    diff: text("diff"),                      // JSON string
    createdAt: createdAt(),
  },
  (t) => [index("audit_entity_idx").on(t.entity, t.entityId)],
);

/**
 * Failed sign-in counters (lib/login-throttle.ts). key = "email:<address>" or "ip:<address>".
 * Times are epoch milliseconds. Rows are pruned once their window and lock have both passed.
 */
export const loginThrottle = sqliteTable("login_throttle", {
  key: text("key").primaryKey(),
  failures: integer("failures").notNull().default(0),
  windowStart: integer("window_start").notNull(),
  lockedUntil: integer("locked_until"),
});

/** Exactly one row, id "factory" (lib/data/factory-settings.ts). Coordinates null = not set yet. */
export const factorySettings = sqliteTable("factory_settings", {
  id: text("id").primaryKey(),
  latitude: real("latitude"),
  longitude: real("longitude"),
  radiusMeters: integer("radius_meters").notNull().default(150),
  shiftStart: text("shift_start").notNull().default("08:00"),       // HH:MM, Asia/Jakarta
  lateGraceMinutes: integer("late_grace_minutes").notNull().default(15),
  updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* 2. ORDERS                                                           */
/* ------------------------------------------------------------------ */
export const buyers = sqliteTable("buyers", {
  id: id(),
  name: text("name").notNull(),
  contactName: text("contact_name"),
  phone: text("phone"),
  email: text("email"),
  address: text("address"),
  notes: text("notes"),
  defaultCmtRate: real("default_cmt_rate"),                        // 🔒 SENSITIVE
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const orders = sqliteTable(
  "orders",
  {
    id: id(),
    buyerId: text("buyer_id").notNull().references(() => buyers.id, { onDelete: "restrict" }),
    poNumber: text("po_number").notNull(),
    styleCode: text("style_code"),
    description: text("description"),
    quantity: integer("quantity").notNull().default(0),

    /* 🔒 SENSITIVE — must never be selected for SUPERVISOR sessions */
    cmtRate: real("cmt_rate"),                       // IDR per piece
    currency: text("currency").notNull().default("IDR"),

    orderDate: integer("order_date", { mode: "timestamp" }).notNull(),
    deadline: integer("deadline", { mode: "timestamp" }),

    status: text("status", { enum: ORDER_STATUS }).notNull().default("PENDING"),

    isFabricReceived: integer("is_fabric_received", { mode: "boolean" }).notNull().default(false),
    fabricReceivedMeters: real("fabric_received_meters").notNull().default(0),
    deliveredQty: integer("delivered_qty").notNull().default(0),
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("orders_buyer_po_uq").on(t.buyerId, t.poNumber),
    index("orders_status_idx").on(t.status),
    index("orders_deadline_idx").on(t.deadline),
  ],
);

export const orderSizes = sqliteTable(
  "order_sizes",
  {
    id: id(),
    orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    size: text("size").notNull(),            // S / M / L / XL / XXL / ALL
    quantity: integer("quantity").notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [index("order_sizes_order_idx").on(t.orderId)],
);

export const fabricReceipts = sqliteTable(
  "fabric_receipts",
  {
    id: id(),
    orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    receivedDate: text("received_date").notNull(),   // YYYY-MM-DD
    supplier: text("supplier"),
    rolls: integer("rolls").notNull().default(0),
    meters: real("meters").notNull().default(0),
    note: text("note"),
    receivedBy: text("received_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("fabric_receipts_order_idx").on(t.orderId)],
);

export const orderStatusLogs = sqliteTable(
  "order_status_logs",
  {
    id: id(),
    orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    field: text("field").notNull(),          // "status"
    fromValue: text("from_value"),
    toValue: text("to_value"),
    changedBy: text("changed_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [index("order_status_logs_order_idx").on(t.orderId)],
);

/* ------------------------------------------------------------------ */
/* 3. LINE BALANCE                                                     */
/* ------------------------------------------------------------------ */
export const lineBalanceSheets = sqliteTable(
  "line_balance_sheets",
  {
    id: id(),
    orderId: text("order_id").references(() => orders.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    workHoursPerDay: real("work_hours_per_day").notNull().default(8),
    efficiencyFactor: real("efficiency_factor").notNull().default(0.7),   // 0–1
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("lbs_order_uq").on(t.orderId)],   // one sheet per order
);

export const lineBalanceOperations = sqliteTable(
  "line_balance_operations",
  {
    id: id(),
    sheetId: text("sheet_id").notNull().references(() => lineBalanceSheets.id, { onDelete: "cascade" }),
    seq: integer("seq").notNull().default(1),
    name: text("name").notNull(),                       // "Sew shoulder", "Overlock side seam"
    machineType: text("machine_type", { enum: MACHINE_TYPES }).notNull().default("SINGLE_NEEDLE"),
    secondsPerPiece: real("seconds_per_piece").notNull().default(0),  // SAM
    workerId: text("worker_id").references(() => workers.id, { onDelete: "set null" }),
    operators: integer("operators").notNull().default(1),
    notes: text("notes"),
  },
  (t) => [index("lbo_sheet_idx").on(t.sheetId, t.seq)],
);

/* Derived in app layer (lib/line-balance-math.ts) — never stored:
     pcsPerHour  = 3600 / secondsPerPiece
     ttlOutput   = pcsPerHour * workHoursPerDay (shift hours)
     targetOp    = ttlOutput * efficiencyFactor
     daysFinish  = order.quantity / targetOp
     bottleneck  = operation with MAX(daysFinish) */

/* ------------------------------------------------------------------ */
/* 4. RESOURCES (machines declared before production_entries)          */
/* ------------------------------------------------------------------ */
export const machines = sqliteTable(
  "machines",
  {
    id: id(),
    code: text("code").notNull().unique(),        // "OVERLOCK-03"
    name: text("name").notNull(),
    type: text("type", { enum: MACHINE_TYPES }).notNull(),
    status: text("status", { enum: MACHINE_STATUS }).notNull().default("WORKING"),
    assignedWorkerId: text("assigned_worker_id")
      .references(() => workers.id, { onDelete: "set null" }),
    location: text("location"),                   // "Line A"
    purchasedAt: text("purchased_at"),
    lastServiceAt: text("last_service_at"),
    notes: text("notes"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("machines_status_idx").on(t.status),
    index("machines_assigned_worker_idx").on(t.assignedWorkerId),
  ],
);

export const assets = sqliteTable("assets", {
  id: id(),
  name: text("name").notNull(),
  category: text("category").notNull(),          // "Vehicle", "Generator", "Cutting table"
  quantity: integer("quantity").notNull().default(1),
  unitValue: real("unit_value"),                 // 🔒 SENSITIVE — OWNER/ADMIN only
  acquiredAt: text("acquired_at"),
  location: text("location"),
  condition: text("condition", { enum: ASSET_CONDITION }).notNull().default("GOOD"),
  notes: text("notes"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/* ------------------------------------------------------------------ */
/* 5. PRODUCTION                                                       */
/* ------------------------------------------------------------------ */
export const workers = sqliteTable(
  "workers",
  {
    id: id(),
    employeeCode: text("employee_code").notNull().unique(),
    name: text("name").notNull(),
    section: text("section", { enum: WORKER_SECTIONS }).notNull().default("SEWING"),
    joinDate: text("join_date"),                  // YYYY-MM-DD
    phone: text("phone"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    notes: text("notes"),
    skill: text("skill").notNull().default(""),                     // free text
    /* Base wage agreement. payroll_items snapshots the rate used per period. */
    wageType: text("wage_type", { enum: WAGE_TYPES }).notNull().default("DAILY"), // 🔒 SENSITIVE
    wageRate: real("wage_rate").notNull().default(0),                             // 🔒 SENSITIVE
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("workers_section_idx").on(t.section)],
);

export const productionEntries = sqliteTable(
  "production_entries",
  {
    id: id(),
    entryDate: text("entry_date").notNull(),      // YYYY-MM-DD (Asia/Jakarta)
    orderId: text("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
    operationId: text("operation_id").references(() => lineBalanceOperations.id, { onDelete: "set null" }),
    workerId: text("worker_id").notNull().references(() => workers.id, { onDelete: "restrict" }),
    machineId: text("machine_id").references(() => machines.id, { onDelete: "set null" }),
    qtyStitched: integer("qty_stitched").notNull().default(0),
    qtyRework: integer("qty_rework").notNull().default(0),
    qtyDefect: integer("qty_defect").notNull().default(0),
    hoursWorked: real("hours_worked").notNull().default(8),
    notes: text("notes"),
    recordedBy: text("recorded_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    // SQLite treats each NULL as distinct, so one 4-column index would let "general work"
    // rows (operation_id NULL) duplicate. Two partial indexes cover both cases.
    uniqueIndex("prod_entry_with_op_uq")
      .on(t.entryDate, t.workerId, t.orderId, t.operationId)
      .where(sql`${t.operationId} IS NOT NULL`),
    uniqueIndex("prod_entry_no_op_uq")
      .on(t.entryDate, t.workerId, t.orderId)
      .where(sql`${t.operationId} IS NULL`),
    index("prod_entry_date_idx").on(t.entryDate),
    index("prod_entry_order_idx").on(t.orderId),
    index("prod_entry_worker_idx").on(t.workerId),
  ],
);

export const attendance = sqliteTable(
  "attendance",
  {
    id: id(),
    attendanceDate: text("attendance_date").notNull(),  // YYYY-MM-DD
    workerId: text("worker_id").notNull().references(() => workers.id, { onDelete: "cascade" }),
    status: text("status", { enum: ATTENDANCE_STATUS }).notNull().default("PRESENT"),
    checkIn: text("check_in"),      // "07:30"
    checkOut: text("check_out"),    // "16:30"
    hoursWorked: real("hours_worked").notNull().default(0),
    notes: text("notes"),
    recordedBy: text("recorded_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("attendance_uq").on(t.attendanceDate, t.workerId),
    index("attendance_date_idx").on(t.attendanceDate),
  ],
);

/**
 * GPS evidence for an employee's own clock-in and clock-out: one row per worker per business
 * day. The day's status and hours live in `attendance` (which payroll reads); lib/time-clock.ts
 * writes both together.
 */
export const timePunches = sqliteTable(
  "time_punches",
  {
    id: id(),
    workDate: text("work_date").notNull(),        // YYYY-MM-DD of the clock-in
    workerId: text("worker_id").notNull().references(() => workers.id, { onDelete: "cascade" }),
    clockInAt: integer("clock_in_at", { mode: "timestamp" }).notNull(),
    clockInLat: real("clock_in_lat").notNull(),
    clockInLng: real("clock_in_lng").notNull(),
    clockInAccuracy: real("clock_in_accuracy"),   // metres, as reported by the phone
    clockInDistance: real("clock_in_distance").notNull(),   // metres from the factory
    clockOutAt: integer("clock_out_at", { mode: "timestamp" }),
    clockOutLat: real("clock_out_lat"),
    clockOutLng: real("clock_out_lng"),
    clockOutAccuracy: real("clock_out_accuracy"),
    clockOutDistance: real("clock_out_distance"),
    createdAt: createdAt(),
  },
  // The unique index also makes a double clock-in on one day impossible.
  (t) => [uniqueIndex("time_punch_uq").on(t.workDate, t.workerId)],
);

export const leaveRequests = sqliteTable(
  "leave_requests",
  {
    id: id(),
    workerId: text("worker_id").notNull().references(() => workers.id, { onDelete: "cascade" }),
    leaveType: text("leave_type", { enum: LEAVE_TYPES }).notNull(),
    startDate: text("start_date").notNull(),      // YYYY-MM-DD
    endDate: text("end_date").notNull(),          // inclusive
    reason: text("reason").notNull(),
    status: text("status", { enum: LEAVE_STATUS }).notNull().default("PENDING"),
    decidedBy: text("decided_by").references(() => user.id, { onDelete: "set null" }),
    decidedAt: integer("decided_at", { mode: "timestamp" }),
    decisionNote: text("decision_note"),
    createdAt: createdAt(),
  },
  (t) => [
    index("leave_requests_worker_idx").on(t.workerId, t.startDate),
    index("leave_requests_status_idx").on(t.status),
  ],
);

/* ------------------------------------------------------------------ */
/* 6. FINANCE  (all tables OWNER/ADMIN only)                           */
/* ------------------------------------------------------------------ */
export const expenses = sqliteTable(
  "expenses",
  {
    id: id(),
    expenseDate: text("expense_date").notNull(),   // YYYY-MM-DD
    category: text("category").notNull(),          // "Raw materials", "Electricity", "Transport"
    description: text("description").notNull(),
    amount: real("amount").notNull().default(0),   // 🔒 SENSITIVE — IDR
    vendor: text("vendor"),
    receiptNo: text("receipt_no"),
    paymentMethod: text("payment_method"),
    orderId: text("order_id").references(() => orders.id, { onDelete: "set null" }),
    recordedBy: text("recorded_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("expenses_date_idx").on(t.expenseDate),
    index("expenses_category_idx").on(t.category),
  ],
);

export const payrollPeriods = sqliteTable(
  "payroll_periods",
  {
    id: id(),
    periodStart: text("period_start").notNull(),   // YYYY-MM-DD
    periodEnd: text("period_end").notNull(),
    status: text("status", { enum: PAYROLL_STATUS }).notNull().default("DRAFT"),
    totalAmount: real("total_amount").notNull().default(0),   // 🔒 SENSITIVE
    notes: text("notes"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    finalizedAt: integer("finalized_at", { mode: "timestamp" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("payroll_period_uq").on(t.periodStart, t.periodEnd)],
);

export const payrollItems = sqliteTable(
  "payroll_items",
  {
    id: id(),
    periodId: text("period_id").notNull().references(() => payrollPeriods.id, { onDelete: "cascade" }),
    workerId: text("worker_id").notNull().references(() => workers.id, { onDelete: "restrict" }),
    daysWorked: real("days_worked").notNull().default(0),
    piecesMade: integer("pieces_made").notNull().default(0),
    dailyRate: real("daily_rate").notNull().default(0),
    pieceRate: real("piece_rate").notNull().default(0),
    baseAmount: real("base_amount").notNull().default(0),
    pieceAmount: real("piece_amount").notNull().default(0),
    bonus: real("bonus").notNull().default(0),
    deduction: real("deduction").notNull().default(0),
    netAmount: real("net_amount").notNull().default(0),      // 🔒 SENSITIVE
    note: text("note"),
    isPaid: integer("is_paid", { mode: "boolean" }).notNull().default(false),
  },
  (t) => [
    uniqueIndex("payroll_item_uq").on(t.periodId, t.workerId),
    index("payroll_item_worker_idx").on(t.workerId),
  ],
);

export const invoices = sqliteTable(
  "invoices",
  {
    id: id(),
    invoiceNumber: text("invoice_number").notNull().unique(),
    orderId: text("order_id").references(() => orders.id, { onDelete: "set null" }),
    buyerId: text("buyer_id").notNull().references(() => buyers.id, { onDelete: "restrict" }),
    issueDate: text("issue_date").notNull(),
    dueDate: text("due_date"),
    quantity: integer("quantity").notNull().default(0),
    rate: real("rate").notNull().default(0),                 // 🔒 SENSITIVE
    subtotal: real("subtotal").notNull().default(0),
    taxPct: real("tax_pct").notNull().default(0),
    total: real("total").notNull().default(0),
    paidAmount: real("paid_amount").notNull().default(0),
    status: text("status", { enum: INVOICE_STATUS }).notNull().default("DRAFT"),
    notes: text("notes"),
    paymentNotes: text("payment_notes"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("invoices_order_idx").on(t.orderId),
    index("invoices_status_idx").on(t.status),
  ],
);

/* Order profit is DERIVED, never stored:
     revenue = SUM(invoices.total for order)
     cost    = SUM(expenses.amount for order) + allocated payroll
     profit  = revenue - cost */
