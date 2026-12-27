import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Pagination } from '../common/Pagination';
import { usePagination } from '../../utils/usePagination';
import {
  X,
  RotateCcw,
  Users,
  Receipt,
  Search,
  ChevronDown,
  ChevronUp,
  FileText,
  Phone,
  PackageCheck
} from 'lucide-react';

const normalizeDate = (rawDate) => {
  if (!rawDate) return '';
  if (typeof rawDate === 'string') return rawDate.split('T')[0];
  try {
    return new Date(rawDate).toISOString().split('T')[0];
  } catch {
    return '';
  }
};

const getTodayStrFromData = (returns = []) => {
  const d = new Date();
  const local = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (returns.some(r => normalizeDate(r.date) === local)) return local;
  return local;
};

const getDaysAgoStr = (baseStr, daysAgo) => {
  const d = new Date(baseStr);
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const SalesReturnBreakdownModal = ({
  isOpen,
  onClose,
  initialTimeframe = 'ALL',
  initialDateFrom = '',
  initialDateTo = '',
  customerReturns = [],
  customers = [],
  onSelectCustomerKhata
}) => {
  const PAGE_SIZE = 10;
  const [modalTimeframe, setModalTimeframe] = useState(initialTimeframe || 'ALL');
  const [dateFrom, setDateFrom] = useState(initialDateFrom || '');
  const [dateTo, setDateTo] = useState(initialDateTo || '');
  const [activeTab, setActiveTab] = useState('CUSTOMERS'); // 'CUSTOMERS' | 'ALL_ENTRIES'
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCity, setSelectedCity] = useState('ALL');
  const [expandedState, setExpandedState] = useState({ key: null, resetKey: '' });
  const bodyRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setModalTimeframe(initialTimeframe || 'ALL');
    setDateFrom(initialDateFrom || '');
    setDateTo(initialDateTo || '');
  }, [isOpen, initialTimeframe, initialDateFrom, initialDateTo]);

  const handleTimeframeClick = (mode) => {
    setModalTimeframe(mode);
    const today = getTodayStrFromData(customerReturns);
    if (mode === 'DAY') {
      setDateFrom(today);
      setDateTo(today);
    } else if (mode === 'WEEK') {
      setDateFrom(getDaysAgoStr(today, 7));
      setDateTo(today);
    } else if (mode === 'MONTH') {
      setDateFrom(getDaysAgoStr(today, 30));
      setDateTo(today);
    } else {
      setDateFrom('');
      setDateTo('');
    }
  };

  const handleManualDate = (from, to) => {
    setModalTimeframe('MANUAL');
    setDateFrom(from);
    setDateTo(to);
  };

  const custMap = useMemo(() => {
    return new Map((customers || []).map(c => [c.id, c]));
  }, [customers]);

  const periodFilteredReturns = useMemo(() => {
    return (customerReturns || []).filter(ret => {
      if (modalTimeframe === 'ALL') return true;
      const d = normalizeDate(ret.date);
      if (!d) return false;
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
  }, [customerReturns, modalTimeframe, dateFrom, dateTo]);

  const enrichedEntries = useMemo(() => {
    return periodFilteredReturns
      .map((ret, idx) => {
        const cust = ret.customerId ? custMap.get(ret.customerId) : null;
        const displayName = cust
          ? (cust.shopName ? `${cust.shopName}${cust.shopkeeperName ? ` (${cust.shopkeeperName})` : ''}` : cust.shopkeeperName)
          : (ret.customerName || 'Customer');
        const city = cust?.city || ret.city || '—';
        const phone = cust?.phone || '';
        return {
          ...ret,
          sn: idx + 1,
          dateStr: normalizeDate(ret.date),
          displayName,
          shopName: cust?.shopName || ret.customerName || 'Customer',
          city,
          phone,
          quantity: Number(ret.quantity) || 0,
          unitPrice: Number(ret.unitPrice) || 0,
          totalAmount: Number(ret.totalAmount) || 0,
          customerObj: cust
        };
      })
      .sort((a, b) => new Date(b.dateStr || 0) - new Date(a.dateStr || 0));
  }, [periodFilteredReturns, custMap]);

  const availableCities = useMemo(() => {
    const set = new Set();
    enrichedEntries.forEach(e => {
      if (e.city && e.city !== '—') set.add(e.city.trim());
    });
    return Array.from(set).sort();
  }, [enrichedEntries]);

  const filteredEntries = useMemo(() => {
    const q = (searchTerm || '').toLowerCase().trim();
    return enrichedEntries.filter(e => {
      if (selectedCity !== 'ALL' && e.city?.toLowerCase() !== selectedCity.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        e.displayName?.toLowerCase().includes(q) ||
        e.city?.toLowerCase().includes(q) ||
        e.returnSlipNo?.toLowerCase().includes(q) ||
        e.articleNo?.toLowerCase().includes(q) ||
        e.articleName?.toLowerCase().includes(q) ||
        e.reason?.toLowerCase().includes(q) ||
        String(e.totalAmount).includes(q)
      );
    });
  }, [enrichedEntries, searchTerm, selectedCity]);

  const customerSummary = useMemo(() => {
    const groups = {};
    filteredEntries.forEach(entry => {
      const key = entry.customerId ? `id-${entry.customerId}` : `name-${entry.displayName}`;
      if (!groups[key]) {
        groups[key] = {
          key,
          customerId: entry.customerId,
          customerObj: entry.customerObj,
          displayName: entry.displayName,
          city: entry.city,
          phone: entry.phone,
          totalAmount: 0,
          totalQty: 0,
          entriesCount: 0,
          entries: [],
          lastDate: entry.dateStr
        };
      }
      groups[key].totalAmount += entry.totalAmount;
      groups[key].totalQty += entry.quantity;
      groups[key].entriesCount += 1;
      groups[key].entries.push(entry);
      if (!groups[key].lastDate || new Date(entry.dateStr || 0) > new Date(groups[key].lastDate || 0)) {
        groups[key].lastDate = entry.dateStr;
      }
    });
    return Object.values(groups).sort((a, b) => b.totalAmount - a.totalAmount);
  }, [filteredEntries]);

  const totalReturnAmount = useMemo(
    () => filteredEntries.reduce((sum, e) => sum + e.totalAmount, 0),
    [filteredEntries]
  );
  const totalReturnQty = useMemo(
    () => filteredEntries.reduce((sum, e) => sum + e.quantity, 0),
    [filteredEntries]
  );

  const activeItems = activeTab === 'CUSTOMERS' ? customerSummary : filteredEntries;
  const paginationResetKey = `${isOpen}|${modalTimeframe}|${dateFrom}|${dateTo}|${activeTab}|${searchTerm}|${selectedCity}`;
  const expandedCustId = expandedState.resetKey === paginationResetKey ? expandedState.key : null;
  const {
    currentPage,
    startIndex,
    paginatedItems,
    setCurrentPage
  } = usePagination(activeItems, PAGE_SIZE, paginationResetKey);

  const handlePageChange = (nextPage) => {
    setCurrentPage(nextPage);
    setExpandedState({ key: null, resetKey: paginationResetKey });
    bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!isOpen) return null;

  const activeTimeframeBadge =
    modalTimeframe === 'DAY' ? 'Daily (Today)' :
    modalTimeframe === 'WEEK' ? 'Weekly (7 Days)' :
    modalTimeframe === 'MONTH' ? 'Monthly (30 Days)' :
    modalTimeframe === 'YEAR' ? 'Yearly' :
    modalTimeframe === 'MANUAL' ? `${dateFrom || 'Start'} to ${dateTo || 'End'}` :
    'All-Time';

  const uniqueCustomersCount = customerSummary.length;
  const totalSlipsCount = filteredEntries.length;

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200/80 dark:border-rose-800 text-rose-600 dark:text-rose-400 flex items-center justify-center shadow-2xs shrink-0">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Sales Return Breakdown (Maal Wapsi)
                </h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300/60 dark:border-slate-700">
                  {activeTimeframeBadge}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kis kis shopkeeper / party ne kitna maal wapas (return) kiya uska Day / Week / Month hisaab
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-2">
            {/* Day / Week / Month / All Switcher */}
            <div className="flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
              {[
                { id: 'DAY', label: 'Daily' },
                { id: 'WEEK', label: 'Weekly' },
                { id: 'MONTH', label: 'Monthly' },
                { id: 'ALL', label: 'All-Time' }
              ].map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleTimeframeClick(t.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    modalTimeframe === t.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 2. Top Metric KPI Cards */}
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/30 dark:bg-slate-900/40">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="bg-white dark:bg-slate-800/80 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                Total Sales Return Amount
              </span>
              <div className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-1">
                Rs. {Math.round(totalReturnAmount).toLocaleString('en-US')}
              </div>
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Credited back to customer Khatas
              </span>
            </div>

            <div className="bg-white dark:bg-slate-800/80 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                Returned Quantity (Pieces)
              </span>
              <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
                {totalReturnQty.toLocaleString('en-US')} <span className="text-sm font-semibold text-slate-500 dark:text-slate-400 font-sans">pcs</span>
              </div>
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Across {totalSlipsCount} return voucher{totalSlipsCount === 1 ? '' : 's'}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-800/80 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
              <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                Customers Returning Maal
              </span>
              <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
                {uniqueCustomersCount} <span className="text-sm font-semibold text-slate-500 dark:text-slate-400 font-sans">Shops / Parties</span>
              </div>
              <span className="text-[10px] text-slate-400 mt-0.5 block">
                Avg. Rs. {uniqueCustomersCount > 0 ? Math.round(totalReturnAmount / uniqueCustomersCount).toLocaleString() : 0} per shop
              </span>
            </div>
          </div>
        </div>

        {/* 3. Filter Bar & Tab Navigation */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl self-start">
            <button
              type="button"
              onClick={() => setActiveTab('CUSTOMERS')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'CUSTOMERS'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Customers Summary</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-200">
                {uniqueCustomersCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ALL_ENTRIES')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'ALL_ENTRIES'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>All Return Slips</span>
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 dark:bg-slate-600 text-slate-700 dark:text-slate-200">
                {totalSlipsCount}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Custom Date Inputs */}
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300">
              <input
                type="date"
                value={dateFrom}
                onChange={e => handleManualDate(e.target.value, dateTo)}
                className="bg-transparent text-slate-700 dark:text-slate-200 outline-hidden text-xs cursor-pointer"
                title="From Date"
              />
              <span className="text-slate-400">to</span>
              <input
                type="date"
                value={dateTo}
                onChange={e => handleManualDate(dateFrom, e.target.value)}
                className="bg-transparent text-slate-700 dark:text-slate-200 outline-hidden text-xs cursor-pointer"
                title="To Date"
              />
            </div>

            <div className="relative flex-1 sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search customer, slip #, article..."
                className="w-full pl-8.5 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-hidden focus:border-slate-400"
              />
            </div>

            {availableCities.length > 1 && (
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs rounded-xl border border-slate-200 dark:border-slate-700 focus:outline-hidden cursor-pointer"
              >
                <option value="ALL">All Cities ({availableCities.length})</option>
                {availableCities.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* 4. Modal Body */}
        <div ref={bodyRef} className="flex-1 overflow-y-auto p-4 sm:p-5">
          {filteredEntries.length === 0 ? (
            <div className="text-center py-12 text-slate-400 dark:text-slate-500">
              <RotateCcw className="w-10 h-10 mx-auto mb-2.5 opacity-40" />
              <p className="text-sm font-semibold">Koi Sales Return Record Nahi Mila</p>
              <p className="text-xs mt-0.5">Selected timeframe ({activeTimeframeBadge}) ya filter mein koi Maal Wapsi nahi hai.</p>
            </div>
          ) : activeTab === 'CUSTOMERS' ? (
            <div className="space-y-3">
              {paginatedItems.map((group, idx) => {
                const isExpanded = expandedCustId === group.key;
                return (
                  <div
                    key={group.key}
                    className="bg-white dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-slate-300 dark:hover:border-slate-700 transition-colors shadow-2xs"
                  >
                    <div className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center font-mono font-bold text-xs shrink-0 mt-0.5">
                          #{startIndex + idx + 1}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900 dark:text-white text-sm">
                              {group.displayName}
                            </span>
                            {group.city && group.city !== '—' && (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                {group.city}
                              </span>
                            )}
                            {group.phone && (
                              <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
                                <Phone className="w-3 h-3" />
                                {group.phone}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                            <span>{group.entriesCount} Return{group.entriesCount > 1 ? 's' : ''}</span>
                            <span>•</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-300">{group.totalQty.toLocaleString()} pcs</span>
                            <span>•</span>
                            <span>Last Return: {group.lastDate || '—'}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-100 dark:border-slate-800">
                        <div className="text-right">
                          <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider block">
                            Total Returned
                          </span>
                          <span className="text-base sm:text-lg font-bold font-mono text-rose-600 dark:text-rose-400">
                            Rs. {Math.round(group.totalAmount).toLocaleString('en-US')}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {group.customerObj && typeof onSelectCustomerKhata === 'function' && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectCustomerKhata(group.customerObj);
                                onClose();
                              }}
                              className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 transition-colors flex items-center gap-1 cursor-pointer"
                              title="Open Customer Khata Statement"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Khata</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setExpandedState(prev => ({
                              key: prev.resetKey === paginationResetKey && prev.key === group.key ? null : group.key,
                              resetKey: paginationResetKey
                            }))}
                            className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-700/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <span>View Items ({group.entriesCount})</span>
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="border-t border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-900/40 p-3 sm:p-4">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="text-slate-400 dark:text-slate-500 border-b border-slate-200 dark:border-slate-800 font-semibold">
                                <th className="pb-2">Date</th>
                                <th className="pb-2">Slip #</th>
                                <th className="pb-2">Article</th>
                                <th className="pb-2 text-right">Qty</th>
                                <th className="pb-2 text-right">Rate</th>
                                <th className="pb-2">Reason</th>
                                <th className="pb-2 text-center">Stock</th>
                                <th className="pb-2 text-right">Amount (PKR)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                              {group.entries.map((ent, rIdx) => (
                                <tr key={ent.id || rIdx} className="text-slate-700 dark:text-slate-300">
                                  <td className="py-2 font-mono whitespace-nowrap">{ent.dateStr || '—'}</td>
                                  <td className="py-2 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                    {ent.returnSlipNo || ent.id}
                                  </td>
                                  <td className="py-2">
                                    <div className="font-semibold text-slate-900 dark:text-white">{ent.articleNo}</div>
                                    {ent.articleName && <div className="text-[10px] text-slate-400 truncate max-w-[180px]">{ent.articleName}</div>}
                                  </td>
                                  <td className="py-2 text-right font-mono font-semibold">{ent.quantity} pcs</td>
                                  <td className="py-2 text-right font-mono text-slate-500">Rs. {Math.round(ent.unitPrice).toLocaleString()}</td>
                                  <td className="py-2 text-slate-500 dark:text-slate-400 max-w-[160px] truncate">{ent.reason || 'General Maal Wapsi'}</td>
                                  <td className="py-2 text-center">
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold ${
                                      ent.restoreStock
                                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                                    }`}>
                                      <PackageCheck className="w-3 h-3" />
                                      {ent.restoreStock ? 'Restored' : 'No Stock'}
                                    </span>
                                  </td>
                                  <td className="py-2 text-right font-mono font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                                    Rs. {Math.round(ent.totalAmount).toLocaleString('en-US')}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-3 text-center w-10">#</th>
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Slip #</th>
                    <th className="py-3 px-3">Customer / Shop</th>
                    <th className="py-3 px-3">Article</th>
                    <th className="py-3 px-3 text-right">Qty</th>
                    <th className="py-3 px-3">Reason</th>
                    <th className="py-3 px-3 text-right">Amount (PKR)</th>
                    <th className="py-3 px-3 text-center w-16">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {paginatedItems.map((ent, idx) => (
                    <tr key={ent.id || idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3 text-center font-mono text-slate-400">{startIndex + idx + 1}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">{ent.dateStr || '—'}</td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">{ent.returnSlipNo || ent.id}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">{ent.displayName}</div>
                        {ent.city && ent.city !== '—' && <div className="text-[10px] text-slate-400">{ent.city}</div>}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{ent.articleNo}</span>
                        {ent.articleName && <div className="text-[10px] text-slate-400 truncate max-w-[160px]">{ent.articleName}</div>}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {ent.quantity} pcs
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 max-w-[160px] truncate">
                        {ent.reason || 'General Maal Wapsi'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap">
                        Rs. {Math.round(ent.totalAmount).toLocaleString('en-US')}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {ent.customerObj && typeof onSelectCustomerKhata === 'function' ? (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectCustomerKhata(ent.customerObj);
                              onClose();
                            }}
                            className="text-blue-600 dark:text-blue-400 hover:underline font-semibold text-[11px] cursor-pointer"
                          >
                            Khata
                          </button>
                        ) : (
                          <span className="text-slate-300 dark:text-slate-700">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 dark:bg-slate-800/80 font-bold border-t-2 border-slate-300 dark:border-slate-700">
                  <tr>
                    <td colSpan="5" className="py-3 px-3 text-right text-slate-900 dark:text-white">
                      Total ({totalSlipsCount} Return Slips):
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-slate-900 dark:text-white">
                      {totalReturnQty.toLocaleString()} pcs
                    </td>
                    <td></td>
                    <td className="py-3 px-3 text-right font-mono text-rose-600 dark:text-rose-400 text-sm">
                      Rs. {Math.round(totalReturnAmount).toLocaleString('en-US')}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>

        {/* Pagination (10 per page) */}
        {activeItems.length > 0 && (
          <Pagination
            currentPage={currentPage}
            totalItems={activeItems.length}
            pageSize={PAGE_SIZE}
            onPageChange={handlePageChange}
            itemLabel={activeTab === 'CUSTOMERS' ? 'customers' : 'return slips'}
          />
        )}

        {/* 5. Footer */}
        <div className="p-3.5 sm:p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 flex items-center justify-between">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Showing {totalSlipsCount} return voucher{totalSlipsCount === 1 ? '' : 's'} across {uniqueCustomersCount} customer account{uniqueCustomersCount === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 dark:bg-slate-800 text-white rounded-xl text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
