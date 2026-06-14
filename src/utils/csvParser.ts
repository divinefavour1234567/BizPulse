import { Transaction } from "../types";

/**
 * Parses double-quote qualified CSV spreadsheet rows efficiently
 */
export function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let currentWord = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(currentWord.trim());
      currentWord = "";
    } else {
      currentWord += char;
    }
  }
  result.push(currentWord.trim());
  return result;
}

/**
 * Parses a generic bank statement or POS settlement CSV
 */
export function parseFinancialCSV(csvText: string): Transaction[] {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) return [];

  // Parse headers
  const headers = parseCSVLine(lines[0]).map((h) => h.toLowerCase().trim());

  // Find column indexes based on typical Nigerian bank outputs & POS settlement structures
  let dateIdx = -1;
  let descIdx = -1;
  let amtIdx = -1;
  let debIdx = -1;
  let credIdx = -1;
  let balIdx = -1;

  headers.forEach((h, idx) => {
    if (h.includes("date") || h.includes("trans_date") || h.includes("value date")) {
      if (dateIdx === -1) dateIdx = idx;
    } else if (
      h.includes("desc") ||
      h.includes("narrat") ||
      h.includes("remark") ||
      h.includes("details") ||
      h.includes("memo") ||
      h.includes("particular")
    ) {
      if (descIdx === -1) descIdx = idx;
    } else if (h === "amount" || h === "amt" || h.includes("value")) {
      if (amtIdx === -1) amtIdx = idx;
    } else if (h.includes("debit") || h.includes("dr") || h.includes("withdrawal") || h.includes("out")) {
      if (debIdx === -1) debIdx = idx;
    } else if (h.includes("credit") || h.includes("cr") || h.includes("deposit") || h.includes("deposit amount") || h.includes("in")) {
      if (credIdx === -1) credIdx = idx;
    } else if (h.includes("bal") || h.includes("ledger")) {
      if (balIdx === -1) balIdx = idx;
    }
  });

  // Fallbacks if not detected
  if (dateIdx === -1) dateIdx = 0;
  if (descIdx === -1) descIdx = Math.min(1, headers.length - 1);
  if (amtIdx === -1 && debIdx === -1 && credIdx === -1) {
    // Search for any column containing numeric looking terms
    const amtLabelIdx = headers.findIndex((h) => h.includes("tx") || h.includes("money") || h.includes("volume"));
    if (amtLabelIdx !== -1) {
      amtIdx = amtLabelIdx;
    } else {
      amtIdx = Math.min(2, headers.length - 1);
    }
  }

  const transactions: Transaction[] = [];

  for (let i = 1; i < lines.length; i++) {
    const columns = parseCSVLine(lines[i]);
    if (columns.length < Math.max(dateIdx, descIdx) + 1) continue;

    // Extract Date
    let dateVal = columns[dateIdx] || new Date().toISOString().split("T")[0];
    // Standardize date syntax (normalize slashes to hyphens)
    try {
      if (dateVal.includes("/")) {
        const parts = dateVal.split("/");
        if (parts.length === 3) {
          // If first block has 4 characters, it's YYYY/MM/DD
          if (parts[0].length === 4) {
            dateVal = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
          } else {
            // Assume DD/MM/YYYY
            dateVal = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
          }
        }
      }
      // Quick validity check
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) {
        dateVal = new Date().toISOString().split("T")[0];
      } else {
        dateVal = d.toISOString().split("T")[0];
      }
    } catch (e) {
      dateVal = new Date().toISOString().split("T")[0];
    }

    // Extract Description
    const descriptionVal = columns[descIdx] || "POS TRANSFER OR DEPOSIT";

    // Extract Amount (Debit or Credit)
    let amountVal = 0;
    if (amtIdx !== -1 && columns[amtIdx]) {
      const cleanAmt = columns[amtIdx].replace(/[^0-9.-]/g, "");
      amountVal = parseFloat(cleanAmt) || 0;
    } else {
      // Use debit and credit columns
      const cleanDeb = debIdx !== -1 && columns[debIdx] ? parseFloat(columns[debIdx].replace(/[^0-9.-]/g, "")) || 0 : 0;
      const cleanCred = credIdx !== -1 && columns[credIdx] ? parseFloat(columns[credIdx].replace(/[^0-9.-]/g, "")) || 0 : 0;

      if (cleanCred > 0) {
        amountVal = cleanCred;
      } else if (cleanDeb > 0) {
        amountVal = -cleanDeb;
      }
    }

    // Extract Running Balance
    let balanceVal: number | undefined = undefined;
    if (balIdx !== -1 && columns[balIdx]) {
      const cleanBal = columns[balIdx].replace(/[^0-9.-]/g, "");
      balanceVal = parseFloat(cleanBal) || undefined;
    }

    transactions.push({
      id: `tx-csv-${i}-${Date.now().toString().slice(-4)}`,
      date: dateVal,
      description: descriptionVal,
      amount: amountVal,
      balance: balanceVal,
      category: "Miscellaneous", // categorized later dynamically
    });
  }

  // Sort chronologically (oldest first for ledgers)
  return transactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}
