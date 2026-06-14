import React from "react";
import { LucideIcon } from "lucide-react";
import { motion } from "motion/react";

interface MetricCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  variant?: "success" | "danger" | "info" | "warning" | "neutral";
}

export default function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  variant = "neutral"
}: MetricCardProps) {
  const getGradientStyles = () => {
    switch (variant) {
      case "success":
        return {
          bg: "bg-emerald-50/50 border-emerald-100",
          textColor: "text-emerald-900",
          valColor: "text-emerald-700 font-bold",
          iconBg: "bg-emerald-100 text-emerald-600",
          indicator: "bg-emerald-500"
        };
      case "danger":
        return {
          bg: "bg-rose-50/50 border-rose-100",
          textColor: "text-rose-900",
          valColor: "text-rose-700 font-bold",
          iconBg: "bg-rose-100 text-rose-600",
          indicator: "bg-rose-500"
        };
      case "info":
        return {
          bg: "bg-blue-50/50 border-blue-100",
          textColor: "text-blue-900",
          valColor: "text-blue-700 font-bold",
          iconBg: "bg-blue-100 text-blue-600",
          indicator: "bg-blue-500"
        };
      case "warning":
        return {
          bg: "bg-amber-50/50 border-amber-100",
          textColor: "text-amber-900",
          valColor: "text-amber-700 font-bold",
          iconBg: "bg-amber-100 text-amber-600",
          indicator: "bg-amber-500"
        };
      default:
        return {
          bg: "bg-slate-50/50 border-slate-100",
          textColor: "text-slate-900",
          valColor: "text-slate-800 font-semibold",
          iconBg: "bg-slate-100 text-slate-500",
          indicator: "bg-slate-400"
        };
    }
  };

  const style = getGradientStyles();

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`relative overflow-hidden rounded-2xl border p-5 shadow-sm transition-all hover:shadow-md ${style.bg}`}
      id={`metric-card-${title.toLowerCase().replace(/\s+/g, "-")}`}
    >
      {/* Decorative vertical ribbon */}
      <div className={`absolute top-0 bottom-0 left-0 w-[4px] ${style.indicator}`} />
      
      <div className="flex items-start justify-between pl-1">
        <div className="space-y-2">
          <p className="text-xs font-medium tracking-wide uppercase text-slate-500">
            {title}
          </p>
          <h3 className={`text-2xl font-bold font-mono tracking-tight ${style.valColor}`}>
            {value}
          </h3>
          {subtitle && (
            <p className="text-xs text-slate-500/95 leading-relaxed font-normal">
              {subtitle}
            </p>
          )}
        </div>
        
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl p-2 ${style.iconBg}`}>
          <Icon className="h-5 w-5 stroke-[2]" />
        </div>
      </div>
    </motion.div>
  );
}
