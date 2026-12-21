"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMonthLabel, formatPHP } from "@/lib/water-vendo";
import type { DailySummaryRow, WaterVendoConfig } from "@/types/business";

interface ChartsPanelProps {
  dailySummary: DailySummaryRow[];
  config: WaterVendoConfig;
  loading?: boolean;
}

export function ChartsPanel({
  dailySummary,
  config,
  loading = false,
}: ChartsPanelProps) {
  const dailyChartData = useMemo(
    () =>
      dailySummary.map((row) => ({
        dateLabel: row.date.slice(5),
        fullDate: row.date,
        Sales: row.salesAmount,
        Expense: row.gallonExpense + row.otherExpense,
        "Net Profit": row.netAmount,
      })),
    [dailySummary]
  );

  const monthlyChartData = useMemo(() => {
    const map = new Map<
      string,
      {
        monthKey: string;
        month: string;
        "SPC Share": number;
        Partner: number;
      }
    >();

    for (const row of dailySummary) {
      const monthKey = row.date.slice(0, 7);
      let entry = map.get(monthKey);
      if (!entry) {
        entry = {
          monthKey,
          month: formatMonthLabel(monthKey).split(" ")[0].slice(0, 3),
          "SPC Share": 0,
          Partner: 0,
        };
        map.set(monthKey, entry);
      }
      entry["SPC Share"] = Number((entry["SPC Share"] + row.spcShare).toFixed(2));
      entry.Partner = Number((entry.Partner + row.partnerShare).toFixed(2));
    }

    return Array.from(map.values()).sort((a, b) =>
      a.monthKey.localeCompare(b.monthKey)
    );
  }, [dailySummary]);

  if (loading) {
    return (
      <div className="grid gap-4 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader className="pb-2">
            <Skeleton className="h-4 w-36" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[230px] w-full sm:h-[260px]" />
          </CardContent>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2">
            <Skeleton className="h-4 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[230px] w-full sm:h-[260px]" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-7">
      <Card className="transition-colors duration-200 hover:border-foreground/15 lg:col-span-4">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Daily Sales &amp; Net
          </CardTitle>
        </CardHeader>
        <CardContent className="px-2 sm:px-6">
          <div className="h-[230px] w-full sm:h-[265px]">
            {dailyChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No daily data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={dailyChartData}
                  margin={{ top: 8, right: 10, left: -10, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor="#0284c7"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="95%"
                        stopColor="#0284c7"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                    <linearGradient id="netFill" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor="#10b981"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="95%"
                        stopColor="#10b981"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border"
                  />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fontSize: 11 }}
                    className="text-muted-foreground"
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `₱${v}`}
                    className="text-muted-foreground"
                  />
                  <Tooltip
                    formatter={(value) => formatPHP(Number(value ?? 0))}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.fullDate || ""
                    }
                    contentStyle={{
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Area
                    type="monotone"
                    dataKey="Sales"
                    stroke="#0284c7"
                    strokeWidth={2}
                    fill="url(#salesFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="Net Profit"
                    stroke="#10b981"
                    strokeWidth={2}
                    fill="url(#netFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="Expense"
                    stroke="#f43f5e"
                    strokeWidth={1.5}
                    fillOpacity={0}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="transition-colors duration-200 hover:border-foreground/15 lg:col-span-3">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-semibold">
            Monthly Shares
          </CardTitle>
        </CardHeader>
        <CardContent className="px-2 sm:px-6">
          <div className="h-[230px] w-full sm:h-[265px]">
            {monthlyChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                No monthly data yet
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyChartData}
                  margin={{ top: 8, right: 10, left: -10, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border"
                  />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `₱${v}`}
                  />
                  <Tooltip
                    formatter={(value) => formatPHP(Number(value ?? 0))}
                    contentStyle={{
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar
                    dataKey="SPC Share"
                    name={`SPC (${Math.round(config.spcShareRate * 100)}%)`}
                    fill="#4f46e5"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Partner"
                    name={`${config.partnerName} (${Math.round(
                      config.partnerShareRate * 100
                    )}%)`}
                    fill="#f59e0b"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
