import { redirect } from "next/navigation";
import Sidebar from "@/components/sidebar";
import { getSupabaseEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!getSupabaseEnv()) {
    return (
      <main className="p-8">
        <h1 className="text-lg font-semibold">Supabase not configured</h1>
        <p className="mt-2 text-sm text-zinc-500">
          Copy apps/web/.env.example to .env.local and set the Supabase values.
        </p>
      </main>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  return (
    <div className="flex min-h-screen bg-zinc-50 dark:bg-black">
      <Sidebar email={data.user.email ?? ""} />
      <main className="min-w-0 flex-1 overflow-x-auto p-6">{children}</main>
    </div>
  );
}
