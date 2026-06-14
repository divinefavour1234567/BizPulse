import React from "react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell
} from "recharts";
import { Transaction, TransactionCategory } from "../types";
import { TrendingUp, PieChart as PieIcon, HelpCircle } from "lucide-react";

interface VisualChartsProps {
  transactions: Transaction[];
  currencySymbol: string;
}

export default function VisualCharts({ transactions, currencySymbol }: VisualChartsProps) {
  // --- 1. Prepare Trend Data (Revenue vs Expenses grouped chronologically) ---
  // Let's group transactions by Date (or group by Week if spanning many days)
  const getTrendData = () => {
    const datesMap: Record<string, { date: string; revenue: number; expenses: number }> = {};
    
    // Sort transactions oldest first
    const sorted = [...transactions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    sorted.forEach((t) => {
      // standard short date e.g. "Jun 12"
      const dateObj = new Date(t.date);
      const formattedKey = dateObj.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      });

      if (!datesMap[formattedKey]) {
        datesMap[formattedKey] = {
          date: formattedKey,
          revenue: 0,
          expenses: 0,
        };
      }

      const val = Number(t.amount);
      if (t.category === "Sales Revenue" || val > 0) {
        datesMap[formattedKey].revenue += Math.abs(val);
      } else {
        datesMap[formattedKey].expenses += Math.abs(val);
      }
    });

    const list = Object.values(datesMap);
    
    // If we have too many dates, aggregate or slice to the latest 10 data points for UI clarity
    if (list.length > 10) {
      return list.slice(-10);
    }
    return list;
  };

  const trendData = getTrendData();

  // --- 2. Prepare Category Breakdowns (Excluding Sales Revenue/positive flows) ---
  const getCategoryBreakdown = () => {
    const breakdowns: Record<string, number> = {};
    let totalExpenses = 0;

    transactions.forEach((t) => {
      const val = Number(t.amount);
      if (t.category !== "Sales Revenue" && val < 0) {
        const cat = t.category;
        breakdowns[cat] = (breakdowns[cat] || 0) + Math.abs(val);
        totalExpenses += Math.abs(val);
      }
    });

    // Make cell colors look spectacular and distinct matching fintech themes
    const catColors: Record<TransactionCategory, string> = {
      "Sales Revenue": "#10b981", // Emerald
      "Supplier Payments": "#f43f5e", // Rose
      "Rent": "#f59e0b", // Amber
      "Salaries": "#8b5cf6", // Violet
      "Utilities": "#3b82f6", // Blue
      "Loan Repayments": "#ea580c", // Orange
      "Transfers": "#64748b", // Slate
      "Miscellaneous": "#94a3b8" // Cool Grey
    };

    const data = Object.entries(breakdowns).map(([cat, amt]) => ({
      name: cat,
      value: Math.round(amt),
      pct: totalExpenses > 0 ? Math.round((amt / totalExpenses) * 100) : 0,
      color: catColors[cat as TransactionCategory] || "#94a3b8"
    })).sort((a, b) => b.value - a.value);

    return { data, totalExpenses };
  };

  const { data: pieData, totalExpenses } = getCategoryBreakdown();

  // Custom tooltips
  const CustomTrendTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900 text-white p-3.5 rounded-xl border border-slate-800 shadow-xl text-xs font-sans">
          <p className="font-semibold text-slate-300 mb-1">{payload[0].payload.date}</p>
          <p className="text-emerald-400 font-medium">Sales: {currencySymbol}{payload[0].value.toLocaleString()}</p>
          {payload[1] && (
            <p className="text-rose-400 font-medium">Expenses: {currencySymbol}{payload[1].value.toLocaleString()}</p>
          )}
        </div>
      );
    }
    return null;
  };

  const CustomPieTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900 text-white p-3.5 rounded-xl border border-slate-800 shadow-xl text-xs font-sans">
          <p className="font-semibold text-slate-300 mb-1">{payload[0].name}</p>
          <p className="font-bold text-slate-100">
            {currencySymbol}{payload[0].value.toLocaleString()} ({payload[0].payload.pct}%)
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6" id="bizpulse-charts">
      {/* 1. Revenue & Expenses Trend Chart (3/5 Columns) */}
      <div className="lg:col-span-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
        <div className="flex items-center gap-2 mb-1">
          <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">Flow Analysis Over Time</h3>
            <p className="text-slate-400 text-xs">Tracking cash deposits and withdrawals ledger balances</p>
          </div>
        </div>

        {trendData.length > 0 ? (
          <div className="h-[280px] w-full mt-4 font-mono text-[10px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={trendData}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0.01}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="date" stroke="#64748b" tickLine={false} />
                <YAxis stroke="#64748b" tickLine={false} tickFormatter={(v) => `${currencySymbol}${v >= 1000 ? (v / 1000).toFixed(0) + "k" : v}`} />
                <Tooltip content={<CustomTrendTooltip />} />
                <Legend iconType="circle" wrapperStyle={{ fontSize: "11px", fontFamily: "sans-serif" }} />
                <Area name="Sales Revenue" type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorSales)" />
                <Bar name="Outbound Expenses" dataKey="expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} barSize={22} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="h-[280px] flex items-center justify-center text-slate-400 text-xs">
            No transaction chronology detected to map trendlines.
          </div>
        )}
      </div>

      {/* 2. Expense Category Breakdown (2/5 Columns) */}
      <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between">
        <div className="flex items-center gap-2 mb-1">
          <div className="p-1.5 bg-rose-50 text-rose-600 rounded-lg">
            <PieIcon className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900 text-sm">Outflow Sector Breakdown</h3>
            <p className="text-slate-400 text-xs">Analysis of total expenses (Excluding Sales)</p>
          </div>
        </div>

        {pieData.length > 0 ? (
          <div className="flex flex-col sm:flex-row items-center gap-4 mt-4">
            {/* Pie Rendering */}
            <div className="h-[180px] w-full sm:w-[180px] shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip content={<CustomPieTooltip />} />
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            {/* Numeric Indicators */}
            <div className="w-full space-y-2 flex-grow overflow-y-auto max-h-[190px] pr-1">
              {pieData.slice(0, 5).map((item, index) => (
                <div key={item.name} className="flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                    <span className="text-slate-700 font-medium truncate max-w-[100px]" title={item.name}>{item.name}</span>
                  </div>
                  <div className="text-right whitespace-nowrap">
                    <span className="font-semibold text-slate-900">{currencySymbol}{item.value.toLocaleString()}</span>
                    <span className="text-slate-400 ml-1">({item.pct}%)</span>
                  </div>
                </div>
              ))}
              {pieData.length > 5 && (
                <p className="text-[10px] text-slate-400 text-center italic border-t pt-1 border-slate-50">
                  + {pieData.length - 5} other minor expense sectors
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="h-[210px] flex items-center justify-center text-slate-400 text-sm italic">
            No recorded outflow/expense records detected in sample.
          </div>
        )}
      </div>
    </div>
  );
}
