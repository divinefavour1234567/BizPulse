import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

// Config Express JSON limit
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

// Helper to determine if Gemini API is available
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey === "" || apiKey.startsWith("YOUR_")) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
};

// Keyword-based fallback categorizer when Gemini API is unconfigured
const ruleBasedCategorize = (description: string, amount: number): string => {
  const desc = description.toUpperCase();
  const isCredit = amount > 0;

  if (isCredit) {
    if (desc.includes("REFUND") || desc.includes("REVERSAL")) {
      return "Miscellaneous";
    }
    if (desc.includes("TRANSFER") || desc.includes("TFR") || desc.includes("NIP") || desc.includes("OPAY") || desc.includes("PALMPAY")) {
      return "Sales Revenue";
    }
    if (desc.includes("SETTLE") || desc.includes("POS") || desc.includes("MONIEPOINT") || desc.includes("CARD")) {
      return "Sales Revenue";
    }
    if (desc.includes("CASH") || desc.includes("DEP") || desc.includes("PAYMENT")) {
      return "Sales Revenue";
    }
    return "Sales Revenue"; // default positive
  } else {
    // Debit triggers
    if (desc.includes("SUPPLIER") || desc.includes("WHOLESALE") || desc.includes("INVENTORY") || desc.includes("STOCK") || desc.includes("GOODS") || desc.includes("ORDER") || desc.includes("RESTOCK") || desc.includes("DISTRIBUTOR") || desc.includes("MARKET") || desc.includes("FACTORY") || desc.includes("LTD") || desc.includes("PLC") || desc.includes("CARGO")) {
      return "Supplier Payments";
    }
    if (desc.includes("RENT") || desc.includes("STALL") || desc.includes("SHOP") || desc.includes("LEASE") || desc.includes("LANDLORD") || desc.includes("PROPERTY")) {
      return "Rent";
    }
    if (desc.includes("SALARY") || desc.includes("STAFF") || desc.includes("PAYROLL") || desc.includes("WAGES") || desc.includes("ALLOWANCE") || desc.includes("BONUS") || desc.includes("HELP") || desc.includes("WAGE")) {
      return "Salaries";
    }
    if (desc.includes("ELECTRIC") || desc.includes("AEDC") || desc.includes("IKEDC") || desc.includes("EKEDC") || desc.includes("PHCN") || desc.includes("NEPA") || desc.includes("POWER") || desc.includes("FUEL") || desc.includes("DIESEL") || desc.includes("PETROL") || desc.includes("GEN") || desc.includes("GENERATOR") || desc.includes("WATER") || desc.includes("WASTE") || desc.includes("MTN") || desc.includes("AIRTEL") || desc.includes("GLO") || desc.includes("9MOBILE") || desc.includes("INTERNET") || desc.includes("DATA") || desc.includes("SWIFT") || desc.includes("SPECTRANET")) {
      return "Utilities";
    }
    if (desc.includes("LOAN") || desc.includes("LAPO") || desc.includes("INTEREST") || desc.includes("REPAY") || desc.includes("CREDITVILLE") || desc.includes("KREDI") || desc.includes("FAIRMONEY") || desc.includes("MIGO") || desc.includes("RENMONEY") || desc.includes("FINANCE") || desc.includes("MICROFINANCE")) {
      return "Loan Repayments";
    }
    if (desc.includes("TRANSFER") || desc.includes("TFR") || desc.includes("TO PERSONAL") || desc.includes("SAVINGS") || desc.includes("CARD PAY") || desc.includes("WITHDRAW")) {
      return "Transfers";
    }
    return "Miscellaneous"; // default debit
  }
};

/**
 * 1. Automatic Categorization API
 */
