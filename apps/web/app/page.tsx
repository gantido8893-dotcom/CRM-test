import Link from "next/link";

const features = [
  { title: "Contacts & companies", desc: "Keep people and accounts organized in one place." },
  { title: "Deal pipeline", desc: "Move opportunities across stages with clear visibility." },
  { title: "Activities", desc: "Track follow-ups so nothing slips through the cracks." },
];

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col bg-[#fafafa] text-[#171717]">
      <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-[#eaeaea] bg-white/90 px-6 backdrop-blur">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-black text-sm font-semibold text-white">
            C
          </div>
          <span className="text-sm font-semibold tracking-tight">CRM</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="rounded-md px-3 py-2 text-[13px] font-medium text-[#666] transition hover:bg-[#f5f5f5] hover:text-[#171717]"
          >
            Log in
          </Link>
          <Link
            href="/login"
            className="rounded-md bg-[#171717] px-3.5 py-2 text-[13px] font-medium text-white transition hover:bg-black"
          >
            Sign up
          </Link>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-6 py-16 sm:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <p className="mb-4 inline-flex rounded-full border border-[#eaeaea] bg-white px-3 py-1 text-[12px] font-medium text-[#666]">
            Simple, focused CRM
          </p>
          <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
            Manage relationships.
            <span className="block text-[#666]">Close deals faster.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-[16px] leading-7 text-[#666]">
            Track companies and people, move deals through a clear pipeline, and keep the next action visible.
          </p>
          <div className="mt-8 flex items-center justify-center gap-3">
            <Link
              href="/login"
              className="rounded-md bg-[#171717] px-5 py-2.5 text-[13px] font-medium text-white transition hover:bg-black"
            >
              Get started
            </Link>
            <Link
              href="/dashboard"
              className="rounded-md border border-[#eaeaea] bg-white px-5 py-2.5 text-[13px] font-medium text-[#171717] transition hover:border-[#999] hover:bg-[#fafafa]"
            >
              Open dashboard
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-4 md:grid-cols-3">
          {features.map((f) => (
            <div
              key={f.title}
              className="group rounded-xl border border-[#eaeaea] bg-white p-6 transition-all duration-150 hover:-translate-y-[2px] hover:border-[#cfcfcf] hover:shadow-[0_8px_24px_rgba(0,0,0,0.04)]"
            >
              <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-md border border-[#eaeaea] bg-[#fafafa] text-[#444] transition group-hover:border-[#d4d4d4] group-hover:bg-white">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path d="M5 12h14M12 5v14" />
                </svg>
              </div>
              <h2 className="text-[14px] font-medium text-[#171717]">{f.title}</h2>
              <p className="mt-2 text-[13px] leading-6 text-[#666]">{f.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 rounded-xl border border-[#eaeaea] bg-white p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[14px] font-medium text-[#171717]">Built for daily sales work</p>
              <p className="mt-1 text-[13px] text-[#666]">A calm interface with the essentials: pipeline, contacts, and next steps.</p>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 text-[13px] font-medium text-[#171717] transition hover:text-black"
            >
              Start now
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
