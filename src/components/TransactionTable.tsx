import React, { useState } from "react";
import { Transaction, TransactionCategory, TRANSACTION_CATEGORIES } from "../types";
import { Search, Filter, CheckCircle2, AlertCircle, HelpCircle, ChevronLeft, ChevronRight, Edit2 } from "lucide-react";

interface TransactionTableProps {
  transactions: Transaction[];
  onCorrectCategory: (id: string, newCategory: TransactionCategory) => void;
  currencySymbol: string;
}

export default function TransactionTable({
  transactions,
  onCorrectCategory,
  currencySymbol,
}: TransactionTableProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("All");
  const [selectedFlowFilter, setSelectedFlowFilter] = useState<string>("All"); // "All", "In" (credit), "Out" (debit)
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 8;

  // Formatting helper for currency
  const formatAmount = (val: number) => {
    const isPositive = val >= 0;
    const absVal = Math.abs(val).toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `${isPositive ? "+" : "-"}${currencySymbol}${absVal}`;
  };

  // Filter logic
  const filteredTransactions = transactions.filter((tx) => {
    const matchesSearch = tx.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategoryFilter === "All" || tx.category === selectedCategoryFilter;
    
    let matchesFlow = true;
    if (selectedFlowFilter === "In") {
      matchesFlow = tx.category === "Sales Revenue" || tx.amount > 0;
    } else if (selectedFlowFilter === "Out") {
      matchesFlow = tx.category !== "Sales Revenue" || tx.amount < 0;
    }

    return matchesSearch && matchesCategory && matchesFlow;
  });

  // Pagination logic
  const totalItems = filteredTransactions.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedTransactions = filteredTransactions.slice(startIndex, startIndex + itemsPerPage);

  const getCategoryColor = (cat: TransactionCategory) => {
    switch (cat) {
      case "Sales Revenue":
        return "bg-emerald-50 text-emerald-700 border-emerald-100";
      case "Supplier Payments":
        return "bg-rose-50 text-rose-700 border-rose-100";
      case "Rent":
        return "bg-amber-50 text-amber-700 border-amber-100";
      case "Salaries":
        return "bg-violet-50 text-violet-700 border-violet-100";
      case "Utilities":
        return "bg-blue-50 text-blue-700 border-blue-100";
      case "Loan Repayments":
        return "bg-orange-50 text-orange-700 border-orange-100";
      case "Transfers":
        return "bg-slate-100 text-slate-700 border-slate-200";
      default:
        return "bg-slate-50 text-slate-500 border-slate-100";
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden" id="bizpulse-transaction-table">
      {/* Table Filters Header */}
      <div className="p-5 border-b border-slate-100 bg-slate-50/50 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-slate-900 text-base">Transactions Ledger</h3>
            <p className="text-xs text-slate-500">
              Audit descriptions and reclassify categories using the selector menus
            </p>
          </div>
          <span className="text-xs bg-slate-200 text-slate-700 px-2.5 py-1 rounded-full font-medium w-fit">
            Showing {totalItems} transactions
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search descriptions..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-slate-400 text-slate-800"
            />
          </div>

          {/* Category Filter */}
          <div className="relative flex items-center">
            <Filter className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
            <select
              value={selectedCategoryFilter}
              onChange={(e) => {
                setSelectedCategoryFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-slate-400 text-slate-800 appearance-none cursor-pointer"
            >
              <option value="All">All Categories</option>
              {TRANSACTION_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Flow Filter */}
          <div className="relative flex items-center">
            <HelpCircle className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
            <select
              value={selectedFlowFilter}
              onChange={(e) => {
                setSelectedFlowFilter(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-slate-400 text-slate-800 appearance-none cursor-pointer"
            >
              <option value="All">All Cash Flows</option>
              <option value="In">Inflows (Credits)</option>
              <option value="Out">Outflows (Debits)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Actual Data Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/20 text-slate-500 text-xs font-semibold tracking-wider">
              <th className="px-5 py-3.5">Date</th>
              <th className="px-5 py-3.5">Description</th>
              <th className="px-5 py-3.5 text-right">Amount</th>
              <th className="px-5 py-3.5 text-center">Category Reclassification</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {paginatedTransactions.length > 0 ? (
              paginatedTransactions.map((tx) => {
                const isCredit = tx.category === "Sales Revenue" || tx.amount >= 0;
                return (
                  <tr key={tx.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-4 whitespace-nowrap font-mono text-xs text-slate-500">
                      {tx.date}
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-medium text-slate-800 line-clamp-2 md:max-w-md">
                        {tx.description}
                      </div>
                    </td>
                    <td className={`px-5 py-4 text-right font-mono font-medium whitespace-nowrap ${
                      isCredit ? "text-emerald-600" : "text-rose-600"
                    }`}>
                      {formatAmount(tx.amount)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <select
                          value={tx.category}
                          onChange={(e) => onCorrectCategory(tx.id, e.target.value as TransactionCategory)}
                          className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg border focus:outline-none focus:ring-2 focus:ring-slate-300 cursor-pointer ${getCategoryColor(
                            tx.category
                          )}`}
                          aria-label="Correct Category"
                        >
                          {TRANSACTION_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                        {tx.isUserCorrected ? (
                          <span
                            title="Reclassified by you (BizPulse remembers this description for future uploads)"
                            className="text-emerald-500"
                            aria-label="Reclassified by you"
                          >
                            <CheckCircle2 className="h-4 w-4 fill-emerald-100" />
                          </span>
                        ) : (
                          <span title="AI Classified" className="text-slate-300">
                            <Edit2 className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={4} className="px-5 py-12 text-center text-slate-500">
                  <AlertCircle className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="font-semibold text-slate-700">No matching transactions found</p>
                  <p className="text-xs text-slate-400 mt-1">Try relaxing filters or uploading a CSV file</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Page {currentPage} of {totalPages} (Showing {startIndex + 1} - {Math.min(startIndex + itemsPerPage, totalItems)} of {totalItems} items)
          </p>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCurrentPage((c) => Math.max(c - 1, 1))}
              disabled={currentPage === 1}
              className="p-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Previous Page"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => setCurrentPage((c) => Math.min(c + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="p-1.5 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
              aria-label="Next Page"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