app.post("/api/categorize", async (req, res) => {
  try {
    const { transactions, userCorrections } = req.body;

    if (!transactions || !Array.isArray(transactions)) {
      res.status(400).json({ error: "Missing or invalid transactions array" });
      return;
    }

    const ai = getGeminiClient();

    if (!ai) {
      // Local rule-based analyzer fallback
      const categorized = transactions.map((t: any) => {
        // Check manually corrected rules first to guarantee they are remembered
        const matchedCorrection = userCorrections?.find(
          (c: any) => c.description.toLowerCase().trim() === t.description.toLowerCase().trim()
        );

        if (matchedCorrection) {
          return { id: t.id, category: matchedCorrection.category, source: "user-rule" };
        }

        const category = ruleBasedCategorize(t.description, Number(t.amount));
        return { id: t.id, category, source: "rule-engine" };
      });

      res.json({ categorized, isMock: true });
      return;
    }

    // Call Gemini for structured categorization
    // Chunk array if extremely large to prevent model contextual issues (e.g. process in batches of 70 transactions)
    const batchSize = 70;
    const results: any[] = [];

    for (let i = 0; i < transactions.length; i += batchSize) {
      const chunk = transactions.slice(i, i + batchSize);
      
      const payload = chunk.map(t => ({
        id: t.id,
        description: t.description,
        amount: t.amount,
      }));

      const prompt = `Categorize the following Nigerian financial transactions.
Your active categories are exactly: 'Sales Revenue', 'Supplier Payments', 'Rent', 'Salaries', 'Utilities', 'Loan Repayments', 'Transfers', 'Miscellaneous'.

User corrections rules to respect (if the description matches or is highly similar, FORCE categorized to the corrected value):
${JSON.stringify(userCorrections || [])}

Here is the transactions list to classify:
${JSON.stringify(payload, null, 2)}

Provide the classifications as a JSON array matching the schema. Justify based on context (Nigerian businesses have high POS settlement names like Moniepoint/Opay/Palmpay, bank transfers, generators/diesel bills under utilities, wholesale store stock refills under supplier payments).`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction: "You are BizPulse AI, an expert fintech cashflow auditor for Nigerian MSMEs. Categorize each transaction precisely. For each item in the list, parse the description and return the identical id and its categorized category. Respect any previous manual classifications or corrections perfectly.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              categorized: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    category: { 
                      type: Type.STRING,
                      description: "Must be exactly one of: Sales Revenue, Supplier Payments, Rent, Salaries, Utilities, Loan Repayments, Transfers, Miscellaneous"
                    }
                  },
                  required: ["id", "category"]
                }
              }
            },
            required: ["categorized"]
          }
        }
      });

      const responseText = response.text || "{\"categorized\": []}";
      const responseData = JSON.parse(responseText);
      
      if (responseData && Array.isArray(responseData.categorized)) {
        results.push(...responseData.categorized);
      }
    }

    // Combine any missing transactions that AI skipped or errored on
    const finalized = transactions.map(t => {
      const aiMatch = results.find(r => r.id === t.id);
      if (aiMatch) {
         return { id: t.id, category: aiMatch.category, source: "gemini-ai" };
      }
      // Fallback if AI missed it
      return { id: t.id, category: ruleBasedCategorize(t.description, Number(t.amount)), source: "model-omission-fallback" };
    });

    res.json({ categorized: finalized, isMock: false });
  } catch (error: any) {
    console.error("Categorization API Error:", error);
    res.status(500).json({ error: error.message || "Financial ledger categorization failed" });
  }
});

/**
 * 2. Plain English Insights & WhatsApp Daily Summary Generator
 */
