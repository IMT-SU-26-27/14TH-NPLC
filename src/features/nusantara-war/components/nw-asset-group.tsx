import type { NwAssetGroupProps } from "@/types/nusantara-war";

export function NwAssetGroup({ title, empty, rows }: NwAssetGroupProps) {
  return (
    <section className="space-y-2">
      <h2 className="font-heading font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-muted-foreground text-sm">{empty}</p>
      ) : (
        <ul className="bg-card divide-y rounded-xl border">
          {rows.map((row) => (
            <li key={row.key} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="min-w-0">
                <p className="font-medium break-words">{row.name}</p>
                {row.note && <p className="text-muted-foreground text-sm">{row.note}</p>}
              </div>
              <span className="shrink-0 font-medium tabular-nums">{row.value}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
