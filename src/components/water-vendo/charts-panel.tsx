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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatMonthLabel, formatPHP } from "@/lib/water-vendo";
import type { DailySummaryRow, WaterVendoConfig } from "@/types/business";

interface ChartsPanelProps {
  dailySummary: DailySummaryRow[];
  config: WaterVendoConfig;
}

export function ChartsPanel({ dailySummary, config }: ChartsPanelProps) {
  const dailyChartData = useMemo(
    () =>
      dailySummary.map((row) => ({
        dateLabel: row.date.slice(5), // MM-DD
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
        Sales: number;
        "SPC Share": number;
        Partner: number;
        Gallons: number;
      }
    >();

    for (const row of dailySummary) {
      const monthKey = row.date.slice(0, 7);
      let entry = map.get(monthKey);
      if (!entry) {
        entry = {
          monthKey,
          month: formatMonthLabel(monthKey).replace(" 2026", ""),
          Sales: 0,
          "SPC Share": 0,
          Partner: 0,
          Gallons: 0,
        };
        map.set(monthKey, entry);
      }
      entry.Sales = Number((entry.Sales + row.salesAmount).toFixed(2));
      entry["SPC Share"] = Number((entry["SPC Share"] + row.spcShare).toFixed(2));
      entry.Partner = Number((entry.Partner + row.partnerShare).toFixed(2));
      entry.Gallons = Number((entry.Gallons + row.gallonCount).toFixed(2));
    }

    return Array.from(map.values()).sort((a, b) =>
      a.monthKey.localeCompare(b.monthKey)
    );
  }, [dailySummary]);

  return (
    <div className="grid gap-4 lg:grid-cols-7">
      {/* Daily Sales vs Expense & Net Profit */}
      <Card className="lg:col-span-4">
        <CardHeader>
          <CardTitle className="text-base">Daily Sales &amp; Net Profit</CardTitle>
          <CardDescription>
            Gross sales, gallon inventory expense, and daily net income
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={dailyChartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="netFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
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
                <Legend wrapperStyle={{ fontSize: "12px" }} />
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
          </div>
        </CardContent>
      </Card>

      {/* Monthly Profit Sharing */}
      <Card className="lg:col-span-3">
        <CardHeader>
          <CardTitle className="text-base">Monthly Profit Sharing</CardTitle>
          <CardDescription>
            SPC ({Math.round(config.spcShareRate * 100)}%) vs{" "}
            {config.partnerName} ({Math.round(config.partnerShareRate * 100)}%)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyChartData}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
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
                <Legend wrapperStyle={{ fontSize: "12px" }} />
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
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
