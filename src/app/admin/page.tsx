import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminDashboard, StaffIdentity } from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const apiOrigin = process.env.API_ORIGIN;
  if (!apiOrigin) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-stone-100">
        <h1 className="font-serif text-3xl">Admin service not configured</h1>
        <p className="mt-4 text-sm leading-6 text-stone-400">
          Set API_ORIGIN and start the NestJS API before opening the staff
          dashboard. No sample dashboard or unauthenticated operations are
          available.
        </p>
      </main>
    );
  }

  const cookieStore = await cookies();
  const session = cookieStore.get("cozy_staff_session")?.value;
  if (!session) redirect("/admin/login");

  let response: Response;
  try {
    response = await fetch(
      `${apiOrigin.replace(/\/$/, "")}/api/auth/me`,
      {
        headers: { cookie: `cozy_staff_session=${encodeURIComponent(session)}` },
        cache: "no-store",
      },
    );
  } catch {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-stone-100">
        <h1 className="font-serif text-3xl">Admin service unavailable</h1>
        <p className="mt-4 text-sm leading-6 text-stone-400">
          The staff session could not be verified because the API is
          unreachable. Start the API and try again.
        </p>
      </main>
    );
  }

  if (response.status === 401) redirect("/admin/login");
  if (!response.ok) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-24 text-stone-100">
        <h1 className="font-serif text-3xl">Could not verify staff access</h1>
        <p className="mt-4 text-sm leading-6 text-stone-400">
          The API returned HTTP {response.status}. Please try again or contact
          the system owner.
        </p>
      </main>
    );
  }

  const result = (await response.json()) as { staff: StaffIdentity };
  return <AdminDashboard staff={result.staff} />;
}
