"use client";

import Script from "next/script";
import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { useCartStore } from "@/store/useCartStore";
import { ArrowRight, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { useBusinessCurrency } from "./BusinessCurrencyProvider";
import { formatMoneyMinorUnits } from "@/lib/money";

interface CheckoutResponse {
  orderNumber: string;
  trackingToken: string;
  amountPaise: number;
  currency: string;
  payment: {
    provider: "RAZORPAY";
    keyId: string;
    orderId: string;
  };
}

interface OrderStatusResponse {
  orderNumber: string;
  status: string;
  paymentStatus: string;
}

interface PublicBusinessInfo {
  deliveryEnabled: boolean;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name: string; contact: string; email?: string };
  theme: { color: string };
  handler: () => void;
  modal: { ondismiss: () => void };
}

interface RazorpayInstance {
  open: () => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

async function getApiError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      message?: string | { code?: string };
      code?: string;
    };
    if (typeof body.message === "string") return body.message;
    if (body.message?.code) return body.message.code.replaceAll("_", " ").toLowerCase();
    if (body.code) return body.code.replaceAll("_", " ").toLowerCase();
  } catch {
    // Keep the HTTP status as the explicit fallback for non-JSON API responses.
  }
  return `Request failed (HTTP ${response.status}).`;
}

