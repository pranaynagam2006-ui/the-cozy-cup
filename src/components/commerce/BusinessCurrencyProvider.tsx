"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import type { ReactNode } from "react";

const BusinessCurrencyContext = createContext<string | null>(null);

function isSupportedCurrency(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[A-Z]{3}$/.test(value) &&
    Intl.supportedValuesOf("currency").includes(value)
  );
}

export function BusinessCurrencyProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [currency, setCurrency] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/public/business-info", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`Business currency could not be loaded (HTTP ${response.status}).`);
        }
        return (await response.json()) as { currency?: unknown };
      })
      .then(({ currency: configuredCurrency }) => {
        setCurrency(
          isSupportedCurrency(configuredCurrency) ? configuredCurrency : null,
        );
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        console.warn("Could not load configured business currency", error);
        setCurrency(null);
      });

    return () => controller.abort();
  }, []);

  return (
    <BusinessCurrencyContext.Provider value={currency}>
      {children}
    </BusinessCurrencyContext.Provider>
  );
}

export function useBusinessCurrency(): string | null {
  return useContext(BusinessCurrencyContext);
}
