import Link from "next/link";
import ApiCheck from "./api-check";

const cards = [
  {
    href: "/companies",
    title: "Companies",
    description: "Organizations you sell to.",
  },
  {
    href: "/contacts",
    title: "Contacts",
    description: "People at your accounts.",
  },
  {
    href: "/deals",
    title: "Deals",
    description: "Pipeline board and forecasting inputs.",
  },
];

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-2xl font-semibold tracking-tight text-[#171717]">Dashboard</h1>
      <p className="mt-1 text-sm text-[#666]">
        Start with companies, then contacts, then deals.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-lg border border-zinc-200 bg-white p-4 hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-600"
          >
            <p className="font-medium">{card.title}</p>
            <p className="mt-1 text-sm text-[#666]">{card.description}</p>
          </Link>
        ))}
      </div>
      <ApiCheck />
    </div>
  );
}
