"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  Coffee,
  ImagePlus,
  LogOut,
  Package,
  Settings,
  Shield,
  ShoppingBag,
  TicketPercent,
  Users,
  Utensils,
} from "lucide-react";
import { useBusinessCurrency } from "@/components/commerce/BusinessCurrencyProvider";
import { formatMoneyMinorUnits } from "@/lib/money";

export interface StaffIdentity {
  id: string;
  email: string;
  displayName: string;
  role: "OWNER" | "MANAGER" | "BARISTA" | "FRONT_OF_HOUSE";
  permissions: string[];
}

type TabId =
  | "orders"
  | "reservations"
  | "menu"
  | "analytics"
  | "settings"
  | "coupons"
  | "staff"
  | "media";

interface AdminTab {
  id: TabId;
  label: string;
  permission: string;
  icon: typeof ShoppingBag;
  endpoint: string;
}

interface Order {
  id: string;
  orderNumber: string;
  type: string;
  status: string;
  paymentStatus: string;
  totalPaise: number;
  currency: string;
  createdAt: string;
  items: Array<{ quantity: number; variantLabel: string | null; menuItem: { name: string } }>;
}

interface Reservation {
  id: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  partySize: number;
  slotStart: string;
  slotEnd: string;
  status: string;
  zone: { name: string };
}

interface MenuProduct {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  type: "CAFE_DRINK" | "CAFE_FOOD" | "RETAIL_BEAN" | "MERCH";
  basePricePaise: number;
  isVeg: boolean;
  inStock: boolean;
  isFeatured: boolean;
  isActive: boolean;
  imageUrl: string;
  modelGlbUrl: string | null;
  variants: Array<{ id: string; label: string; priceDelta: number; isActive: boolean }>;
  allowedAddons: Array<{
    addon: { id: string; name: string; pricePaise: number; meshKey: string | null; inStock: boolean };
  }>;
}

interface MenuCategory {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  items: MenuProduct[];
}

interface MenuAddon {
  id: string;
  name: string;
  pricePaise: number;
  meshKey: string | null;
  inStock: boolean;
}

interface StaffRecord {
  id: string;
  email: string;
  displayName: string;
  role: StaffIdentity["role"];
  isActive: boolean;
  overrides: Array<{ permission: string; allowed: boolean }>;
}

interface Coupon {
  id: string;
  code: string;
  discountPercent: number | null;
  discountPaise: number | null;
  minimumSubtotal: number;
  maximumDiscount: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  usageLimit: number | null;
  usageCount: number;
  isActive: boolean;
}

interface MediaAsset {
  id: string;
  publicUrl: string;
  contentType: string;
  sizeBytes: number;
  createdAt: string;
}

interface BusinessSettings {
  currency?: string;
  taxBasisPoints?: number;
  deliveryFeePaise?: number;
  deliveryEnabled?: boolean;
  deliveryPostalCodes?: string[];
  reservationDurationMinutes?: number;
  timeZone?: string;
  address?: string;
  phone?: string;
  email?: string;
  openingHours?: Record<string, Array<{ open: string; close: string }>>;
}

const TABS: AdminTab[] = [
  { id: "orders", label: "Orders", permission: "orders.read", icon: ShoppingBag, endpoint: "/api/orders" },
  { id: "reservations", label: "Reservations", permission: "reservations.manage", icon: Coffee, endpoint: "/api/reservations" },
  { id: "menu", label: "Menu", permission: "menu.availability.write", icon: Utensils, endpoint: "/api/menu/manage" },
  { id: "analytics", label: "Analytics", permission: "analytics.read", icon: BarChart3, endpoint: "/api/analytics/summary" },
  { id: "settings", label: "Business settings", permission: "business.settings.write", icon: Settings, endpoint: "/api/business-settings" },
  { id: "coupons", label: "Coupons", permission: "coupons.write", icon: TicketPercent, endpoint: "/api/coupons" },
  { id: "staff", label: "Staff", permission: "staff.manage", icon: Users, endpoint: "/api/staff" },
  { id: "media", label: "Media", permission: "media.write", icon: ImagePlus, endpoint: "/api/media" },
];

