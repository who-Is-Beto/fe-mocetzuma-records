/**
 * Sales registered by hand in Punto de venta (the "Vender" ticket), the
 * Ventas history and its metrics. Mirrors apiApp/serilizers/orders.py and
 * apiApp/services/sales.py.
 */

import type { Owner } from "./album";
import type { OrderStatus } from "./orders";

export type PaymentMethod = "cash" | "card" | "transfer";

/** "" = a sale registered before the payment method was recorded. */
export const PAYMENT_METHOD_LABELS: { [method in PaymentMethod | ""]: string } = {
  cash: "Efectivo",
  card: "Tarjeta",
  transfer: "Transferencia",
  "": "Sin registrar"
};

export type SaleChannel = "store" | "bazar" | "other";

/** Where a point-of-sale ticket sold. "" = registered before the channel was recorded. */
export const SALE_CHANNEL_LABELS: { [channel in SaleChannel | ""]: string } = {
  store: "Tienda física",
  bazar: "Bazar",
  other: "Otro",
  "": "Sin registrar"
};

/** "Bazar · Bazar del Chopo": the channel plus its note. */
export const salePlace = (sale: Pick<Sale, "channel" | "channel_note">): string =>
  sale.channel_note ? `${SALE_CHANNEL_LABELS[sale.channel]} · ${sale.channel_note}` : SALE_CHANNEL_LABELS[sale.channel];

/** Card commission % the ticket starts with (the backend default too). */
export const DEFAULT_CARD_COMMISSION_RATE = "4.06";

/** One sold record. Title/artist/cover are the sale-time snapshot. */
export type SaleItem = {
  id: number;
  /** null once the record was permanently deleted. */
  record: number | null;
  /** "" only for records deleted before snapshots existed. */
  title: string;
  artist: string;
  cover_image_url: string | null;
  owner: Owner | null;
  quantity: number;
  /** Unit price, decimal string. */
  price: string;
  /** This line's share of the ticket's commission, decimal string. */
  commission_amount: string;
  /** Unit cost saved when it sold; "0.00" = no cost was recorded. */
  cost_price: string;
  /** price × quantity − commission share − cost × quantity. */
  profit: string;
  email_sent: boolean;
};

/** One ticket with its items. Money is decimal strings. */
export type Sale = {
  id: number;
  created_at: string;
  payment_method: PaymentMethod | "";
  channel: SaleChannel | "";
  /** Free detail: which bazar, "Instagram", "Encargo"… */
  channel_note: string;
  /** Percent, e.g. "4.06"; "0.00" for cash/transfer. */
  commission_rate: string;
  commission_amount: string;
  /** Items total before commission. */
  subtotal: string;
  /** Subtotal minus commission. */
  final_sale_price: string;
  /** Cost of the records sold, and final − cost. */
  cost: string;
  profit: string;
  items: SaleItem[];
};

/** One ticket line; `price` defaults server-side to the record's current price. */
export type SaleLineInput = {
  record: number | string;
  quantity: number;
  price?: string;
  /** Whose copy is sold; required when several owners have the record in stock. */
  owner?: number;
};

/** POST /sales/create/ body. `commission_rate` only matters for card. */
export type SaleInput = {
  items: SaleLineInput[];
  payment_method: PaymentMethod;
  commission_rate?: string;
  channel: SaleChannel;
  channel_note?: string;
};

/** POST /sales/create/ — `warnings` are non-blocking (no owner, email failed). */
export type SaleResult = {
  sale_id: number;
  sale: Sale;
  warnings: string[];
};

/** GET /sales/ and /sales/metrics/ filters: dates are YYYY-MM-DD, inclusive, store time. */
export type SalesFilters = {
  date_from?: string;
  date_to?: string;
  owner?: number | string;
};

/** A fully paid presale order in Registro, shaped like a ticket (lines = versions). */
export type PresaleSale = {
  code: string;
  /** When the record price got fully covered: the day it counts. */
  paid_at: string;
  buyer: string;
  /** "Efectivo + Tarjeta en línea" */
  method_label: string;
  subtotal: string;
  commission: string;
  final_sale_price: string;
  cost: string;
  profit: string;
  items: (Omit<SaleItem, "id" | "record" | "commission_amount" | "email_sent"> & { id: string })[];
};

