import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col bg-[#fafafa] text-[#171717]">
      <header className="flex h-14 items-center justify-between border-b border-[#eaeaea] bg-white px-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-black text-sm font-semibold text-white">
            C
          </div>
          <span className="text-sm font-semibold tracking-tight">CRM</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="text-[13px] font-medium text-[#666] hover:text-[#171717]"
          >
            Log in
          </Link>
          <Link
            href="/login"
            className="rounded-md bg-[#171717] px-3.5 py-2 text-[13px] font-medium text-white hover:bg-black"
          >
            Sign up
          </Link>
        </div>
      </header>
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-20 text-center">
        <p className="mb-4 text-[12px] font-medium uppercase tracking-[0.12em] text-[#666]">
          Simple CRM
        </p>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
          A focused CRM for contacts, deals, and follow-ups.
        </h1>
        <p className="mt-5 max-w-xl text-[15px] leading-7 text-[#666]">
          Track companies and people, move deals through a clear pipeline, and keep the next action visible.
        </p>
        <div className="mt-8 flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-md bg-[#171717] px-4 py-2.5 text-[13px] font-medium text-white hover:bg-black"
          >
            Get started
          </Link>
          <Link
            href="/dashboard"
            className="rounded-md border border-[#eaeaea] bg-white px-4 py-2.5 text-[13px] font-medium text-[#171717] hover:border-[#999]"
          >
            Open dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
