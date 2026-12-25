import { cn } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { BlurredLeaderboardProps } from "@/types";

const ROWS = ["NPLC XIV", "NPLC", "NPLC XIV NPLC", "NPLC XIV", "NPLC XIV NPLC XIV", "NPLC", "NPLC XIV NPLC", "NPLC XIV"];

// Stands in for the leaderboard while it is closed to participants. The rows are made up: the server sends no
// standings, so removing the blur in DevTools shows nothing. The notice above it tells screen readers why.
export function BlurredLeaderboard({ headers }: BlurredLeaderboardProps) {
  return (
    <div aria-hidden inert className="bg-card overflow-hidden rounded-xl border select-none">
      <div className="blur-sm">
        <Table>
          <TableHeader>
            <TableRow>
              {headers.map((header, i) => (
                <TableHead key={header} className={cn(i === 0 && "w-12", i > 1 && "text-right", i > 3 && "max-sm:hidden")}>
                  {header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {ROWS.map((name, row) => (
              <TableRow key={row}>
                {headers.map((header, i) => (
                  <TableCell key={header} className={cn("font-medium", i > 1 && "text-right", i > 3 && "max-sm:hidden")}>
                    {i === 0 ? row + 1 : i === 1 ? name : "000"}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
