import Papa from "papaparse";
import * as XLSX from "xlsx";
import { Transaction } from "../types";

/**
 * Robust handler to parse any 2-dimensional spreadsheet row representation (CSV / Excel)
 * automatically aligning with standard spreadsheet structures & Nigerian MSME bank outputs.
 */
export function parseSpreadsheetRows(rows: any[][]): Transaction[] {
  if (rows.length < 2) return [];

  // Parse headers by lowering and trimming each header label
  const headers = rows[0].map((h) => String(h || "").toLowerCase().trim());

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

  // Fallbacks if columns are not auto-detected
  if (dateIdx === -1) dateIdx = 0;
  if (descIdx === -1) descIdx = Math.min(1, headers.length - 1);
  if (amtIdx === -1 && debIdx === -1 && credIdx === -1) {
    const amtLabelIdx = headers.findIndex((h) => h.includes("tx") || h.includes("money") || h.includes("volume"));
    if (amtLabelIdx !== -1) {
      amtIdx = amtLabelIdx;
    } else {
      amtIdx = Math.min(2, headers.length - 1);
    }
  }

  const transactions: Transaction[] = [];

  for (let i = 1; i < rows.length; i++) {
    const columns = rows[i];
    if (!columns || columns.length === 0) continue;
    
    // Check if the whole row is empty space
    if (columns.every((cell) => cell === undefined || cell === null || String(cell).trim() === "")) {
      continue;
    }

    // Extract Date
    let dateStr = columns[dateIdx];
    let dateVal = String(dateStr || "").trim();

    if (!dateVal) {
      dateVal = new Date().toISOString().split("T")[0];
    } else {
      try {
        // Handle Excel numeric date serials (e.g. 45000 is some day in 2023)
        if (!isNaN(Number(dateVal)) && Number(dateVal) > 30000 && Number(dateVal) < 60000) {
          const excelEpoch = new Date(1899, 11, 30);
          const tempDate = new Date(excelEpoch.getTime() + Number(dateVal) * 24 * 60 * 60 * 1000);
          dateVal = tempDate.toISOString().split("T")[0];
        } else {
          // Normalize slashes and dots to hyphens
          if (dateVal.includes("/")) {
            const parts = dateVal.split("/");
            if (parts.length === 3) {
              if (parts[0].length === 4) {
                dateVal = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
              } else {
                dateVal = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
              }
            }
          } else if (dateVal.includes(".")) {
            const parts = dateVal.split(".");
            if (parts.length === 3) {
              if (parts[0].length === 4) {
                dateVal = `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`;
              } else {
                dateVal = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
              }
            }
          }
          
          const d = new Date(dateVal);
          if (isNaN(d.getTime())) {
            dateVal = new Date().toISOString().split("T")[0];
          } else {
            dateVal = d.toISOString().split("T")[0];
          }
        }
      } catch (e) {
        dateVal = new Date().toISOString().split("T")[0];
      }
    }

    // Extract Description
    let descriptionVal = String(columns[descIdx] || "").trim();
    if (!descriptionVal) {
      descriptionVal = amountValFromRow(columns, amtIdx, debIdx, credIdx) >= 0 
        ? "POS INBOUND SETTLEMENT" 
        : "OUTBOUND LEDGER WIRE OUT";
    }

    // Extract Amount (Debit or Credit)
    const amountVal = amountValFromRow(columns, amtIdx, debIdx, credIdx);

    // Extract Running Balance
    let balanceVal: number | undefined = undefined;
    if (balIdx !== -1 && columns[balIdx] !== undefined && columns[balIdx] !== null) {
      const cleanBal = String(columns[balIdx]).replace(/[^0-9.-]/g, "");
      balanceVal = parseFloat(cleanBal) || undefined;
    }

    transactions.push({
      id: `tx-parsed-${i}-${Math.random().toString(36).substring(2, 6)}`,
      date: dateVal,
      description: descriptionVal,
      amount: amountVal,
      balance: balanceVal,
      category: "Miscellaneous",
    });
  }

  // Sort chronologically
  return transactions.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

/**
 * Helper to extract numeric transaction value based on single amount or credit/debit dual columns
 */
function amountValFromRow(columns: any[], amtIdx: number, debIdx: number, credIdx: number): number {
  if (amtIdx !== -1 && columns[amtIdx] !== undefined && columns[amtIdx] !== null) {
    const cleanAmt = String(columns[amtIdx]).replace(/[^0-9.-]/g, "");
    return parseFloat(cleanAmt) || 0;
  }

  const debCell = debIdx !== -1 && columns[debIdx] !== undefined && columns[debIdx] !== null ? String(columns[debIdx]).replace(/[^0-9.-]/g, "") : "";
  const credCell = credIdx !== -1 && columns[credIdx] !== undefined && columns[credIdx] !== null ? String(columns[credIdx]).replace(/[^0-9.-]/g, "") : "";
  
  const cleanDeb = parseFloat(debCell) || 0;
  const cleanCred = parseFloat(credCell) || 0;

  if (cleanCred > 0) {
    return cleanCred;
  } else if (cleanDeb > 0) {
    return -cleanDeb;
  }
  return 0;
}

/**
 * Parses a loaded CSV string using the robust PapaParse library
 */
export function parseCSVWithPapa(csvString: string): Transaction[] {
  const result = Papa.parse(csvString, {
    skipEmptyLines: "greedy",
    header: false,
  });

  if (!result.data || result.data.length === 0) {
    throw new Error("No data found in parsed CSV content");
  }

  return parseSpreadsheetRows(result.data as any[][]);
}

/**
 * Reads binary buffer content from XLSX/XLS files and parses sheet rows
 */
export function parseExcelArrayBuffer(arrayBuffer: ArrayBuffer): Transaction[] {
  const workbook = XLSX.read(arrayBuffer, { type: "array" });
  if (workbook.SheetNames.length === 0) {
    throw new Error("Excel workbook contains no sheets");
  }

  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  
  // Convert worksheet to raw headers + rows matrix
  const rows = XLSX.utils.sheet_to_json<any[]>(worksheet, { header: 1 });
  if (rows.length === 0) {
    throw new Error("Excel sheet is completely empty");
  }

  return parseSpreadsheetRows(rows);
}