const PERMISSIONS = [
  "analytics.read",
  "business.settings.write",
  "coupons.write",
  "menu.availability.write",
  "menu.price.write",
  "menu.write",
  "media.write",
  "orders.read",
  "orders.status.advance",
  "reservations.manage",
  "reservations.zones.write",
  "staff.manage",
];

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
    const csrfToken = document.cookie
      .split(";")
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith("cozy_staff_csrf="))
      ?.slice("cozy_staff_csrf=".length);
    if (!csrfToken) throw new Error("Staff security token is missing. Sign in again.");
    headers.set("X-CSRF-Token", decodeURIComponent(csrfToken));
  }

  const response = await fetch(path, {
    ...init,
    method,
    headers,
    credentials: "include",
  });
  if (response.status === 401) {
    window.location.assign("/admin/login");
    throw new Error("Staff session expired. Sign in again.");
  }
  if (!response.ok) {
    try {
      const body = (await response.json()) as {
        message?: string | { code?: string };
        code?: string;
      };
      if (typeof body.message === "string") throw new Error(body.message);
      if (body.message?.code) throw new Error(body.message.code.replaceAll("_", " "));
      if (body.code) throw new Error(body.code.replaceAll("_", " "));
    } catch (error) {
      if (error instanceof Error && !error.message.includes("Unexpected")) throw error;
    }
    throw new Error(`Request failed (HTTP ${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function formatCurrency(
  amountPaise: number,
  currency: string | null = null,
): string {
  return formatMoneyMinorUnits(amountPaise, currency);
}

function nextOrderStatus(order: Order): string | null {
  if (order.status === "PLACED") return "ACCEPTED";
  if (order.status === "ACCEPTED") return "PREPARING";
  if (order.status === "PREPARING") return "READY";
  if (order.status === "READY") {
    return order.type === "LOCAL_DELIVERY" ? "OUT_FOR_DELIVERY" : "COMPLETED";
  }
  if (order.status === "OUT_FOR_DELIVERY") return "COMPLETED";
  return null;
}

export function AdminDashboard({ staff }: { staff: StaffIdentity }) {
  const router = useRouter();
  const allowedTabs = useMemo(
    () => TABS.filter((tab) => staff.permissions.includes(tab.permission)),
    [staff.permissions],
  );
  const [activeTab, setActiveTab] = useState<TabId>(allowedTabs[0]?.id ?? "orders");
  const [data, setData] = useState<unknown>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const activeTabInfo = allowedTabs.find((tab) => tab.id === activeTab);

  useEffect(() => {
    if (!activeTabInfo) {
      setIsLoading(false);
      setData(null);
      return;
    }
    let active = true;
    setIsLoading(true);
    setError(null);
    apiRequest<unknown>(activeTabInfo.endpoint)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load this section.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeTabInfo, revision]);

  const refresh = () => setRevision((value) => value + 1);
  const mutate = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The requested change failed.");
    }
  };

  const logout = async () => {
    setIsLoggingOut(true);
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      router.replace("/admin/login");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Sign out failed.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <main className="min-h-[calc(100svh-5rem)] bg-stone-950 text-stone-100">
      <header className="border-b border-stone-800 bg-stone-950/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/" aria-label="Return to website" className="rounded-full border border-stone-800 p-2 text-stone-300 hover:text-white">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-700 text-white">
              <Coffee className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-serif text-lg font-semibold">Staff workspace</h1>
              <p className="text-xs text-stone-500">
                {staff.displayName} · {staff.role.replaceAll("_", " ")}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isLoggingOut}
            onClick={() => void logout()}
            className="inline-flex items-center gap-2 rounded-full border border-stone-700 px-3 py-2 text-xs text-stone-300 hover:border-stone-500 hover:text-white disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            {isLoggingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <nav className="mb-7 flex gap-2 overflow-x-auto border-b border-stone-800 pb-3" aria-label="Staff workspace sections">
          {allowedTabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              aria-current={activeTab === id ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-colors ${
                activeTab === id
                  ? "bg-amber-700 text-white"
                  : "text-stone-400 hover:bg-stone-900 hover:text-stone-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>

        {error && (
          <div role="alert" className="mb-5 flex items-start justify-between gap-4 rounded-xl border border-red-900/70 bg-red-950/30 p-4 text-sm text-red-200">
            <span>{error}</span>
            <button type="button" onClick={() => setError(null)} aria-label="Dismiss error" className="text-red-300">×</button>
          </div>
        )}

        {isLoading ? (
          <p role="status" className="rounded-xl border border-stone-800 p-6 text-sm text-stone-400">
            Loading {activeTabInfo?.label.toLowerCase() ?? "staff access"}…
          </p>
        ) : !activeTabInfo ? (
          <div className="rounded-2xl border border-stone-800 bg-stone-900/40 p-8">
            <Shield className="h-6 w-6 text-amber-400" aria-hidden="true" />
            <h2 className="mt-3 font-serif text-xl">No staff permissions assigned</h2>
            <p className="mt-2 text-sm text-stone-400">
              Ask an owner to review your staff role and permissions.
            </p>
          </div>
        ) : (
          <>
            {activeTab === "orders" && (
              <OrdersPanel
                orders={(data as Order[] | null) ?? []}
                canAdvance={staff.permissions.includes("orders.status.advance")}
                onAdvance={(order, status) =>
                  mutate(() =>
                    apiRequest(`/api/orders/${encodeURIComponent(order.id)}/status`, {
                      method: "PATCH",
                      body: JSON.stringify({ status }),
                    }),
                  )
                }
              />
            )}
            {activeTab === "reservations" && (
              <ReservationsPanel
                reservations={(data as Reservation[] | null) ?? []}
                canManageZones={staff.permissions.includes("reservations.zones.write")}
                onStatus={(reservation, status) =>
                  mutate(() =>
                    apiRequest(`/api/reservations/${encodeURIComponent(reservation.id)}/status`, {
                      method: "PATCH",
                      body: JSON.stringify({ status }),
                    }),
                  )
                }
                onChanged={mutate}
              />
            )}
            {activeTab === "menu" && (
              <MenuPanel
                categories={(data as MenuCategory[] | null) ?? []}
                canManageMenu={staff.permissions.includes("menu.write")}
                canEditPrices={staff.permissions.includes("menu.price.write")}
                canUpdateAvailability={staff.permissions.includes("menu.availability.write")}
                onChanged={mutate}
              />
            )}
            {activeTab === "analytics" && (
              <AnalyticsPanel
                summary={data as { periodDays: number; orderCount: number; capturedSalesPaise: number; orderCountsByStatus: Array<{ status: string; count: number }> } | null}
              />
            )}
            {activeTab === "settings" && (
              <SettingsPanel settings={(data as Array<{ key: string; value: unknown }> | null) ?? []} onChanged={mutate} />
            )}
            {activeTab === "coupons" && (
              <CouponsPanel coupons={(data as Coupon[] | null) ?? []} onChanged={mutate} />
            )}
            {activeTab === "staff" && (
              <StaffPanel staff={(data as StaffRecord[] | null) ?? []} currentStaffId={staff.id} onChanged={mutate} />
            )}
            {activeTab === "media" && (
              <MediaPanel assets={(data as MediaAsset[] | null) ?? []} onChanged={mutate} />
            )}
          </>
        )}
      </div>
    </main>
  );
}

function OrdersPanel({
  orders,
  canAdvance,
  onAdvance,
}: {
  orders: Order[];
  canAdvance: boolean;
  onAdvance: (order: Order, status: string) => void;
}) {
  return (
    <section>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-amber-400">Fulfillment</p>
          <h2 className="mt-1 font-serif text-2xl font-semibold">Orders</h2>
        </div>
        <p className="text-xs text-stone-500">{orders.length} recent records</p>
      </div>
      {orders.length === 0 ? (
        <EmptyState message="No orders have been placed." />
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const nextStatus = nextOrderStatus(order);
            return (
              <article key={order.id} className="rounded-2xl border border-stone-800 bg-stone-900/40 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="font-mono text-sm font-semibold text-stone-100">{order.orderNumber}</h3>
                    <p className="mt-1 text-xs text-stone-400">
                      {order.type.replaceAll("_", " ")} · {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-amber-300">{formatCurrency(order.totalPaise, order.currency)}</p>
                    <p className="mt-1 text-[11px] text-stone-500">
                      {order.paymentStatus.replaceAll("_", " ")} · {order.status.replaceAll("_", " ")}
                    </p>
                  </div>
                </div>
                <ul className="mt-4 space-y-1 border-t border-stone-800 pt-3 text-xs text-stone-300">
                  {order.items.map((item, index) => (
                    <li key={`${order.id}-${index}`}>
                      {item.quantity} × {item.menuItem.name}
                      {item.variantLabel ? ` · ${item.variantLabel}` : ""}
                    </li>
                  ))}
                </ul>
                {canAdvance && nextStatus && (
                  <button
                    type="button"
                    onClick={() => onAdvance(order, nextStatus)}
                    className="mt-4 rounded-full border border-amber-700/70 px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-950/50"
                  >
                    Mark {nextStatus.replaceAll("_", " ").toLowerCase()}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function ReservationsPanel({
  reservations,
  canManageZones,
  onStatus,
  onChanged,
}: {
  reservations: Reservation[];
  canManageZones: boolean;
  onStatus: (reservation: Reservation, status: string) => void;
  onChanged: (action: () => Promise<unknown>) => void;
}) {
  const [zones, setZones] = useState<Array<{
    id: string;
    name: string;
    description: string;
    capacity: number;
    dioramaKey: string;
    isActive: boolean;
  }>>([]);
  const [zonesError, setZonesError] = useState<string | null>(null);
  const [zoneDraft, setZoneDraft] = useState({
    name: "",
    description: "",
    capacity: "",
    dioramaKey: "",
  });
  const [zoneDrafts, setZoneDrafts] = useState<Record<string, {
    name: string;
    description: string;
    capacity: string;
    dioramaKey: string;
  }>>({});

  useEffect(() => {
    if (!canManageZones) return;
    apiRequest<typeof zones>("/api/reservations/zones/manage")
      .then((result) => {
        setZones(result);
        setZoneDrafts(Object.fromEntries(result.map((zone) => [
          zone.id,
          {
            name: zone.name,
            description: zone.description,
            capacity: String(zone.capacity),
            dioramaKey: zone.dioramaKey,
          },
        ])));
      })
      .catch((cause: unknown) => {
        setZonesError(cause instanceof Error ? cause.message : "Could not load seating zones.");
      });
  }, [canManageZones]);

  const createZone = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const capacity = Number(zoneDraft.capacity);
    onChanged(async () => {
      await apiRequest("/api/reservations/zones", {
        method: "POST",
        body: JSON.stringify({ ...zoneDraft, capacity }),
      });
      setZoneDraft({ name: "", description: "", capacity: "", dioramaKey: "" });
      const refreshed = await apiRequest<typeof zones>("/api/reservations/zones/manage");
      setZones(refreshed);
      setZoneDrafts(Object.fromEntries(refreshed.map((zone) => [
        zone.id,
        {
          name: zone.name,
          description: zone.description,
          capacity: String(zone.capacity),
          dioramaKey: zone.dioramaKey,
        },
      ])));
    });
  };

  const saveZone = (zoneId: string) => {
    const draft = zoneDrafts[zoneId];
    if (!draft) return;
    onChanged(async () => {
      await apiRequest(`/api/reservations/zones/${encodeURIComponent(zoneId)}`, {
        method: "PATCH",
        body: JSON.stringify({ ...draft, capacity: Number(draft.capacity) }),
      });
      const refreshed = await apiRequest<typeof zones>("/api/reservations/zones/manage");
      setZones(refreshed);
      setZoneDrafts(Object.fromEntries(refreshed.map((zone) => [
        zone.id,
        {
          name: zone.name,
          description: zone.description,
          capacity: String(zone.capacity),
          dioramaKey: zone.dioramaKey,
        },
      ])));
    });
  };

  return (
    <section>
      <div className="mb-5">
        <p className="text-xs uppercase tracking-widest text-amber-400">Table management</p>
        <h2 className="mt-1 font-serif text-2xl font-semibold">Reservations</h2>
        {canManageZones && (
          <div className="my-5 rounded-2xl border border-stone-800 bg-stone-900/40 p-5">
            <h3 className="text-sm font-semibold">Seating zones</h3>
            <p className="mt-1 text-xs leading-5 text-stone-500">
              Lowering capacity or deactivating a zone is blocked while future
              reservations are active.
            </p>
            {zonesError && <p role="alert" className="mt-3 text-xs text-red-300">{zonesError}</p>}
            <form onSubmit={createZone} className="mt-4 grid gap-2 sm:grid-cols-2">
              <input required maxLength={100} value={zoneDraft.name} onChange={(event) => setZoneDraft((draft) => ({ ...draft, name: event.target.value }))} placeholder="Zone name" className="admin-input" />
              <input required type="number" min={1} max={500} value={zoneDraft.capacity} onChange={(event) => setZoneDraft((draft) => ({ ...draft, capacity: event.target.value }))} placeholder="Total seat capacity" className="admin-input" />
              <input required maxLength={80} value={zoneDraft.dioramaKey} onChange={(event) => setZoneDraft((draft) => ({ ...draft, dioramaKey: event.target.value }))} placeholder="3D scene key (owner-defined)" className="admin-input" />
              <input required maxLength={500} value={zoneDraft.description} onChange={(event) => setZoneDraft((draft) => ({ ...draft, description: event.target.value }))} placeholder="Zone description" className="admin-input" />
              <button className="admin-button sm:col-span-2">Add seating zone</button>
            </form>
            <div className="mt-4 space-y-3">
              {zones.map((zone) => {
                const draft = zoneDrafts[zone.id];
                return (
                  <form key={zone.id} onSubmit={(event) => { event.preventDefault(); saveZone(zone.id); }} className="grid gap-2 border-t border-stone-800 pt-3 sm:grid-cols-2">
                    <input required maxLength={100} value={draft?.name ?? zone.name} onChange={(event) => setZoneDrafts((all) => ({ ...all, [zone.id]: { ...all[zone.id], name: event.target.value, description: all[zone.id]?.description ?? zone.description, capacity: all[zone.id]?.capacity ?? String(zone.capacity), dioramaKey: all[zone.id]?.dioramaKey ?? zone.dioramaKey } }))} className="admin-input" aria-label={`${zone.name} name`} />
                    <input required type="number" min={1} max={500} value={draft?.capacity ?? zone.capacity} onChange={(event) => setZoneDrafts((all) => ({ ...all, [zone.id]: { ...all[zone.id], name: all[zone.id]?.name ?? zone.name, description: all[zone.id]?.description ?? zone.description, capacity: event.target.value, dioramaKey: all[zone.id]?.dioramaKey ?? zone.dioramaKey } }))} className="admin-input" aria-label={`${zone.name} capacity`} />
                    <input required maxLength={80} value={draft?.dioramaKey ?? zone.dioramaKey} onChange={(event) => setZoneDrafts((all) => ({ ...all, [zone.id]: { ...all[zone.id], name: all[zone.id]?.name ?? zone.name, description: all[zone.id]?.description ?? zone.description, capacity: all[zone.id]?.capacity ?? String(zone.capacity), dioramaKey: event.target.value } }))} className="admin-input" aria-label={`${zone.name} 3D scene key`} />
                    <input required maxLength={500} value={draft?.description ?? zone.description} onChange={(event) => setZoneDrafts((all) => ({ ...all, [zone.id]: { ...all[zone.id], name: all[zone.id]?.name ?? zone.name, description: event.target.value, capacity: all[zone.id]?.capacity ?? String(zone.capacity), dioramaKey: all[zone.id]?.dioramaKey ?? zone.dioramaKey } }))} className="admin-input" aria-label={`${zone.name} description`} />
                    <div className="flex items-center justify-between gap-3 sm:col-span-2">
                      <span className="text-xs text-stone-500">{zone.isActive ? "Published" : "Archived"}</span>
                      <div className="flex gap-2">
                        <button type="submit" className="admin-small-button">Save zone</button>
                        <button type="button" onClick={() => onChanged(() => apiRequest(`/api/reservations/zones/${encodeURIComponent(zone.id)}`, { method: "PATCH", body: JSON.stringify({ isActive: !zone.isActive }) }))} className="admin-small-button">{zone.isActive ? "Archive" : "Publish"}</button>
                      </div>
                    </div>
                  </form>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {reservations.length === 0 ? (
        <EmptyState message="No reservation requests have been received." />
      ) : (
        <div className="space-y-3">
          {reservations.map((reservation) => {
            const next = reservation.status === "PENDING"
              ? ["CONFIRMED", "CANCELLED"]
              : reservation.status === "CONFIRMED"
                ? ["SEATED", "CANCELLED"]
                : reservation.status === "SEATED"
                  ? ["COMPLETED"]
                  : [];
            return (
              <article key={reservation.id} className="rounded-2xl border border-stone-800 bg-stone-900/40 p-5">
                <div className="flex flex-wrap justify-between gap-4">
                  <div>
                    <h3 className="font-mono text-sm text-amber-300">{reservation.bookingCode}</h3>
                    <p className="mt-1 text-sm text-stone-100">{reservation.customerName} · {reservation.partySize} guests</p>
                    <p className="mt-1 text-xs text-stone-400">{reservation.customerPhone} · {reservation.zone.name}</p>
                    <p className="mt-1 text-xs text-stone-500">{new Date(reservation.slotStart).toLocaleString()}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-stone-400">{reservation.status}</span>
                    <div className="mt-3 flex flex-wrap justify-end gap-2">
                      {next.map((status) => (
                        <button
                          key={status}
                          type="button"
                          onClick={() => onStatus(reservation, status)}
                          className="rounded-full border border-stone-700 px-3 py-1.5 text-[11px] text-stone-200 hover:border-amber-700"
                        >
                          {status.replaceAll("_", " ").toLowerCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function MenuPanel({
  categories,
  canManageMenu,
  canEditPrices,
  canUpdateAvailability,
  onChanged,
}: {
  categories: MenuCategory[];
  canManageMenu: boolean;
  canEditPrices: boolean;
  canUpdateAvailability: boolean;
  onChanged: (action: () => Promise<unknown>) => void;
}) {
  const currency = useBusinessCurrency();
  const products = categories.flatMap((category) => category.items);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newProductCategory, setNewProductCategory] = useState("");
  const [newProductName, setNewProductName] = useState("");
  const [newProductDescription, setNewProductDescription] = useState("");
  const [newProductPrice, setNewProductPrice] = useState("");
  const [newProductImage, setNewProductImage] = useState("");
  const [newProductModel, setNewProductModel] = useState("");
  const [newProductType, setNewProductType] = useState<MenuProduct["type"] | "">("");
  const [newProductIsVeg, setNewProductIsVeg] = useState(false);
  const [addons, setAddons] = useState<MenuAddon[]>([]);
  const [newAddonName, setNewAddonName] = useState("");
  const [newAddonPrice, setNewAddonPrice] = useState("");
  const [menuError, setMenuError] = useState<string | null>(null);
  const [addonSelection, setAddonSelection] = useState<Record<string, string>>({});
  const [variantDrafts, setVariantDrafts] = useState<Record<string, { label: string; priceDelta: string }>>({});
  const [editingProduct, setEditingProduct] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    categoryId: string;
    name: string;
    slug: string;
    description: string;
    type: MenuProduct["type"];
    basePrice: string;
    isVeg: boolean;
    imageUrl: string;
    modelGlbUrl: string;
    inStock: boolean;
    isActive: boolean;
  } | null>(null);

  useEffect(() => {
    if (!canManageMenu) return;
    apiRequest<MenuAddon[]>("/api/menu/addons/manage")
      .then((result) => {
        setAddons(result);
        setMenuError(null);
      })
      .catch((cause: unknown) => {
        setMenuError(cause instanceof Error ? cause.message : "Could not load add-ons.");
      });
  }, [canManageMenu, categories]);

  const createCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newCategoryName.trim();
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    onChanged(async () => {
      await apiRequest("/api/menu/categories", {
        method: "POST",
        body: JSON.stringify({ name, slug }),
      });
      setNewCategoryName("");
    });
  };

  const createProduct = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const category = categories.find((entry) => entry.id === newProductCategory);
    if (!category) return;
    const name = newProductName.trim();
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    onChanged(async () => {
      await apiRequest("/api/menu/items", {
        method: "POST",
        body: JSON.stringify({
          categoryId: category.id,
          name,
          slug,
          description: newProductDescription.trim(),
          type: newProductType,
          basePricePaise: Math.round(Number(newProductPrice) * 100),
          isVeg: newProductIsVeg,
          imageUrl: newProductImage.trim(),
          ...(newProductModel.trim() ? { modelGlbUrl: newProductModel.trim() } : {}),
        }),
      });
      setNewProductName("");
      setNewProductDescription("");
      setNewProductPrice("");
      setNewProductImage("");
      setNewProductModel("");
      setNewProductType("");
      setNewProductIsVeg(false);
    });
  };

  const updateAvailability = (product: MenuProduct) =>
    onChanged(() =>
      apiRequest(`/api/menu/items/${encodeURIComponent(product.id)}/availability`, {
        method: "PATCH",
        body: JSON.stringify({ inStock: !product.inStock }),
      }),
    );

  const saveProduct = (product: MenuProduct) =>
    onChanged(async () => {
      if (!editDraft) return;
      const price = Math.round(Number(editDraft.basePrice) * 100);
      if (!Number.isSafeInteger(price) || price < 0) throw new Error("Enter a valid product price.");
      await apiRequest(`/api/menu/items/${encodeURIComponent(product.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          categoryId: editDraft.categoryId,
          name: editDraft.name.trim(),
          slug: editDraft.slug.trim(),
          description: editDraft.description.trim(),
          type: editDraft.type,
          basePricePaise: price,
          isVeg: editDraft.isVeg,
          imageUrl: editDraft.imageUrl.trim(),
          modelGlbUrl: editDraft.modelGlbUrl.trim(),
          inStock: editDraft.inStock,
          isActive: editDraft.isActive,
        }),
      });
      setEditingProduct(null);
      setEditDraft(null);
    });

  const createAddon = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onChanged(async () => {
      await apiRequest("/api/menu/addons", {
        method: "POST",
        body: JSON.stringify({
          name: newAddonName.trim(),
          pricePaise: Math.round(Number(newAddonPrice) * 100),
        }),
      });
      setNewAddonName("");
      setNewAddonPrice("");
    });
  };

  const createVariant = (event: FormEvent<HTMLFormElement>, product: MenuProduct) => {
    event.preventDefault();
    const draft = variantDrafts[product.id];
    if (!draft) return;
    onChanged(async () => {
      await apiRequest(`/api/menu/items/${encodeURIComponent(product.id)}/variants`, {
        method: "POST",
        body: JSON.stringify({
          label: draft.label.trim(),
          priceDelta: Math.round(Number(draft.priceDelta) * 100),
        }),
      });
      setVariantDrafts((all) => ({ ...all, [product.id]: { label: "", priceDelta: "" } }));
    });
  };

  return (
    <section>
      <div className="mb-5">
        <p className="text-xs uppercase tracking-widest text-amber-400">Catalog control</p>
        <h2 className="mt-1 font-serif text-2xl font-semibold">Menu & products</h2>
      </div>
      {menuError && <p role="alert" className="mb-4 text-xs text-red-300">{menuError}</p>}
      {canManageMenu && (
        <div className="mb-6 grid gap-4 lg:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-stone-800 bg-stone-900/40 p-5">
            <form onSubmit={createCategory} className="space-y-3">
              <h3 className="text-sm font-semibold">Create category</h3>
              <input required maxLength={80} value={newCategoryName} onChange={(event) => setNewCategoryName(event.target.value)} placeholder="Category name" className="admin-input" />
              <button className="admin-button">Add category</button>
            </form>
            <div className="space-y-2 border-t border-stone-800 pt-3">
              {categories.map((category) => (
                <form
                  key={category.id}
                  onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    onChanged(() =>
                      apiRequest(`/api/menu/categories/${encodeURIComponent(category.id)}`, {
                        method: "PATCH",
                        body: JSON.stringify({
                          name: String(form.get("name")).trim(),
                          slug: String(form.get("slug")).trim(),
                          sortOrder: Number(form.get("sortOrder")),
                          isActive: category.isActive,
                        }),
                      }),
                    );
                  }}
                  className="grid gap-2 sm:grid-cols-2"
                >
                  <input required name="name" maxLength={80} defaultValue={category.name} className="admin-input" aria-label={`${category.name} category name`} />
                  <input required name="slug" maxLength={100} defaultValue={category.slug} className="admin-input" aria-label={`${category.name} category slug`} />
                  <input name="sortOrder" type="number" min={0} defaultValue={category.sortOrder} className="admin-input" aria-label={`${category.name} category display order`} />
                  <div className="flex gap-2">
                    <button className="admin-small-button">Save</button>
                    <button
                      type="button"
                      onClick={() =>
                        onChanged(() =>
                          apiRequest(`/api/menu/categories/${encodeURIComponent(category.id)}`, {
                            method: "PATCH",
                            body: JSON.stringify({
                              name: category.name,
                              slug: category.slug,
                              sortOrder: category.sortOrder,
                              isActive: !category.isActive,
                            }),
                          }),
                        )
                      }
                      className="admin-small-button"
                    >
                      {category.isActive ? "Archive" : "Publish"}
                    </button>
                  </div>
                </form>
              ))}
            </div>
          </div>
          <form onSubmit={createProduct} className="space-y-3 rounded-2xl border border-stone-800 bg-stone-900/40 p-5">
            <h3 className="text-sm font-semibold">Create product</h3>
            <select required value={newProductCategory} onChange={(event) => setNewProductCategory(event.target.value)} className="admin-input">
              <option value="">Select category</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
            <input required maxLength={100} value={newProductName} onChange={(event) => setNewProductName(event.target.value)} placeholder="Product name" className="admin-input" />
            <textarea required maxLength={2000} value={newProductDescription} onChange={(event) => setNewProductDescription(event.target.value)} placeholder="Description and ingredient information" className="admin-input min-h-20" />
            <select required value={newProductType} onChange={(event) => setNewProductType(event.target.value as MenuProduct["type"] | "")} className="admin-input">
              <option value="">Select product type</option>
              <option value="CAFE_DRINK">Cafe drink</option>
              <option value="CAFE_FOOD">Cafe food</option>
              <option value="RETAIL_BEAN">Retail beans</option>
              <option value="MERCH">Merchandise</option>
            </select>
            <label className="flex items-center gap-2 text-xs text-stone-300">
              <input type="checkbox" checked={newProductIsVeg} onChange={(event) => setNewProductIsVeg(event.target.checked)} className="accent-amber-500" />
              Vegetarian (confirm ingredients before publishing)
            </label>
            <input required type="number" min="0" step="0.01" value={newProductPrice} onChange={(event) => setNewProductPrice(event.target.value)} placeholder="Price (currency units)" className="admin-input" />
            <input required type="url" maxLength={2048} value={newProductImage} onChange={(event) => setNewProductImage(event.target.value)} placeholder="Product photo URL (use Media tab to upload)" className="admin-input" />
            <input type="url" maxLength={2048} value={newProductModel} onChange={(event) => setNewProductModel(event.target.value)} placeholder="GLB model URL (optional)" className="admin-input" />
            <button className="admin-button" disabled={!categories.length}>Create product</button>
          </form>
        </div>
      )}

      {canManageMenu && (
        <div className="mb-6 rounded-2xl border border-stone-800 bg-stone-900/40 p-5">
          <h3 className="text-sm font-semibold">Product add-ons</h3>
          <p className="mt-1 text-xs text-stone-500">
            Add-ons and prices are checked again by the server at checkout.
          </p>
          <form onSubmit={createAddon} className="mt-4 grid gap-2 sm:grid-cols-3">
            <input required maxLength={100} value={newAddonName} onChange={(event) => setNewAddonName(event.target.value)} placeholder="Add-on name" className="admin-input" />
            <input required type="number" min="0" step="0.01" value={newAddonPrice} onChange={(event) => setNewAddonPrice(event.target.value)} placeholder="Price (currency units)" className="admin-input" />
            <button className="admin-button">Create add-on</button>
          </form>
          <div className="mt-4 grid gap-2 md:grid-cols-2">
            {addons.map((addon) => (
              <form
                key={addon.id}
                onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  const pricePaise = Math.round(Number(form.get("price")) * 100);
                  if (!Number.isSafeInteger(pricePaise) || pricePaise < 0) {
                    setMenuError("Enter a valid add-on price.");
                    return;
                  }
                  onChanged(() =>
                    apiRequest(`/api/menu/addons/${encodeURIComponent(addon.id)}`, {
                      method: "PATCH",
                      body: JSON.stringify({
                        name: String(form.get("name")).trim(),
                        pricePaise,
                        inStock: form.get("inStock") === "on",
                        ...(addon.meshKey ? { meshKey: addon.meshKey } : {}),
                      }),
                    }),
                  );
                }}
                className="grid gap-2 rounded-xl border border-stone-800 p-3 sm:grid-cols-2"
              >
                <input required name="name" maxLength={100} defaultValue={addon.name} className="admin-input" aria-label={`${addon.name} add-on name`} />
                <input required name="price" type="number" min="0" step="0.01" defaultValue={(addon.pricePaise / 100).toFixed(2)} className="admin-input" aria-label={`${addon.name} add-on price`} />
                <label className="flex items-center gap-2 text-xs text-stone-400">
                  <input name="inStock" type="checkbox" defaultChecked={addon.inStock} className="accent-amber-500" />
                  Available to customers
                </label>
                <button className="admin-small-button">Save add-on</button>
              </form>
            ))}
          </div>
        </div>
      )}

      {products.length === 0 ? (
        <EmptyState message="No products have been configured yet." />
      ) : (
        <div className="space-y-3">
          {products.map((product) => (
            <article key={product.id} className="rounded-2xl border border-stone-800 bg-stone-900/40 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold">{product.name}</h3>
                  <p className="mt-1 text-xs text-stone-500">{product.slug} · {formatCurrency(product.basePricePaise, currency)}</p>
                  <p className="mt-1 text-[11px] text-stone-500">{product.modelGlbUrl ? "3D model assigned" : "No 3D model assigned"} · {product.isActive ? "Published" : "Unpublished"}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {canEditPrices && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextEditing = editingProduct === product.id ? null : product.id;
                        setEditingProduct(nextEditing);
                        setEditDraft(nextEditing ? {
                          categoryId: product.categoryId,
                          name: product.name,
                          slug: product.slug,
                          description: product.description,
                          type: product.type,
                          basePrice: (product.basePricePaise / 100).toFixed(2),
                          isVeg: product.isVeg,
                          imageUrl: product.imageUrl,
                          modelGlbUrl: product.modelGlbUrl ?? "",
                          inStock: product.inStock,
                          isActive: product.isActive,
                        } : null);
                      }}
                      className="admin-small-button"
                    >
                      Edit product
                    </button>
                  )}
                  {canUpdateAvailability && (
                    <button type="button" onClick={() => void updateAvailability(product)} className="admin-small-button">
                      {product.inStock ? "Mark unavailable" : "Mark available"}
                    </button>
                  )}
                </div>
              </div>
              {editingProduct === product.id && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveProduct(product);
                  }}
                  className="mt-4 grid gap-3 border-t border-stone-800 pt-4 sm:grid-cols-2"
                >
                  <select value={editDraft?.categoryId ?? ""} onChange={(event) => setEditDraft((draft) => draft ? { ...draft, categoryId: event.target.value } : draft)} className="admin-input">
                    {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                  </select>
                  <input required maxLength={100} value={editDraft?.name ?? ""} onChange={(event) => setEditDraft((draft) => draft ? { ...draft, name: event.target.value } : draft)} placeholder="Product name" className="admin-input" />
                  <input required maxLength={120} value={editDraft?.slug ?? ""} onChange={(event) => setEditDraft((draft) => draft ? { ...draft, slug: event.target.value } : draft)} placeholder="URL slug" className="admin-input" />
                  <input required type="number" min="0" step="0.01" value={editDraft?.basePrice ?? ""} onChange={(event) => setEditDraft((draft) => draft ? { ...draft, basePrice: event.target.value } : draft)} placeholder="Price" className="admin-input" />
                  <select value={editDraft?.type ?? "CAFE_DRINK"} onChange={(event) => setEditDraft((draft) => draft ? { ...draft, type: event.target.value as MenuProduct["type"] } : draft)} className="admin-input">
                    <option value="CAFE_DRINK">Cafe drink</option><option value="CAFE_FOOD">Cafe food</option><option value="RETAIL_BEAN">Retail beans</option><option value="MERCH">Merchandise</option>
                  </select>
                  <input required type="url" maxLength={2048} value={editDraft?.imageUrl ?? ""} onChange={(event) => setEditDraft((draft) => draft ? { ...draft, imageUrl: event.target.value } : draft)} placeholder="Photo URL" className="admin-input" />
                  <input type="url" maxLength={2048} value={editDraft?.modelGlbUrl ?? ""} onChange={(event) => setEditDraft((draft) => draft ? { ...draft, modelGlbUrl: event.target.value } : draft)} placeholder="GLB model URL (clear to remove)" className="admin-input" />
                  <textarea required maxLength={2000} value={editDraft?.description ?? ""} onChange={(event) => setEditDraft((draft) => draft ? { ...draft, description: event.target.value } : draft)} placeholder="Product description" className="admin-input min-h-20 sm:col-span-2" />
                  <label className="flex items-center gap-2 text-xs text-stone-300">
                    <input type="checkbox" checked={editDraft?.isVeg ?? false} onChange={(event) => setEditDraft((draft) => draft ? { ...draft, isVeg: event.target.checked } : draft)} className="accent-amber-500" />
                    Vegetarian (confirm ingredients)
                  </label>
                  <label className="flex items-center gap-2 text-xs text-stone-300">
                    <input type="checkbox" checked={editDraft?.isActive ?? false} onChange={(event) => setEditDraft((draft) => draft ? { ...draft, isActive: event.target.checked } : draft)} className="accent-amber-500" />
                    Published in customer menu
                  </label>
                  <button className="admin-button">Save product</button>
                  <button type="button" onClick={() => { setEditingProduct(null); setEditDraft(null); }} className="admin-small-button">Cancel</button>
                </form>
              )}
              {canManageMenu && (
                <div className="mt-4 space-y-3 border-t border-stone-800 pt-4">
                  <div>
                    <p className="text-xs font-semibold text-stone-300">Variants</p>
                    {product.variants.map((variant) => (
                      <form
                        key={variant.id}
                        onSubmit={(event) => {
                          event.preventDefault();
                          const form = new FormData(event.currentTarget);
                          const priceDelta = Math.round(Number(form.get("priceDelta")) * 100);
                          if (!Number.isSafeInteger(priceDelta) || priceDelta < 0) {
                            setMenuError("Enter a valid variant price.");
                            return;
                          }
                          onChanged(() =>
                            apiRequest(`/api/menu/variants/${encodeURIComponent(variant.id)}`, {
                              method: "PATCH",
                              body: JSON.stringify({
                                label: String(form.get("label")).trim(),
                                priceDelta,
                                isActive: form.get("isActive") === "on",
                              }),
                            }),
                          );
                        }}
                        className="mt-2 grid gap-2 sm:grid-cols-3"
                      >
                        <input required name="label" maxLength={100} defaultValue={variant.label} className="admin-input" aria-label={`${product.name} variant label`} />
                        <input required name="priceDelta" type="number" min="0" step="0.01" defaultValue={(variant.priceDelta / 100).toFixed(2)} className="admin-input" aria-label={`${product.name} variant additional price`} />
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-2 text-[11px] text-stone-400">
                            <input name="isActive" type="checkbox" defaultChecked={variant.isActive} className="accent-amber-500" />
                            Active
                          </label>
                          <button className="admin-small-button">Save</button>
                        </div>
                      </form>
                    ))}
                    <form onSubmit={(event) => createVariant(event, product)} className="mt-2 grid gap-2 sm:grid-cols-3">
                      <input required maxLength={100} value={variantDrafts[product.id]?.label ?? ""} onChange={(event) => setVariantDrafts((all) => ({ ...all, [product.id]: { label: event.target.value, priceDelta: all[product.id]?.priceDelta ?? "" } }))} placeholder="Variant label" className="admin-input" />
                      <input required type="number" min="0" step="0.01" value={variantDrafts[product.id]?.priceDelta ?? ""} onChange={(event) => setVariantDrafts((all) => ({ ...all, [product.id]: { label: all[product.id]?.label ?? "", priceDelta: event.target.value } }))} placeholder="Extra price (currency units)" className="admin-input" />
                      <button className="admin-small-button">Add variant</button>
                    </form>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-stone-300">Allowed add-ons</p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {product.allowedAddons.map(({ addon }) => (
                        <span key={addon.id} className="inline-flex items-center gap-2 rounded-full border border-stone-800 px-3 py-1 text-[11px] text-stone-400">
                          {addon.name}
                          <button
                            type="button"
                            aria-label={`Remove ${addon.name} from ${product.name}`}
                            onClick={() =>
                              onChanged(() =>
                                apiRequest(`/api/menu/items/${encodeURIComponent(product.id)}/addons/${encodeURIComponent(addon.id)}`, {
                                  method: "DELETE",
                                }),
                              )
                            }
                            className="text-stone-500 hover:text-red-300"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    {addons.some((addon) => !product.allowedAddons.some((link) => link.addon.id === addon.id)) && (
                      <div className="mt-2 flex gap-2">
                        <select
                          value={addonSelection[product.id] ?? ""}
                          onChange={(event) => setAddonSelection((all) => ({ ...all, [product.id]: event.target.value }))}
                          className="admin-input"
                          aria-label={`Select an add-on for ${product.name}`}
                        >
                          <option value="">Select add-on</option>
                          {addons
                            .filter((addon) => !product.allowedAddons.some((link) => link.addon.id === addon.id))
                            .map((addon) => <option key={addon.id} value={addon.id}>{addon.name}</option>)}
                        </select>
                        <button
                          type="button"
                          disabled={!addonSelection[product.id]}
                          onClick={() => {
                            const addonId = addonSelection[product.id];
                            if (!addonId) return;
                            onChanged(() =>
                              apiRequest(`/api/menu/items/${encodeURIComponent(product.id)}/addons/${encodeURIComponent(addonId)}`, {
                                method: "POST",
                              }),
                            );
                          }}
                          className="admin-small-button"
                        >
                          Attach
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function AnalyticsPanel({
  summary,
}: {
  summary: { periodDays: number; orderCount: number; capturedSalesPaise: number; orderCountsByStatus: Array<{ status: string; count: number }> } | null;
}) {
  const currency = useBusinessCurrency();
  if (!summary) return <EmptyState message="Analytics are unavailable." />;
  return (
    <section>
      <p className="text-xs uppercase tracking-widest text-amber-400">Business overview</p>
      <h2 className="mt-1 font-serif text-2xl font-semibold">Last {summary.periodDays} days</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Metric label="Orders created" value={summary.orderCount.toLocaleString()} />
        <Metric label="Captured sales" value={formatCurrency(summary.capturedSalesPaise, currency)} />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {summary.orderCountsByStatus.map((entry) => (
          <Metric key={entry.status} label={entry.status.replaceAll("_", " ")} value={entry.count.toLocaleString()} />
        ))}
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-stone-800 bg-stone-900/40 p-5">
      <p className="text-xs uppercase tracking-wider text-stone-500">{label}</p>
      <p className="mt-2 font-serif text-2xl text-stone-100">{value}</p>
    </div>
  );
}

function SettingsPanel({
  settings,
  onChanged,
}: {
  settings: Array<{ key: string; value: unknown }>;
  onChanged: (action: () => Promise<unknown>) => void;
}) {
  const [form, setForm] = useState<BusinessSettings>({});
  const [openingHoursText, setOpeningHoursText] = useState("{}");
  const [deliveryPostalCodesText, setDeliveryPostalCodesText] = useState("");
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    const values = Object.fromEntries(settings.map(({ key, value }) => [key, value]));
    const nextForm: BusinessSettings = {
      currency: values["business.currency"] as string | undefined,
      taxBasisPoints: values["checkout.taxBasisPoints"] as number | undefined,
      deliveryFeePaise: values["checkout.deliveryFeePaise"] as number | undefined,
      deliveryEnabled: values["checkout.deliveryEnabled"] as boolean | undefined,
      deliveryPostalCodes: values["checkout.deliveryPostalCodes"] as string[] | undefined,
      reservationDurationMinutes: values["reservations.durationMinutes"] as number | undefined,
      timeZone: values["business.timeZone"] as string | undefined,
      address: values["business.address"] as string | undefined,
      phone: values["business.phone"] as string | undefined,
      email: values["business.email"] as string | undefined,
      openingHours: values["business.openingHours"] as BusinessSettings["openingHours"],
    };
    setForm(nextForm);
    setOpeningHoursText(JSON.stringify(nextForm.openingHours ?? {}, null, 2));
    setDeliveryPostalCodesText((nextForm.deliveryPostalCodes ?? []).join("\n"));
    setInitialized(true);
  }, [settings]);

  const update = <K extends keyof BusinessSettings>(key: K, value: BusinessSettings[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onChanged(async () => {
      let openingHours: BusinessSettings["openingHours"];
      try {
        openingHours = JSON.parse(openingHoursText) as BusinessSettings["openingHours"];
      } catch {
        throw new Error("Opening hours must be valid JSON.");
      }
      if (!openingHours || typeof openingHours !== "object" || Array.isArray(openingHours)) {
        throw new Error("Opening hours must be a JSON object.");
      }
      const deliveryPostalCodes = deliveryPostalCodesText
        .split(/[\n,]/)
        .map((code) => code.trim().toUpperCase())
        .filter(Boolean);
      if (form.deliveryEnabled && deliveryPostalCodes.length === 0) {
        throw new Error("Configure at least one delivery postal code before enabling delivery.");
      }
      const payload = {
        ...form,
        openingHours,
        deliveryPostalCodes,
      };
      await apiRequest("/api/business-settings", {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
    });
  };

  if (!initialized) return null;
  return (
    <section>
      <p className="text-xs uppercase tracking-widest text-amber-400">Owner configuration</p>
      <h2 className="mt-1 font-serif text-2xl font-semibold">Business settings</h2>
      <p className="mt-2 max-w-2xl text-xs leading-5 text-stone-500">
        These values control checkout and public cafe information. Save only
        owner-confirmed details; unset values keep dependent features disabled.
      </p>
      <form onSubmit={save} className="mt-5 grid gap-3 rounded-2xl border border-stone-800 bg-stone-900/40 p-5 sm:grid-cols-2">
        <InputField label="Currency (ISO 4217)" value={form.currency ?? ""} onChange={(value) => update("currency", value.toUpperCase())} placeholder="e.g. INR" maxLength={3} />
        <NumberField label="Tax (basis points)" value={form.taxBasisPoints} onChange={(value) => update("taxBasisPoints", value)} />
        <NumberField label="Delivery fee (paise)" value={form.deliveryFeePaise} onChange={(value) => update("deliveryFeePaise", value)} />
        <NumberField label="Reservation duration (minutes)" value={form.reservationDurationMinutes} onChange={(value) => update("reservationDurationMinutes", value)} />
        <InputField label="Cafe time zone (IANA)" value={form.timeZone ?? ""} onChange={(value) => update("timeZone", value)} placeholder="e.g. Asia/Kolkata" />
        <InputField label="Address" value={form.address ?? ""} onChange={(value) => update("address", value)} />
        <InputField label="Phone" value={form.phone ?? ""} onChange={(value) => update("phone", value)} />
        <InputField label="Email" value={form.email ?? ""} onChange={(value) => update("email", value)} />
        <label className="flex items-center gap-2 text-xs text-stone-300 sm:col-span-2">
          <input type="checkbox" checked={form.deliveryEnabled ?? false} onChange={(event) => update("deliveryEnabled", event.target.checked)} className="accent-amber-500" />
          Enable local delivery (requires owner-confirmed postal codes and fee)
        </label>
        <label className="text-xs text-stone-300 sm:col-span-2">
          Delivery postal codes (comma or newline separated)
          <textarea value={deliveryPostalCodesText} onChange={(event) => setDeliveryPostalCodesText(event.target.value)} rows={3} className="admin-input mt-1.5" />
        </label>
        <label className="text-xs text-stone-300 sm:col-span-2">
          Opening hours JSON (weekday keys, local 24-hour times)
          <textarea value={openingHoursText} onChange={(event) => setOpeningHoursText(event.target.value)} rows={7} className="admin-input mt-1.5 font-mono text-xs" />
        </label>
        <button className="admin-button sm:col-span-2">Save settings</button>
      </form>
    </section>
  );
}

function CouponsPanel({
  coupons,
  onChanged,
}: {
  coupons: Coupon[];
  onChanged: (action: () => Promise<unknown>) => void;
}) {
  const currency = useBusinessCurrency();
  const [code, setCode] = useState("");
  const [percent, setPercent] = useState("");
  const [minimum, setMinimum] = useState("0");
  const [usageLimit, setUsageLimit] = useState("");

  const create = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onChanged(async () => {
      await apiRequest("/api/coupons", {
        method: "POST",
        body: JSON.stringify({
          code,
          discountPercent: Number(percent),
          minimumSubtotal: Math.round(Number(minimum) * 100),
          ...(usageLimit ? { usageLimit: Number(usageLimit) } : {}),
          isActive: true,
        }),
      });
      setCode("");
      setPercent("");
      setUsageLimit("");
    });
  };

  return (
    <section>
      <p className="text-xs uppercase tracking-widest text-amber-400">Promotions</p>
      <h2 className="mt-1 font-serif text-2xl font-semibold">Coupons</h2>
      <form onSubmit={create} className="mt-5 grid gap-3 rounded-2xl border border-stone-800 bg-stone-900/40 p-5 sm:grid-cols-2">
        <InputField label="Code" value={code} onChange={setCode} required maxLength={40} />
        <NumberField label="Discount percent" value={Number(percent)} onChange={(value) => setPercent(value ? String(value) : "")} min={1} max={100} required />
        <NumberField label="Minimum subtotal (currency units)" value={Number(minimum)} onChange={(value) => setMinimum(String(value))} min={0} required />
        <NumberField label="Use limit (optional)" value={usageLimit ? Number(usageLimit) : undefined} onChange={(value) => setUsageLimit(value ? String(value) : "")} min={1} />
        <button className="admin-button sm:col-span-2">Create coupon</button>
      </form>
      <div className="mt-5 space-y-2">
        {coupons.map((coupon) => (
          <div key={coupon.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-800 bg-stone-900/40 p-4">
            <div>
              <p className="font-mono text-sm font-semibold text-amber-300">{coupon.code}</p>
              <p className="mt-1 text-xs text-stone-500">
                {coupon.discountPercent ? `${coupon.discountPercent}% off` : formatCurrency(coupon.discountPaise ?? 0, currency)} · {coupon.usageCount}{coupon.usageLimit ? ` / ${coupon.usageLimit}` : ""} uses
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onChanged(() =>
                  apiRequest(`/api/coupons/${encodeURIComponent(coupon.id)}`, {
                    method: "PATCH",
                    body: JSON.stringify({
                      code: coupon.code,
                      ...(coupon.discountPercent !== null
                        ? { discountPercent: coupon.discountPercent }
                        : {}),
                      ...(coupon.discountPaise !== null
                        ? { discountPaise: coupon.discountPaise }
                        : {}),
                      minimumSubtotal: coupon.minimumSubtotal,
                      ...(coupon.maximumDiscount !== null
                        ? { maximumDiscount: coupon.maximumDiscount }
                        : {}),
                      ...(coupon.startsAt ? { startsAt: coupon.startsAt } : {}),
                      ...(coupon.expiresAt ? { expiresAt: coupon.expiresAt } : {}),
                      ...(coupon.usageLimit !== null
                        ? { usageLimit: coupon.usageLimit }
                        : {}),
                      isActive: !coupon.isActive,
                    }),
                  }),
                )
              }
              className="admin-small-button"
            >
              {coupon.isActive ? "Deactivate" : "Activate"}
            </button>
          </div>
        ))}
        {coupons.length === 0 && <EmptyState message="No coupons configured." />}
      </div>
    </section>
  );
}

function StaffPanel({
  staff,
  currentStaffId,
  onChanged,
}: {
  staff: StaffRecord[];
  currentStaffId: string;
  onChanged: (action: () => Promise<unknown>) => void;
}) {
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffIdentity["role"]>("FRONT_OF_HOUSE");
  const [roleDrafts, setRoleDrafts] = useState<Record<string, StaffIdentity["role"]>>({});
  const [permission, setPermission] = useState(PERMISSIONS[0]);
  const [overrideAllowed, setOverrideAllowed] = useState(true);

  const create = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onChanged(async () => {
      await apiRequest("/api/staff", {
        method: "POST",
        body: JSON.stringify({ displayName, email, password, role }),
      });
      setDisplayName("");
      setEmail("");
      setPassword("");
    });
  };

  return (
    <section>
      <p className="text-xs uppercase tracking-widest text-amber-400">Access control</p>
      <h2 className="mt-1 font-serif text-2xl font-semibold">Staff roles & permissions</h2>
      <p className="mt-2 text-xs text-stone-500">Passwords require at least 14 characters. Permission overrides are enforced by the API.</p>
      <form onSubmit={create} className="mt-5 grid gap-3 rounded-2xl border border-stone-800 bg-stone-900/40 p-5 sm:grid-cols-2">
        <InputField label="Display name" value={displayName} onChange={setDisplayName} required maxLength={100} />
        <InputField label="Email" type="email" value={email} onChange={setEmail} required />
        <InputField label="Temporary password" type="password" value={password} onChange={setPassword} required minLength={14} />
        <label className="text-xs text-stone-300">
          Role
          <select value={role} onChange={(event) => setRole(event.target.value as StaffIdentity["role"])} className="admin-input mt-1.5">
            {(["OWNER", "MANAGER", "BARISTA", "FRONT_OF_HOUSE"] as const).map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
          </select>
        </label>
        <button className="admin-button sm:col-span-2">Create staff account</button>
      </form>

      <div className="mt-5 space-y-3">
        {staff.map((member) => (
          <article key={member.id} className="rounded-2xl border border-stone-800 bg-stone-900/40 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">{member.displayName}</p>
                <p className="mt-1 text-xs text-stone-400">{member.email} · {member.role.replaceAll("_", " ")}</p>
                <p className="mt-1 text-[11px] text-stone-500">{member.isActive ? "Active" : "Inactive"}</p>
              </div>
              {member.id !== currentStaffId && member.isActive && (
                <button
                  type="button"
                  onClick={() => onChanged(() => apiRequest(`/api/staff/${encodeURIComponent(member.id)}/deactivate`, { method: "PATCH" }))}
                  className="admin-small-button"
                >
                  Deactivate
                </button>
              )}
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                const nextRole = roleDrafts[member.id] ?? member.role;
                onChanged(() =>
                  apiRequest(`/api/staff/${encodeURIComponent(member.id)}/role`, {
                    method: "PATCH",
                    body: JSON.stringify({ role: nextRole }),
                  }),
                );
              }}
              className="mt-3 flex flex-wrap items-center gap-2"
            >
              <select
                value={roleDrafts[member.id] ?? member.role}
                onChange={(event) => setRoleDrafts((drafts) => ({
                  ...drafts,
                  [member.id]: event.target.value as StaffIdentity["role"],
                }))}
                className="admin-input max-w-56"
                aria-label={`Role for ${member.displayName}`}
              >
                {(["OWNER", "MANAGER", "BARISTA", "FRONT_OF_HOUSE"] as const).map((value) => (
                  <option key={value} value={value}>{value.replaceAll("_", " ")}</option>
                ))}
              </select>
              <button className="admin-small-button">Update role</button>
            </form>
            {member.overrides.map((override) => (
              <p key={override.permission} className="mt-2 text-[11px] text-stone-500">
                {override.permission}: {override.allowed ? "allowed" : "denied"}
              </p>
            ))}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                onChanged(() =>
                  apiRequest(`/api/staff/${encodeURIComponent(member.id)}/permissions`, {
                    method: "PATCH",
                    body: JSON.stringify({ permission, allowed: overrideAllowed }),
                  }),
                );
              }}
              className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-800 pt-3"
            >
              <select value={permission} onChange={(event) => setPermission(event.target.value)} className="admin-input min-w-56 flex-1">
                {PERMISSIONS.map((value) => <option key={value}>{value}</option>)}
              </select>
              <select value={String(overrideAllowed)} onChange={(event) => setOverrideAllowed(event.target.value === "true")} className="admin-input w-32">
                <option value="true">Allow</option>
                <option value="false">Deny</option>
              </select>
              <button className="admin-small-button">Set override</button>
            </form>
          </article>
        ))}
      </div>
    </section>
  );
}

