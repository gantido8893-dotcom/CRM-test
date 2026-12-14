import { redirect } from "next/navigation";
import AppShell from "@/components/shell/app-shell";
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
      <main className="flex min-h-screen items-center justify-center bg-[#fafafa] p-8 text-[#171717]">
        <div className="max-w-md rounded-lg border border-[#eaeaea] bg-white p-6">
          <h1 className="text-lg font-semibold">Supabase not configured</h1>
          <p className="mt-2 text-sm text-[#666]">
            Copy apps/web/.env.example to .env.local and set the Supabase values.
          </p>
        </div>
      </main>
    );
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");

  const name =
    (data.user.user_metadata?.full_name as string | undefined) ||
    (data.user.user_metadata?.name as string | undefined) ||
    "";

  return (
    <AppShell email={data.user.email ?? ""} name={name}>
      {children}
    </AppShell>
  );
}
