import { getT } from "@/lib/i18n/get-dictionary";
import { formatMoney } from "@/lib/nusantara-war/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NwItemDialog } from "@/features/nusantara-war/components/nw-item-dialog";
import type { NwItemsCardProps } from "@/types/nusantara-war";

export function NwItemsCard({ items, lang }: NwItemsCardProps) {
  const t = getT(lang);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.booth.item")}</CardTitle>
        <CardDescription>{t("nw.admin.items.lead")}</CardDescription>
        <CardAction>
          <NwItemDialog />
        </CardAction>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("nw.admin.items.name")}</TableHead>
              <TableHead className="text-right">{t("nw.deal.price")}</TableHead>
              <TableHead className="text-right">{t("nw.admin.items.dropWeight")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="whitespace-normal">
                  <div className="flex items-center gap-2 font-medium">
                    {item.name}
                    {!item.is_active && <Badge variant="outline">{t("nw.admin.items.offSale")}</Badge>}
                  </div>
                  <div className="text-muted-foreground text-xs">{t(`nw.item.effect.${item.kind}${item.is_percent ? "Percent" : ""}`, { amount: item.amount })}</div>
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatMoney(item.price)}</TableCell>
                <TableCell className="text-right tabular-nums">{item.drop_weight}</TableCell>
                <TableCell className="text-right">
                  <NwItemDialog item={item} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
