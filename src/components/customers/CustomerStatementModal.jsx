import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  X,
  Download,
  Truck,
  Wallet,
  Pencil,
  MoreVertical,
  Trash2,
  AlertTriangle,
  Check,
  Loader2,
  ReceiptText,
  RotateCcw,
  Store
} from 'lucide-react';
import { downloadCustomerKhataPDF, formatCleanBillNo } from '../../utils/pdfGenerator';
import { computeCustomerKhataSummary } from '../../utils/customerLedger';
import { resolveBillSource, getBillSourceBadgeClass } from '../../utils/billValidation';
import { Pagination } from '../common/Pagination';

export const CustomerStatementModal = () => {
  const { 
    customers = [],
    selectedCustomerKhata, 
    setSelectedCustomerKhata, 
    setSelectedCustomerForPayment,
    setIsRecordCustomerPaymentOpen,
    setIsNewOutwardOpen,
    setSelectedCustomerForBill,
    setSelectedDispatchForBill,
    setEditingCustomer,
    setIsEditCustomerOpen,
    updateCustomer,
    updateCustomerPayment,
    deleteCustomerPayment,
    updateOutward,
    deleteOutward,
    outward = [], 
    customerPayments = [],
    customerReturns = [],
    deleteCustomerReturn,
    setIsRecordMaalWapsiOpen,
    setSelectedCustomerForWapsi,
    canEdit,
    canDelete,
    isViewer,
    isAdmin
  } = useApp();

  const [activeTab, setActiveTab] = useState('LEDGER'); // 'LEDGER' | 'DISPATCHES' | 'PAYMENTS'
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [ledgerPage, setLedgerPage] = useState(1);
  const [dispPage, setDispPage] = useState(1);
  const [payPage, setPayPage] = useState(1);
  const pageSize = 12;

  useEffect(() => {
    setSourceFilter('ALL');
    setLedgerPage(1);
    setDispPage(1);
    setPayPage(1);
  }, [selectedCustomerKhata?.id]);

  // 3-Dots Action Dropdown state
  const [activeDropdown, setActiveDropdown] = useState(null); // { id, type, item, top, left }

  // Edit and Delete Modal states
  const [editingEntry, setEditingEntry] = useState(null); // { type: 'PAYMENT' | 'DISPATCH' | 'OPENING', item }
  const [editForm, setEditForm] = useState({
    amount: '',
    date: '',
    paymentMethod: 'Cash Receipt',
    refNo: '',
    notes: '',
    destination: '',
    gatePassNo: ''
  });
  const [deletingEntry, setDeletingEntry] = useState(null); // { type: 'PAYMENT' | 'DISPATCH', item }
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');

  // Close dropdown on outside click, window resize or scroll
  useEffect(() => {
    const handleClose = (e) => {
      if (e?.target?.closest?.('.customer-statement-action-menu')) return;
      setActiveDropdown(null);
    };
    if (activeDropdown) {
      document.addEventListener('click', handleClose);
      window.addEventListener('resize', handleClose);
      window.addEventListener('scroll', handleClose, true);
    }
    return () => {
      document.removeEventListener('click', handleClose);
      window.removeEventListener('resize', handleClose);
      window.removeEventListener('scroll', handleClose, true);
    };
  }, [activeDropdown]);

  if (!selectedCustomerKhata) return null;

  // Live reactive customer record so that new bills, dispatches, payments, or edits reflect in real-time
  const activeCustomer = (customers || []).find(c => c.id === selectedCustomerKhata.id) || selectedCustomerKhata;
  const validCustomerIds = new Set((customers || []).map(c => c.id).filter(Boolean));

  const {
    dispatches: customerDispatches,
    payments: customerPayHistory,
    returns: customerReturnHistory,
    openingBalance,
    dispatchesBilled: totalBilled,
    totalPaid,
    totalReturned,
    remainingBalance: currentNetBalance
  } = computeCustomerKhataSummary(
    activeCustomer,
    outward,
    customerPayments,
    customerReturns,
    validCustomerIds
  );

  // Build unified running ledger matching traditional physical Khata
  const events = [];

  // 1. Initial Opening Balance row (if exists)
  if (openingBalance > 0) {
    let createdDateStr = 'Pehla Hisab';
    if (activeCustomer.createdAt) {
      try {
        createdDateStr = typeof activeCustomer.createdAt === 'string'
          ? activeCustomer.createdAt.split('T')[0]
          : new Date(activeCustomer.createdAt).toISOString().split('T')[0];
      } catch {
        createdDateStr = 'Opening';
      }
    }

    // Give opening balance event an earlier timestamp so it stays first before any dispatches/payments
    const baseCreatedAt = new Date(activeCustomer.createdAt || 0).getTime();
    const openingTimestamp = baseCreatedAt > 1000 ? baseCreatedAt - 1000 : 1;

    events.push({
      id: 'opening-bal',
      originalItem: { ...activeCustomer, openingBalance },
      date: createdDateStr,
      rawDate: openingTimestamp,
      type: 'OPENING',
      ref: '—',
      desc: 'Sabqa Baqaya / Opening Balance',
      subDesc: 'Registered starting balance',
      debit: openingBalance,
      credit: 0
    });
  }

  // 2. Outward Dispatches (Debits / Billed goods)
  customerDispatches.forEach(d => {
    const cleanBillNo = formatCleanBillNo(d.challanNo);
    const isDirect = d.isWithoutStock || d.articleNo === 'DIRECT-SALE';
    const billSource = resolveBillSource(d);

    events.push({
      id: `disp-${d.id}`,
      originalItem: d,
      billSource,
      date: d.date,
      rawDate: new Date(d.date || d.createdAt || 0).getTime(),
      type: 'DISPATCH',
      ref: cleanBillNo ? `BILL-${cleanBillNo}` : d.challanNo,
      desc: isDirect ? `Bill #${cleanBillNo}` : `Bill #${cleanBillNo} — ${d.articleNo}`,
      subDesc: isDirect
        ? (d.destination ? `Muqam: ${d.destination}` : 'Direct Bill')
        : `${(d.quantity || 0).toLocaleString()} pcs @ Rs. ${(d.unitSalePrice || 0).toLocaleString()}${d.destination ? ` | Muqam: ${d.destination}` : ''}`,
      debit: Number(d.totalSaleAmount) || 0,
      credit: 0
    });
  });

  // 3. Customer Payments (Credits / Wasooli)
  customerPayHistory.forEach(p => {
    events.push({
      id: `pay-${p.id}`,
      originalItem: p,
      date: p.date,
      rawDate: new Date(p.date || p.createdAt || 0).getTime(),
      type: 'PAYMENT',
      ref: p.refNo || `REC-${p.id}`,
      desc: `Wasooli / Payment Received (MK / ${p.paymentMethod || 'Cash'})`,
      subDesc: p.notes ? p.notes : 'Naqad Wasool shuda raqam',
      debit: 0,
      credit: Number(p.amount) || 0
    });
  });

  // 4. Customer Sales Return (Credit Note)
  customerReturnHistory.forEach(r => {
    events.push({
      id: `ret-${r.id}`,
      originalItem: r,
      date: r.date,
      rawDate: new Date(r.date || r.createdAt || 0).getTime(),
      type: 'RETURN',
      ref: r.returnSlipNo || `SR-${r.id}`,
      desc: `Sales Return — ${r.articleNo} (${r.quantity} pcs @ Rs. ${Number(r.unitPrice || 0).toLocaleString()})`,
      subDesc: `Reason: ${r.reason || 'General Return'}${r.notes ? ` | Note: ${r.notes}` : ''}`,
      debit: 0,
      credit: Number(r.totalAmount) || 0
    });
  });

  // Sort chronologically ascending
  events.sort((a, b) => a.rawDate - b.rawDate);

  // Compute line-by-line running balance
  let running = 0;
  const ledgerRows = events.map((item, idx) => {
    running = running + item.debit - item.credit;
    return {
      ...item,
      index: idx + 1,
      runningBalance: running
    };
  });

  const filteredLedgerRows = sourceFilter === 'ALL'
    ? ledgerRows
    : ledgerRows.filter(r => r.type === 'DISPATCH' && r.billSource === sourceFilter);

  const filteredCustomerDispatches = sourceFilter === 'ALL'
    ? customerDispatches
    : customerDispatches.filter(d => resolveBillSource(d) === sourceFilter);

  const handleOpenPayment = () => {
    setSelectedCustomerForPayment(activeCustomer);
    setIsRecordCustomerPaymentOpen(true);
  };

  const handleOpenOutward = () => {
    setSelectedCustomerForBill(activeCustomer);
    setIsNewOutwardOpen(true);
  };

  const handleOpenEdit = () => {
    setEditingCustomer(activeCustomer);
    setIsEditCustomerOpen(true);
  };

  const handleShowBill = (item) => {
    setActiveDropdown(null);
    setSelectedDispatchForBill(item);
  };

  // Toggle 3-dots action dropdown
  const handleToggleDropdown = (e, type, item) => {
    e.stopPropagation();
    if ((isViewer || (!canEdit && !canDelete) || (type === 'RETURN' && !canDelete)) && type !== 'DISPATCH') {
      return;
    }
    if (activeDropdown?.id === item.id && activeDropdown?.type === type) {
      setActiveDropdown(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const dropdownHeight = 96;
    const spaceBelow = window.innerHeight - rect.bottom;

    let top = rect.bottom + 6;
    if (spaceBelow < dropdownHeight && rect.top > dropdownHeight) {
      top = rect.top - dropdownHeight - 6;
    }

    const width = 160;
    const left = Math.max(10, rect.right - width);

    setActiveDropdown({
      id: item.id,
      type,
      item,
      top,
      left
    });
  };

  // Initiate Edit
  const handleStartEdit = (type, item) => {
    setActiveDropdown(null);
    setActionError('');
    if (type === 'PAYMENT') {
      setEditForm({
        amount: item.amount || '',
        date: item.date || '',
        paymentMethod: item.paymentMethod || 'Cash Receipt',
        refNo: item.refNo || '',
        notes: item.notes || '',
        destination: '',
        gatePassNo: ''
      });
    } else if (type === 'DISPATCH') {
      setEditForm({
        amount: item.totalSaleAmount || '',
        date: item.date || '',
        paymentMethod: '',
        refNo: item.challanNo || '',
        notes: item.notes || '',
        destination: item.destination || '',
        gatePassNo: item.gatePassNo || ''
      });
    } else {
      setEditForm({
        amount: openingBalance,
        date: '',
        paymentMethod: '',
        refNo: '',
        notes: '',
        destination: '',
        gatePassNo: ''
      });
    }
    setEditingEntry({ type, item });
  };

  // Save Edit
  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingEntry) return;
    setIsSubmitting(true);
    setActionError('');

    try {
      if (editingEntry.type === 'PAYMENT') {
        const amt = Number(editForm.amount);
        if (isNaN(amt) || amt <= 0) {
          setActionError('Please enter a valid positive payment amount');
          setIsSubmitting(false);
          return;
        }

        const res = await updateCustomerPayment(editingEntry.item.id, {
          amount: amt,
          date: editForm.date,
          paymentMethod: editForm.paymentMethod,
          refNo: editForm.refNo,
          notes: editForm.notes
        });

        if (!res?.success) {
          setActionError(res?.message || 'Failed to update payment');
          setIsSubmitting(false);
          return;
        }
      } else if (editingEntry.type === 'DISPATCH') {
        const res = await updateOutward(editingEntry.item.id, {
          date: editForm.date,
          destination: editForm.destination,
          gatePassNo: editForm.gatePassNo,
          notes: editForm.notes
        });

        if (!res?.success) {
          setActionError(res?.message || 'Failed to update outward dispatch');
          setIsSubmitting(false);
          return;
        }
      } else if (editingEntry.type === 'OPENING') {
        const newOpening = Math.max(0, Number(editForm.amount) || 0);
        const res = await updateCustomer(activeCustomer.id, {
          openingBalance: newOpening
        });

        if (!res?.success) {
          setActionError(res?.message || 'Failed to update opening balance');
          setIsSubmitting(false);
          return;
        }
      }

      setEditingEntry(null);
    } catch (err) {
      setActionError(err.message || 'An error occurred while updating');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Initiate Delete
  const handleStartDelete = (type, item) => {
    setActiveDropdown(null);
    setActionError('');
    setDeletingEntry({ type, item });
  };

  // Confirm Delete
  const handleConfirmDelete = async () => {
    if (!deletingEntry) return;
    setIsSubmitting(true);
    setActionError('');

    try {
      if (deletingEntry.type === 'PAYMENT') {
        const res = await deleteCustomerPayment(deletingEntry.item.id);
        if (!res?.success) {
          setActionError(res?.message || 'Failed to delete payment');
          setIsSubmitting(false);
          return;
        }
      } else if (deletingEntry.type === 'DISPATCH') {
        const res = await deleteOutward(deletingEntry.item.id);
        if (!res?.success) {
          setActionError(res?.message || 'Failed to delete dispatch bill');
          setIsSubmitting(false);
          return;
        }
      } else if (deletingEntry.type === 'RETURN') {
        const res = await deleteCustomerReturn(deletingEntry.item.id);
        if (!res?.success) {
          setActionError(res?.message || 'Failed to delete return entry');
          setIsSubmitting(false);
          return;
        }
      }

      setDeletingEntry(null);
    } catch (err) {
      setActionError(err.message || 'An error occurred while deleting');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 transition-colors">
        
        {/* Premium Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white dark:bg-slate-900 shrink-0">
          <div className="flex items-start sm:items-center justify-between gap-3 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                  {activeCustomer.shopName}
                </h2>
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700 shrink-0">
                  Khata
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {[activeCustomer.shopkeeperName, activeCustomer.city, activeCustomer.phone, activeCustomer.phone2]
                  .filter(Boolean)
                  .join(' • ')}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedCustomerKhata(null)}
              className="md:hidden p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer shrink-0"
              title="Close Modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap md:flex-nowrap shrink-0">
            {canEdit && (
              <>
                <button
                  type="button"
                  onClick={handleOpenOutward}
                  className="px-3.5 py-2 text-xs text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-xl transition-colors font-bold cursor-pointer flex items-center gap-1.5 shadow-xs whitespace-nowrap shrink-0"
                >
                  <Truck className="w-3.5 h-3.5 shrink-0" />
                  <span>+ New Bill</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenPayment}
                  className="px-3.5 py-2 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800 rounded-xl transition-colors font-bold cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  title="Receive Payment (Wasooli)"
                >
                  <Wallet className="w-3.5 h-3.5 shrink-0" />
                  <span>Payment</span>
                </button>
              </>
            )}

            {/* Compact Unified Utility Toolbar */}
            <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/60 divide-x divide-slate-200 dark:divide-slate-700/80 overflow-hidden shrink-0">
              {canEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomerForWapsi(activeCustomer);
                      setIsRecordMaalWapsiOpen(true);
                    }}
                    className="px-2.5 py-2 text-xs font-semibold text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/50 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                    title="Record Sales Return (Maal Wapsi)"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>Return</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenEdit}
                    className="px-2.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                    title="Edit Shopkeeper Details"
                  >
                    <Pencil className="w-3.5 h-3.5 shrink-0" />
                    <span>Edit</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => downloadCustomerKhataPDF(activeCustomer, customerDispatches, customerPayHistory, customerReturnHistory, { sourceFilter })}
                className="px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                title="Download Statement PDF"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>PDF</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSelectedCustomerKhata(null)}
              className="hidden md:inline-flex p-2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer shrink-0"
              title="Close Modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content - Scrollable */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          
          {/* Simple, Clean 4-Stat Financial Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800">
            <div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Total Billed (Bills)
              </span>
              <span className="text-base font-bold font-mono text-slate-900 dark:text-white mt-0.5 block">
                Rs. {Math.round(totalBilled).toLocaleString()}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5 font-medium">
                Total Bill: Rs. {Math.round(openingBalance + totalBilled).toLocaleString()}
              </span>
            </div>

            <div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Total Paid (Wasool)
              </span>
              <span className="text-base font-bold font-mono text-slate-900 dark:text-white mt-0.5 block">
                Rs. {Math.round(totalPaid).toLocaleString()}
              </span>
              {totalReturned > 0 ? (
                <span className="text-[10px] text-purple-600 dark:text-purple-400 block mt-0.5 font-medium">
                  + Rs. {Math.round(totalReturned).toLocaleString()} Maal Wapsi
                </span>
              ) : (
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  0 Maal Wapsi
                </span>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Opening Balance
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => handleStartEdit('OPENING', { openingBalance })}
                    className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5 font-medium cursor-pointer"
                    title="Edit Opening Balance"
                  >
                    <Pencil className="w-2.5 h-2.5" />
                    <span>Edit</span>
                  </button>
                )}
              </div>
              <span className="text-base font-bold font-mono text-slate-900 dark:text-white mt-0.5 block">
                Rs. {Math.round(openingBalance).toLocaleString()}
              </span>
            </div>

            <div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Net Remaining Balance
              </span>
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                <span className={`text-base font-bold font-mono ${
                  currentNetBalance > 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : currentNetBalance < 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-900 dark:text-white'
                }`}>
                  Rs. {Math.round(Math.abs(currentNetBalance)).toLocaleString()}
                </span>
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                  currentNetBalance > 0
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : currentNetBalance < 0
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                }`}>
                  {currentNetBalance > 0 ? 'Baqaya Due' : currentNetBalance < 0 ? 'Advance / Jama' : 'Settled'}
                </span>
              </div>
            </div>
          </div>

          {/* Simple Clean Tabs + Bill Source Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 pb-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {[
                { id: 'LEDGER', label: 'All Transactions', count: filteredLedgerRows.length },
                { id: 'DISPATCHES', label: 'Bills Only', count: filteredCustomerDispatches.length },
                { id: 'PAYMENTS', label: 'Payments Only', count: customerPayHistory.length }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    activeTab === tab.id
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                    activeTab === tab.id
                      ? 'bg-slate-700 text-slate-200 dark:bg-slate-200 dark:text-slate-800'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}>
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            {(activeTab === 'LEDGER' || activeTab === 'DISPATCHES') && (
              <div className="flex items-center gap-1.5 text-xs">
                <Store className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <select
                  value={sourceFilter}
                  onChange={e => {
                    setSourceFilter(e.target.value);
                    setLedgerPage(1);
                    setDispPage(1);
                  }}
                  aria-label="Filter bills by Bill Source"
                  className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-200 outline-hidden focus:border-blue-600 cursor-pointer"
                >
                  <option value="ALL">All Bill Sources</option>
                  <option value="MK Collection">MK Collection</option>
                  <option value="Khan Jacket House">Khan Jacket House</option>
                  <option value="Warehouse">Warehouse</option>
                </select>
              </div>
            )}
          </div>

          {/* TAB 1: RUNNING LEDGER TABLE */}
          {activeTab === 'LEDGER' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                      <th className="py-2.5 px-3 w-10 text-center">#</th>
                      <th className="py-2.5 px-3 w-24 whitespace-nowrap">Date</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Source</th>
                      <th className="py-2.5 px-4">Description</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Debit (+)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Credit (-)</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Balance</th>
                      <th className="py-2.5 px-3 text-center w-12">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300 font-mono">
                    {filteredLedgerRows.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="py-8 text-center text-slate-400 font-sans">
                          {sourceFilter === 'ALL'
                            ? 'No transactions recorded yet for this customer.'
                            : `No bills found from ${sourceFilter} for this customer.`}
                        </td>
                      </tr>
                    ) : (
                      filteredLedgerRows.slice((ledgerPage - 1) * pageSize, ledgerPage * pageSize).map((row) => (
                        <tr 
                          key={row.id} 
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-2.5 px-3 text-center text-slate-400 text-[11px] font-sans">
                            {row.index}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap text-[11px]">
                            {row.date}
                          </td>
                          <td className="py-2.5 px-3 font-sans whitespace-nowrap">
                            {row.type === 'DISPATCH' && row.billSource ? (
                              <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${getBillSourceBadgeClass(row.billSource)}`}>
                                {row.billSource}
                              </span>
                            ) : row.type === 'OPENING' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80">
                                Opening
                              </span>
                            ) : row.type === 'PAYMENT' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80">
                                Wasooli
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800">
                                <RotateCcw className="w-2.5 h-2.5" />
                                Return
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 font-sans">
                            <span className="font-semibold text-slate-900 dark:text-white text-xs block">
                              {row.desc}
                            </span>
                            {row.subDesc && (
                              <span className="text-[11px] text-slate-400 block mt-0.5">
                                {row.subDesc}
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {row.debit > 0 ? `Rs. ${row.debit.toLocaleString()}` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {row.credit > 0 ? `Rs. ${row.credit.toLocaleString()}` : '—'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            Rs. {row.runningBalance.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            {(isViewer || (!canEdit && !canDelete) || (row.type === 'RETURN' && !canDelete)) && row.type !== 'DISPATCH' ? (
                              <span className="text-slate-300 dark:text-slate-600 font-mono">—</span>
                            ) : (isViewer || (!canEdit && !canDelete)) && row.type === 'DISPATCH' ? (
                              <button
                                type="button"
                                onClick={() => handleShowBill(row.originalItem)}
                                className="p-1 rounded-lg text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                                title="Show Bill (Parcha)"
                              >
                                <ReceiptText className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => handleToggleDropdown(e, row.type, row.originalItem)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Entry Actions"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  {ledgerRows.length > 0 && (
                    <tfoot>
                      <tr className="bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 font-bold text-xs">
                        <td colSpan="4" className="py-2.5 px-4 text-slate-700 dark:text-slate-300 font-sans">
                          Net Balance Due
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          Rs. {Math.round(totalBilled + openingBalance).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          <div>Rs. {Math.round(totalPaid + totalReturned).toLocaleString()}</div>
                          {totalReturned > 0 && (
                            <div className="text-[10px] text-purple-600 dark:text-purple-400 font-normal">
                              (Wasool: {Math.round(totalPaid).toLocaleString()} + Wapsi: {Math.round(totalReturned).toLocaleString()})
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-900 dark:text-white text-sm whitespace-nowrap">
                          <span className={currentNetBalance > 0 ? 'text-rose-600 dark:text-rose-400' : currentNetBalance < 0 ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                            Rs. {Math.round(Math.abs(currentNetBalance)).toLocaleString()}
                          </span>
                          <span className="text-[10px] block font-normal text-slate-500">
                            {currentNetBalance > 0 ? 'Baqaya Due' : currentNetBalance < 0 ? 'Advance / Jama' : 'Settled'}
                          </span>
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  )}
                </table>
                </div>

                <Pagination
                  currentPage={ledgerPage}
                  totalItems={filteredLedgerRows.length}
                  pageSize={pageSize}
                  onPageChange={setLedgerPage}
                  itemLabel="transactions"
                />
              </div>
            </div>
          )}

          {/* TAB 2: DISPATCHES LIST */}
          {activeTab === 'DISPATCHES' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Bill #</th>
                      <th className="py-2.5 px-3">Bill Source</th>
                      <th className="py-2.5 px-3">Article</th>
                      <th className="py-2.5 px-3 text-right">Quantity</th>
                      <th className="py-2.5 px-3 text-right">Rate</th>
                      <th className="py-2.5 px-3 text-right">Total Amount</th>
                      <th className="py-2.5 px-3 text-center w-12">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                    {filteredCustomerDispatches.length === 0 ? (
                      <tr>
                        <td colSpan="8" className="py-6 text-center text-slate-400">
                          {sourceFilter === 'ALL'
                            ? 'No bills or dispatches recorded yet for this customer.'
                            : `No bills found from ${sourceFilter} for this customer.`}
                        </td>
                      </tr>
                    ) : (
                      filteredCustomerDispatches.slice((dispPage - 1) * pageSize, dispPage * pageSize).map(d => {
                        const billSource = resolveBillSource(d);
                        return (
                        <tr key={d.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 text-slate-500">{d.date}</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                            Bill #{formatCleanBillNo(d.challanNo)}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${getBillSourceBadgeClass(billSource)}`}>
                              {billSource}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-medium text-slate-900 dark:text-white">{d.articleNo}</span>
                            <span className="text-[10px] text-slate-400 block">
                              {(d.isWithoutStock || d.articleNo === 'DIRECT-SALE') ? 'Direct Bill' : d.articleName}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono">{d.quantity} pcs</td>
                          <td className="py-2.5 px-3 text-right font-mono">Rs. {d.unitSalePrice?.toLocaleString()}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 dark:text-white">
                            Rs. {d.totalSaleAmount?.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            {!canEdit && !canDelete ? (
                              <button
                                type="button"
                                onClick={() => handleShowBill(d)}
                                className="p-1 rounded-lg text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                                title="Show Bill (Parcha)"
                              >
                                <ReceiptText className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => handleToggleDropdown(e, 'DISPATCH', d)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Bill Actions"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>

                <Pagination
                  currentPage={dispPage}
                  totalItems={filteredCustomerDispatches.length}
                  pageSize={pageSize}
                  onPageChange={setDispPage}
                  itemLabel="bills"
                />
              </div>
            </div>
          )}

          {/* TAB 3: PAYMENTS LIST */}
          {activeTab === 'PAYMENTS' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Receipt / Ref #</th>
                      <th className="py-2.5 px-3">Method</th>
                      <th className="py-2.5 px-3">Remarks</th>
                      <th className="py-2.5 px-3 text-right">Amount Received</th>
                      <th className="py-2.5 px-3 text-center w-12">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                    {customerPayHistory.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="py-6 text-center text-slate-400">
                          No payments recorded yet for this customer.
                        </td>
                      </tr>
                    ) : (
                      customerPayHistory.slice((payPage - 1) * pageSize, payPage * pageSize).map(p => (
                        <tr key={p.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 text-slate-500">{p.date}</td>
                          <td className="py-2.5 px-3 font-mono font-medium text-slate-900 dark:text-white">{p.refNo || p.id}</td>
                          <td className="py-2.5 px-3">{p.paymentMethod}</td>
                          <td className="py-2.5 px-3 text-slate-400 text-[11px]">{p.notes || '—'}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-semibold text-slate-900 dark:text-white">
                            Rs. {p.amount?.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            {!canEdit && !canDelete ? (
                              <span className="text-slate-300 dark:text-slate-600 font-mono">—</span>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => handleToggleDropdown(e, 'PAYMENT', p)}
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                                title="Payment Actions"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>

                <Pagination
                  currentPage={payPage}
                  totalItems={customerPayHistory.length}
                  pageSize={pageSize}
                  onPageChange={setPayPage}
                  itemLabel="payments"
                />
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 bg-slate-50/80 dark:bg-slate-800/40 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Total Transactions: <strong className="text-slate-700 dark:text-slate-200">{ledgerRows.length}</strong>
          </div>
          <button
            type="button"
            onClick={() => setSelectedCustomerKhata(null)}
            className="px-4 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-medium transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>

      </div>

      {/* Floating 3-Dots Action Dropdown Menu */}
      {activeDropdown && (
        <div
          className="customer-statement-action-menu fixed z-[999] bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 py-1.5 min-w-[160px] animate-in fade-in zoom-in-95 duration-100"
          style={{ top: `${activeDropdown.top}px`, left: `${activeDropdown.left}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          {activeDropdown.type === 'DISPATCH' && (
            <button
              type="button"
              onClick={() => handleShowBill(activeDropdown.item)}
              className="w-full text-left px-3 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center gap-2 cursor-pointer transition-colors border-b border-slate-100 dark:border-slate-800"
            >
              <ReceiptText className="w-3.5 h-3.5 text-blue-500" />
              <span>Show Bill (Parcha)</span>
            </button>
          )}

          {!isViewer && canEdit && activeDropdown.type !== 'RETURN' && (
            <button
              type="button"
              onClick={() => handleStartEdit(activeDropdown.type, activeDropdown.item)}
              className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Pencil className="w-3.5 h-3.5 text-blue-500" />
              <span>Edit Entry</span>
            </button>
          )}

          {!isViewer && canDelete && activeDropdown.type !== 'OPENING' && (
            <button
              type="button"
              onClick={() => handleStartDelete(activeDropdown.type, activeDropdown.item)}
              className="w-full text-left px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
              <span>{activeDropdown.type === 'RETURN' ? 'Delete Return Entry' : 'Delete Entry'}</span>
            </button>
          )}
        </div>
      )}

      {/* Edit Entry Modal */}
      {editingEntry && (
        <div className="fixed inset-0 z-[1000] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingEntry.type === 'PAYMENT' 
                    ? 'Edit Wasooli / Payment Receipt' 
                    : editingEntry.type === 'DISPATCH' 
                    ? 'Edit Dispatch Bill' 
                    : 'Edit Opening Khata Balance'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeCustomer.shopName} ({activeCustomer.city})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-3.5">
              {actionError && (
                <div className="p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{actionError}</span>
                </div>
              )}

              {editingEntry.type === 'PAYMENT' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Wasool Amount (PKR) *
                    </label>
                    <input
                      type="number"
                      required
                      min="1"
                      step="any"
                      value={editForm.amount}
                      onChange={(e) => setEditForm(prev => ({ ...prev, amount: e.target.value }))}
                      className="w-full px-3 py-2 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                    <span className="text-[10px] text-slate-400 mt-0.5 block">
                      Amount update will automatically recalculate shopkeeper's remaining khata.
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Receipt Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={editForm.date}
                        onChange={(e) => setEditForm(prev => ({ ...prev, date: e.target.value }))}
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Method *
                      </label>
                      <select
                        value={editForm.paymentMethod}
                        onChange={(e) => setEditForm(prev => ({ ...prev, paymentMethod: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                      >
                        <option value="Cash Receipt">Cash Receipt</option>
                        <option value="Online Bank Transfer">Online Bank Transfer</option>
                        <option value="Cheque">Cheque</option>
                        <option value="Pay Order">Pay Order</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Receipt / Ref #
                    </label>
                    <input
                      type="text"
                      value={editForm.refNo}
                      onChange={(e) => setEditForm(prev => ({ ...prev, refNo: e.target.value }))}
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                      placeholder="e.g. REC-4821"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Notes / Remarks
                    </label>
                    <textarea
                      rows={2}
                      value={editForm.notes}
                      onChange={(e) => setEditForm(prev => ({ ...prev, notes: e.target.value }))}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                      placeholder="e.g. Wasooli through Munshi / Ugrahi"
                    />
                  </div>
                </>
              )}

              {editingEntry.type === 'DISPATCH' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Challan No
                      </label>
                      <input
                        type="text"
                        disabled
                        value={editForm.refNo}
                        className="w-full px-3 py-2 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-slate-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Dispatch Date *
                      </label>
                      <input
                        type="date"
                        required
                        value={editForm.date}
                        onChange={(e) => setEditForm(prev => ({ ...prev, date: e.target.value }))}
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Destination / Muqam
                      </label>
                      <input
                        type="text"
                        value={editForm.destination}
                        onChange={(e) => setEditForm(prev => ({ ...prev, destination: e.target.value }))}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                        placeholder="e.g. Raja Bazaar"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Gate Pass #
                      </label>
                      <input
                        type="text"
                        value={editForm.gatePassNo}
                        onChange={(e) => setEditForm(prev => ({ ...prev, gatePassNo: e.target.value }))}
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                        placeholder="e.g. GP-456"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Notes / Remarks
                    </label>
                    <textarea
                      rows={2}
                      value={editForm.notes}
                      onChange={(e) => setEditForm(prev => ({ ...prev, notes: e.target.value }))}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                      placeholder="e.g. Goods sent via cargo / bilty"
                    />
                  </div>
                </>
              )}

              {editingEntry.type === 'OPENING' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Opening Balance (Sabqa Baqaya PKR) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="any"
                    value={editForm.amount}
                    onChange={(e) => setEditForm(prev => ({ ...prev, amount: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    Starting old khata balance before using this computer system.
                  </span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setEditingEntry(null)}
                  className="px-3.5 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-lg shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingEntry && (
        <div className="fixed inset-0 z-[1000] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-sm shadow-2xl p-5 text-center animate-in fade-in zoom-in-95 duration-150">
            <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {deletingEntry.type === 'PAYMENT' 
                ? 'Delete Payment Receipt?' 
                : deletingEntry.type === 'RETURN'
                ? 'Delete Sales Return Entry?'
                : 'Delete Dispatch Bill?'}
            </h3>

            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {deletingEntry.type === 'PAYMENT' ? (
                <>
                  Are you sure you want to delete payment receipt <strong className="text-slate-700 dark:text-slate-200 font-mono">{deletingEntry.item.refNo || deletingEntry.item.id}</strong> for <strong className="text-emerald-600 font-mono">Rs. {Number(deletingEntry.item.amount).toLocaleString()}</strong>?
                  <br />
                  <span className="text-[11px] text-rose-500 mt-1 block">
                    This will restore Rs. {Number(deletingEntry.item.amount).toLocaleString()} to the customer's outstanding balance.
                  </span>
                </>
              ) : deletingEntry.type === 'RETURN' ? (
                <>
                  Are you sure you want to delete Sales Return entry <strong className="text-slate-700 dark:text-slate-200 font-mono">#{deletingEntry.item.returnSlipNo || deletingEntry.item.id}</strong> ({deletingEntry.item.quantity} pcs of {deletingEntry.item.articleNo}) for <strong className="text-purple-600 font-mono">Rs. {Number(deletingEntry.item.totalAmount).toLocaleString()}</strong>?
                  <br />
                  <span className="text-[11px] text-rose-500 mt-1 block">
                    This will restore Rs. {Number(deletingEntry.item.totalAmount).toLocaleString()} back to the customer's balance and revert warehouse stock.
                  </span>
                </>
              ) : (
                <>
                  Are you sure you want to delete Bill <strong className="text-slate-700 dark:text-slate-200 font-mono">#{deletingEntry.item.challanNo}</strong> ({deletingEntry.item.quantity} pcs of {deletingEntry.item.articleNo})?
                  <br />
                  <span className="text-[11px] text-rose-500 mt-1 block">
                    This will restore {deletingEntry.item.quantity} pcs back to warehouse stock and decrease customer balance by Rs. {Number(deletingEntry.item.totalSaleAmount).toLocaleString()}.
                  </span>
                </>
              )}
            </p>

            {actionError && (
              <div className="mt-3 p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-600 dark:text-rose-400 text-left">
                {actionError}
              </div>
            )}

            <div className="mt-5 flex items-center justify-center gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setDeletingEntry(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 active:bg-rose-800 rounded-xl shadow-2xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
