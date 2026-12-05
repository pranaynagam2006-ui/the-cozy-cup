"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatMoneyMinorUnits } from "@/lib/money";

interface TrackedOrder {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  currency: string;
  createdAt: string;
  items: Array<{
    quantity: number;
    variantLabel: string | null;
    unitPricePaise: number;
    menuItem: { name: string };
  }>;
}

export default function TrackOrderPage() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = params.orderNumber;
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  const refresh = useCallback(async () => {
    const token = sessionStorage.getItem(`cozy-order:${orderNumber}`);
    if (!token) {
      setError("This browser session does not have the private tracking token for this order.");
      return;
    }
    try {
      const response = await fetch(
        `/api/orders/${encodeURIComponent(orderNumber)}/track`,
        {
          cache: "no-store",
          headers: { "x-order-tracking-token": token },
        },
      );
      if (!response.ok) {
        setError(response.status === 404 ? "Order not found or tracking access expired." : `Tracking failed (HTTP ${response.status}).`);
        return;
      }
      setOrder((await response.json()) as TrackedOrder);
      setError(null);
    } catch {
      setError("Could not reach the order tracking service.");
    }
  }, [orderNumber]);

  useEffect(() => {
    void refresh();
  }, [refresh, retry]);

  useEffect(() => {
    if (!order || ["COMPLETED", "CANCELLED", "PAYMENT_FAILED"].includes(order.status)) {
      return;
    }
    const timer = setInterval(() => void refresh(), 5000);
    return () => clearInterval(timer);
  }, [order, refresh]);

  return (
    <main className="mx-auto min-h-[calc(100svh-10rem)] max-w-3xl px-4 py-14 sm:px-6 lg:px-8">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
        Order tracking
      </p>
      <h1 className="mt-2 font-serif text-3xl font-semibold text-stone-100">
        {order?.orderNumber ?? orderNumber}
      </h1>
      {error && (
        <div role="alert" className="mt-6 rounded-xl border border-amber-900/60 bg-stone-900/50 p-5 text-sm leading-6 text-stone-300">
          {error}
          <p className="mt-2 text-xs text-stone-500">
            Tracking access is private to the browser session that created the order.
          </p>
        </div>
      )}
      {order && (
        <section className="mt-6 rounded-2xl border border-stone-800 bg-stone-900/40 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-stone-500">Order status</p>
              <p className="mt-1 text-lg font-semibold text-stone-100">
                {order.status.replaceAll("_", " ")}
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-stone-500">Payment status</p>
              <p className="mt-1 text-lg font-semibold text-amber-300">
                {order.paymentStatus.replaceAll("_", " ")}
              </p>
            </div>
          </div>
          <p className="mt-3 text-xs text-stone-500">
            Created {new Date(order.createdAt).toLocaleString()}
          </p>
          <ul className="mt-5 space-y-2 border-t border-stone-800 pt-4 text-sm text-stone-300">
            {order.items.map((item, index) => (
              <li key={`${item.menuItem.name}-${index}`} className="flex justify-between gap-4">
                <span>
                  {item.quantity} × {item.menuItem.name}
                  {item.variantLabel ? ` · ${item.variantLabel}` : ""}
                </span>
                <span className="shrink-0">
                  {formatMoneyMinorUnits(
                    item.unitPricePaise * item.quantity,
                    order.currency,
                  )}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-5 text-stone-500">
            Payment is considered confirmed only after the server verifies the
            provider event. This page refreshes status automatically.
          </p>
          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            className="mt-4 rounded-full border border-stone-700 px-4 py-2 text-xs text-stone-300 hover:border-amber-700 hover:text-amber-300"
          >
            Refresh status
          </button>
        </section>
      )}
      <Link href="/" className="mt-7 inline-block text-sm text-amber-300 hover:text-amber-200">
        Return to The Cozy Cup
      </Link>
    </main>
  );
}