function MediaPanel({
  assets,
  onChanged,
}: {
  assets: MediaAsset[];
  onChanged: (action: () => Promise<unknown>) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<"PRODUCT_IMAGE" | "THREE_D_MODEL">("PRODUCT_IMAGE");
  const [message, setMessage] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const upload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) return;
    setIsUploading(true);
    setMessage(null);
    try {
      const contentType = kind === "THREE_D_MODEL" ? "model/gltf-binary" : file.type;
      const request = await apiRequest<{ mediaAssetId: string; uploadUrl: string }>("/api/media/uploads", {
        method: "POST",
        body: JSON.stringify({
          fileName: file.name,
          contentType,
          sizeBytes: file.size,
          kind,
        }),
      });
      const put = await fetch(request.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: file,
      });
      if (!put.ok) throw new Error(`Storage upload failed (HTTP ${put.status}).`);
      const complete = await apiRequest<{ publicUrl: string }>(
        `/api/media/${encodeURIComponent(request.mediaAssetId)}/complete`,
        { method: "POST" },
      );
      setMessage(`Upload verified. Asset URL: ${complete.publicUrl}`);
      setFile(null);
      onChanged(async () => undefined);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Upload failed.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <section>
      <p className="text-xs uppercase tracking-widest text-amber-400">Owner-managed assets</p>
      <h2 className="mt-1 font-serif text-2xl font-semibold">Photos & 3D models</h2>
      <p className="mt-2 text-xs leading-5 text-stone-500">
        Images are limited to JPEG, PNG, or WebP (10 MB). 3D assets must be
        binary GLB (25 MB). Uploads require configured S3-compatible storage.
      </p>
      <form onSubmit={upload} className="mt-5 space-y-3 rounded-2xl border border-stone-800 bg-stone-900/40 p-5">
        <select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)} className="admin-input">
          <option value="PRODUCT_IMAGE">Product image</option>
          <option value="THREE_D_MODEL">3D model (.glb)</option>
        </select>
        <input
          required
          type="file"
          accept={kind === "THREE_D_MODEL" ? ".glb,model/gltf-binary" : "image/jpeg,image/png,image/webp"}
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          className="block w-full text-xs text-stone-300 file:mr-3 file:rounded-full file:border-0 file:bg-stone-800 file:px-4 file:py-2 file:text-xs file:text-stone-100"
        />
        <button disabled={!file || isUploading} className="admin-button">
          {isUploading ? "Uploading and verifying…" : "Upload asset"}
        </button>
        {message && <p role="status" className="break-all text-xs leading-5 text-stone-300">{message}</p>}
      </form>
      <div className="mt-5 space-y-2">
        {assets.map((asset) => (
          <div key={asset.id} className="break-all rounded-xl border border-stone-800 p-4 text-xs text-stone-300">
            <a href={asset.publicUrl} target="_blank" rel="noreferrer" className="text-amber-300 underline">{asset.publicUrl}</a>
            <p className="mt-1 text-stone-500">{asset.contentType} · {(asset.sizeBytes / 1024 / 1024).toFixed(2)} MB · {new Date(asset.createdAt).toLocaleDateString()}</p>
          </div>
        ))}
        {assets.length === 0 && <EmptyState message="No media assets have been uploaded." />}
      </div>
    </section>
  );
}

function InputField({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  required,
  maxLength,
  minLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  minLength?: number;
}) {
  return (
    <label className="block text-xs text-stone-300">
      {label}
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        maxLength={maxLength}
        minLength={minLength}
        className="admin-input mt-1.5"
      />
    </label>
  );
}

function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  required,
}: {
  label: string;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  min?: number;
  max?: number;
  required?: boolean;
}) {
  return (
    <label className="block text-xs text-stone-300">
      {label}
      <input
        type="number"
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value === "" ? undefined : Number(event.target.value))}
        min={min}
        max={max}
        required={required}
        className="admin-input mt-1.5"
      />
    </label>
  );
}

function EmptyState({ message }: { message: string }) {
  return <p className="rounded-xl border border-stone-800 bg-stone-900/30 p-6 text-sm text-stone-400">{message}</p>;
}
