import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  X, 
  Printer, 
  CreditCard, 
  Plus, 
  Trash2, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  ReceiptText,
  Anchor,
  Ship,
  ChevronDown,
  ChevronUp,
  FileText,
  Download,
  Search,
  Filter,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  Layers,
  Receipt,
  MoreVertical,
  Edit3
} from 'lucide-react';
import { showToast, showError, confirmDelete } from '../../utils/sweetalert';
import { RecordClearancePaymentModal } from './RecordClearancePaymentModal';
import { NewClearanceModal } from './NewClearanceModal';
import { downloadClearancePDF, downloadClearanceKhataPDF } from '../../utils/pdfGenerator';
import logoImg from '../../images/khan jacket logo.png';

export const ClearanceKhataModal = ({ clearance, isOpen, onClose }) => {
  const { deleteClearancePayment, updateClearancePayment, deleteClearance, clearances = [], clearingAgents = [], canEdit, canDelete, isViewer, isAdmin } = useApp();

  const [activeItem, setActiveItem] = useState(clearance);
  const [viewScope, setViewScope] = useState('ALL'); // 'ALL' (All Bills for Agent) | 'SINGLE' (Selected Bill)
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL'); // 'ALL' | 'BILLS' | 'PAYMENTS'
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [showBillBreakdown, setShowBillBreakdown] = useState(false);
  const [paymentTargetClearance, setPaymentTargetClearance] = useState(null);

  // Row dropdown & edit states
  const [activeRowDropdown, setActiveRowDropdown] = useState(null);
  const [editingClearanceBill, setEditingClearanceBill] = useState(null);
  const [editingPaymentData, setEditingPaymentData] = useState(null);

  // Close dropdown on outside click or scroll
  useEffect(() => {
    const handleCloseDropdown = (e) => {
      if (e?.target?.closest?.('.ledger-row-dropdown') || e?.target?.closest?.('.ledger-row-trigger')) return;
      setActiveRowDropdown(null);
    };
    if (activeRowDropdown) {
      document.addEventListener('click', handleCloseDropdown);
      window.addEventListener('resize', handleCloseDropdown);
      window.addEventListener('scroll', handleCloseDropdown, true);
    }
    return () => {
      document.removeEventListener('click', handleCloseDropdown);
      window.removeEventListener('resize', handleCloseDropdown);
      window.removeEventListener('scroll', handleCloseDropdown, true);
    };
  }, [activeRowDropdown]);

  // Sync state whenever clearance, clearances, or clearingAgents change
  useEffect(() => {
    if (clearance) {
      if (clearance.isAgentKhata) {
        const freshAgent = clearingAgents.find(a => a.id === clearance.id || (a.agentName || a.name || '').toLowerCase() === (clearance.agentName || '').toLowerCase());
        setActiveItem(freshAgent || clearance);
        setViewScope('ALL');
      } else {
        const fresh = clearances.find(c => c.id === clearance.id);
        setActiveItem(fresh || clearance);
        setViewScope('SINGLE');
      }
    }
  }, [clearance, clearances, clearingAgents]);

  if (!isOpen || !activeItem) return null;

  // Determine Agent Name & Party
  const agentName = (activeItem.agentName || activeItem.clearingAgent || 'BARCA TRADERS').trim();
  const matchedAgent = clearingAgents.find(a =>
    (activeItem.agentId && a.id === activeItem.agentId) ||
    (activeItem.isAgentKhata && a.id === activeItem.id) ||
    (a.agentName || a.name || '').trim().toLowerCase() === agentName.toLowerCase()
  );

  const partyName = matchedAgent?.party || activeItem.party || 'TOOR HAJI';
  const consigneeName = matchedAgent?.consignee || activeItem.consignee || '';
  const agencyName = matchedAgent?.agency || activeItem.agency || '';
  const portName = matchedAgent?.port || activeItem.port || 'AKDP / DryPort';

  // Find all clearances for this agent
  const agentBills = clearances.filter(c =>
    (matchedAgent?.id && c.agentId === matchedAgent.id) ||
    (c.clearingAgent || '').trim().toLowerCase() === agentName.toLowerCase()
  );

  // Target bills based on viewScope
  const isFullAgentScope = viewScope === 'ALL' || Boolean(activeItem.isAgentKhata);
  const targetBills = viewScope === 'SINGLE' && !activeItem.isAgentKhata
    ? [activeItem]
    : (agentBills.length > 0 ? agentBills : (Array.isArray(activeItem.bills) ? activeItem.bills : (activeItem.id && !activeItem.isAgentKhata ? [activeItem] : [])));

  const openingBalance = isFullAgentScope ? (Number(matchedAgent?.openingBalance ?? activeItem.openingBalance) || 0) : 0;
  const openingType = isFullAgentScope && String(matchedAgent?.openingType ?? activeItem.openingType ?? 'PAYABLE').toUpperCase() === 'RECEIVABLE'
    ? 'RECEIVABLE'
    : 'PAYABLE';

  // Build unified chronological running ledger
  const transactions = [];

  if (openingBalance > 0) {
    const createdStr = matchedAgent?.createdAt ? String(matchedAgent.createdAt).split('T')[0] : 'Opening';
    const rawOpeningTs = matchedAgent?.createdAt ? new Date(matchedAgent.createdAt).getTime() - 1000 : 1;
    const isOpenReceivable = openingType === 'RECEIVABLE';
    transactions.push({
      id: `opening-${matchedAgent?.id || agentName}`,
      type: 'OPENING',
      openingType,
      date: createdStr,
      rawDate: rawOpeningTs > 0 ? rawOpeningTs : 1,
      ref: 'Opening',
      container: '',
      description: isOpenReceivable
        ? 'Sabqa Lena / Opening Receivable Balance'
        : 'Sabqa Dena / Opening Payable Balance',
      debit: isOpenReceivable ? 0 : openingBalance,
      credit: isOpenReceivable ? openingBalance : 0
    });
  }

  const seenPaymentIds = new Set();

  targetBills.forEach(b => {
    const bGrand = Number(b.grandTotal) || 0;
    const bDate = b.billDate || (b.createdAt ? b.createdAt.split('T')[0] : '2026-11-10');
    const rawBDate = new Date(bDate || 0).getTime();
    const isRecvBill = String(b.billType || 'PAYABLE').toUpperCase() === 'RECEIVABLE';

    // 1. Bill Entry (PAYABLE bill -> Debit / Payable +; RECEIVABLE bill -> Credit / Lena -)
    transactions.push({
      id: `bill-${b.id}`,
      clearanceId: b.id,
      type: 'BILL',
      billType: isRecvBill ? 'RECEIVABLE' : 'PAYABLE',
      date: bDate,
      rawDate: rawBDate,
      ref: `Bill #${b.invoiceNo}`,
      container: b.containerNumber || 'Cont N/A',
      containerSize: b.containerSize || '',
      gdNo: b.gdNo,
      blNo: b.blNumber,
      description: `${isRecvBill ? 'Receivable Clearance Bill' : 'Container Clearance & Duty Charges'} (${b.containerNumber || 'Consignment'}${b.containerSize ? ` ${b.containerSize}` : ''}${b.port ? ` • ${b.port}` : ''})`,
      debit: isRecvBill ? 0 : bGrand,
      credit: isRecvBill ? bGrand : 0,
      originalBill: b
    });

    // 2. Associated Payment Entries (PAID reduces Payable / RECEIVED reduces Receivable)
    if (Array.isArray(b.payments)) {
      b.payments.forEach(p => {
        seenPaymentIds.add(p.id);
        const pDate = p.date || (p.createdAt ? p.createdAt.split('T')[0] : bDate);
        const rawPDate = new Date(pDate || 0).getTime();
        const pType = String(p.paymentType || 'PAID').toUpperCase() === 'RECEIVED' ? 'RECEIVED' : 'PAID';
        const amt = Number(p.amount) || 0;
        transactions.push({
          id: `payment-${p.id}`,
          clearanceId: b.id,
          type: 'PAYMENT',
          paymentType: pType,
          date: pDate,
          rawDate: rawPDate + 1,
          ref: p.refNo || `REC-${p.id}`,
          container: b.containerNumber || '',
          billInvoiceNo: b.invoiceNo,
          description: p.notes || (pType === 'RECEIVED'
            ? `Payment Received (${p.paymentMethod || 'Bank Transfer'}) - Bill #${b.invoiceNo}`
            : `Payment Paid (${p.paymentMethod || 'Bank Transfer'}) - Bill #${b.invoiceNo}`),
          paymentMethod: p.paymentMethod || 'Bank Transfer',
          debit: pType === 'RECEIVED' ? amt : 0,
          credit: pType === 'PAID' ? amt : 0,
          originalPayment: p,
          originalBill: b
        });
      });
    }
  });

  // Include direct Khata payments (clearanceId is null)
  if (isFullAgentScope && Array.isArray(matchedAgent?.allPayments || activeItem.allPayments)) {
    const allAgentPays = matchedAgent?.allPayments || activeItem.allPayments || [];
    allAgentPays.forEach(p => {
      if (seenPaymentIds.has(p.id)) return;
      seenPaymentIds.add(p.id);
      const pDate = p.date || (p.createdAt ? String(p.createdAt).split('T')[0] : new Date().toISOString().split('T')[0]);
      const rawPDate = new Date(pDate || 0).getTime();
      const pType = String(p.paymentType || 'PAID').toUpperCase() === 'RECEIVED' ? 'RECEIVED' : 'PAID';
      const amt = Number(p.amount) || 0;
      transactions.push({
        id: `payment-${p.id}`,
        clearanceId: p.clearanceId || null,
        type: 'PAYMENT',
        paymentType: pType,
        date: pDate,
        rawDate: rawPDate + 1,
        ref: p.refNo || `REC-${p.id}`,
        container: '',
        description: p.notes || (pType === 'RECEIVED'
          ? `Payment Received (${p.paymentMethod || 'Bank Transfer'})`
          : `Payment Paid (${p.paymentMethod || 'Bank Transfer'})`),
        paymentMethod: p.paymentMethod || 'Bank Transfer',
        debit: pType === 'RECEIVED' ? amt : 0,
        credit: pType === 'PAID' ? amt : 0,
        originalPayment: p
      });
    });
  }

  // Sort chronological: oldest first to calculate accurate running balance
  transactions.sort((a, b) => a.rawDate - b.rawDate);

  // Compute signed running balance (> 0 Payable, < 0 Receivable)
  let running = 0;
  const ledgerWithBalance = transactions.map((t, idx) => {
    running = running + t.debit - t.credit;
    return {
      ...t,
      sr: idx + 1,
      runningBalance: running
    };
  });

  // Financial KPIs
  const totalBillsCharge = targetBills.reduce((s, b) => s + (Number(b.grandTotal) || 0), 0);
  const payableBillsCharge = targetBills
    .filter(b => String(b.billType || 'PAYABLE').toUpperCase() !== 'RECEIVABLE')
    .reduce((s, b) => s + (Number(b.grandTotal) || 0), 0);
  const receivableBillsCharge = targetBills
    .filter(b => String(b.billType || 'PAYABLE').toUpperCase() === 'RECEIVABLE')
    .reduce((s, b) => s + (Number(b.grandTotal) || 0), 0);
  const totalBilled = (openingType === 'PAYABLE' ? openingBalance : 0) + payableBillsCharge;
  const totalPaid = transactions
    .filter(t => t.type === 'PAYMENT' && t.paymentType !== 'RECEIVED')
    .reduce((s, t) => s + (Number(t.credit) || 0), 0);
  const totalReceived = transactions
    .filter(t => t.type === 'PAYMENT' && t.paymentType === 'RECEIVED')
    .reduce((s, t) => s + (Number(t.debit) || 0), 0);
  const signedOpening = openingType === 'RECEIVABLE' ? -openingBalance : openingBalance;
  const totalRemaining = signedOpening + payableBillsCharge - receivableBillsCharge + totalReceived - totalPaid;
  const totalLedgerDebit = ledgerWithBalance.reduce((s, t) => s + (Number(t.debit) || 0), 0);
  const totalLedgerCredit = ledgerWithBalance.reduce((s, t) => s + (Number(t.credit) || 0), 0);

  const isCleared = totalRemaining === 0 && (totalBillsCharge > 0 || openingBalance > 0 || totalPaid > 0 || totalReceived > 0);
  const isReceivableKhata = totalRemaining < 0;
  const isPartial = totalRemaining > 0 && totalPaid > 0;

  // Filter ledger for UI table display
  const filteredLedger = ledgerWithBalance.filter(entry => {
    if (typeFilter === 'BILLS' && entry.type !== 'BILL') return false;
    if (typeFilter === 'PAYMENTS' && entry.type !== 'PAYMENT') return false;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const match = 
        entry.ref.toLowerCase().includes(q) ||
        entry.description.toLowerCase().includes(q) ||
        entry.date.toLowerCase().includes(q) ||
        (entry.container && entry.container.toLowerCase().includes(q)) ||
        (entry.paymentMethod && entry.paymentMethod.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });

  const handlePrint = () => {
    window.print();
  };

  const handleOpenPayment = () => {
    if (viewScope === 'SINGLE' && !activeItem.isAgentKhata && activeItem.id) {
      setPaymentTargetClearance(activeItem);
      setIsRecordPaymentOpen(true);
      return;
    }
    if (matchedAgent) {
      setPaymentTargetClearance(null);
      setIsRecordPaymentOpen(true);
      return;
    }
    const target = targetBills.find(b => {
      const rem = Number(b.remainingAmount !== undefined ? b.remainingAmount : Math.max(0, Number(b.grandTotal || 0) - Number(b.paidAmount || 0)));
      return rem > 0;
    }) || targetBills[0];

    setPaymentTargetClearance(target || null);
    setIsRecordPaymentOpen(true);
  };

  const handleToggleRowDropdown = (e, row) => {
    e.stopPropagation();
    if (activeRowDropdown?.id === row.id) {
      setActiveRowDropdown(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const dropdownHeight = row.type === 'BILL' ? 140 : 100;
    const spaceBelow = window.innerHeight - rect.bottom;
    let top = rect.bottom + 4;
    if (spaceBelow < dropdownHeight && rect.top > dropdownHeight) {
      top = rect.top - dropdownHeight - 4;
    }
    const width = 160;
    const left = Math.max(10, rect.right - width);
    setActiveRowDropdown({
      id: row.id,
      row,
      top,
      left
    });
  };

  const handleDeleteBill = async (bill) => {
    const isConfirmed = await confirmDelete({
      title: `Delete Clearance Bill #${bill.invoiceNo}?`,
      text: `Are you sure you want to delete clearance bill #${bill.invoiceNo} (Rs. ${Number(bill.grandTotal || 0).toLocaleString()})? This action cannot be undone.`,
      confirmButtonText: 'Yes, Delete Bill'
    });

    if (isConfirmed) {
      const res = await deleteClearance(bill.id);
      if (res?.success) {
        showToast(`Clearance bill #${bill.invoiceNo} deleted successfully!`, 'success');
        const remaining = targetBills.filter(b => b.id !== bill.id);
        if (remaining.length === 0) {
          onClose();
        } else {
          setActiveItem(remaining[0]);
        }
      } else {
        showError('Delete Failed', res?.message || 'Could not delete clearance bill');
      }
    }
  };

  const handleDeletePayment = async (payment, clearanceId) => {
    const isConfirmed = await confirmDelete({
      title: `Delete Payment of Rs. ${Number(payment.amount).toLocaleString()}?`,
      text: `Are you sure you want to revert this payment made on ${payment.date}? Remaining balance will be adjusted back.`,
      confirmButtonText: 'Yes, Delete Payment'
    });

    if (isConfirmed) {
      const res = await deleteClearancePayment(payment.id, clearanceId);
      if (res?.success) {
        showToast('Payment deleted successfully!', 'success');
        if (res.clearance) {
          if (!activeItem.isAgentKhata && activeItem.id === res.clearance.id) {
            setActiveItem(res.clearance);
          }
        }
      } else {
        showError('Delete Failed', res?.message || 'Could not delete payment');
      }
    }
  };

  return (
    <>
      <div className="clearance-modal-overlay fixed inset-0 z-[80] overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5 print:p-0 print:m-0 print:bg-white print:static print:block print:overflow-visible print:overflow-x-visible print:overflow-y-visible">
        <div className="clearance-modal-card bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden text-slate-900 dark:text-white animate-in fade-in zoom-in-95 duration-150 transition-colors print:max-h-none print:h-auto print:max-w-none print:w-full print:border-none print:shadow-none print:rounded-none print:overflow-visible print:overflow-x-visible print:overflow-y-visible print:block print:bg-white print:text-slate-950">
          
          {/* Print-Only Official Brand Header */}
          <div className="hidden print:flex flex-row items-center justify-between pb-3 px-1 pt-1 mb-3 border-b-2 border-slate-800">
            <div className="flex items-center gap-3">
              <img src={logoImg} alt="Khan Jacket House" className="h-11 w-auto object-contain" />
              <div>
                <h1 className="text-base font-extrabold text-slate-950 uppercase tracking-tight">
                  Khan Jacket House
                </h1>
                <p className="text-[10px] text-slate-600 font-medium">
                  China Import Consignments & Central Wholesale Warehouse • Lahore, Pakistan
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="inline-block px-3 py-1 rounded bg-slate-100 text-slate-900 font-black text-[11px] uppercase tracking-wider border border-slate-300">
                Clearing Agent Khata Statement
              </span>
              <div className="text-[10px] text-slate-600 font-mono mt-1">
                Print Date: <strong>{new Date().toLocaleDateString('en-GB')}</strong>
              </div>
              <div className="text-[9.5px] text-slate-500 font-mono">
                Status: <strong className="uppercase">{isCleared ? 'Cleared' : isPartial ? 'Partial Due' : 'Unpaid'}</strong>
              </div>
            </div>
          </div>

          {/* Top Header / Metadata Box */}
          <div className="p-4 sm:p-5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 print:p-2.5 print:bg-slate-50 print:border print:border-slate-300 print:rounded-lg print:mb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-200/80 dark:border-blue-900/60 shadow-2xs print:hidden">
                <Anchor className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tracking-tight print:text-sm print:text-slate-900">
                    Clearing Khata & Account Ledger
                  </h2>
                  {isReceivableKhata ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 print:bg-emerald-50 print:text-emerald-800 print:border-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Receivable (Lena)
                    </span>
                  ) : isCleared ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 print:bg-slate-100 print:text-slate-800 print:border-slate-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                      Settled
                    </span>
                  ) : isPartial ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 print:bg-rose-50 print:text-rose-800 print:border-rose-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      Payable (Partial)
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 print:bg-rose-50 print:text-rose-800 print:border-rose-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                      Payable (Dena)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400 mt-1 print:text-[10px] print:text-slate-700">
                  <span>Clearing Agent: <strong className="text-slate-900 dark:text-white font-bold print:text-slate-900">{agentName}</strong></span>
                  <span className="text-slate-300 dark:text-slate-700 print:text-slate-400">•</span>
                  <span>Party: <strong className="text-slate-800 dark:text-slate-200 font-semibold print:text-slate-900">{partyName}</strong></span>
                  {consigneeName && (
                    <>
                      <span className="text-slate-300 dark:text-slate-700 print:text-slate-400">•</span>
                      <span>Consignee: <strong className="text-slate-700 dark:text-slate-300 print:text-slate-800">{consigneeName}</strong></span>
                    </>
                  )}
                  {portName && (
                    <>
                      <span className="text-slate-300 dark:text-slate-700 print:text-slate-400">•</span>
                      <span className="font-mono text-slate-600 dark:text-slate-400 print:text-slate-700">{portName}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 print:hidden shrink-0 self-end sm:self-auto flex-wrap">
              {canEdit && (
                <button
                  type="button"
                  onClick={handleOpenPayment}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Record Payment</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => downloadClearanceKhataPDF({
                  agentName,
                  partyName,
                  consigneeName,
                  portName,
                  targetBills,
                  transactions: filteredLedger,
                  totalBilled,
                  totalPaid,
                  totalReceived,
                  totalRemaining,
                  isCleared,
                  isPartial
                })}
                className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer"
                title="Download PDF Statement"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PDF</span>
              </button>

              <button
                type="button"
                onClick={handlePrint}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-slate-200 dark:border-slate-700 shadow-2xs transition-all cursor-pointer"
                title="Print Khata Statement"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scope Switcher: All Bills of Agent vs Single Bill */}
          {agentBills.length > 1 && (
            <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs flex-wrap print:hidden">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span className="font-semibold text-slate-700 dark:text-slate-300">Khata Scope:</span>
                <div className="inline-flex rounded-lg bg-slate-200 dark:bg-slate-700 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewScope('ALL')}
                    className={`px-3 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
                      viewScope === 'ALL'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Full Party Khata ({agentBills.length} Bills)
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewScope('SINGLE')}
                    className={`px-3 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
                      viewScope === 'SINGLE'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    This Bill Only #{activeItem.invoiceNo || agentBills[0]?.invoiceNo}
                  </button>
                </div>
              </div>
              <div className="text-[11px] text-slate-500 font-mono">
                {targetBills.length} Bill{targetBills.length === 1 ? '' : 's'} included in statement
              </div>
            </div>
          )}

          {/* Modal Body / Khata Ledger Content */}
          <div 
            id="clearance-khata-print-area"
            className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs print:overflow-visible print:overflow-x-visible print:overflow-y-visible print:p-0 print:m-0 print:h-auto print:max-h-none print:space-y-3 print:bg-white print:text-slate-950 print:[scrollbar-width:none] print:[&::-webkit-scrollbar]:hidden"
          >
            
            {/* 1. Khata Financial Summary KPI Banner */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 print:grid-cols-3 print:gap-2.5">
              <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 print:bg-slate-50 print:border-slate-300 print:p-2.5 print:rounded-lg">
                <span className="text-[10px] font-bold text-slate-400 print:text-slate-600 uppercase tracking-wider block">
                  Total Charges / Bills
                </span>
                <div className="text-xl font-mono font-extrabold text-slate-900 dark:text-white print:text-slate-950 mt-1 print:mt-0.5 print:text-base">
                  Rs. {Math.round(totalBilled).toLocaleString()}
                </div>
                <span className="text-[11px] print:text-[9.5px] text-slate-400 print:text-slate-500 mt-0.5 block">
                  {targetBills.length} Bill{targetBills.length === 1 ? '' : 's'}
                  {receivableBillsCharge > 0 ? ` • Lena Bills: Rs. ${Math.round(receivableBillsCharge).toLocaleString()}` : ''}
                  {openingBalance > 0 ? ` • Opening (${openingType === 'RECEIVABLE' ? 'Lena' : 'Dena'}): Rs. ${Math.round(openingBalance).toLocaleString()}` : ''}
                </span>
              </div>

              <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 print:bg-slate-50 print:border-slate-300 print:p-2.5 print:rounded-lg">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 print:text-slate-700 uppercase tracking-wider block">
                  Paid Out / Received
                </span>
                <div className="text-xl font-mono font-extrabold text-slate-900 dark:text-white print:text-slate-950 mt-1 print:mt-0.5 print:text-base">
                  Rs. {Math.round(totalPaid).toLocaleString()}
                </div>
                <span className="text-[11px] print:text-[9.5px] text-slate-500 print:text-slate-600 mt-0.5 block">
                  Paid: Rs. {Math.round(totalPaid).toLocaleString()}
                  {totalReceived > 0 ? ` • Received: Rs. ${Math.round(totalReceived).toLocaleString()}` : ''}
                </span>
              </div>

              <div className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 print:bg-slate-50 print:border-slate-300 print:p-2.5 print:rounded-lg">
                <span className={`text-[10px] font-bold uppercase tracking-wider block ${
                  totalRemaining > 0
                    ? 'text-rose-600 dark:text-rose-400 print:text-rose-700'
                    : totalRemaining < 0
                    ? 'text-emerald-600 dark:text-emerald-400 print:text-emerald-700'
                    : 'text-slate-400 print:text-slate-600'
                }`}>
                  {totalRemaining > 0 ? 'Payable Balance (Dena Hai)' : totalRemaining < 0 ? 'Receivable Balance (Lena Hai)' : 'Net Balance'}
                </span>
                <div className={`text-xl font-mono font-extrabold mt-1 print:mt-0.5 print:text-base ${
                  totalRemaining > 0
                    ? 'text-rose-600 dark:text-rose-400 print:text-rose-700'
                    : totalRemaining < 0
                    ? 'text-emerald-600 dark:text-emerald-400 print:text-emerald-700'
                    : 'text-slate-500 print:text-slate-600'
                }`}>
                  Rs. {Math.round(Math.abs(totalRemaining)).toLocaleString()}
                </div>
                <span className="text-[11px] print:text-[9.5px] text-slate-400 print:text-slate-500 mt-0.5 block">
                  {totalRemaining > 0 ? 'Humne agent ko dena hai' : totalRemaining < 0 ? 'Humne party/agent se lena hai' : 'Account settled'}
                </span>
              </div>
            </div>

            {/* 2. Filters & Search for Ledger - Hidden in print */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1 print:hidden">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search ledger by Ref #, Container #, Description..."
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-hidden focus:border-blue-500 font-medium text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setTypeFilter('ALL')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    typeFilter === 'ALL'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All ({ledgerWithBalance.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('BILLS')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    typeFilter === 'BILLS'
                      ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Bills ({ledgerWithBalance.filter(t => t.type === 'BILL').length})
                </button>
                <button
                  type="button"
                  onClick={() => setTypeFilter('PAYMENTS')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    typeFilter === 'PAYMENTS'
                      ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Payments ({ledgerWithBalance.filter(t => t.type === 'PAYMENT').length})
                </button>
              </div>
            </div>

            {/* 3. Comprehensive Running Khata Ledger Table */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-2xs print:border print:border-slate-300 print:rounded-lg print:shadow-none print:overflow-visible print:w-full">
              <div className="overflow-x-auto print:overflow-visible print:w-full">
                <table className="w-full text-left border-collapse print:w-full print:text-[10px]">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/70 text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700 print:bg-slate-100 print:text-slate-800 print:border-b-2 print:border-slate-400">
                      <th className="py-2.5 px-3 w-10 text-center print:py-1.5 print:px-1.5 print:w-7">#</th>
                      <th className="py-2.5 px-3 print:py-1.5 print:px-2">Date</th>
                      <th className="py-2.5 px-3 text-center print:py-1.5 print:px-1.5">Type</th>
                      <th className="py-2.5 px-3 print:py-1.5 print:px-2">Ref / Bill #</th>
                      <th className="py-2.5 px-3 print:py-1.5 print:px-2">Particulars & Description</th>
                      <th className="py-2.5 px-3 text-right print:py-1.5 print:px-2">Payable (+)</th>
                      <th className="py-2.5 px-3 text-right print:py-1.5 print:px-2">Paid / Adv (-)</th>
                      <th className="py-2.5 px-3 text-right print:py-1.5 print:px-2">Balance</th>
                      <th className="py-2.5 px-3 text-center print:hidden">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {filteredLedger.length === 0 ? (
                      <tr>
                        <td colSpan="9" className="py-10 text-center text-slate-400 font-medium">
                          No transactions found in ledger. Click "+ Record Payment" to record an installment.
                        </td>
                      </tr>
                    ) : (
                      filteredLedger.map((row) => {
                        const isBill = row.type === 'BILL';
                        return (
                          <tr 
                            key={row.id} 
                            className={`transition-colors ${
                              isBill 
                                ? 'bg-white dark:bg-slate-900 hover:bg-slate-50/60 dark:hover:bg-slate-800/40' 
                                : 'bg-emerald-50/20 dark:bg-emerald-950/10 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20'
                            }`}
                          >
                            {/* Sr # */}
                            <td className="py-2.5 px-3 text-center font-mono text-slate-400 text-[11px] print:py-1.5 print:px-1.5 print:text-[9.5px]">
                              {row.sr}
                            </td>

                            {/* Date */}
                            <td className="py-2.5 px-3 whitespace-nowrap font-medium text-slate-800 dark:text-slate-200 print:py-1.5 print:px-2 print:text-[10px] print:text-slate-900">
                              {row.date}
                            </td>

                            {/* Type */}
                            <td className="py-2.5 px-3 text-center whitespace-nowrap print:py-1.5 print:px-1.5">
                              {row.type === 'OPENING' ? (
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border print:bg-slate-100 print:text-slate-800 print:border-slate-300 print:text-[9px] ${
                                  row.openingType === 'RECEIVABLE'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-900/60'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}>
                                  {row.openingType === 'RECEIVABLE' ? 'Open (Lena)' : 'Open (Dena)'}
                                </span>
                              ) : isBill ? (
                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border print:bg-slate-100 print:text-slate-800 print:border-slate-300 print:text-[9px] ${
                                  row.billType === 'RECEIVABLE'
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-900/60'
                                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                }`}>
                                  <Receipt className="w-3 h-3 print:hidden" />
                                  {row.billType === 'RECEIVABLE' ? 'Bill (Lena)' : 'Bill'}
                                </span>
                              ) : row.paymentType === 'RECEIVED' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-900/60 print:bg-emerald-50 print:text-emerald-800 print:border-emerald-300 print:text-[9px]">
                                  <ArrowDownLeft className="w-3 h-3 print:hidden" />
                                  Received
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 print:bg-slate-100 print:text-slate-800 print:border-slate-300 print:text-[9px]">
                                  <ArrowUpRight className="w-3 h-3 print:hidden" />
                                  Paid Out
                                </span>
                              )}
                            </td>

                            {/* Ref / Bill # */}
                            <td className="py-2.5 px-3 whitespace-nowrap print:py-1.5 print:px-2">
                              <span className="font-mono font-bold text-slate-900 dark:text-white print:text-slate-900 print:text-[10px]">
                                {row.ref}
                              </span>
                              {row.container && (
                                <div className="text-[10px] font-mono text-slate-400 print:text-slate-500 print:text-[9px]">
                                  Cont: {row.container}
                                </div>
                              )}
                            </td>

                            {/* Particulars & Description */}
                            <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-sm print:py-1.5 print:px-2 print:max-w-none print:text-slate-800 print:text-[9.5px]">
                              <div className="truncate print:whitespace-normal font-medium" title={row.description}>
                                {row.description}
                              </div>
                              {row.paymentMethod && (
                                <div className="text-[10px] text-slate-400 print:text-slate-500 print:text-[9px]">
                                  Mode: <span className="font-semibold text-slate-500 dark:text-slate-300 print:text-slate-700">{row.paymentMethod}</span>
                                </div>
                              )}
                            </td>

                            {/* Billed (Debit +) */}
                            <td className="py-2.5 px-3 text-right whitespace-nowrap font-mono font-bold text-slate-900 dark:text-white print:py-1.5 print:px-2 print:text-slate-950 print:text-[10px]">
                              {row.debit > 0 ? `Rs. ${Math.round(row.debit).toLocaleString()}` : '—'}
                            </td>

                            {/* Paid (Credit -) */}
                            <td className="py-2.5 px-3 text-right whitespace-nowrap font-mono font-bold text-emerald-600 dark:text-emerald-400 print:py-1.5 print:px-2 print:text-emerald-700 print:text-[10px]">
                              {row.credit > 0 ? `- Rs. ${Math.round(row.credit).toLocaleString()}` : '—'}
                            </td>

                            {/* Running Balance (=) */}
                            <td className="py-2.5 px-3 text-right whitespace-nowrap font-mono font-extrabold text-xs print:py-1.5 print:px-2 print:text-[10.5px]">
                              <span className={row.runningBalance > 0 ? 'text-rose-600 dark:text-rose-400 print:text-rose-700' : row.runningBalance < 0 ? 'text-emerald-600 dark:text-emerald-400 print:text-emerald-700' : 'text-slate-500 print:text-slate-700'}>
                                Rs. {Math.round(Math.abs(row.runningBalance)).toLocaleString()}
                              </span>
                              {row.runningBalance !== 0 && (
                                <span className="ml-1 text-[9px] font-sans font-bold opacity-75">
                                  {row.runningBalance > 0 ? 'Pay' : 'Recv'}
                                </span>
                              )}
                            </td>

                            {/* Actions (3 Dots Dropdown Trigger) - Hidden in print */}
                            <td className="py-2.5 px-3 text-center whitespace-nowrap print:hidden" onClick={(e) => e.stopPropagation()}>
                              {row.type === 'OPENING' ? (
                                <span className="text-slate-300 dark:text-slate-600 font-mono">—</span>
                              ) : !canEdit && !canDelete && row.type !== 'BILL' ? (
                                <span className="text-slate-300 dark:text-slate-600 font-mono">—</span>
                              ) : !canEdit && !canDelete && row.type === 'BILL' ? (
                                <button
                                  type="button"
                                  onClick={() => downloadClearancePDF(row.originalBill)}
                                  className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                                  title="Download Bill PDF"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => handleToggleRowDropdown(e, row)}
                                  className={`ledger-row-trigger p-1.5 rounded-lg transition-colors cursor-pointer ${
                                    activeRowDropdown?.id === row.id
                                      ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300'
                                      : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                  title="Actions (Edit, Delete, Download)"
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
                  {filteredLedger.length > 0 && (
                    <tfoot className="bg-slate-50 dark:bg-slate-800/80 font-bold border-t-2 border-slate-200 dark:border-slate-700 text-xs print:bg-slate-100 print:border-t-2 print:border-slate-400 print:text-[10.5px]">
                      <tr>
                        <td colSpan="5" className="py-3 px-3 uppercase text-[11px] text-slate-500 tracking-wider print:py-2 print:px-2 print:text-slate-900 print:font-extrabold">
                          Net Khata Balance Total:
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-900 dark:text-white print:text-slate-950 print:py-2 print:px-2">
                          Rs. {Math.round(totalLedgerDebit).toLocaleString()}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 dark:text-slate-200 print:text-slate-800 print:py-2 print:px-2">
                          Rs. {Math.round(totalLedgerCredit).toLocaleString()}
                        </td>
                        <td className={`py-3 px-3 text-right font-mono text-sm print:text-xs print:py-2 print:px-2 ${
                          totalRemaining > 0 ? 'text-rose-600 dark:text-rose-400 print:text-rose-700' : totalRemaining < 0 ? 'text-emerald-600 dark:text-emerald-400 print:text-emerald-700' : 'text-slate-500'
                        }`}>
                          Rs. {Math.round(Math.abs(totalRemaining)).toLocaleString()} {totalRemaining > 0 ? '(Dena)' : totalRemaining < 0 ? '(Lena)' : ''}
                        </td>
                        <td className="print:hidden"></td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>

            {/* 4. Single Bill Itemized Duty Breakdown Accordion - Hidden in print */}
            {viewScope === 'SINGLE' && targetBills[0] && (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden print:hidden">
                <button
                  type="button"
                  onClick={() => setShowBillBreakdown(prev => !prev)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/70 text-left flex items-center justify-between font-bold text-slate-700 dark:text-slate-300 text-xs cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Original Bill #{targetBills[0].invoiceNo} Itemized Duty & Port Expenses Breakdown</span>
                  </div>
                  {showBillBreakdown ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {showBillBreakdown && (
                  <div className="p-4 space-y-2.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <span className="text-slate-400 block font-medium">Custom Duty:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          Rs. {Math.round(Number(targetBills[0].customDuty || 0)).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Shipping Line + Empty:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          Rs. {Math.round(Number(targetBills[0].shippingLineCharges || 0)).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Port Payment:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          Rs. {Math.round(Number(targetBills[0].portPayment || 0)).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Clearance Charges:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          Rs. {Math.round(Number(targetBills[0].clearanceCharges || 0)).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Consignee (Concinises):</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          Rs. {Math.round(Number(targetBills[0].consigneeCharges || 0)).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">DryPort Expenses:</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          Rs. {Math.round(Number(targetBills[0].dryPortExpenses || 0)).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Service & Agency:</span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          Rs. {Math.round(Number(targetBills[0].serviceCharges || 0) + Number(targetBills[0].agencyFee || 0)).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Other Expenses:</span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          Rs. {Math.round(Number(targetBills[0].otherExpenses || 0)).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-xs pt-1">
                      <span className="font-bold text-slate-600 dark:text-slate-400">Total Landed Consignment Duty & Expenses:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white text-sm">
                        Rs. {Math.round(Number(targetBills[0].grandTotal || 0)).toLocaleString()}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 5. Official Signatures Strip for Print */}
            <div className="hidden print:grid grid-cols-3 gap-6 pt-10 mt-6 border-t border-slate-300 text-center text-[10px] text-slate-600 print-avoid-break">
              <div>
                <div className="border-t border-slate-400 w-36 mx-auto mb-1"></div>
                <span className="font-semibold text-slate-700">Prepared By</span>
              </div>
              <div>
                <div className="border-t border-slate-400 w-36 mx-auto mb-1"></div>
                <span className="font-semibold text-slate-700">Clearing Agent Rep</span>
              </div>
              <div>
                <div className="border-t border-slate-400 w-36 mx-auto mb-1"></div>
                <span className="font-semibold text-slate-700">Authorized Signature</span>
              </div>
            </div>

          </div>

        </div>
      </div>

      {/* Record Payment Modal */}
      {isRecordPaymentOpen && (paymentTargetClearance || matchedAgent) && (
        <RecordClearancePaymentModal
          clearance={paymentTargetClearance}
          agent={paymentTargetClearance ? null : matchedAgent}
          isOpen={isRecordPaymentOpen}
          onClose={() => {
            setIsRecordPaymentOpen(false);
            setPaymentTargetClearance(null);
          }}
          onSuccess={(updated) => {
            if (updated) {
              if (!activeItem.isAgentKhata && activeItem.id === updated.id) {
                setActiveItem(updated);
              }
            }
          }}
        />
      )}

      {/* Floating 3-Dots Dropdown for Ledger Row */}
      {activeRowDropdown && (
        <div
          className="ledger-row-dropdown fixed z-[100] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl py-1.5 min-w-[160px] animate-in fade-in zoom-in-95 duration-100 text-xs print:hidden"
          style={{ top: activeRowDropdown.top, left: activeRowDropdown.left }}
          onClick={(e) => e.stopPropagation()}
        >
          {activeRowDropdown.row.type === 'BILL' ? (
            <>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    const bill = activeRowDropdown.row.originalBill;
                    setActiveRowDropdown(null);
                    setEditingClearanceBill(bill);
                  }}
                  className="w-full text-left px-3 py-2 flex items-center gap-2 text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-blue-500" />
                  <span className="font-medium">Edit Bill</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const bill = activeRowDropdown.row.originalBill;
                  setActiveRowDropdown(null);
                  downloadClearancePDF(bill);
                }}
                className="w-full text-left px-3 py-2 flex items-center gap-2 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-500" />
                <span className="font-medium">Download PDF</span>
              </button>

              {canDelete && (
                <>
                  <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      const bill = activeRowDropdown.row.originalBill;
                      setActiveRowDropdown(null);
                      handleDeleteBill(bill);
                    }}
                    className="w-full text-left px-3 py-2 flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span className="font-medium">Delete Bill</span>
                  </button>
                </>
              )}
            </>
          ) : (
            <>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    const row = activeRowDropdown.row;
                    setActiveRowDropdown(null);
                    setEditingPaymentData({
                      payment: row.originalPayment,
                      clearanceId: row.clearanceId
                    });
                  }}
                  className="w-full text-left px-3 py-2 flex items-center gap-2 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="font-medium">Edit Payment</span>
                </button>
              )}

              {canDelete && (
                <>
                  <div className="h-px bg-slate-100 dark:bg-slate-800 my-1" />
                  <button
                    type="button"
                    onClick={() => {
                      const row = activeRowDropdown.row;
                      setActiveRowDropdown(null);
                      handleDeletePayment(row.originalPayment, row.clearanceId);
                    }}
                    className="w-full text-left px-3 py-2 flex items-center gap-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                    <span className="font-medium">Delete Payment</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Edit Clearance Bill Modal */}
      {editingClearanceBill && (
        <NewClearanceModal
          isOpen={!!editingClearanceBill}
          onClose={() => setEditingClearanceBill(null)}
          editingClearance={editingClearanceBill}
        />
      )}

      {/* Edit Clearance Payment Modal */}
      {editingPaymentData && (
        <EditClearancePaymentModal
          isOpen={!!editingPaymentData}
          paymentData={editingPaymentData}
          onClose={() => setEditingPaymentData(null)}
          onSuccess={(updatedClearance) => {
            if (updatedClearance) {
              if (!activeItem.isAgentKhata && activeItem.id === updatedClearance.id) {
                setActiveItem(updatedClearance);
              }
            }
          }}
        />
      )}
    </>
  );
};

// Dedicated Edit Clearance Payment Modal
const EditClearancePaymentModal = ({ isOpen, paymentData, onClose, onSuccess }) => {
  const { updateClearancePayment } = useApp();
  const payment = paymentData?.payment;
  const clearanceId = paymentData?.clearanceId;

  const [amount, setAmount] = useState(payment ? Number(payment.amount) || '' : '');
  const [paymentType, setPaymentType] = useState(payment?.paymentType === 'RECEIVED' ? 'RECEIVED' : 'PAID');
  const [date, setDate] = useState(payment?.date || new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState(payment?.paymentMethod || 'Bank Transfer / Wire');
  const [refNo, setRefNo] = useState(payment?.refNo || '');
  const [notes, setNotes] = useState(payment?.notes || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !payment) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    const payNum = Math.max(0, Number(amount) || 0);

    if (payNum <= 0) {
      setErrorMsg('Please enter a valid payment amount greater than 0.');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await updateClearancePayment(payment.id, clearanceId, {
        amount: payNum,
        paymentType,
        date,
        paymentMethod,
        refNo: refNo.trim() || null,
        notes: notes.trim() || null
      });

      if (res?.success) {
        showToast(`Payment of Rs. ${payNum.toLocaleString()} updated successfully!`, 'success');
        if (onSuccess) onSuccess(res.clearance);
        onClose();
      } else {
        setErrorMsg(res?.message || 'Failed to update clearance payment');
      }
    } catch (err) {
      setErrorMsg(err.message || 'An error occurred while updating payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[95] overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 transition-colors">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Edit Clearance Payment Installment
              </h3>
              <p className="text-xs text-slate-400">
                Update payment installment details & ledger balance
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Payment Direction
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setPaymentType('PAID')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  paymentType === 'PAID'
                    ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${paymentType === 'PAID' ? 'bg-rose-500' : 'bg-slate-400/60'}`} />
                <span>Payment Paid (Diya)</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentType('RECEIVED')}
                className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  paymentType === 'RECEIVED'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${paymentType === 'RECEIVED' ? 'bg-emerald-500' : 'bg-slate-400/60'}`} />
                <span>Payment Received (Mila)</span>
              </button>
            </div>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Payment Amount (Rs.) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                Rs.
              </span>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={amount}
                onChange={e => setAmount(e.target.value)}
                placeholder="0"
                className="w-full pl-11 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500 transition-colors"
              />
            </div>
          </div>

          {/* Date & Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Payment Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500 transition-colors"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={e => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500 transition-colors"
              >
                <option value="Bank Transfer / Wire">Bank Transfer / Wire</option>
                <option value="Cash">Cash</option>
                <option value="Cheque">Cheque</option>
                <option value="Online / Raast">Online / Raast</option>
                <option value="Initial Advance">Initial Advance</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          {/* Ref # */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Reference / Cheque # (Optional)
            </label>
            <input
              type="text"
              value={refNo}
              onChange={e => setRefNo(e.target.value)}
              placeholder="e.g. TR-9942, Chq #4401"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Notes / Particulars (Optional)
            </label>
            <textarea
              rows="2"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Details about this payment..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500 transition-colors"
            />
          </div>

          {/* Footer buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
            >
              {isSubmitting ? (
                <span>Saving...</span>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Update Payment</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
