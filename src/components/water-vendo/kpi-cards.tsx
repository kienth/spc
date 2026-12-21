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
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber, formatPHP } from "@/lib/water-vendo";
import type { WaterVendoConfig, WaterVendoTotals } from "@/types/business";

interface KpiCardsProps {
  totals: WaterVendoTotals;
  config: WaterVendoConfig;
  operatingDays: number;
  loading?: boolean;
}

export function KpiCards({
  totals,
  config,
  operatingDays,
  loading = false,
}: KpiCardsProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Card key={i} className="gap-2 py-3.5">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-0">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="size-7 rounded-lg" />
            </CardHeader>
            <CardContent className="px-4">
              <Skeleton className="h-7 w-28" />
              <Skeleton className="mt-2 h-3 w-16" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const marginPct =
    totals.totalSales > 0
      ? ((totals.netProfit / totals.totalSales) * 100).toFixed(1)
      : "0.0";

  const spcPct = Math.round(config.spcShareRate * 100);
  const partnerPct = Math.round(config.partnerShareRate * 100);

  const cards = [
    {
      title: "Sales",
      value: formatPHP(totals.totalSales),
      meta: `${operatingDays}d`,
      icon: Banknote,
      iconClass: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    },
    {
      title: "Expense",
      value: formatPHP(totals.gallonExpense + totals.otherExpense),
      meta: `₱${config.gallonCost}/gal`,
      icon: Receipt,
      iconClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    },
    {
      title: "Gallons",
      value: `${formatNumber(totals.gallonsSold, 0)} gal`,
      meta: `${
        operatingDays > 0
          ? (totals.gallonsSold / operatingDays).toFixed(1)
          : "0"
      }/day`,
      icon: Droplets,
      iconClass: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
    },
    {
      title: "Net Profit",
      value: formatPHP(totals.netProfit),
      meta: `${marginPct}% margin`,
      icon: TrendingUp,
      iconClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    },
    {
      title: `SPC (${spcPct}%)`,
      value: formatPHP(totals.spcShare),
      meta: "Owner",
      icon: PieChart,
      iconClass: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
    },
    {
      title: `${config.partnerName} (${partnerPct}%)`,
      value: formatPHP(totals.partnerShare),
      meta: "Partner",
      icon: Handshake,
      iconClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card
            key={card.title}
            className="gap-2 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-xs"
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-0">
              <CardTitle className="truncate text-xs font-medium text-muted-foreground">
                {card.title}
              </CardTitle>
              <div
                className={`flex size-7 shrink-0 items-center justify-center rounded-lg ${card.iconClass}`}
              >
                <Icon className="size-3.5" />
              </div>
            </CardHeader>
            <CardContent className="px-4">
              <div className="truncate text-lg font-bold tracking-tight tabular-nums sm:text-2xl">
                {card.value}
              </div>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {card.meta}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
