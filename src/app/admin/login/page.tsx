"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as
          | { message?: string | { message?: string } }
          | null;
        const message =
          typeof body?.message === "string"
            ? body.message
            : body?.message?.message;
        setError(message ?? "Login failed. Check your credentials and try again.");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch {
      setError("Could not reach the staff service. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-[calc(100svh-5rem)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl border border-stone-800 bg-stone-950 p-7 shadow-2xl sm:p-9">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
          Staff access
        </p>
        <h1 className="mt-2 font-serif text-3xl font-semibold text-stone-100">
          Sign in
        </h1>
        <p className="mt-2 text-sm leading-6 text-stone-400">
          Use the account provisioned by the cafe owner.
        </p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block text-xs font-medium text-stone-300">
            Email
            <input
              required
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-700 bg-stone-900 px-3 py-3 text-sm text-stone-100"
            />
          </label>
          <label className="block text-xs font-medium text-stone-300">
            Password
            <input
              required
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-700 bg-stone-900 px-3 py-3 text-sm text-stone-100"
            />
          </label>
          {error && (
            <p role="alert" className="rounded-xl border border-red-900 bg-red-950/30 p-3 text-sm text-red-200">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-amber-600 px-4 py-3 text-sm font-semibold text-stone-950 hover:bg-amber-500 disabled:opacity-50"
          >
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <Link href="/" className="mt-6 inline-block text-xs text-stone-500 hover:text-stone-300">
          ← Return to the website
        </Link>
      </div>
    </main>
  );
}
