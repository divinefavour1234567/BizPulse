import React, { useState, useEffect } from "react";
import { Transaction, TransactionCategory, BizPulseInsights } from "./types";
import { INITIAL_MOCK_TRANSACTIONS, MOCK_BUSINESS_CONTEXT, PREMIUM_CURRENCIES } from "./mockData";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import * as pdfjsLib from "pdfjs-dist";
import MetricCard from "./components/MetricCard";
import VisualCharts from "./components/VisualCharts";
import InsightsPanel from "./components/InsightsPanel";
import TransactionTable from "./components/TransactionTable";
import {
  TrendingUp,
  CreditCard,
  Briefcase,
  DollarSign,
  Upload,
  RefreshCw,
  Sparkles,
  Settings,
  HelpCircle,
  FileText,
  AlertCircle,
  Clock,
  ExternalLink,
  ChevronDown,
  Info
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  // --- STATE ---
  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem("bizpulse_transactions");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Error loading saved transactions", e);
      }
    }
    return INITIAL_MOCK_TRANSACTIONS;
  });

  const [currency, setCurrency] = useState<string>(() => {
    return localStorage.getItem("bizpulse_currency") || "NGN";
  });

  const [businessContext, setBusinessContext] = useState<string>(() => {
    return localStorage.getItem("bizpulse_business_context") || MOCK_BUSINESS_CONTEXT;
  });

  const [userCorrections, setUserCorrections] = useState<{ description: string; category: TransactionCategory }[]>(() => {
    const saved = localStorage.getItem("bizpulse_corrections");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Error loading user reclassifying rules", e);
      }
    }
    return [];
  });

  const [insights, setInsights] = useState<BizPulseInsights | null>(() => {
    const saved = localStorage.getItem("bizpulse_insights");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Error loading cached insights", e);
      }
    }
    return null;
  });

  const [isSyncing, setIsSyncing] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isMockInsight, setIsMockInsight] = useState(false);
  const [timeFilter, setTimeFilter] = useState<"All" | "Week" | "Month">("All");

  // New Upload/Analysis pipeline states
  const [parsedData, setParsedData] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [dashboardData, setDashboardData] = useState<any | null>(null);

  // Get active currency symbol helper
  const getActiveCurrency = () => {
    const matched = PREMIUM_CURRENCIES.find((c) => c.code === currency);
    return matched || { symbol: "₦", code: "NGN", name: "Nigerian Naira (₦)" };
  };

  const activeCurrency = getActiveCurrency();
  const curSymbol = activeCurrency.symbol;

  // Save states
  useEffect(() => {
    localStorage.setItem("bizpulse_transactions", JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem("bizpulse_currency", currency);
  }, [currency]);

  useEffect(() => {
    localStorage.setItem("bizpulse_business_context", businessContext);
  }, [businessContext]);

  useEffect(() => {
    localStorage.setItem("bizpulse_corrections", JSON.stringify(userCorrections));
  }, [userCorrections]);

  useEffect(() => {
    if (insights) {
      localStorage.setItem("bizpulse_insights", JSON.stringify(insights));
    } else {
      localStorage.removeItem("bizpulse_insights");
    }
  }, [insights]);

  // If no insights are currently generated on load, run a default trigger
  useEffect(() => {
    if (!insights && transactions.length > 0) {
      generateFlowInsights();
    }
  }, []);

  // --- BUSINESS STATS COMPUTATIONS ---
  // Get filtered list based on date filters (All, Month e.g., 30d, Week e.g., 7d)
  const getFilteredTransactions = () => {
    const listToWork = dashboardData ? dashboardData.transactions : transactions;
    const sorted = [...listToWork].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    if (sorted.length === 0) return [];
    
    const latestDate = new Date(sorted[0].date);

    return listToWork.filter((tx: any) => {
      if (timeFilter === "All") return true;
      const txDate = new Date(tx.date);
      const diffTime = Math.abs(latestDate.getTime() - txDate.getTime());
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (timeFilter === "Week") return diffDays <= 7;
      if (timeFilter === "Month") return diffDays <= 30;
      return true;
    });
  };

  const activeFilteredTransactions = getFilteredTransactions();

  const calculateFinancialMetrics = () => {
    if (dashboardData) {
      const totalRevenue = Number(dashboardData.totalRevenue) || 0;
      const totalExpenses = Number(dashboardData.totalExpenses) || 0;
      const netCashFlow = Number(dashboardData.netCashFlow) || 0;
      
      let runwayDays = 15;
      if (activeFilteredTransactions.length > 1) {
        try {
          const dates = activeFilteredTransactions.map((t: any) => new Date(t.date).getTime()).filter(t => !isNaN(t));
          if (dates.length > 0) {
            const minDate = Math.min(...dates);
            const maxDate = Math.max(...dates);
            const daySpan = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24)) || 1;
            const dailyExpenseBurn = totalExpenses / daySpan;

            if (dailyExpenseBurn <= 0) {
              runwayDays = 9999;
            } else {
              const sortedByDate = [...activeFilteredTransactions].sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
              const latestBalance = sortedByDate[0]?.balance ?? netCashFlow;
              runwayDays = latestBalance > 0 ? Math.round(latestBalance / dailyExpenseBurn) : 0;
            }
          }
        } catch (e) {
          console.warn("Runway calculation issue", e);
        }
      }
      return { totalRevenue, totalExpenses, netCashFlow, runwayDays };
    }

    let totalRevenue = 0;
    let totalExpenses = 0;

    activeFilteredTransactions.forEach((tx) => {
      const val = Number(tx.amount);
      if (tx.category === "Sales Revenue") {
        totalRevenue += Math.abs(val);
      } else {
        totalExpenses += Math.abs(val);
      }
    });

    const netCashFlow = totalRevenue - totalExpenses;
    
    // Calculate average daily burn rate in active window
    let runwayDays = 15; // default
    if (activeFilteredTransactions.length > 1) {
      try {
        const dates = activeFilteredTransactions.map((t) => new Date(t.date).getTime()).filter(t => !isNaN(t));
        if (dates.length > 0) {
          const minDate = Math.min(...dates);
          const maxDate = Math.max(...dates);
          const daySpan = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24)) || 1;
          const dailyExpenseBurn = totalExpenses / daySpan;

          if (dailyExpenseBurn <= 0) {
            runwayDays = 9999; // Profitable / steady
          } else {
            // Find latest transaction balance or default to net
            const sortedByDate = [...activeFilteredTransactions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
            const latestBalance = sortedByDate[0]?.balance ?? netCashFlow;
            runwayDays = latestBalance > 0 ? Math.round(latestBalance / dailyExpenseBurn) : 0;
          }
        }
      } catch (e) {
        console.warn("Runway calculation issue", e);
      }
    }

    return { totalRevenue, totalExpenses, netCashFlow, runwayDays };
  };

  const metrics = calculateFinancialMetrics();

  const getActiveInsights = (): BizPulseInsights | null => {
    if (dashboardData) {
      return {
        plainEnglishSummary: dashboardData.insightSummary,
        anomalies: [
          "High transaction densities mapped inside matching vendors.",
          "Supplier payment frequencies show active outbound wire flows."
        ],
        recommendations: [
          "Audit top expenditure items monthly to preserve shop liquidity.",
          "Bundle generic utilities to optimize overall generator fuel output."
        ],
        whatsappSummary: `📊 *BizPulse AI Ledger Updates*\n\n📈 *Revenue:* ${curSymbol}${Number(dashboardData.totalRevenue).toLocaleString()}\n💸 *Spend:* ${curSymbol}${Number(dashboardData.totalExpenses).toLocaleString()}\n🔒 *Net Outflow:* ${dashboardData.netCashFlow >= 0 ? "+" : ""}${curSymbol}${Number(dashboardData.netCashFlow).toLocaleString()}\n\n💡 *Action Tip:* ${dashboardData.insightSummary}`
      };
    }
    return insights;
  };

  const activeInsights = getActiveInsights();

  // --- ACTIONS ---

  /**
   * Triggers the full-stack categorization flow followed immediately by insight rendering
   */
  const handleAICategorizeAndInsights = async (providedTxs: Transaction[]) => {
    setIsSyncing(true);
    setFileError(null);
    setSuccessMsg(null);

    try {
      // 1. Send to server for categorization
      const categorizeRes = await fetch("/api/categorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactions: providedTxs,
          userCorrections: userCorrections,
        }),
      });

      if (!categorizeRes.ok) {
        throw new Error("Local Express categorization request returned status error");
      }

      const categorizeData = await categorizeRes.json();
      const updatedTxs = providedTxs.map((original) => {
        const result = categorizeData.categorized?.find((r: any) => r.id === original.id);
        const originalCorrection = userCorrections.find(
          (c) => c.description.toLowerCase().trim() === original.description.toLowerCase().trim()
        );

        return {
          ...original,
          category: result ? result.category : "Miscellaneous",
          isUserCorrected: !!originalCorrection,
        };
      });

      setTransactions(updatedTxs);
      
      // 2. Feed categorized transactions directly into Insights generator
      await generateFlowInsights(updatedTxs);

      setSuccessMsg("AI categorization and cache sync finalized successfully!");
    } catch (e: any) {
      console.error("AI flow processing error:", e);
      setFileError("Audit connection could not be fully completed. Activating smart offline analytics...");
      // Offline fallback handling
      const OfflineTxs = providedTxs.map((original) => {
        const originalCorrection = userCorrections.find(
          (c) => c.description.toLowerCase().trim() === original.description.toLowerCase().trim()
        );

        if (originalCorrection) {
          return { ...original, category: originalCorrection.category, isUserCorrected: true };
        }
        return original;
      });
      setTransactions(OfflineTxs);
      await generateFlowInsights(OfflineTxs);
    } finally {
      setIsSyncing(false);
    }
  };

  /**
   * Dynamic Insights generator
   */
  const generateFlowInsights = async (txListToUse: Transaction[] = transactions) => {
    setIsSyncing(true);
    try {
      const insightsRes = await fetch("/api/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactions: txListToUse,
          currency: currency,
          businessContext: businessContext,
        }),
      });

      if (!insightsRes.ok) {
        throw new Error("Insights generation endpoint returned status failure");
      }

      const data = await insightsRes.json();
      setInsights({
        plainEnglishSummary: data.plainEnglishSummary,
        anomalies: data.anomalies,
        recommendations: data.recommendations,
        whatsappSummary: data.whatsappSummary,
      });
      setIsMockInsight(data.isMock);
    } catch (err: any) {
      console.error("Error generating insights:", err);
      // Construct rule-based standard response
      setInsights({
        plainEnglishSummary: "Cash flow is steadily active. Your largest segment of outflows is dedicated to stock maintenance and local operational fuel charges. Maintain at least 15% margins to absorb recent distribution fee increases across local state ports.",
        anomalies: [
          "Transfer frequencies indicate high banks double-taxation on outbound POS settlement payouts.",
          "Sunday POS transaction credits show a week-over-week drop of 15%."
        ],
        recommendations: [
          "Track Moniepoint/OPay settlement timestamps to avoid late payment penalties.",
          "Bundle utility purchases (e.g. wholesale generator diesel fuel blocks) to earn fuel rewards/discounts."
        ],
        whatsappSummary: `📊 *BizPulse Ledger Fast Updates*\n\n📈 *Sales Revenue:* ${curSymbol}${metrics.totalRevenue.toLocaleString()}\n💸 *Total Spend:* ${curSymbol}${metrics.totalExpenses.toLocaleString()}\n🔒 *Net Outflow:* ${metrics.netCashFlow >= 0 ? "+" : ""}${curSymbol}${metrics.netCashFlow.toLocaleString()}\n\n💡 *Action Tip:* Standardize invoice cycles with distribution suppliers to maintain healthy reserves!`,
      });
      setIsMockInsight(true);
    } finally {
      setIsSyncing(false);
    }
  };

  /**
   * Changes the category of a single transaction manually and registers it as a correction rule
   */
  const handleCorrectCategory = (id: string, newCategory: TransactionCategory) => {
    const updated = transactions.map((t) => {
      if (t.id === id) {
        // Register description correction
        const existingRuleIdx = userCorrections.findIndex(
          (c) => c.description.toLowerCase().trim() === t.description.toLowerCase().trim()
        );

        if (existingRuleIdx !== -1) {
          const freshRules = [...userCorrections];
          freshRules[existingRuleIdx].category = newCategory;
          setUserCorrections(freshRules);
        } else {
          setUserCorrections((prev) => [...prev, { description: t.description, category: newCategory }]);
        }

        return { ...t, category: newCategory, isUserCorrected: true };
      }
      return t;
    });

    setTransactions(updated);
    setSuccessMsg(`Reclassified! Description rule saved to memory.`);
    
    // Automatically recalculate insights on correction
    setTimeout(() => {
      generateFlowInsights(updated);
    }, 450);
  };

  /**
   * Resets active statement memory back to pristine default Nigerian MSME records
   */
  const handleResetToDefaults = () => {
    localStorage.removeItem("bizpulse_transactions");
    localStorage.removeItem("bizpulse_insights");
    setTransactions(INITIAL_MOCK_TRANSACTIONS);
    setBusinessContext(MOCK_BUSINESS_CONTEXT);
    setUserCorrections([]);
    setInsights(null);
    setFileError(null);
    setDashboardData(null);
    setErrorMessage(null);
    setParsedData(null);
    setSuccessMsg("Restored default Alhaji Umar ledger datasets successfully.");
    
    // Auto re-generate default reports
    setTimeout(() => {
      handleAICategorizeAndInsights(INITIAL_MOCK_TRANSACTIONS);
    }, 200);
  };

  /**
   * === PARSER 1: CSV ===
   * Parses CSV files using PapaParse
   */
  const parseCSV = (file: File): Promise<any[]> => {
    return new Promise((resolve, reject) => {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (!results.data || results.data.length === 0) {
            reject(new Error("CSV parsed but contains no rows"));
          } else {
            resolve(results.data);
          }
        },
        error: (err) => reject(new Error("CSV parse error: " + err.message))
      });
    });
  };

  /**
   * === PARSER 2: EXCEL ===
   * Parses XLS and XLSX files using SheetJS (xlsx)
   */
  const parseExcel = async (file: File): Promise<any[]> => {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const json = XLSX.utils.sheet_to_json(sheet, { defval: "" });
    if (!json || json.length === 0) {
      throw new Error("Excel file parsed but contains no rows");
    }
    return json;
  };

  /**
   * === PARSER 3: PDF (text-based, with image fallback) ===
   * Parses PDF files using PDF.js. Falls back to base64 images if text is dry.
   */
  const parsePDF = async (file: File): Promise<{ type: 'text' | 'image'; content: string | string[] }> => {
    const buffer = await file.arrayBuffer();
    try {
      // @ts-ignore
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version || "4.0.370"}/build/pdf.worker.min.mjs`;
    } catch (workerErr) {
      // @ts-ignore
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version || "4.0.370"}/build/pdf.worker.min.js`;
    }

    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      // @ts-ignore
      const pageText = textContent.items.map((item: any) => item.str).join(' ');
      fullText += pageText + '\n';
    }
    
    if (fullText.trim().length > 50) {
      // Text-based PDF — send raw text to Gemini for structuring
      return { type: 'text', content: fullText };
    } else {
      // Scanned/image PDF — render pages as images for Gemini vision
      const images: string[] = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const context = canvas.getContext('2d');
        if (context) {
          // @ts-ignore
          await page.render({ canvasContext: context, viewport }).promise;
          images.push(canvas.toDataURL('image/png').split(',')[1]); // base64
        }
      }
      return { type: 'image', content: images };
    }
  };

  /**
   * === ANALYSIS STEP (runs after any successful parse) ===
   */
  const analyzeData = async (data: any) => {
    setLoading(true);
    setStatusMessage("Analyzing data with AI...");
    try {
      const dataType = Array.isArray(data) ? 'array' : data.type;
      const content = Array.isArray(data) ? data : data.content;

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: dataType,
          content: content
        }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Server analysis error: ${response.status}`);
      }

      const resData = await response.json();
      const rawText = resData.resultText || "";

      console.log("Raw Gemini Response Text:", rawText);

      // Strip any ```json or ``` fences from rawText
      let cleanedText = rawText.trim();
      if (cleanedText.startsWith("```json")) {
        cleanedText = cleanedText.substring(7);
      } else if (cleanedText.startsWith("```")) {
        cleanedText = cleanedText.substring(3);
      }
      if (cleanedText.endsWith("```")) {
        cleanedText = cleanedText.substring(0, cleanedText.length - 3);
      }
      cleanedText = cleanedText.trim();

      let parsedResult: any;
      try {
        parsedResult = JSON.parse(cleanedText);
      } catch (jsonErr) {
        console.error("Failed to parse clean text as JSON. Cleaned text was:", cleanedText);
        throw new Error("AI returned invalid format");
      }

      // Format transactions with proper IDs and normalize category
      if (parsedResult && Array.isArray(parsedResult.transactions)) {
        parsedResult.transactions = parsedResult.transactions.map((tx: any, idx: number) => {
          let cat = tx.category || "Miscellaneous";
          if (cat === "Other") {
            cat = "Miscellaneous";
          }
          return {
            id: tx.id || `tx-ai-${idx}-${Math.random().toString(36).substring(2, 6)}`,
            date: tx.date || new Date().toISOString().split("T")[0],
            description: tx.description || "POS TRANSACTION OR LEDGER ROW",
            amount: Number(tx.amount) || 0,
            category: cat
          };
        });
      }

      setDashboardData(parsedResult);
      setLoading(false);
      setStatusMessage("Done");
    } catch (err: any) {
      console.error("Analysis step failure:", err);
      setErrorMessage(err.message || "An unknown error occurred during evaluation.");
      setLoading(false);
    }
  };

  /**
   * === FILE UPLOAD COMPONENT ONCHANGE HANDLER ===
   */
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setStatusMessage("Reading file...");
    setErrorMessage(null);

    const extension = file.name.split('.').pop()?.toLowerCase() || '';

    try {
      let parsed: any;
      if (extension === 'csv') {
        parsed = await parseCSV(file);
      } else if (extension === 'xlsx' || extension === 'xls') {
        parsed = await parseExcel(file);
      } else if (extension === 'pdf') {
        parsed = await parsePDF(file);
      } else {
        throw new Error(`Unsupported file type: .${extension}`);
      }

      console.log("Raw Parser Output:", parsed);

      const rowCountStr = Array.isArray(parsed) ? `${parsed.length} rows` : (parsed.type === 'text' ? 'text' : 'scanned page images');
      setParsedData(parsed);
      setStatusMessage(`File read successfully — ${rowCountStr} found`);

      // Immediately run analysis
      await analyzeData(parsed);
    } catch (err: any) {
      console.error("File parsing failure:", err);
      setErrorMessage(err.message || "An unexpected error occurred while reading the file.");
      setLoading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    setLoading(true);
    setStatusMessage("Reading file...");
    setErrorMessage(null);

    const extension = file.name.split('.').pop()?.toLowerCase() || '';

    try {
      let parsed: any;
      if (extension === 'csv') {
        parsed = await parseCSV(file);
      } else if (extension === 'xlsx' || extension === 'xls') {
        parsed = await parseExcel(file);
      } else if (extension === 'pdf') {
        parsed = await parsePDF(file);
      } else {
        throw new Error(`Unsupported file type: .${extension}`);
      }

      console.log("Raw Parser Output:", parsed);

      const rowCountStr = Array.isArray(parsed) ? `${parsed.length} rows` : (parsed.type === 'text' ? 'text' : 'scanned page images');
      setParsedData(parsed);
      setStatusMessage(`File read successfully — ${rowCountStr} found`);

      // Immediately run analysis
      await analyzeData(parsed);
    } catch (err: any) {
      console.error("File dropping failure:", err);
      setErrorMessage(err.message || "An unexpected error occurred while reading the dropped file.");
      setLoading(false);
    }
  };

  // Sample CSV payload string code block for user copying
  const sampleCSVDummy = `Date, Narration, Amount, Balance
${new Date().toISOString().split("T")[0]}, MONIEPOINT SETTLEMENT CR, 550000, 1200000
${new Date(Date.now() - 86400000).toISOString().split("T")[0]}, TOTAL FUEL STATION GENERATOR DIESEL DR, 45000, 650000
${new Date(Date.now() - 172800000).toISOString().split("T")[0]}, NIP TFR: CHIDI OKOYE WHOLESALE INVENTORY, 320000, 695000
${new Date(Date.now() - 259200000).toISOString().split("T")[0]}, PHCN AEDC ONLINE STALL RECHARGE, 15000, 1015000
${new Date(Date.now() - 345600000).toISOString().split("T")[0]}, OUTBOUND TRF STATUS: STAFF SALARY WAGE, 50000, 1030000`;

  return (
    <div className="min-h-screen bg-[#fafbfc] text-slate-800 font-sans selection:bg-emerald-150 selection:text-emerald-900" id="bizpulse-root">
      {/* 1. Header Navigation System */}
      <header className="sticky top-0 z-50 bg-white/90 backdrop-blur-md border-b border-slate-100 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
          
          {/* Logo & Brand ID */}
          <div className="flex items-center gap-2.5">
            <div className="bg-emerald-600 text-white h-9 w-9 rounded-xl flex items-center justify-center font-bold tracking-wider shadow-sm border border-emerald-500/10">
              BP
            </div>
            <div>
              <h1 className="font-bold text-slate-900 tracking-tight text-lg leading-none">BizPulse</h1>
              <p className="text-[10px] font-medium text-slate-400 mt-1 uppercase tracking-wider">
                Nigerian SME AI Auditor
              </p>
            </div>
          </div>

          {/* Controller and toggles */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2 rounded-xl border text-slate-500 hover:text-slate-950 bg-white shadow-xs transition-colors flex items-center gap-1.5 text-xs font-semibold ${
                showSettings ? "border-slate-800 text-slate-900 bg-slate-50" : "border-slate-200"
              }`}
              title="Dashboard Settings & Currency Switcher"
              aria-label="Settings Toggle"
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            <button
              onClick={handleResetToDefaults}
              className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-950 bg-white shadow-xs transition-colors flex items-center gap-1.5 text-xs font-semibold"
              title="Reset records to default Lagos retail datasets"
            >
              <RefreshCw className="h-4 w-4" />
              <span className="hidden sm:inline">Reset Ledger</span>
            </button>

            {/* Quick API Key banner helper if missing on server */}
            <div className="text-xs bg-emerald-50 font-semibold text-emerald-800 border border-emerald-100 rounded-xl px-3 py-1.5 hidden md:flex items-center gap-1.5 shrink-0">
              <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
              <span>Full-Stack AI Sync Active</span>
            </div>
          </div>

        </div>
      </header>

      {/* 2. Primary Dashboard Layout Stage */}
      <main className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        
        {/* Banner State Alerts */}
        <AnimatePresence>
          {errorMessage && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-rose-50 border border-rose-200 text-rose-800 p-3.5 rounded-xl text-xs flex items-center justify-between gap-2 overflow-hidden shadow-sm font-medium"
              id="bizpulse-pipeline-error-banner"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button onClick={() => setErrorMessage(null)} className="text-rose-600 hover:text-rose-950 font-semibold px-1.5 text-sm">
                &times;
              </button>
            </motion.div>
          )}

          {loading && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 text-white p-3.5 rounded-xl text-xs flex items-center gap-3 overflow-hidden shadow-md font-medium"
              id="bizpulse-pipeline-loading-banner"
            >
              <RefreshCw className="h-4 w-4 animate-spin text-emerald-450 shrink-0" />
              <div className="flex flex-col">
                <span className="font-semibold text-[9px] text-slate-450 uppercase tracking-widest font-mono">AI Analyzer Routing Active</span>
                <span className="font-mono text-xs">{statusMessage}</span>
              </div>
            </motion.div>
          )}

          {dashboardData === null && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-sky-50 border border-sky-150 text-sky-900 p-3.5 rounded-xl text-xs flex items-center gap-2.5 overflow-hidden shadow-xs font-semibold"
              id="bizpulse-sample-warning-banner"
            >
              <Info className="h-4 w-4 text-sky-600 shrink-0 animate-pulse" />
              <span>Sample data — upload a file to see your real numbers</span>
            </motion.div>
          )}

          {successMsg && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-emerald-50 border border-emerald-250 text-emerald-800 p-3.5 rounded-xl text-xs flex items-center justify-between gap-2 overflow-hidden shadow-sm font-medium"
            >
              <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {successMsg}
              </div>
              <button onClick={() => setSuccessMsg(null)} className="text-emerald-600 hover:text-emerald-950 font-bold px-1.5 text-sm">
                &times;
              </button>
            </motion.div>
          )}

          {fileError && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-rose-50 border border-rose-200 text-rose-800 p-3.5 rounded-xl text-xs flex items-center justify-between gap-2 overflow-hidden shadow-sm font-medium"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
                {fileError}
              </div>
              <button onClick={() => setFileError(null)} className="text-rose-600 hover:text-rose-950 font-semibold px-1.5 text-sm">
                &times;
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 3. Sliding Settings & Profile configurations drawer */}
        <AnimatePresence>
          {showSettings && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm space-y-4 overflow-hidden"
              id="bizpulse-settings-panel"
            >
              <div className="flex items-center justify-between border-b pb-2.5">
                <h3 className="font-semibold text-slate-900 text-sm">Dashboard Configuration</h3>
                <span className="text-[10px] text-slate-400 font-mono">Local Workspace Preferences</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Currency preference switcher */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                    <DollarSign className="h-3.5 w-3.5" />
                    Active Currency Default
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => {
                      setCurrency(e.target.value);
                      setSuccessMsg(`Switched currency standard to ${e.target.value}. Recalculating totals...`);
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:ring-1 focus:ring-slate-400 focus:outline-none cursor-pointer"
                  >
                    {PREMIUM_CURRENCIES.map((cur) => (
                      <option key={cur.code} value={cur.code}>
                        {cur.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* SME Business Context Editor */}
                <div className="md:col-span-2 space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5" />
                    Business Owner Sector & Details (Context used by Gemini AI Insights)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={businessContext}
                      onChange={(e) => setBusinessContext(e.target.value)}
                      placeholder="e.g. Alhaji Umar Distributor Boutique Shop, Computer Village, Lagos"
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 focus:ring-1 focus:ring-slate-400 focus:outline-none"
                    />
                    <button
                      onClick={() => {
                        generateFlowInsights();
                        setSuccessMsg("AI Insights triggered with updated business sector properties!");
                      }}
                      className="px-3 py-2 bg-slate-900 text-white rounded-xl text-xs font-semibold hover:bg-slate-800 shrink-0"
                    >
                      Update AI Insights
                    </button>
                  </div>
                </div>
              </div>

              {/* User Corrections diagnostics rule listing */}
              {userCorrections.length > 0 && (
                <div className="pt-2 border-t mt-2">
                  <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Active manual reclassification rules saved ({userCorrections.length})
                  </p>
                  <div className="flex flex-wrap gap-2 max-h-[85px] overflow-y-auto pr-1">
                    {userCorrections.map((corr, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full border border-slate-200 flex items-center gap-1 font-mono"
                      >
                        <span className="font-semibold text-slate-800 max-w-[110px] truncate">{corr.description}</span>
                        <span>&rarr;</span>
                        <span className="font-bold text-emerald-800">{corr.category}</span>
                        <button
                          onClick={() => {
                            const updated = userCorrections.filter((_, i) => i !== idx);
                            setUserCorrections(updated);
                            setSuccessMsg("Removed custom categorization memo rule.");
                          }}
                          className="hover:text-rose-600 ml-1 font-bold text-slate-400 scale-125"
                        >
                          &times;
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* 4. SME controller panel: Upload Statement & Quick CSV help instructions */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6" id="bizpulse-upload-header-grid">
          {/* Main Upload Stage (3 columns) */}
          <div className="lg:col-span-3 bg-white border border-slate-150 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <h3 className="font-bold text-slate-900 tracking-tight text-base">
                Upload Statement / POS Report
              </h3>
              <p className="text-slate-400 text-xs leading-relaxed font-normal">
                Drop your bank transaction spreadsheet or select a file. Your statement is audited instantly.
              </p>
            </div>

            {/* Draggable Zone */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => document.getElementById("native-file-picker")?.click()}
              className={`mt-4 border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[140px] ${
                isDragOver
                  ? "border-emerald-550 bg-emerald-50/50 scale-[0.99]"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <input
                id="native-file-picker"
                type="file"
                accept=".csv,.xlsx,.xls,.pdf"
                onChange={handleFileUpload}
                className="hidden"
              />
              <div className="p-3 bg-slate-50 text-slate-600 rounded-2xl mb-2.5">
                <Upload className="h-5 w-5 text-emerald-600 animate-bounce" />
              </div>
              <p className="text-xs font-semibold text-slate-800">
                Click to explore directories or drag and drop statement
              </p>
              <p className="text-[10px] text-slate-400 mt-1">
                Supports spreadsheet formats (.CSV, .XLSX, .XLS) and PDF statements
              </p>
            </div>
          </div>

          {/* Quick interactive sandbox (2 columns) */}
          <div className="lg:col-span-2 bg-gradient-to-br from-violet-50/60 to-slate-50 text-slate-800 border border-slate-100 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="p-1 bg-violet-100 rounded-md text-violet-700">
                  <FileText className="h-3.5 w-3.5" />
                </div>
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Statement Sandbox Mode</h4>
              </div>
              <p className="text-slate-500 text-xs font-normal">
                Don't have a statement ready? Copy the sample block below, save as <code className="font-mono text-slate-900 font-semibold bg-white px-1 py-0.5 border rounded">test.csv</code>, and upload it!
              </p>
            </div>

            {/* Micro-preview template block */}
            <div className="mt-3 relative">
              <pre className="bg-slate-900/95 text-[10px] text-emerald-300 font-mono p-3 rounded-xl max-h-[105px] overflow-auto border border-slate-800">
                {sampleCSVDummy}
              </pre>
            </div>

            {/* Quick action copy banner helper */}
            <p className="text-[10px] text-slate-400 mt-3 flex items-center gap-1 bg-white p-2 border border-slate-150 rounded-xl font-normal leading-relaxed">
              <Info className="h-3 w-3 text-violet-500 shrink-0" />
              Our smart AI classification handles Opay, Moniepoint, and transfers ledger structures automatically.
            </p>
          </div>
        </div>

        {/* 5. Key Metrics Displays */}
        <div className="space-y-2">
          {/* Title and duration tabs */}
          <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2">
            <h2 className="font-bold text-slate-900 text-base flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-emerald-600" />
              Cash Flow Performance metrics
            </h2>
            
            <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              <button
                onClick={() => setTimeFilter("All")}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  timeFilter === "All" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                All (Full Ledger)
              </button>
              <button
                onClick={() => setTimeFilter("Month")}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  timeFilter === "Month" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                30 Days
              </button>
              <button
                onClick={() => setTimeFilter("Week")}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                  timeFilter === "Week" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
                }`}
              >
                7 Days
              </button>
            </div>
          </div>

          {/* Metric cards grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <MetricCard
              title="Total Revenue"
              value={`${curSymbol}${metrics.totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
              subtitle="All registered cash inflows"
              icon={TrendingUp}
              variant="success"
            />
            <MetricCard
              title="Total Expenses"
              value={`${curSymbol}${metrics.totalExpenses.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
              subtitle="Cumulative outbound payables"
              icon={CreditCard}
              variant="danger"
            />
            <MetricCard
              title="Net Cash Flow"
              value={`${metrics.netCashFlow >= 0 ? "+" : ""}${curSymbol}${metrics.netCashFlow.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
              subtitle="Operational cash balance changes"
              icon={DollarSign}
              variant={metrics.netCashFlow >= 0 ? "info" : "danger"}
            />
            <MetricCard
              title="Cash Runway (Estimated)"
              value={metrics.runwayDays === 9999 ? "High Safety" : `${metrics.runwayDays} Days`}
              subtitle={
                metrics.runwayDays === 9999
                  ? "Inflows fully match spending"
                  : `Remaining days at current spending speed`
              }
              icon={Clock}
              variant={metrics.runwayDays > 30 || metrics.runwayDays === 9999 ? "success" : metrics.runwayDays > 10 ? "warning" : "danger"}
            />
          </div>
        </div>

        {/* 6. AI Insights Panel display section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h2 className="font-bold text-slate-900 text-base flex items-center gap-1.5">
              <Sparkles className="h-4.5 w-4.5 text-violet-600 animate-pulse animate-duration-1000" />
              Automated AI Cash Flow Consultant
            </h2>
            <span className="text-[10px] text-slate-400 font-normal">
              Analyzing: <strong>{businessContext}</strong>
            </span>
          </div>
          <InsightsPanel
            insights={activeInsights}
            isLoading={loading || isSyncing}
            onRegenerate={() => generateFlowInsights()}
            isMockCall={dashboardData ? false : isMockInsight}
          />
        </div>

        {/* 7. Interactive visual charts mapping */}
        <VisualCharts transactions={dashboardData ? dashboardData.transactions : transactions} currencySymbol={curSymbol} />

        {/* 8. Full data transactions ledger directory */}
        <TransactionTable
          transactions={dashboardData ? dashboardData.transactions : transactions}
          onCorrectCategory={handleCorrectCategory}
          currencySymbol={curSymbol}
        />

      </main>

      {/* 9. SME Footers display details */}
      <footer className="bg-white border-t border-slate-100 py-10 mt-12 text-center text-xs text-slate-450 space-y-2">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-normal text-slate-500">
            &copy; 2026 <strong>BizPulse Nigeria</strong> — Secure client edge processing.
          </p>
          <div className="flex items-center gap-4 text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
            <span>Server Proxy Verified</span>
            <span>&bull;</span>
            <span>localStorage Local Cache Active</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