app.post("/api/insights", async (req, res) => {
  try {
    const { transactions, currency = "NGN", businessContext = "" } = req.body;

    if (!transactions || !Array.isArray(transactions)) {
      res.status(400).json({ error: "No transactions provided for review" });
      return;
    }

    // Basic quantitative calculation
    let totalRevenue = 0;
    let totalExpenses = 0;
    const categoryTotals: Record<string, number> = {};

    transactions.forEach((t: any) => {
      const val = Number(t.amount);
      if (t.category === "Sales Revenue") {
        totalRevenue += Math.abs(val);
      } else {
        totalExpenses += Math.abs(val);
        const cat = t.category || "Miscellaneous";
        categoryTotals[cat] = (categoryTotals[cat] || 0) + Math.abs(val);
      }
    });

    const netCashFlow = totalRevenue - totalExpenses;
    
    // Calculate runway (avg expense rate per day)
    // Find min / max dates to see spans and daily rate
    let runwayDays = 12; // fallback
    if (transactions.length > 1) {
      try {
        const dates = transactions.map((t: any) => new Date(t.date).getTime()).filter(t => !isNaN(t));
        if (dates.length > 0) {
          const minDate = Math.min(...dates);
          const maxDate = Math.max(...dates);
          const dayDiff = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24)) || 1;
          const avgDailyExpense = totalExpenses / dayDiff;
          
          if (avgDailyExpense <= 0) {
            runwayDays = 9999; // Infinite/Very High
          } else {
            // current balance / average daily expense
            // Assuming terminal balance is the balance of latest dated transaction
            const sortedByDate = [...transactions].sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
            const currentBalance = sortedByDate[0]?.balance ?? netCashFlow;
            runwayDays = currentBalance > 0 ? Math.round(currentBalance / avgDailyExpense) : 0;
          }
        }
      } catch (e) {
        console.warn("Date arithmetic error during runway calculations", e);
      }
    }

    const curSymbol = currency === "USD" ? "$" : currency === "EUR" ? "€" : currency === "GBP" ? "£" : "₦";

    const ai = getGeminiClient();

    if (!ai) {
      // Local template based insights fallback
      const largestExCat = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0];
      const largestExName = largestExCat ? largestExCat[0] : "Supplier Payments";
      const largestExVal = largestExCat ? largestExCat[1] : 0;
      const pctOfExpenses = totalExpenses > 0 ? Math.round((largestExVal / totalExpenses) * 100) : 0;

      const plainEnglishSummary = `Your business cash flow is currently ${netCashFlow >= 0 ? "positive" : "tight"}. Total revenue is ${curSymbol}${totalRevenue.toLocaleString()} against spending of ${curSymbol}${totalExpenses.toLocaleString()}. Your largest cash drain is ${largestExName}, occupying ${pctOfExpenses}% of total outflows. Based on current spending, you have about ${runwayDays === 9999 ? "plenty (90+)" : `${runwayDays}`} days of cash runway remaining.`;

      const anomalies = [
        `High volume of NIP Transfers. Ensure these represent real purchases and aren't double entries inside your records.`,
        `Supplier invoices spiked on select weeks. Plan stock ordering cycles to better buffer cash levels.`
      ];

      const recommendations = [
        `Separate personal transfers from business POS settlement streams to maintain higher balance transparency.`,
        `Negotiate staggered settlement dates with distributors to balance outbound vendor payables.`
      ];

      const whatsappSummary = `📊 *BizPulse Ledger Update* (${currency})\n\n💰 *Revenue:* ${curSymbol}${totalRevenue.toLocaleString()}\n💸 *Expenses:* ${curSymbol}${totalExpenses.toLocaleString()}\n📈 *Net:* ${netCashFlow >= 0 ? "+" : ""}${curSymbol}${netCashFlow.toLocaleString()}\n📅 *Runway:* ${runwayDays === 9999 ? "High Safety" : `${runwayDays} Days`}\n\n⚠️ *Largest spend:* ${largestExName} (${curSymbol}${largestExVal.toLocaleString()})\n\n💡 *Owner Action tip:* Track your POS settlements weekly. High transfer fees are consuming up to 3% of revenue - review Opay/Moniepoint POS charge codes!`;

      res.json({
        plainEnglishSummary,
        anomalies,
        recommendations,
        whatsappSummary,
        isMock: true
      });
      return;
    }

    // Call Gemini for high-fidelity native insights
    const prompt = `Deconstruct the business ledger financial reports and output customized Nigerian MSME fintech insights.
Business Sector/Context: ${businessContext || "Nigerian Retailer/Wholesale Store"}
Selected Currency: ${currency} (${curSymbol})

Ledger Quantitative Summary:
- Total Sales Revenue: ${curSymbol}${totalRevenue.toLocaleString()}
- Total Business Expenses: ${curSymbol}${totalExpenses.toLocaleString()}
- Net Operational Cash Flow: ${curSymbol}${netCashFlow.toLocaleString()}
- Estimated Running Balance Days Remaining: ${runwayDays === 9999 ? "Extremely High (Self-Sustaining/Profitable)" : `${runwayDays} days`}

Segmented Expenses by Category:
${JSON.stringify(categoryTotals, null, 2)}

Representative sample of transactions sorted chronologically:
${JSON.stringify(transactions.slice(0, 60), null, 2)}

Provide high-value feedback, call out 1-2 actual visual anomalies, give highly tailored recommendations for local shop-keep, and build the copyable WhatsApp status flash update in Naira (or user's selected symbol).`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are the head financial analyst at BizPulse Nigeria. Small business owners in Nigeria need highly realistic counsel. Avoid bloated consultant jargon like 'optimizing leverage points'. Speak humanly. Focus on fuel cost surges, missing or delayed terminal settlements, credit books with wholesalers, and excessive personal transfers. Generate JSON precisely structured to schema.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            plainEnglishSummary: { 
              type: Type.STRING,
              description: "A friendly, empathetic 2-3 sentence financial overview of their actual weekly/monthly cash run. Frame currency volumes clearly e.g. ₦450k or $1.2k."
            },
            anomalies: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Exactly 1 or 2 specific anomalies or caution signals identified in the accounts, e.g. weekend cash drop, abnormal charge codes, high transport bills."
            },
            recommendations: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Exactly 1 or 2 immediate cash-flow saving action tips (e.g., check diesel generator hours, ask customers for bank deposit rather than POS credit of certain amounts, or offer special pre-ordered discounts)."
            },
            whatsappSummary: {
              type: Type.STRING,
              description: "Elegant, concise WhatsApp status notification summary. Use rich emojis, clean markdown asterisks for bolding, and high readability."
            }
          },
          required: ["plainEnglishSummary", "anomalies", "recommendations", "whatsappSummary"]
        }
      }
    });

    const responseText = response.text || "{}";
    const insightsData = JSON.parse(responseText);

    res.json({
      ...insightsData,
      isMock: false
    });
  } catch (error: any) {
    console.error("Insights Generation Error:", error);
    res.status(500).json({ error: error.message || "Failed to generate business actionable insights" });
  }
});

