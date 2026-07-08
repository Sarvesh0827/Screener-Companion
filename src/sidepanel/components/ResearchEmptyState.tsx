interface ResearchEmptyStateProps {
  title: string;
  detail: string;
}

export function ResearchEmptyState({ title, detail }: ResearchEmptyStateProps) {
  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-5">
      <p className="text-sm font-semibold text-zinc-400">{title}</p>
      <p className="mt-1 text-[11px] font-medium leading-relaxed text-zinc-600">{detail}</p>
    </div>
  );
}
