"use client";

import {
  Banknote,
  Droplets,
  Handshake,
  PieChart,
  Receipt,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber, formatPHP } from "@/lib/water-vendo";
import type { WaterVendoConfig, WaterVendoTotals } from "@/types/business";

interface KpiCardsProps {
  totals: WaterVendoTotals;
  config: WaterVendoConfig;
  operatingDays: number;
}

export function KpiCards({ totals, config, operatingDays }: KpiCardsProps) {
  const marginPct =
    totals.totalSales > 0
      ? ((totals.netProfit / totals.totalSales) * 100).toFixed(1)
      : "0.0";

  const spcPct = Math.round(config.spcShareRate * 100);
  const partnerPct = Math.round(config.partnerShareRate * 100);

  const cards = [
    {
      title: "Total Sales",
      value: formatPHP(totals.totalSales),
      subtitle: `Gross revenue (${operatingDays} days)`,
      icon: Banknote,
      iconClass: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    },
    {
      title: "Gallon Expense",
      value: formatPHP(totals.gallonExpense + totals.otherExpense),
      subtitle: `Inventory cost (@ ₱${config.gallonCost}/gal)`,
      icon: Receipt,
      iconClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    },
    {
      title: "Gallons Sold",
      value: `${formatNumber(totals.gallonsSold, 0)} gal`,
      subtitle: `Avg ${
        operatingDays > 0
          ? (totals.gallonsSold / operatingDays).toFixed(1)
          : "0"
      } gal / operating day`,
      icon: Droplets,
      iconClass: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
    },
    {
      title: "Net Profit",
      value: formatPHP(totals.netProfit),
      subtitle: `${marginPct}% net margin`,
      icon: TrendingUp,
      iconClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    },
    {
      title: `SPC Share (${spcPct}%)`,
      value: formatPHP(totals.spcShare),
      subtitle: "Business owner split",
      icon: PieChart,
      iconClass: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
    },
    {
      title: `${config.partnerName} (${partnerPct}%)`,
      value: formatPHP(totals.partnerShare),
      subtitle: "Partner split",
      icon: Handshake,
      iconClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.title} className="gap-3 py-4">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-0">
              <CardTitle className="text-xs font-medium text-muted-foreground">
                {card.title}
              </CardTitle>
              <div
                className={`flex size-8 items-center justify-center rounded-lg ${card.iconClass}`}
              >
                <Icon className="size-4" />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tracking-tight">
                {card.value}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {card.subtitle}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