/**
 * 3. PDF Parsing API using Gemini
 */
app.post("/api/parse-pdf", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== "string" || text.trim().length === 0) {
      res.status(400).json({ error: "No text has been extracted from this PDF statement." });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      // Return unconfigured warning so user knows to provide the key
      res.status(400).json({
        error: "Your Gemini API key is currently unconfigured or placeholder. A valid key in Settings > Secrets is required to parse arbitrary text-based bank statements securely with AI."
      });
      return;
    }

    const prompt = `You are a fin-tech documents parsing agent. Parse the following raw text extracted from a Nigerian bank or POS statement PDF.
Carefully identify and isolate each transaction row (credit or debit). 
For every transaction, identify and populate the following keys:
1. date: formatted exactly as YYYY-MM-DD.
2. description: narration, detail, remark, or narrative description of the transaction.
3. amount: a numeric value (use Positive numbers for deposit/credit/inflow/POS settlement, and Negative numbers for transfer-out/debit/wage/expense/withdrawal).
4. balance: running bank account balance if available or visible, otherwise omit or pass null.

Here is the extracted PDF statement text:
---
${text}
---

Structure the parsed ledger entries into a standard JSON payload format matching the response schema. If there are no valid transaction entries, return an empty list inside the "transactions" key.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are an automated, highly precise bank statement parser. Extract all payments, deposits, and settlement lines from the statement text, converting credits directly to positive floats and debits/fees to negative floats. Output in exact schema-compliant JSON format. Skip metadata headers but extract all transactions chronologically.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transactions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  date: { type: Type.STRING, description: "Format: YYYY-MM-DD" },
                  description: { type: Type.STRING },
                  amount: { type: Type.NUMBER, description: "Positive float for incoming, negative float for outgoing" },
                  balance: { type: Type.NUMBER, description: "Numeric running balance if visible in raw text" }
                },
                required: ["date", "description", "amount"]
              }
            }
          },
          required: ["transactions"]
        }
      }
    });

    const responseText = response.text || "{\"transactions\": []}";
    const responseData = JSON.parse(responseText);

    res.json({ transactions: responseData.transactions || [] });
  } catch (error: any) {
    console.error("PDF Parsing API Error:", error);
    res.status(500).json({ error: error.message || "Failed to parse PDF statement via Gemini" });
  }
});

/**
 * 3.5. Multi-format AI Analyzer API
 * Receives parsed row spreadsheet data, raw extracted text, or base64 scanned images
 * and uses gemini-3.5-flash to categorize transactions and generate plain English insights.
 */
app.post("/api/analyze", async (req, res) => {
  try {
    const { type, content } = req.body;
    
    const ai = getGeminiClient();
    if (!ai) {
      res.status(400).json({
        error: "Your Gemini API key is currently unconfigured. A valid key in Settings > Secrets is required to enable full financial analysis with AI."
      });
      return;
    }

    let contents: any;
    let textPrompt = "";

    if (type === 'array') {
      textPrompt = `Here is the parsed spreadsheet transaction row data in JSON format:\n\n${JSON.stringify(content)}`;
      contents = textPrompt;
    } else if (type === 'text') {
      textPrompt = `Here is the raw text extracted from the financial document:\n\n${content}`;
      contents = textPrompt;
    } else if (type === 'image') {
      textPrompt = "Here are the scanned bank statement page images. Please analyze them page-by-page.";
      const parts: any[] = [{ text: textPrompt }];
      
      if (Array.isArray(content)) {
        content.forEach((base64Img: string) => {
          parts.push({
            inlineData: {
              mimeType: "image/png",
              data: base64Img,
            },
          });
        });
      }
      contents = { parts };
    } else {
      res.status(400).json({ error: "Invalid data type specified for evaluation." });
      return;
    }

    const systemInstruction = `You are a financial analyst. You will receive transaction data (as JSON, raw text, or scanned bank statement images). Extract every transaction you can identify. For each transaction, output: date (YYYY-MM-DD), description, amount (positive for credit/revenue, negative for debit/expense), and category (one of: Sales Revenue, Supplier Payments, Rent, Salaries, Utilities, Loan Repayments, Transfers, Other).