/** An online order in Registro, for reference: it's updated in Pedidos. */
export type OnlineSale = Omit<PresaleSale, "code" | "paid_at" | "buyer" | "method_label" | "items"> & {
  id: number;
  created_at: string;
  status: OrderStatus;
  /** Paid and not canceled: part of the totals. */
  counted: boolean;
  user_email: string;
  shipped_to: string;
  shipping: string;
  items: (Omit<PresaleSale["items"][number], "id"> & { id: number })[];
};

export type SalesReport = {
  /** Tickets newest first, each with all its items. */
  results: Sale[];
  /** Paid presales in the same range (counted in totals). */
  presales: PresaleSale[];
  /** Every online order in the range, whatever its status. */
  orders: OnlineSale[];
  /** Over the filtered lines (only the owner's lines when filtering by owner). */
  totals: {
    subtotal: string;
    commission: string;
    net: string;
    cost: string;
    profit: string;
    /** Units sold without a cost recorded: their profit is their full net. */
    units_without_cost: number;
  };
};

/** Money breakdown shared by every metrics group. */
export type MetricsBucket = {
  count: number;
  units: number;
  gross: string;
  commission: string;
  net: string;
  average_ticket: string;
  /** Cost of the records sold, saved on each line when it sold. */
  cost: string;
  /** net - cost; negative when sold below cost. */
  profit: string;
  /** Units sold without a cost recorded (cost 0): their profit is their full net. */
  units_without_cost: number;
};

/** "stripe" = online orders; "unknown" = point-of-sale sales without a method. */
export type MetricsPaymentMethod = PaymentMethod | "stripe" | "unknown";

export type SellTime = { title: string; artist: string; days: number };

export type StockTotals = { records: number; units: number; value: string };

export type SalesMetrics = {
  /** `shipping`: charged on online orders, not part of gross. */
  summary: MetricsBucket & { shipping: string };
  channels: (MetricsBucket & { channel: "pos" | "online" | "presale" })[];
  payment_methods: (MetricsBucket & { method: MetricsPaymentMethod })[];
  /** Gross per period and channel; `grain` is "month" for ranges over ~3 months. Every period is present. */
  timeline: {
    grain: "day" | "month";
    points: { period: string; pos: string; online: string; presale: string; profit: string; count: number }[];
  };
  /** Summary of the same-length period right before the range; null without both dates. */
  previous: MetricsBucket | null;
  /** Point-of-sale tickets by where they sold; "unknown" = before channels were recorded. */
  sale_channels: (MetricsBucket & { channel: SaleChannel | "unknown" })[];
  top_records: {
    record: number | null;
    title: string;
    artist: string;
    cover_image_url: string | null;
    units: number;
    gross: string;
  }[];
  /** How long the records sold in the range had been for sale. */
  time_to_sell: {
    units: number;
    /** Sold before listing dates were recorded; not in the other numbers. */
    unknown_units: number;
    average_days: number | null;
    median_days: number | null;
    buckets: { label: string; units: number }[];
    fastest: SellTime[];
    slowest: SellTime[];
  };
  formats: { name: string; units: number; gross: string; average_days: number | null }[];
  /** The shelf today, whatever the date range. */
  inventory: { in_stock: StockTotals; stale: StockTotals; stale_days: number };
  /** `owner` null = records without owner. `count` is always 0 here. */
  owners: (MetricsBucket & { owner: Pick<Owner, "id" | "name"> | null })[];
};

/** Money string/number → integer cents, e.g. "19.99" → 1999. */
export const toCents = (value: string | number): number =>
  Math.round(Number(value) * 100);

/**
 * Commission in cents: rate % of the subtotal, rounded half-up to the cent.
 * Integer math (rate in basis points) so the preview matches the backend's
 * Decimal ROUND_HALF_UP exactly.
 */
export const commissionCents = (subtotalCents: number, ratePercent: string | number): number =>
  Math.round((subtotalCents * Math.round(Number(ratePercent) * 100)) / 10000);
