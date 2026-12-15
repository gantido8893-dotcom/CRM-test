import Link from "next/link";
import ApiCheck from "./api-check";

const cards = [
  {
    href: "/companies",
    title: "Companies",
    description: "Organizations you sell to and track.",
    stat: "Accounts",
  },
  {
    href: "/contacts",
    title: "Contacts",
    description: "People at your accounts and their details.",
    stat: "People",
  },
  {
    href: "/deals",
    title: "Deals",
    description: "Pipeline, amounts, and expected close dates.",
    stat: "Pipeline",
  },
  {
    href: "/activities",
    title: "Activities",
    description: "Tasks and follow-ups that keep work moving.",
    stat: "Tasks",
  },
];

export default function DashboardPage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div>
        <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-[#888]">Overview</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#171717]">Dashboard</h1>
        <p className="mt-1 text-sm text-[#666]">
          Start with companies, then contacts, then move deals forward.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="group rounded-xl border border-[#eaeaea] bg-white p-5 transition-all duration-150 hover:-translate-y-[1px] hover:border-[#cfcfcf] hover:shadow-[0_8px_24px_rgba(0,0,0,0.04)]"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-[13px] font-medium text-[#171717]">{card.title}</p>
              <span className="rounded-full bg-[#f5f5f5] px-2 py-0.5 text-[11px] text-[#666] transition group-hover:bg-[#171717] group-hover:text-white">
                {card.stat}
              </span>
            </div>
            <p className="mt-3 text-sm leading-6 text-[#666]">{card.description}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-[#171717]">
              Open
              <svg className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-xl border border-[#eaeaea] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-medium text-[#171717]">Quick actions</p>
              <p className="mt-1 text-sm text-[#666]">Common actions to keep your pipeline moving.</p>
            </div>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              { href: "/companies?new=1", title: "Add company", desc: "Create a new account." },
              { href: "/contacts?new=1", title: "Add contact", desc: "Save a person you work with." },
              { href: "/deals?new=1", title: "Create deal", desc: "Track a new opportunity." },
              { href: "/activities?new=1", title: "Log activity", desc: "Plan the next follow-up." },
            ].map((a) => (
              <Link
                key={a.href}
                href={a.href}
                className="group rounded-lg border border-[#eaeaea] bg-[#fcfcfc] p-4 transition hover:border-[#cfcfcf] hover:bg-white"
              >
                <p className="text-[13px] font-medium text-[#171717]">{a.title}</p>
                <p className="mt-1 text-[12px] text-[#666]">{a.desc}</p>
              </Link>
            ))}
          </div>
        </div>

        <ApiCheck />
      </div>
    </div>
  );
}
