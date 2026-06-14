import React, { useState } from "react";
import { BizPulseInsights } from "../types";
import { Sparkles, AlertTriangle, Lightbulb, Share2, Copy, Check, MessageSquare, Loader } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface InsightsPanelProps {
  insights: BizPulseInsights | null;
  isLoading: boolean;
  onRegenerate: () => void;
  isMockCall?: boolean;
}

export default function InsightsPanel({
  insights,
  isLoading,
  onRegenerate,
  isMockCall = false,
}: InsightsPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!insights?.whatsappSummary) return;
    try {
      await navigator.clipboard.writeText(insights.whatsappSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy", err);
    }
  };

  // Fun, smart loading messages for the AI processing phase
  const loadingSteps = [
    "Analyzing ledger dates and running balances...",
    "Using AI to inspect transaction description keys...",
    "Flagging unusual transfers and double entries...",
    "Computing Nigerian small business cash runway models...",
    "Formatting WhatsApp-ready status update...",
  ];

  const [currentStepIdx, setCurrentStepIdx] = useState(0);

  React.useEffect(() => {
    if (!isLoading) {
      setCurrentStepIdx(0);
      return;
    }
    const interval = setInterval(() => {
      setCurrentStepIdx((idx) => (idx + 1) % loadingSteps.length);
    }, 2500);
    return () => clearInterval(interval);
  }, [isLoading]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6" id="bizpulse-insights-panel">
      {/* Loading Canvas */}
      <AnimatePresence mode="wait">
        {isLoading ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="lg:col-span-5 bg-gradient-to-br from-slate-900 to-slate-850 text-white p-8 rounded-2xl border border-slate-800 text-center flex flex-col items-center justify-center min-h-[350px] shadow-lg relative overflow-hidden"
          >
            {/* Animated background accent */}
            <div className="absolute -right-16 -top-16 w-48 h-48 bg-emerald-500/10 rounded-full filter blur-3xl" />
            <div className="absolute -left-16 -bottom-16 w-48 h-48 bg-violet-500/10 rounded-full filter blur-3xl" />

            <Loader className="h-10 w-10 text-emerald-400 animate-spin mb-4" />
            <h4 className="text-lg font-bold font-sans tracking-tight text-slate-100">
              Generating Intelligent Financial Insights
            </h4>
            <div className="h-6 overflow-hidden mt-2 max-w-md">
              <motion.p
                key={currentStepIdx}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -20, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="text-xs text-slate-400 font-mono"
              >
                {loadingSteps[currentStepIdx]}
              </motion.p>
            </div>
          </motion.div>
        ) : (
          <>
            {/* Left Insights Board - 3 Columns */}
            <div className="lg:col-span-3 space-y-6 flex flex-col justify-between">
              {/* Core written business overview */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between h-full">
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 bg-violet-50 text-violet-600 rounded-lg">
                        <Sparkles className="h-4 w-4" />
                      </div>
                      <h3 className="font-semibold text-slate-900 text-sm">BizPulse AI Audit</h3>
                    </div>
                    {isMockCall && (
                      <span className="text-[10px] bg-amber-50 border border-amber-200 text-amber-700 px-2 py-0.5 rounded-full font-medium">
                        Standard Local Engine
                      </span>
                    )}
                  </div>

                  {insights?.plainEnglishSummary ? (
                    <p className="text-slate-700 text-sm leading-relaxed font-normal">
                      {insights.plainEnglishSummary}
                    </p>
                  ) : (
                    <p className="text-slate-400 text-xs italic">
                      Upload a bank statement in the controller to populate AI business analysis feedback loops.
                    </p>
                  )}

                  {/* Highlights checklist */}
                  {insights && (
                    <div className="space-y-3 pt-2">
                      {/* Anomalies alert */}
                      {insights.anomalies && insights.anomalies.length > 0 && (
                        <div className="bg-amber-50/50 rounded-xl p-3.5 border border-amber-100 text-xs space-y-1">
                          <div className="flex items-center gap-1.5 font-semibold text-amber-800">
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                            Anomalies & Patterns Flagged
                          </div>
                          <ul className="list-disc pl-5 space-y-1 text-slate-650 font-normal">
                            {insights.anomalies.map((anom, i) => (
                              <li key={i}>{anom}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* Action items list */}
                      {insights.recommendations && insights.recommendations.length > 0 && (
                        <div className="bg-emerald-50/40 rounded-xl p-3.5 border border-emerald-100/80 text-xs space-y-1">
                          <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                            <Lightbulb className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            Actionable Safeguard Tips
                          </div>
                          <ul className="list-disc pl-5 space-y-1 text-slate-650 font-normal">
                            {insights.recommendations.map((rec, i) => (
                              <li key={i}>{rec}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {insights && (
                  <button
                    onClick={onRegenerate}
                    className="mt-4 w-fit text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1 border border-slate-200 px-3 py-1.5 rounded-lg transition-colors bg-white hover:bg-slate-50"
                  >
                    <Sparkles className="h-3 w-3 text-violet-500" />
                    Re-run AI Analysis
                  </button>
                )}
              </div>
            </div>

            {/* Right WhatsApp Preview Card - 2 Columns */}
            <div className="lg:col-span-2">
              <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 shadow-md flex flex-col justify-between h-full text-white overflow-hidden relative">
                {/* Visual smartphone mock headers */}
                <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4 text-xs text-slate-400">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span className="font-semibold text-slate-200 font-sans">BizPulse Broadcast</span>
                  </div>
                  <span className="font-mono text-[10px]">WhatsApp Share Mock</span>
                </div>

                <div className="flex-grow flex flex-col justify-between">
                  {insights?.whatsappSummary ? (
                    <div className="space-y-4">
                      {/* Message Bubble Container */}
                      <div className="bg-emerald-950/40 border border-emerald-850 rounded-2xl rounded-tr-sm p-4 text-xs text-slate-200 font-normal leading-relaxed relative whitespace-pre-wrap max-h-[240px] overflow-y-auto font-mono scrollbar-thin">
                        {insights.whatsappSummary}
                      </div>

                      {/* Copy Actions Block */}
                      <div className="pt-2">
                        <button
                          onClick={handleCopy}
                          className={`w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                            copied
                              ? "bg-emerald-600 text-white"
                              : "bg-emerald-500 hover:bg-emerald-600 text-white active:scale-[0.98]"
                          }`}
                        >
                          {copied ? (
                            <>
                              <Check className="h-4 w-4" />
                              Copied to Clipboard!
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4" />
                              Copy WhatsApp Summary
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center py-10 text-slate-500 text-xs">
                      <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-30" />
                      Upload ledger reports to render copyable messaging triggers
                    </div>
                  )}
                </div>

                {/* Simulated status footers */}
                <p className="text-[10px] text-slate-500 text-center mt-3 font-mono">
                  Copy to WhatsApp to share the report instantly with co-owners or staff.
                </p>
              </div>
            </div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
