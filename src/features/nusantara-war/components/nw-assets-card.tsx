import { getT } from "@/lib/i18n/get-dictionary";
import { formatMoney } from "@/lib/nusantara-war/format";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NwAssetDialog } from "@/features/nusantara-war/components/nw-asset-dialog";
import type { NwAssetsCardProps } from "@/types/nusantara-war";

export function NwAssetsCard({ assets, lang }: NwAssetsCardProps) {
  const t = getT(lang);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("nw.booth.investment")}</CardTitle>
        <CardDescription>{t("nw.admin.assets.lead")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("nw.admin.items.name")}</TableHead>
              <TableHead className="text-right">{t("nw.admin.assets.basePrice")}</TableHead>
              <TableHead className="text-right">{t("nw.admin.assets.now")}</TableHead>
              <TableHead className="text-right">{t("nw.admin.assets.sigma")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {assets.map((asset) => (
              <TableRow key={asset.id}>
                <TableCell className="font-medium">{asset.name}</TableCell>
                <TableCell className="text-right tabular-nums">{formatMoney(asset.base_price)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatMoney(asset.current_price)}</TableCell>
                <TableCell className="text-right tabular-nums">{Number((asset.sigma * 100).toFixed(2))}%</TableCell>
                <TableCell className="text-right">
                  <NwAssetDialog asset={asset} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