export function CartDrawer() {
  const {
    items,
    isOpen,
    closeCart,
    updateQuantity,
    removeItem,
    orderType,
    setOrderType,
    getSubtotalPaise,
    clearCart,
  } = useCartStore();
  const currency = useBusinessCurrency();
  const [isScriptReady, setIsScriptReady] = useState(false);
  const [deliveryEnabled, setDeliveryEnabled] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [addressLine2, setAddressLine2] = useState("");
  const [addressCity, setAddressCity] = useState("");
  const [addressPostalCode, setAddressPostalCode] = useState("");
  const [checkout, setCheckout] = useState<CheckoutResponse | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<OrderStatusResponse | null>(null);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (pollTimer.current) clearTimeout(pollTimer.current);
    },
    [],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/public/business-info", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const info = (await response.json()) as PublicBusinessInfo;
        setDeliveryEnabled(info.deliveryEnabled === true);
      })
      .catch(() => {
        setDeliveryEnabled(false);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!deliveryEnabled && orderType === "LOCAL_DELIVERY") {
      setOrderType("PICKUP");
    }
  }, [deliveryEnabled, orderType, setOrderType]);

  if (!isOpen) return null;

  const estimatedSubtotal = getSubtotalPaise();

  const pollOrderStatus = async (result: CheckoutResponse, attempts = 20) => {
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        const response = await fetch(
          `/api/orders/${encodeURIComponent(result.orderNumber)}/track`,
          {
            headers: { "x-order-tracking-token": result.trackingToken },
          },
        );
        if (response.ok) {
          const current = (await response.json()) as OrderStatusResponse;
          setTrackedOrder(current);
          if (current.paymentStatus === "CAPTURED") {
            setNotice("Payment verified by the server. Your order is confirmed.");
            clearCart();
            return;
          }
          if (current.paymentStatus === "FAILED") {
            setNotice("The payment was not completed. You can try the payment again.");
            return;
          }
        }
      } catch {
        // Continue polling; a temporary network failure does not confirm payment.
      }
      await new Promise<void>((resolve) => {
        pollTimer.current = setTimeout(resolve, 3000);
      });
    }
    setNotice(
      "Payment confirmation is still pending. The server will update the order after provider verification.",
    );
  };

  const openPayment = (result: CheckoutResponse) => {
    if (!window.Razorpay) {
      setError("The payment checkout did not load. Please try again.");
      return;
    }
    try {
      const instance = new window.Razorpay({
        key: result.payment.keyId,
        amount: result.amountPaise,
        currency: result.currency,
        name: "The Cozy Cup",
        description: `Order ${result.orderNumber}`,
        order_id: result.payment.orderId,
        prefill: {
          name: customerName,
          contact: customerPhone,
          ...(customerEmail ? { email: customerEmail } : {}),
        },
        theme: { color: "#b45309" },
        handler: () => {
          setNotice("Payment submitted. Waiting for server-side verification…");
          void pollOrderStatus(result);
        },
        modal: {
          ondismiss: () =>
            setNotice("Payment window closed. This order remains unconfirmed."),
        },
      });
      instance.open();
    } catch {
      setError("Could not open the payment checkout. Please try again.");
    }
  };

  const handleCheckout = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!isScriptReady || !window.Razorpay) {
      setError("Payment checkout is still loading. Please wait a moment.");
      return;
    }
    setIsCheckingOut(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: orderType,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          ...(customerEmail.trim() ? { customerEmail: customerEmail.trim() } : {}),
          ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {}),
          ...(orderType === "LOCAL_DELIVERY"
            ? {
                deliveryAddress: {
                  line1: addressLine1.trim(),
                  ...(addressLine2.trim() ? { line2: addressLine2.trim() } : {}),
                  city: addressCity.trim(),
                  postalCode: addressPostalCode.trim(),
                },
              }
            : {}),
          items: items.map((item) => ({
            menuItemId: item.menuItemId,
            quantity: item.quantity,
            ...(item.variantId ? { variantId: item.variantId } : {}),
            addonIds: item.addonIds ?? [],
          })),
        }),
      });
      if (!response.ok) {
        setError(await getApiError(response));
        return;
      }
      const result = (await response.json()) as CheckoutResponse;
      setCheckout(result);
      try {
        sessionStorage.setItem(`cozy-order:${result.orderNumber}`, result.trackingToken);
      } catch {
        setNotice("Order created. Tracking will be available in this browser session if storage is enabled.");
      }
      openPayment(result);
    } catch {
      setError("Could not reach checkout. Please try again.");
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {items.length > 0 && (
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="afterInteractive"
          onLoad={() => setIsScriptReady(true)}
          onError={() => setError("Could not load the payment checkout.")}
        />
      )}
      <button
        type="button"
        onClick={closeCart}
        aria-label="Close cart"
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
      />
      <aside
        aria-label="Shopping cart"
        className="fixed inset-y-0 right-0 flex w-full max-w-lg flex-col border-l border-stone-800 bg-stone-950 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-stone-800 p-5">
          <div className="flex items-center gap-3">
            <ShoppingBag className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <h2 className="font-serif text-lg font-semibold text-stone-100">
              Your cart
            </h2>
          </div>
          <button
            type="button"
            onClick={closeCart}
            aria-label="Close cart"
            className="rounded-full p-2 text-stone-400 hover:bg-stone-900 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {checkout ? (
          <div className="flex-1 overflow-y-auto p-6">
            <h3 className="font-serif text-xl font-semibold text-stone-100">
              Order {checkout.orderNumber}
            </h3>
            <p className="mt-2 text-sm text-stone-400">
              Server-calculated total:{" "}
              <strong className="text-amber-300">
                {checkout.currency} {(checkout.amountPaise / 100).toFixed(2)}
              </strong>
            </p>
            <p className="mt-2 text-xs leading-5 text-stone-500">
              The customer payment-window result is not treated as proof of
              payment. Order status changes only after the server verifies the
              provider webhook.
            </p>
            <div className="mt-5 rounded-xl border border-stone-800 bg-stone-900/50 p-4 text-sm text-stone-300">
              Payment status:{" "}
              <strong className="text-amber-300">
                {trackedOrder?.paymentStatus ?? "PENDING"}
              </strong>
              <br />
              Order status:{" "}
              <strong className="text-stone-100">
                {trackedOrder?.status ?? "PENDING_PAYMENT"}
              </strong>
            </div>
            {notice && (
              <p role="status" className="mt-4 text-sm leading-6 text-stone-300">
                {notice}
              </p>
            )}
            <Link
              href={`/track/${encodeURIComponent(checkout.orderNumber)}`}
              onClick={closeCart}
              className="mt-5 inline-block text-sm text-amber-300 underline underline-offset-4 hover:text-amber-200"
            >
              Open order tracking
            </Link>
            {trackedOrder?.paymentStatus !== "CAPTURED" &&
              trackedOrder?.paymentStatus !== "FAILED" && (
                <button
                  type="button"
                  disabled={!isScriptReady}
                  onClick={() => openPayment(checkout)}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-amber-600 px-4 py-3 text-sm font-semibold text-stone-950 hover:bg-amber-500 disabled:opacity-50"
                >
                  Reopen payment <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
          </div>
        ) : (
          <>
            <div className="border-b border-stone-800 px-5 py-4">
              <div className={`grid ${deliveryEnabled ? "grid-cols-2" : "grid-cols-1"} rounded-xl border border-stone-800 bg-stone-900 p-1 text-xs font-medium`}>
                {(["PICKUP", ...(deliveryEnabled ? ["LOCAL_DELIVERY" as const] : [])] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setOrderType(type)}
                    aria-pressed={orderType === type}
                    className={`rounded-lg py-2 transition-colors ${
                      orderType === type
                        ? "bg-amber-700 text-white"
                        : "text-stone-400 hover:text-stone-100"
                    }`}
                  >
                    {type === "PICKUP" ? "Pickup" : "Delivery"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {items.length === 0 ? (
                <div className="py-12 text-center">
                  <ShoppingBag className="mx-auto h-9 w-9 text-stone-600" aria-hidden="true" />
                  <p className="mt-3 text-sm text-stone-400">Your cart is empty.</p>
                  <p className="mt-1 text-xs text-stone-500">
                    Menu items will appear here after the cafe publishes its catalog.
                  </p>
                </div>
              ) : (
                items.map((item) => (
                  <div
                    key={item.id}
                    className="flex gap-4 rounded-xl border border-stone-800 bg-stone-900/50 p-4"
                  >
                    <div
                      aria-hidden="true"
                      className="h-16 w-16 shrink-0 rounded-lg border border-stone-800 bg-[radial-gradient(ellipse_at_55%_45%,rgba(180,83,9,0.2),transparent_60%),linear-gradient(145deg,#29211b,#0c0a09)] bg-cover bg-center"
                      style={
                        item.imageUrl
                          ? { backgroundImage: `url("${item.imageUrl.replaceAll('"', "%22")}")` }
                          : undefined
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="truncate text-sm font-medium text-stone-100">
                            {item.name}
                          </h3>
                          {item.variantLabel && (
                            <p className="mt-1 text-[11px] text-stone-400">
                              {item.variantLabel}
                            </p>
                          )}
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-amber-300">
                          {formatMoneyMinorUnits(
                            (item.pricePaise +
                              item.addons.reduce((sum, addon) => sum + addon.pricePaise, 0)) *
                              item.quantity,
                            currency,
                          )}
                        </span>
                      </div>
                      {item.addons.length > 0 && (
                        <p className="mt-1 text-[11px] text-stone-500">
                          Add-ons: {item.addons.map((addon) => addon.name).join(", ")}
                        </p>
                      )}
                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, -1)}
                            aria-label={`Decrease ${item.name} quantity`}
                            className="text-stone-400 hover:text-white"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="text-xs text-stone-200">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, 1)}
                            aria-label={`Increase ${item.name} quantity`}
                            className="text-stone-400 hover:text-white"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          className="text-[11px] text-stone-500 hover:text-red-300"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <form
                onSubmit={handleCheckout}
                className="max-h-[55svh] space-y-3 overflow-y-auto border-t border-stone-800 p-5"
              >
                <div className="flex justify-between text-xs text-stone-400">
                  <span>Estimated subtotal</span>
                  <span>{formatMoneyMinorUnits(estimatedSubtotal, currency)}</span>
                </div>
                <p className="text-[11px] leading-5 text-stone-500">
                  This estimate is not authoritative. The server recalculates
                  prices, tax, discounts, and delivery before payment.
                </p>
                <label className="block text-xs text-stone-300">
                  Name
                  <input
                    required
                    maxLength={100}
                    autoComplete="name"
                    value={customerName}
                    onChange={(event) => setCustomerName(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2.5 text-sm text-stone-100"
                  />
                </label>
                <label className="block text-xs text-stone-300">
                  Phone
                  <input
                    required
                    type="tel"
                    maxLength={24}
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(event) => setCustomerPhone(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2.5 text-sm text-stone-100"
                  />
                </label>
                <label className="block text-xs text-stone-300">
                  Email (optional)
                  <input
                    type="email"
                    autoComplete="email"
                    value={customerEmail}
                    onChange={(event) => setCustomerEmail(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2.5 text-sm text-stone-100"
                  />
                </label>
                {orderType === "LOCAL_DELIVERY" && (
                  <div className="space-y-3 rounded-xl border border-stone-800 p-3">
                    <p className="text-xs font-semibold text-stone-300">
                      Delivery address
                    </p>
                    <input
                      required
                      maxLength={120}
                      placeholder="Address line 1"
                      value={addressLine1}
                      onChange={(event) => setAddressLine1(event.target.value)}
                      className="w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2.5 text-xs text-stone-100"
                    />
                    <input
                      maxLength={120}
                      placeholder="Address line 2 (optional)"
                      value={addressLine2}
                      onChange={(event) => setAddressLine2(event.target.value)}
                      className="w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2.5 text-xs text-stone-100"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        required
                        maxLength={80}
                        placeholder="City"
                        value={addressCity}
                        onChange={(event) => setAddressCity(event.target.value)}
                        className="w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2.5 text-xs text-stone-100"
                      />
                      <input
                        required
                        maxLength={24}
                        placeholder="Postal code"
                        value={addressPostalCode}
                        onChange={(event) => setAddressPostalCode(event.target.value)}
                        className="w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2.5 text-xs text-stone-100"
                      />
                    </div>
                  </div>
                )}
                <label className="block text-xs text-stone-300">
                  Coupon code (optional)
                  <input
                    maxLength={40}
                    value={couponCode}
                    onChange={(event) => setCouponCode(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-stone-700 bg-stone-900 px-3 py-2.5 text-sm uppercase text-stone-100"
                  />
                </label>
                {error && (
                  <p role="alert" className="rounded-lg border border-red-900/70 bg-red-950/30 p-3 text-xs text-red-200">
                    {error}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={isCheckingOut || !isScriptReady}
                  className="flex w-full items-center justify-center gap-2 rounded-full bg-amber-600 px-4 py-3.5 text-sm font-semibold text-stone-950 transition-colors hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isCheckingOut
                    ? "Creating secure order…"
                    : isScriptReady
                      ? "Continue to payment"
                      : "Loading payment…"}
                  {!isCheckingOut && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                </button>
                <p className="text-center text-[10px] text-stone-500">
                  Payment is verified by the server webhook, not the browser redirect.
                </p>
              </form>
            )}
          </>
        )}
      </aside>
    </div>
  );
}