Then compute: totalRevenue, totalExpenses, netCashFlow, expenseByCategory (object mapping category to total), and a 2-3 sentence plain-English insightSummary highlighting trends, anomalies, and one actionable recommendation.

Respond ONLY with valid JSON in this exact shape, no markdown, no code fences:
{
  "transactions": [
    {
      "date": "YYYY-MM-DD",
      "description": "string",
      "amount": number,
      "category": "string"
    }
  ],
  "totalRevenue": number,
  "totalExpenses": number,
  "netCashFlow": number,
  "expenseByCategory": {
    "Sales Revenue": number,
    "Supplier Payments": number,
    "Rent": number,
    "Salaries": number,
    "Utilities": number,
    "Loan Repayments": number,
    "Transfers": number,
    "Other": number
  },
  "insightSummary": "string"
}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: contents,
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            transactions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  date: { type: Type.STRING },
                  description: { type: Type.STRING },
                  amount: { type: Type.NUMBER },
                  category: { type: Type.STRING }
                },
                required: ["date", "description", "amount", "category"]
              }
            },
            totalRevenue: { type: Type.NUMBER },
            totalExpenses: { type: Type.NUMBER },
            netCashFlow: { type: Type.NUMBER },
            expenseByCategory: {
              type: Type.OBJECT,
              properties: {
                "Sales Revenue": { type: Type.NUMBER },
                "Supplier Payments": { type: Type.NUMBER },
                "Rent": { type: Type.NUMBER },
                "Salaries": { type: Type.NUMBER },
                "Utilities": { type: Type.NUMBER },
                "Loan Repayments": { type: Type.NUMBER },
                "Transfers": { type: Type.NUMBER },
                "Other": { type: Type.NUMBER }
              }
            },
            insightSummary: { type: Type.STRING }
          },
          required: ["transactions", "totalRevenue", "totalExpenses", "netCashFlow", "expenseByCategory", "insightSummary"]
        }
      }
    });

    const textOutput = response.text;
    res.json({ resultText: textOutput });
  } catch (error: any) {
    console.error("Analysis API Error:", error);
    res.status(500).json({ error: error.message || "Failed running AI analysis pipeline." });
  }
});

/**
 * 4. Health Check endpoint
 */
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", service: "BizPulse Server" });
});

/**
 * START VITE OR SERVE STATIC FILE PROCESS
 */
async function run() {
  if (process.env.NODE_ENV !== "production") {
    // Development server with Vite Hot Middleware
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Production serving compiled client bundle
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BizPulse backend running in ${process.env.NODE_ENV || "development"} mode on http://localhost:${PORT}`);
  });
}

run().catch((err) => {
  console.error("Failed to start BizPulse backend server:", err);
  process.exit(1);
});
