import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-zinc-50 p-8 dark:bg-black">
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">CRM</h1>
        <p className="mt-2 text-zinc-500">
          A simpler, focused CRM for contacts, deals, and follow-ups.
        </p>
      </div>
      <div className="flex gap-3">
        <Link
          href="/login"
          className="rounded-lg bg-black px-4 py-2 text-sm font-medium text-white dark:bg-white dark:text-black"
        >
          Sign in
        </Link>
        <Link
          href="/dashboard"
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700"
        >
          Dashboard
        </Link>
      </div>
    </main>
  );
}
