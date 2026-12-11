import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, Navigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import {
  Ship,
  Plus,
  Search,
  Eye,
  Download,
  CheckCircle2,
  X,
  Receipt,
  CreditCard,
  MoreVertical,
  Pencil,
  Trash2,
  AlertCircle,
  Anchor,
  Truck,
  FileText,
  Printer,
  ExternalLink,
  BookOpen,
  Wallet
} from 'lucide-react';
import { downloadInvoicePDF, downloadClearancePDF, downloadClearanceKhataPDF, downloadClearanceListPDF } from '../../utils/pdfGenerator';
import { Pagination } from '../common/Pagination';
import { confirmDelete, showToast, showError } from '../../utils/sweetalert';
import { NewClearanceModal } from './NewClearanceModal';
import { ClearanceBillModal } from './ClearanceBillModal';
import { ClearanceKhataModal } from './ClearanceKhataModal';
import { RecordClearancePaymentModal } from './RecordClearancePaymentModal';
import { AddClearingAgentModal } from './AddClearingAgentModal';

export const PurchasesList = ({ defaultTab }) => {
  const location = useLocation();
  const isClearance = location.pathname.startsWith('/clearance') || defaultTab === 'CLEARANCE';
  const activeTab = isClearance ? 'CLEARANCE' : 'PURCHASES';

  const { 
    currentUser,
    purchases = [], 
    clearances = [],
    clearingAgents = [],
    clearanceSubTab = 'BILLS',
    setClearanceSubTab,
    updatePurchase,
    deletePurchase,
    deleteClearance,
    deleteClearingAgent,
    setIsNewPurchaseOpen,
    isNewClearanceOpen,
    setIsNewClearanceOpen,
    setSelectedArticleDetail, 
    articles = [],
    isAdmin,
    canEdit,
    canDelete
  } = useApp();

  // Search & Pagination for Purchases
  const [search, setSearch] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  // Search & Pagination for Clearances (Bills)
  const [clearanceSearch, setClearanceSearch] = useState('');
  const [clearancePage, setClearancePage] = useState(1);
  const [selectedClearanceForBill, setSelectedClearanceForBill] = useState(null);
  const [selectedClearanceForKhata, setSelectedClearanceForKhata] = useState(null);
  const [selectedClearanceForPayment, setSelectedClearanceForPayment] = useState(null);
  const [selectedAgentForPayment, setSelectedAgentForPayment] = useState(null);
  const [isClearancePaymentOpen, setIsClearancePaymentOpen] = useState(false);
  const [clearanceFilter, setClearanceFilter] = useState('ALL'); // 'ALL' | 'DUE' | 'PAID'
  const [editingClearance, setEditingClearance] = useState(null);
  const [isAddAgentOpen, setIsAddAgentOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState(null);

  // Search & Pagination for Clearing Agents (Khata Directory)
  const [agentSearch, setAgentSearch] = useState('');
  const [agentFilter, setAgentFilter] = useState('ALL'); // 'ALL' | 'DUE' | 'PAID'
  const [agentPage, setAgentPage] = useState(1);

  // 3-Dots Dropdown State (Purchases & Clearances)
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [activeClearanceDropdown, setActiveClearanceDropdown] = useState(null);

  // Edit Modal State
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [editForm, setEditForm] = useState({
    invoiceNo: '',
    purchaseDate: '',
    containerNo: '',
    extraExpenses: 0,
    expenseNote: 'Freight & Clearing',
    paidAmount: 0,
    notes: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editError, setEditError] = useState('');

  // Close active dropdown on outside click, window resize, or scroll
  useEffect(() => {
    const handleClose = (e) => {
      if (e?.target?.closest?.('.purchase-action-menu') || e?.target?.closest?.('.clearance-action-menu')) return;
      setActiveDropdown(null);
      setActiveClearanceDropdown(null);
    };
    if (activeDropdown || activeClearanceDropdown) {
      document.addEventListener('click', handleClose);
      window.addEventListener('resize', handleClose);
      window.addEventListener('scroll', handleClose, true);
    }
    return () => {
      document.removeEventListener('click', handleClose);
      window.removeEventListener('resize', handleClose);
      window.removeEventListener('scroll', handleClose, true);
    };
  }, [activeDropdown, activeClearanceDropdown]);

  const handleToggleDropdown = (e, item) => {
    e.stopPropagation();
    setActiveClearanceDropdown(null);
    if (activeDropdown?.id === item.id) {
      setActiveDropdown(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const dropdownHeight = 160;
    const spaceBelow = window.innerHeight - rect.bottom;

    let top = rect.bottom + 6;
    if (spaceBelow < dropdownHeight && rect.top > dropdownHeight) {
      top = rect.top - dropdownHeight - 6;
    }

    const width = 185;
    const left = Math.max(10, rect.right - width);

    setActiveDropdown({
      id: item.id,
      item,
      top,
      left
    });
  };

  const handleToggleClearanceDropdown = (e, item) => {
    e.stopPropagation();
    setActiveDropdown(null);
    if (activeClearanceDropdown?.id === item.id) {
      setActiveClearanceDropdown(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const dropdownHeight = 230;
    const spaceBelow = window.innerHeight - rect.bottom;

    let top = rect.bottom + 6;
    if (spaceBelow < dropdownHeight && rect.top > dropdownHeight) {
      top = rect.top - dropdownHeight - 6;
    }

    const width = 200;
    const left = Math.max(10, rect.right - width);

    setActiveClearanceDropdown({
      id: item.id,
      item,
      top,
      left
    });
  };

  const handleStartEdit = (pur) => {
    setActiveDropdown(null);
    setEditError('');
    setEditForm({
      invoiceNo: pur.invoiceNo || '',
      purchaseDate: pur.purchaseDate || '',
      containerNo: pur.containerNo || '',
      extraExpenses: Number(pur.extraExpenses) || 0,
      expenseNote: pur.expenseNote || 'Freight & Clearing',
      paidAmount: Number(pur.paidAmount) || 0,
      notes: pur.notes || ''
    });
    setEditingPurchase(pur);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingPurchase) return;
    setIsSubmitting(true);
    setEditError('');

    try {
      const extraExpensesNum = Math.max(0, Number(editForm.extraExpenses) || 0);
      const paidAmountNum = Math.max(0, Number(editForm.paidAmount) || 0);

      const res = await updatePurchase(editingPurchase.id, {
        invoiceNo: editForm.invoiceNo.trim(),
        purchaseDate: editForm.purchaseDate,
        containerNo: editForm.containerNo.trim(),
        extraExpenses: extraExpensesNum,
        expenseNote: editForm.expenseNote.trim(),
        paidAmount: paidAmountNum,
        notes: editForm.notes.trim()
      });

      if (res?.success) {
        showToast(`Purchase invoice #${editForm.invoiceNo} updated successfully!`, 'success');
        setEditingPurchase(null);
      } else {
        setEditError(res?.message || 'Failed to update purchase invoice');
      }
    } catch (err) {
      setEditError(err.message || 'An error occurred while updating purchase');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (pur) => {
    setActiveDropdown(null);
    const totalPcs = pur.items?.reduce((s, i) => s + (Number(i.quantity) || 0), 0) || 0;
    const isConfirmed = await confirmDelete({
      title: `Delete Invoice #${pur.invoiceNo}?`,
      text: `Are you sure you want to delete China purchase invoice #${pur.invoiceNo} (${pur.supplierName})? This will safely revert ${totalPcs.toLocaleString()} pcs from warehouse stock and adjust supplier balance by Rs. ${Math.round(Number(pur.totalBill || 0)).toLocaleString()}.`,
      confirmButtonText: 'Yes, Delete Purchase'
    });

    if (isConfirmed) {
      const res = await deletePurchase(pur.id);
      if (res?.success) {
        showToast(`Invoice #${pur.invoiceNo} deleted successfully!`, 'success');
      } else {
        showError('Cannot Delete Purchase', res?.message || 'Failed to delete purchase record');
      }
    }
  };

  const handleDeleteClearance = async (c) => {
    const isConfirmed = await confirmDelete({
      title: `Delete Clearance Bill #${c.invoiceNo}?`,
      text: `Are you sure you want to delete clearance bill #${c.invoiceNo} (${c.clearingAgent || 'Clearance Bill'}) for container ${c.containerNumber || 'N/A'}? Grand total Rs. ${Math.round(Number(c.grandTotal || 0)).toLocaleString()} will be removed.`,
      confirmButtonText: 'Yes, Delete Clearance'
    });

    if (isConfirmed) {
      const res = await deleteClearance(c.id);
      if (res?.success) {
        showToast(`Clearance bill #${c.invoiceNo} deleted successfully!`, 'success');
      } else {
        showError('Cannot Delete Clearance', res?.message || 'Failed to delete clearance bill');
      }
    }
  };

  const handleDeleteAgent = async (ag) => {
    const isConfirmed = await confirmDelete({
      title: `Delete Clearing Agent "${ag.agentName}"?`,
      text: `Are you sure you want to delete clearing agent "${ag.agentName}" and all linked clearance bills & payments? This action cannot be undone.`,
      confirmButtonText: 'Yes, Delete Agent'
    });
    if (isConfirmed) {
      const res = await deleteClearingAgent(ag.id);
      if (res?.success) {
        showToast(`Clearing agent "${ag.agentName}" deleted successfully!`, 'success');
      } else {
        showError('Cannot Delete Agent', res?.message || 'Failed to delete clearing agent');
      }
    }
  };

  const filteredPurchases = purchases.filter(p => 
    p.invoiceNo.toLowerCase().includes(search.toLowerCase()) ||
    p.supplierName.toLowerCase().includes(search.toLowerCase()) ||
    p.containerNo?.toLowerCase().includes(search.toLowerCase()) ||
    p.items?.some(it => it.articleNo.toLowerCase().includes(search.toLowerCase()))
  );

  const filteredClearances = clearances.filter(c => {
    const q = clearanceSearch.toLowerCase().trim();
    const matchesSearch = !q || (
      c.invoiceNo?.toLowerCase().includes(q) ||
      c.clearingAgent?.toLowerCase().includes(q) ||
      c.gdNo?.toLowerCase().includes(q) ||
      c.blNumber?.toLowerCase().includes(q) ||
      c.containerNumber?.toLowerCase().includes(q) ||
      c.party?.toLowerCase().includes(q) ||
      c.consignee?.toLowerCase().includes(q) ||
      c.port?.toLowerCase().includes(q)
    );
    if (!matchesSearch) return false;

    const grand = Number(c.grandTotal || 0);
    const paid = Number(c.paidAmount || 0);
    const rem = Number(c.remainingAmount !== undefined ? c.remainingAmount : Math.max(0, grand - paid));

    if (clearanceFilter === 'DUE') return rem > 0;
    if (clearanceFilter === 'RECEIVABLE') return rem < 0;
    if (clearanceFilter === 'PAID') return rem === 0 && (grand > 0 || paid > 0);
    return true;
  });

  const totalPurchasesAmount = purchases.reduce((s, p) => s + (Number(p.totalBill) || 0), 0);
  const totalPaidAmount = purchases.reduce((s, p) => s + (Number(p.paidAmount) || 0), 0);
  const totalRemainingAmount = purchases.reduce((s, p) => s + (Number(p.remainingAmount) || 0), 0);

  const totalClearanceDuty = clearances.reduce((s, c) => s + (Number(c.customDuty) || 0), 0);
  const totalClearanceExpenses = clearances.reduce((s, c) => s + (Number(c.totalExpenses) || 0), 0);
  // Merge persisted ClearingAgents with Clearances so both Opening-only Khatas and bill-linked Khatas stay 100% synced
  const agentKhatas = useMemo(() => {
    if (clearingAgents.length > 0) {
      return clearingAgents.map(ag => ({
        ...ag,
        isAgentKhata: true,
        agentName: ag.agentName || ag.name || 'BARCA TRADERS',
        party: ag.party || 'TOOR HAJI',
        consignee: ag.consignee || '',
        agency: ag.agency || '',
        port: ag.port || 'AKDP / DryPort',
        openingBalance: Number(ag.openingBalance) || 0,
        openingType: ag.openingType === 'RECEIVABLE' ? 'RECEIVABLE' : 'PAYABLE',
        bills: Array.isArray(ag.bills) ? ag.bills : [],
        allPayments: Array.isArray(ag.allPayments) ? ag.allPayments : [],
        totalGrand: Number(ag.totalGrand) || 0,
        totalPaid: Number(ag.totalPaid) || 0,
        totalReceived: Number(ag.totalReceived) || 0,
        totalRemaining: Number(ag.netBalance ?? ag.totalRemaining) || 0,
        netBalance: Number(ag.netBalance ?? ag.totalRemaining) || 0,
        payableAmount: Number(ag.payableAmount) || 0,
        receivableAmount: Number(ag.receivableAmount) || 0,
        balanceDirection: ag.balanceDirection || 'SETTLED',
        status: ag.status || 'UNPAID'
      }));
    }

    const map = new Map();
    clearances.forEach(c => {
      const rawAgent = (c.clearingAgent || 'BARCA TRADERS').trim();
      const key = rawAgent.toLowerCase();
      if (!map.has(key)) {
        map.set(key, {
          id: `agent-${key}`,
          isAgentKhata: true,
          agentName: rawAgent,
          party: c.party || 'TOOR HAJI',
          consignee: c.consignee || '',
          agency: c.agency || '',
          port: c.port || 'AKDP / DryPort',
          openingBalance: 0,
          bills: [],
          totalGrand: 0,
          totalPaid: 0,
          totalRemaining: 0,
          allPayments: []
        });
      }
      const ag = map.get(key);
      ag.bills.push(c);
      const grand = Number(c.grandTotal || 0);
      const paid = Number(c.paidAmount || 0);
      const isRecvBill = String(c.billType || 'PAYABLE').toUpperCase() === 'RECEIVABLE';
      const rem = Number(c.remainingAmount !== undefined ? c.remainingAmount : (isRecvBill ? paid - grand : grand - paid));
      ag.totalGrand += isRecvBill ? 0 : grand;
      ag.totalPaid += isRecvBill ? 0 : paid;
      ag.totalRemaining += rem;

      if (Array.isArray(c.payments)) {
        c.payments.forEach(p => {
          ag.allPayments.push({
            ...p,
            clearanceId: c.id,
            billInvoiceNo: c.invoiceNo,
            containerNumber: c.containerNumber
          });
        });
      }
    });

    return Array.from(map.values()).map(ag => {
      let status = 'UNPAID';
      if (ag.totalRemaining <= 0 && ag.totalGrand > 0) status = 'CLEARED';
      else if (ag.totalPaid > 0) status = 'PARTIAL';
      return {
        ...ag,
        status
      };
    });
  }, [clearingAgents, clearances]);

  const totalClearancePayable = agentKhatas.length > 0
    ? agentKhatas.reduce((s, a) => s + (Number(a.netBalance ?? a.totalRemaining ?? 0) > 0 ? Number(a.netBalance ?? a.totalRemaining ?? 0) : 0), 0)
    : clearances.reduce((s, c) => {
        const rem = Number(c.remainingAmount !== undefined ? c.remainingAmount : (Number(c.grandTotal || 0) - Number(c.paidAmount || 0)));
        return s + (rem > 0 ? rem : 0);
      }, 0);
  const totalClearanceReceivable = agentKhatas.length > 0
    ? agentKhatas.reduce((s, a) => s + (Number(a.netBalance ?? a.totalRemaining ?? 0) < 0 ? Math.abs(Number(a.netBalance ?? a.totalRemaining ?? 0)) : 0), 0)
    : clearances.reduce((s, c) => {
        const rem = Number(c.remainingAmount !== undefined ? c.remainingAmount : (Number(c.grandTotal || 0) - Number(c.paidAmount || 0)));
        return s + (rem < 0 ? Math.abs(rem) : 0);
      }, 0);
  const totalClearancePaid = agentKhatas.length > 0
    ? agentKhatas.reduce((s, a) => s + (Number(a.totalPaid) || 0), 0)
    : clearances.reduce((s, c) => s + (Number(c.paidAmount) || 0), 0);

  const filteredAgents = useMemo(() => {
    return agentKhatas.filter(ag => {
      const q = agentSearch.toLowerCase().trim();
      const match = !q || (
        ag.agentName.toLowerCase().includes(q) ||
        ag.party.toLowerCase().includes(q) ||
        (ag.consignee && ag.consignee.toLowerCase().includes(q)) ||
        (ag.agency && ag.agency.toLowerCase().includes(q)) ||
        ag.bills.some(b => (b.containerNumber && b.containerNumber.toLowerCase().includes(q)) || (b.invoiceNo && b.invoiceNo.toLowerCase().includes(q)))
      );
      if (!match) return false;

      const net = Number(ag.netBalance ?? ag.totalRemaining ?? 0);
      if (agentFilter === 'DUE') return net > 0;
      if (agentFilter === 'RECEIVABLE') return net < 0;
      if (agentFilter === 'PAID') return net === 0 && (Number(ag.totalGrand || 0) > 0 || Number(ag.totalPaid || 0) > 0 || Number(ag.totalReceived || 0) > 0);
      return true;
    });
  }, [agentKhatas, agentSearch, agentFilter]);

  const totalAgentsCount = agentKhatas.length;
  const dueAgentsCount = agentKhatas.filter(a => Number(a.netBalance ?? a.totalRemaining ?? 0) > 0).length;
  const receivableAgentsCount = agentKhatas.filter(a => Number(a.netBalance ?? a.totalRemaining ?? 0) < 0).length;
  const paidAgentsCount = agentKhatas.filter(a => Number(a.netBalance ?? a.totalRemaining ?? 0) === 0 && (Number(a.totalGrand || 0) > 0 || Number(a.totalPaid || 0) > 0 || Number(a.totalReceived || 0) > 0)).length;

  const dueClearancesCount = clearances.filter(c => {
    const rem = Number(c.remainingAmount !== undefined ? c.remainingAmount : Math.max(0, Number(c.grandTotal || 0) - Number(c.paidAmount || 0)));
    return rem > 0;
  }).length;

  const receivableClearancesCount = clearances.filter(c => {
    const rem = Number(c.remainingAmount !== undefined ? c.remainingAmount : Math.max(0, Number(c.grandTotal || 0) - Number(c.paidAmount || 0)));
    return rem < 0;
  }).length;

  const paidClearancesCount = clearances.filter(c => {
    const grand = Number(c.grandTotal || 0);
    const paid = Number(c.paidAmount || 0);
    const rem = Number(c.remainingAmount !== undefined ? c.remainingAmount : Math.max(0, grand - paid));
    return rem === 0 && (grand > 0 || paid > 0);
  }).length;

  // Live calculation for edit form
  const editItemsSubtotal = Number(editingPurchase?.itemsSubtotal) || 0;
  const editExtraExpenses = Math.max(0, Number(editForm.extraExpenses) || 0);
  const editTotalBill = editItemsSubtotal + editExtraExpenses;
  const editPaidAmount = Math.max(0, Number(editForm.paidAmount) || 0);
  const editRemaining = editTotalBill - editPaidAmount;

  if (isClearance && !isAdmin) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="space-y-6">
      
      {/* ----------------- SCREEN VIEW (Hidden During Voucher Printing) ----------------- */}
      <div className="purchases-page-content space-y-6 print:hidden">

        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {isClearance ? 'Khan Traders Clearance' : 'China Purchases & Invoices'}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 whitespace-nowrap">
                {isClearance 
                  ? `${clearances.length} Duty Invoices`
                  : `${purchases.length} Shipments`}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {isClearance
                ? 'Clearing agents Khata, customs duty breakdown, DryPort & logistics vouchers'
                : 'China import consignments, multi-article container arrivals, and supplier bills'}
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            {isClearance && (
              <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 divide-x divide-slate-200 dark:divide-slate-700/80 shadow-2xs overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={() => downloadClearanceListPDF({ clearances })}
                  className="px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  title="Download Clearance Register PDF"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>PDF</span>
                </button>

                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAgent(null);
                        setIsAddAgentOpen(true);
                      }}
                      className="px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50/80 dark:hover:bg-indigo-950/40 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      title="Create New Clearing Agent Khata"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>Add Agent Khata</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedClearanceForPayment(clearances[0] || null);
                        setSelectedAgentForPayment(!clearances[0] ? (agentKhatas[0] || null) : null);
                        setIsClearancePaymentOpen(true);
                      }}
                      className="px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50/80 dark:hover:bg-emerald-950/40 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      title="Record Clearance Payment to Agent"
                    >
                      <CreditCard className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Payment</span>
                    </button>
                  </>
                )}
              </div>
            )}

            {canEdit && (
              isClearance ? (
                <button
                  type="button"
                  onClick={() => {
                    setEditingClearance(null);
                    setIsNewClearanceOpen(true);
                  }}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>New Clearance Bill</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsNewPurchaseOpen(true)}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>New Purchase Bill</span>
                </button>
              )
            )}
          </div>
        </div>

      {/* ----------------- PAGE CONTENT ----------------- */}
      {!isClearance ? (
        <>
          {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span className="font-bold uppercase tracking-wider">Total China Purchases</span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Ship className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xs text-slate-400 mb-2 font-medium">All recorded import bills</div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-white tracking-tight truncate">
            Rs. {Math.round(totalPurchasesAmount).toLocaleString()}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span className="font-bold uppercase tracking-wider">Total Paid Amount</span>
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 rounded-full shrink-0">Paid</span>
          </div>
          <div className="text-xs text-slate-400 mb-2 font-medium">Paid via Wire / LC</div>
          <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tracking-tight truncate">
            Rs. {Math.round(totalPaidAmount).toLocaleString()}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span className="font-bold uppercase tracking-wider">Total Remaining Balance</span>
            <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950 px-2 py-0.5 rounded-full shrink-0">Due</span>
          </div>
          <div className="text-xs text-slate-400 mb-2 font-medium">Payables to China factories</div>
          <div className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400 tracking-tight truncate">
            Rs. {Math.round(totalRemainingAmount).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by Invoice #, Supplier Name, Container #, Article (e.g. BF411)..."
            value={search}
            onChange={e => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 rounded-xl border border-slate-200 dark:border-slate-700 focus:border-blue-600 outline-hidden transition-all"
          />
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
          Showing {filteredPurchases.length} invoices
        </div>
      </div>

      {/* Purchases Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Invoice / Bill #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">China Supplier</th>
                <th className="py-3 px-4">Articles in Container</th>
                <th className="py-3 px-4 text-right">Total Bill</th>
                <th className="py-3 px-4 text-right">Paid</th>
                <th className="py-3 px-4 text-right">Remaining</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredPurchases.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-8 text-center text-slate-400 font-medium">
                    No purchase records found.
                  </td>
                </tr>
              ) : (
                filteredPurchases.slice((page - 1) * pageSize, page * pageSize).map((pur) => {
                  const totalPcs = pur.items?.reduce((s, i) => s + (Number(i.quantity) || 0), 0) || 0;
                  return (
                    <tr
                      key={pur.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer"
                      onClick={() => setSelectedInvoice(pur)}
                    >
                      {/* Invoice No */}
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-600 dark:text-blue-400">
                        {pur.invoiceNo}
                        {pur.containerNo && (
                          <div className="text-[10px] text-slate-400 font-normal">
                            Cont: {pur.containerNo}
                          </div>
                        )}
                      </td>

                      {/* Date */}
                      <td className="py-3.5 px-4 font-medium text-slate-600 dark:text-slate-400">
                        {pur.purchaseDate}
                      </td>

                      {/* Supplier */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">{pur.supplierName}</div>
                      </td>

                      {/* Articles included */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {pur.items?.map((item, idx) => (
                            <span
                              key={idx}
                              onClick={(e) => {
                                e.stopPropagation();
                                const art = articles.find(a => a.articleNo === item.articleNo);
                                if (art) setSelectedArticleDetail(art);
                              }}
                              className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-mono font-bold text-[11px] border border-blue-200 dark:border-blue-800 hover:bg-blue-600 hover:text-white transition-colors"
                              title="Click to view article record"
                            >
                              {item.articleNo}: {item.quantity} pcs
                            </span>
                          ))}
                        </div>
                        <span className="text-[10px] text-slate-400 mt-0.5 block">
                          Total: {totalPcs.toLocaleString()} pcs
                        </span>
                      </td>

                      {/* Total Bill */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                        Rs. {Math.round(Number(pur.totalBill || 0)).toLocaleString()}
                      </td>

                      {/* Paid */}
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        Rs. {Math.round(Number(pur.paidAmount || 0)).toLocaleString()}
                      </td>

                      {/* Remaining */}
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                        Rs. {Math.round(Number(pur.remainingAmount || 0)).toLocaleString()}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          <CheckCircle2 className="w-3 h-3" />
                          Warehouse Received
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-3.5 px-4 text-center" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => handleToggleDropdown(e, pur)}
                          className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-all cursor-pointer border ${
                            activeDropdown?.id === pur.id
                              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
                          }`}
                          title="Actions Menu"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 10-Item Pagination */}
        <Pagination
          currentPage={page}
          totalItems={filteredPurchases.length}
          pageSize={pageSize}
          onPageChange={setPage}
          itemLabel="invoices"
        />
      </div>
    </>
  ) : (
    /* ----------------- CLEARANCES TAB CONTENT (DUTY BILLS) ----------------- */
    <>
      {/* KPI Cards for Clearances (Minimal, Crisp 2-Way Accounting — Click to Filter Khatas) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => {
            setClearanceSubTab && setClearanceSubTab('AGENTS');
            setAgentFilter('DUE');
            setAgentPage(1);
          }}
          className="text-left bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-rose-300 dark:hover:border-rose-800 shadow-2xs overflow-hidden transition-all cursor-pointer"
          title="View Payable (Dena) Clearing Agents"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span className="font-bold uppercase tracking-wider">Payable (Dena Hai)</span>
            <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/60 px-2 py-0.5 rounded-full shrink-0">Dena ({dueAgentsCount})</span>
          </div>
          <div className="text-xs text-slate-400 mb-2 font-medium">Net balance payable to agents</div>
          <div className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400 tracking-tight truncate">
            Rs. {Math.round(totalClearancePayable).toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setClearanceSubTab && setClearanceSubTab('AGENTS');
            setAgentFilter('RECEIVABLE');
            setAgentPage(1);
          }}
          className="text-left bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-800 shadow-2xs overflow-hidden transition-all cursor-pointer"
          title="View Receivable (Lena) Clearing Agents"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span className="font-bold uppercase tracking-wider">Receivable (Lena Hai)</span>
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full shrink-0">Lena ({receivableAgentsCount})</span>
          </div>
          <div className="text-xs text-slate-400 mb-2 font-medium">Advances & amounts to collect back</div>
          <div className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400 tracking-tight truncate">
            Rs. {Math.round(totalClearanceReceivable).toLocaleString()}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setClearanceSubTab && setClearanceSubTab('AGENTS');
            setAgentFilter('ALL');
            setAgentPage(1);
          }}
          className="text-left bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-2xs overflow-hidden transition-all cursor-pointer"
          title="View All Clearing Agents"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs mb-1">
            <span className="font-bold uppercase tracking-wider">Total Paid Out</span>
            <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
              <Anchor className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xs text-slate-400 mb-2 font-medium">{clearances.length} Duty Bills • {agentKhatas.length} Khatas</div>
          <div className="text-xl font-bold font-mono text-slate-900 dark:text-white tracking-tight truncate">
            Rs. {Math.round(totalClearancePaid).toLocaleString()}
          </div>
        </button>
      </div>

      {/* SubTab Switcher: Duty Bills vs Clearing Agents & Khata */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => {
            setClearanceSubTab && setClearanceSubTab('BILLS');
            setClearancePage(1);
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            clearanceSubTab !== 'AGENTS'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <Anchor className="w-3.5 h-3.5" />
          <span>Duty & Clearance Bills</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${clearanceSubTab !== 'AGENTS' ? 'bg-blue-500/40 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
            {clearances.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setClearanceSubTab && setClearanceSubTab('AGENTS');
            setAgentPage(1);
          }}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
            clearanceSubTab === 'AGENTS'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Clearing Agents & Khata</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${clearanceSubTab === 'AGENTS' ? 'bg-blue-500/40 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
            {agentKhatas.length}
          </span>
        </button>
      </div>

      {clearanceSubTab === 'AGENTS' ? (
        <>
          {/* Search and Filters for Agents */}
          <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search by Clearing Agent, Consignee, Party, Container #..."
                value={agentSearch}
                onChange={e => {
                  setAgentSearch(e.target.value);
                  setAgentPage(1);
                }}
                className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 rounded-xl border border-slate-200 dark:border-slate-700 focus:border-slate-400 dark:focus:border-slate-500 outline-hidden transition-all"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => { setAgentFilter('ALL'); setAgentPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  agentFilter === 'ALL'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                All <span className="text-[11px] font-normal opacity-70">({totalAgentsCount})</span>
              </button>
              <button
                type="button"
                onClick={() => { setAgentFilter('DUE'); setAgentPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                  agentFilter === 'DUE'
                    ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                <span>Payable</span>
                <span className="text-[11px] font-normal opacity-70">({dueAgentsCount})</span>
              </button>
              <button
                type="button"
                onClick={() => { setAgentFilter('RECEIVABLE'); setAgentPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                  agentFilter === 'RECEIVABLE'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span>Receivable</span>
                <span className="text-[11px] font-normal opacity-70">({receivableAgentsCount})</span>
              </button>
              <button
                type="button"
                onClick={() => { setAgentFilter('PAID'); setAgentPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                  agentFilter === 'PAID'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                <span>Settled</span>
                <span className="text-[11px] font-normal opacity-70">({paidAgentsCount})</span>
              </button>
            </div>
          </div>

          {/* Agents Table */}
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Clearing Agent</th>
                    <th className="py-3 px-4">DryPort / Port</th>
                    <th className="py-3 px-4">Consignments / Containers</th>
                    <th className="py-3 px-4 text-right">Total Charges</th>
                    <th className="py-3 px-4 text-right">Paid Out</th>
                    <th className="py-3 px-4 text-right">Net Balance</th>
                    <th className="py-3 px-4 text-center">Account Status</th>
                    <th className="py-3 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredAgents.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400 font-medium">
                        No clearing agents found for the selected filter.
                      </td>
                    </tr>
                  ) : (
                    filteredAgents.slice((agentPage - 1) * pageSize, agentPage * pageSize).map((ag) => (
                      <tr
                        key={ag.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer"
                        onClick={() => setSelectedClearanceForKhata(ag)}
                      >
                        {/* Agent Name */}
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedClearanceForKhata(ag);
                            }}
                            className="text-left font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-1.5 transition-colors cursor-pointer"
                            title="Open Agent Khata Statement"
                          >
                            <span>{ag.agentName}</span>
                            <BookOpen className="w-3.5 h-3.5 text-blue-500 opacity-60 group-hover:opacity-100 shrink-0" />
                          </button>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Party: <span className="font-medium text-slate-600 dark:text-slate-300">{ag.party || 'TOOR HAJI'}</span>
                            {ag.consignee && ` • ${ag.consignee}`}
                          </div>
                        </td>

                        {/* DryPort / Port */}
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          <div className="font-medium">{ag.port || 'AKDP / DryPort'}</div>
                          {ag.agency && <div className="text-[10px] text-slate-400">{ag.agency}</div>}
                        </td>

                        {/* Consignments */}
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {ag.bills.length} Bill{ag.bills.length === 1 ? '' : 's'}
                          </span>
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate max-w-[160px]">
                            {ag.openingBalance > 0
                              ? `Opening (${ag.openingType === 'RECEIVABLE' ? 'Lena' : 'Dena'}): Rs. ${Math.round(ag.openingBalance).toLocaleString()}`
                              : (ag.bills.map(b => b.containerNumber).filter(Boolean).slice(0, 2).join(', ') || 'DryPort')}
                          </div>
                        </td>

                        {/* Total Charges */}
                        <td className="py-3 px-4 text-right whitespace-nowrap font-mono font-bold text-slate-900 dark:text-white">
                          Rs. {Math.round(ag.totalGrand).toLocaleString()}
                        </td>

                        {/* Paid Out / Received */}
                        <td className="py-3 px-4 text-right whitespace-nowrap font-mono text-slate-700 dark:text-slate-300 font-semibold">
                          <div>Rs. {Math.round(ag.totalPaid).toLocaleString()}</div>
                          {Number(ag.totalReceived) > 0 && (
                            <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-normal">
                              Recv: Rs. {Math.round(ag.totalReceived).toLocaleString()}
                            </div>
                          )}
                        </td>

                        {/* Signed Net Balance */}
                        <td className="py-3 px-4 text-right whitespace-nowrap font-mono font-bold">
                          <div className={
                            ag.netBalance > 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : ag.netBalance < 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                          }>
                            Rs. {Math.round(Math.abs(ag.netBalance ?? ag.totalRemaining ?? 0)).toLocaleString()}
                          </div>
                          <div className={`text-[10px] font-sans font-semibold mt-0.5 ${
                            ag.netBalance > 0
                              ? 'text-rose-500 dark:text-rose-400'
                              : ag.netBalance < 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}>
                            {ag.netBalance > 0 ? 'Payable (Dena)' : ag.netBalance < 0 ? 'Receivable (Lena)' : 'Settled'}
                          </div>
                        </td>

                        {/* Account Status */}
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {ag.netBalance < 0 ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Receivable (Lena)
                            </span>
                          ) : ag.netBalance === 0 ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                              Settled
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/40">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              Payable (Dena)
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-center whitespace-nowrap" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedClearanceForKhata(ag)}
                              className="px-2.5 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 rounded-lg border border-blue-200/60 transition-colors flex items-center gap-1 cursor-pointer"
                              title="Open Clearing Account Ledger"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>Khata</span>
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAgentForPayment(ag);
                                  setSelectedClearanceForPayment(null);
                                  setIsClearancePaymentOpen(true);
                                }}
                                className="px-2.5 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 rounded-lg border border-emerald-200/60 transition-colors flex items-center gap-1 cursor-pointer"
                                title="Record Payment to Agent"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                <span>Pay</span>
                              </button>
                            )}
                            {canEdit && !String(ag.id).startsWith('agent-') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingAgent(ag);
                                  setIsAddAgentOpen(true);
                                }}
                                className="p-1.5 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition-colors cursor-pointer"
                                title="Edit Agent Khata"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {canDelete && !String(ag.id).startsWith('agent-') && (
                              <button
                                type="button"
                                onClick={() => handleDeleteAgent(ag)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                                title="Delete Agent Khata"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination for Agents */}
            <Pagination
              currentPage={agentPage}
              totalItems={filteredAgents.length}
              pageSize={pageSize}
              onPageChange={setAgentPage}
              itemLabel="clearing agents"
            />
          </div>
        </>
      ) : (
        <>
      {/* Search and Filters */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by Invoice # (1110), Clearing Agent (Barca), GD #, BL #, Container #..."
            value={clearanceSearch}
            onChange={e => {
              setClearanceSearch(e.target.value);
              setClearancePage(1);
            }}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 rounded-xl border border-slate-200 dark:border-slate-700 focus:border-slate-400 dark:focus:border-slate-500 outline-hidden transition-all"
          />
        </div>

        {/* Filter Pills - Segmented Corporate Switch */}
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700/80">
          <button
            type="button"
            onClick={() => { setClearanceFilter('ALL'); setClearancePage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              clearanceFilter === 'ALL'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Bills <span className="text-[11px] font-normal opacity-70">({clearances.length})</span>
          </button>
          <button
            type="button"
            onClick={() => { setClearanceFilter('DUE'); setClearancePage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              clearanceFilter === 'DUE'
                ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            <span>Payable (Dena)</span>
            <span className="text-[11px] font-normal opacity-70">({dueClearancesCount})</span>
          </button>
          <button
            type="button"
            onClick={() => { setClearanceFilter('RECEIVABLE'); setClearancePage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              clearanceFilter === 'RECEIVABLE'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>Receivable (Lena)</span>
            <span className="text-[11px] font-normal opacity-70">({receivableClearancesCount})</span>
          </button>
          <button
            type="button"
            onClick={() => { setClearanceFilter('PAID'); setClearancePage(1); }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
              clearanceFilter === 'PAID'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            <span>Cleared</span>
            <span className="text-[11px] font-normal opacity-70">({paidClearancesCount})</span>
          </button>
        </div>
      </div>

      {/* Clearances Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Bill #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Clearing Agent</th>
                <th className="py-3 px-4">Container</th>
                <th className="py-3 px-4 text-right">Total Bill</th>
                <th className="py-3 px-4 text-right">Paid / Recv</th>
                <th className="py-3 px-4 text-right">Balance (Dena / Lena)</th>
                <th className="py-3 px-4 text-center">Type / Status</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {filteredClearances.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-8 text-center text-slate-400 font-medium">
                    No clearance bills found. Click "+ New Clearance Bill" to add one.
                  </td>
                </tr>
              ) : (
                filteredClearances.slice((clearancePage - 1) * pageSize, clearancePage * pageSize).map((c) => {
                  const grand = Number(c.grandTotal || 0);
                  const paid = Number(c.paidAmount || 0);
                  const isRecvBill = String(c.billType || 'PAYABLE').toUpperCase() === 'RECEIVABLE';
                  const remaining = Number(c.remainingAmount !== undefined ? c.remainingAmount : (isRecvBill ? paid - grand : grand - paid));
                  const isAdvance = remaining < 0;
                  const isCleared = remaining === 0 && (grand > 0 || paid > 0);
                  const isPartial = (isRecvBill && remaining < 0 && paid > 0) || (!isRecvBill && paid > 0 && remaining > 0);
                  const linkedAgent = agentKhatas.find(ag =>
                    (c.agentId && ag.id === c.agentId) ||
                    (ag.agentName || '').toLowerCase().trim() === (c.clearingAgent || '').toLowerCase().trim()
                  );
                  const linkedNet = linkedAgent ? Number(linkedAgent.netBalance ?? linkedAgent.totalRemaining ?? 0) : null;

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors group cursor-pointer"
                      onClick={() => setSelectedClearanceForKhata(c)}
                    >
                      {/* Bill / Invoice # */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                          #{c.invoiceNo}
                        </div>
                        {c.gdNo && (
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            GD: {c.gdNo}
                          </div>
                        )}
                      </td>

                      {/* Date */}
                      <td className="py-3 px-4 whitespace-nowrap text-xs text-slate-600 dark:text-slate-400 font-medium">
                        {c.billDate || '-'}
                      </td>

                      {/* Clearing Agent */}
                      <td className="py-3 px-4 max-w-[200px]">
                        <div className="font-semibold text-slate-900 dark:text-white text-xs truncate" title={c.clearingAgent || 'BARCA TRADERS'}>
                          {c.clearingAgent || 'BARCA TRADERS'}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate" title={`Party: ${c.party || 'TOOR HAJI'}${c.consignee ? ` • ${c.consignee}` : ''}`}>
                          Party: <span className="font-medium text-slate-700 dark:text-slate-300">{c.party || 'TOOR HAJI'}</span>
                          {c.consignee && ` • ${c.consignee}`}
                        </div>
                        {linkedNet !== null && linkedNet !== 0 && (
                          <div className={`text-[10px] font-semibold mt-0.5 ${linkedNet < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500 dark:text-rose-400'}`}>
                            Khata: {linkedNet < 0 ? `Receivable Rs. ${Math.round(Math.abs(linkedNet)).toLocaleString()}` : `Payable Rs. ${Math.round(linkedNet).toLocaleString()}`}
                          </div>
                        )}
                      </td>

                      {/* Container */}
                      <td className="py-3 px-4 max-w-[160px]">
                        <div className="font-mono font-semibold text-slate-900 dark:text-white text-xs flex items-center gap-1.5 truncate">
                          <span className="truncate" title={c.containerNumber || 'N/A'}>{c.containerNumber || 'N/A'}</span>
                          {c.containerSize && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                              {c.containerSize}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate" title={c.blNumber ? `BL: ${c.blNumber}` : (c.port ? `Port: ${c.port}` : 'DryPort')}>
                          {c.blNumber ? `BL: ${c.blNumber}` : (c.port ? `Port: ${c.port}` : 'DryPort')}
                        </div>
                      </td>

                      {/* Grand Total */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                          Rs. {Math.round(grand).toLocaleString()}
                        </div>
                        {Number(c.customDuty) > 0 && (
                          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                            Duty: Rs. {Math.round(Number(c.customDuty)).toLocaleString()}
                          </div>
                        )}
                      </td>

                      {/* Paid (Adaigi) */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className={`font-mono text-xs ${paid > 0 ? 'font-semibold text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                          Rs. {Math.round(paid).toLocaleString()}
                        </div>
                        {Array.isArray(c.payments) && c.payments.length > 0 && (
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {c.payments.length} installment{c.payments.length > 1 ? 's' : ''}
                          </div>
                        )}
                      </td>

                      {/* Balance (Payable / Receivable) */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className={`font-mono font-bold text-xs ${
                          remaining > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : isAdvance
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                        }`}>
                          Rs. {Math.round(Math.abs(remaining)).toLocaleString()}
                        </div>
                        <div className={`text-[10px] font-semibold mt-0.5 ${
                          remaining > 0
                            ? 'text-rose-500 dark:text-rose-400'
                            : isAdvance
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                        }`}>
                          {remaining > 0 ? 'Payable (Dena)' : isAdvance ? 'Receivable (Lena)' : 'Settled'}
                        </div>
                      </td>

                      {/* Khata Status - Clear 2-Way Badge */}
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        {isAdvance ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/40">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            {isPartial ? 'Receivable · Partial' : 'Receivable (Lena)'}
                          </span>
                        ) : isCleared ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            Settled
                          </span>
                        ) : isPartial ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/40">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            Payable · Partial
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/40">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            Payable (Dena)
                          </span>
                        )}
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 text-center whitespace-nowrap" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={(e) => handleToggleClearanceDropdown(e, c)}
                          className={`w-8 h-8 rounded-lg inline-flex items-center justify-center transition-all cursor-pointer border ${
                            activeClearanceDropdown?.id === c.id
                              ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white shadow-xs'
                              : 'bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
                          }`}
                          title="Actions Menu"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 10-Item Pagination for Clearances */}
        <Pagination
          currentPage={clearancePage}
          totalItems={filteredClearances.length}
          pageSize={pageSize}
          onPageChange={setClearancePage}
          itemLabel="clearance bills"
        />
      </div>
    </>
    )}
  </>
  )}

      {/* Invoice Detail Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 transition-colors">
            
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs font-mono text-blue-600 dark:text-blue-400 font-medium uppercase tracking-wider">
                  China Import Invoice Voucher
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Invoice #{selectedInvoice.invoiceNo}</h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadInvoicePDF(selectedInvoice)}
                  className="px-3.5 py-1.5 text-xs text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-xl transition-all flex items-center gap-1.5 shadow-xs font-medium cursor-pointer"
                  title="Download Professional PDF Voucher"
                >
                  <Download className="w-4 h-4 text-white" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bill Info */}
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-slate-400 block font-medium">Supplier:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{selectedInvoice.supplierName}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Date:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{selectedInvoice.purchaseDate}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Container #:</span>
                  <span className="font-bold font-mono text-slate-900 dark:text-white">{selectedInvoice.containerNo || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-medium">Status:</span>
                  <span className="font-bold text-emerald-600">Stock In Warehouse</span>
                </div>
              </div>

              {/* Items Breakdown */}
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-100 dark:bg-slate-800 font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Article Code</th>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3 text-right">Quantity</th>
                      <th className="py-2.5 px-3 text-right">Unit Cost</th>
                      <th className="py-2.5 px-3 text-right">Total (PKR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {selectedInvoice.items?.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-600 dark:text-blue-400">
                          {item.articleNo}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                          {item.articleName}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          {item.quantity?.toLocaleString()} pcs
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-400">
                          Rs. {item.unitCost?.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          Rs. {item.total?.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Expense & Payment Breakdown */}
              <div className="p-4 bg-blue-50/50 dark:bg-blue-950/30 rounded-xl border border-blue-200 dark:border-blue-900/60 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Items Subtotal:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    Rs. {selectedInvoice.itemsSubtotal?.toLocaleString()}
                  </span>
                </div>
                {selectedInvoice.extraExpenses > 0 && (
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Freight & Duty ({selectedInvoice.expenseNote}):</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      + Rs. {Math.round(Number(selectedInvoice.extraExpenses || 0)).toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold text-slate-900 dark:text-white pt-2 border-t border-blue-200 dark:border-blue-900">
                  <span>Total Bill Amount:</span>
                  <span className="font-mono text-blue-700 dark:text-blue-400">
                    Rs. {Math.round(Number(selectedInvoice.totalBill || 0)).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between font-medium text-emerald-700 dark:text-emerald-400">
                  <span>Paid Amount:</span>
                  <span className="font-mono font-bold">
                    - Rs. {Math.round(Number(selectedInvoice.paidAmount || 0)).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-rose-600 dark:text-rose-400 pt-1 border-t border-blue-200 dark:border-blue-900 text-sm">
                  <span>Remaining Supplier Balance:</span>
                  <span className="font-mono">
                    Rs. {Math.round(Number(selectedInvoice.remainingAmount || 0)).toLocaleString()}
                  </span>
                </div>
              </div>

            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedInvoice(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Close Bill
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Floating 3-Dots Action Dropdown Menu */}
      {activeDropdown && (
        <div
          style={{
            position: 'fixed',
            top: `${activeDropdown.top}px`,
            left: `${activeDropdown.left}px`,
            width: '185px',
            zIndex: 99999
          }}
          className="purchase-action-menu bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xl py-1.5 text-left animate-in fade-in zoom-in-95 duration-100"
          onClick={e => e.stopPropagation()}
        >
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
            Invoice #{activeDropdown.item.invoiceNo}
          </div>

          <button
            type="button"
            onClick={() => {
              const item = activeDropdown.item;
              setActiveDropdown(null);
              setSelectedInvoice(item);
            }}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-blue-500" />
            <span>View Bill Voucher</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const item = activeDropdown.item;
              setActiveDropdown(null);
              downloadInvoicePDF(item);
            }}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Download PDF</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => handleStartEdit(activeDropdown.item)}
              className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-600 dark:hover:text-amber-400 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-amber-500" />
              <span>Edit Invoice</span>
            </button>
          )}

          {canDelete && (
            <>
              <div className="border-t border-slate-100 dark:border-slate-800 my-1" />
              <button
                type="button"
                onClick={() => handleDelete(activeDropdown.item)}
                className="w-full px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                <span>Delete Invoice</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Floating 3-Dots Action Dropdown Menu for Clearances */}
      {activeClearanceDropdown && (
        <div
          style={{
            position: 'fixed',
            top: `${activeClearanceDropdown.top}px`,
            left: `${activeClearanceDropdown.left}px`,
            width: '205px',
            zIndex: 99999
          }}
          className="clearance-action-menu bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xl py-1.5 text-left animate-in fade-in zoom-in-95 duration-100"
          onClick={e => e.stopPropagation()}
        >
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate flex items-center justify-between">
            <span>Bill #{activeClearanceDropdown.item.invoiceNo}</span>
            <span className="font-mono text-[9px] text-amber-600 dark:text-amber-400 font-semibold truncate max-w-[90px]">
              {activeClearanceDropdown.item.containerNumber || 'Cont'}
            </span>
          </div>

          {/* 1. View Bill Voucher */}
          <button
            type="button"
            onClick={() => {
              const item = activeClearanceDropdown.item;
              setActiveClearanceDropdown(null);
              setSelectedClearanceForBill(item);
            }}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-600 dark:hover:text-amber-400 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-amber-500" />
            <span>View Bill Voucher</span>
          </button>

          {/* 2. Download PDF Voucher */}
          <button
            type="button"
            onClick={() => {
              const item = activeClearanceDropdown.item;
              setActiveClearanceDropdown(null);
              downloadClearancePDF(item);
            }}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 dark:hover:text-blue-400 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-blue-500" />
            <span>Download PDF</span>
          </button>

          {/* 3. Clearing Account Ledger */}
          <button
            type="button"
            onClick={() => {
              const item = activeClearanceDropdown.item;
              setActiveClearanceDropdown(null);
              setSelectedClearanceForKhata(item);
            }}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-emerald-500" />
            <span>Clearing Account Ledger</span>
          </button>

          {/* 4. Record Payment */}
          <button
            type="button"
            onClick={() => {
              const item = activeClearanceDropdown.item;
              setActiveClearanceDropdown(null);
              setSelectedAgentForPayment(null);
              setSelectedClearanceForPayment(item);
              setIsClearancePaymentOpen(true);
            }}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600 dark:hover:text-emerald-400 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <CreditCard className="w-3.5 h-3.5 text-emerald-500" />
            <span>Record Payment</span>
          </button>

          {/* 5. Edit Clearance Bill */}
          <button
            type="button"
            onClick={() => {
              const item = activeClearanceDropdown.item;
              setActiveClearanceDropdown(null);
              setEditingClearance(item);
              setIsNewClearanceOpen(true);
            }}
            className="w-full px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-amber-50 dark:hover:bg-amber-950/40 hover:text-amber-600 dark:hover:text-amber-400 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5 text-amber-500" />
            <span>Edit Clearance Bill</span>
          </button>

          <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

          {/* 6. Delete Clearance Bill */}
          <button
            type="button"
            onClick={() => {
              const item = activeClearanceDropdown.item;
              setActiveClearanceDropdown(null);
              handleDeleteClearance(item);
            }}
            className="w-full px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
            <span>Delete Clearance Bill</span>
          </button>
        </div>
      )}

      {/* Edit Purchase Modal */}
      {editingPurchase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 relative space-y-4 my-8">
            
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Ship className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Edit Purchase Invoice
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Invoice #{editingPurchase.invoiceNo} • Supplier: {editingPurchase.supplierName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingPurchase(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveEdit} className="space-y-3.5">
              {editError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}

              {/* Row 1: Invoice No & Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                    Invoice / Bill #
                  </label>
                  <input
                    type="text"
                    value={editForm.invoiceNo}
                    onChange={e => setEditForm(prev => ({ ...prev, invoiceNo: e.target.value }))}
                    required
                    className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl outline-hidden focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                    Purchase Date
                  </label>
                  <input
                    type="date"
                    value={editForm.purchaseDate}
                    onChange={e => setEditForm(prev => ({ ...prev, purchaseDate: e.target.value }))}
                    required
                    className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl outline-hidden focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Row 2: Container No & Expense Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                    Container / Bilty #
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. MSKU-902144"
                    value={editForm.containerNo}
                    onChange={e => setEditForm(prev => ({ ...prev, containerNo: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl outline-hidden focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                    Duty / Expense Description
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Freight & Clearing"
                    value={editForm.expenseNote}
                    onChange={e => setEditForm(prev => ({ ...prev, expenseNote: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl outline-hidden focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Row 3: Extra Expenses & Paid Amount */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                    Extra Freight & Duties (PKR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={editForm.extraExpenses}
                    onChange={e => setEditForm(prev => ({ ...prev, extraExpenses: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-bold font-mono text-blue-600 dark:text-blue-400 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-hidden focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                    Paid Advance (PKR)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={editForm.paidAmount}
                    onChange={e => setEditForm(prev => ({ ...prev, paidAmount: e.target.value }))}
                    className="w-full px-3 py-2 text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl outline-hidden focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Articles In Container Summary */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                  Articles in this Consignment (Stock Inward)
                </label>
                <div className="p-2.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700/80 flex flex-wrap gap-1.5 text-xs max-h-24 overflow-y-auto">
                  {editingPurchase.items?.map((it, idx) => (
                    <span key={idx} className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[11px] text-slate-700 dark:text-slate-200">
                      <strong>{it.articleNo}</strong>: {it.quantity} pcs @ Rs. {Number(it.unitCost).toLocaleString()}
                    </span>
                  ))}
                </div>
              </div>

              {/* Live Calculation Preview */}
              <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Articles Subtotal:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">Rs. {Math.round(editItemsSubtotal).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Freight & Clearing:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">+ Rs. {Math.round(editExtraExpenses).toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-900 dark:text-white pt-1.5 border-t border-blue-200 dark:border-blue-900">
                  <span>Total Calculated Bill:</span>
                  <span className="font-mono text-blue-700 dark:text-blue-400 text-sm">Rs. {Math.round(editTotalBill).toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-bold text-emerald-600 dark:text-emerald-400">
                  <span>Advance Paid:</span>
                  <span className="font-mono">- Rs. {Math.round(editPaidAmount).toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-bold text-rose-600 dark:text-rose-400 pt-1 border-t border-blue-200 dark:border-blue-900">
                  <span>Remaining Balance Due:</span>
                  <span className="font-mono">Rs. {Math.round(editRemaining).toLocaleString()}</span>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase mb-1">
                  Notes / Remarks
                </label>
                <textarea
                  rows="2"
                  value={editForm.notes}
                  onChange={e => setEditForm(prev => ({ ...prev, notes: e.target.value }))}
                  placeholder="Additional consignment notes..."
                  className="w-full px-3 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-xl outline-hidden focus:border-blue-600 resize-none"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingPurchase(null)}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 rounded-xl transition-colors cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {isSubmitting ? 'Saving Changes...' : 'Save Changes'}
                </button>
              </div>
            </form>

          </div>
        </div>
      )}

      </div> {/* End .purchases-page-content (Hidden During Print) */}

      {/* New / Edit Clearance Modal */}
      <NewClearanceModal
        isOpen={isNewClearanceOpen}
        onClose={() => {
          setIsNewClearanceOpen(false);
          setEditingClearance(null);
        }}
        editingClearance={editingClearance}
      />

      {/* Clearance Digital Voucher Bill Modal */}
      <ClearanceBillModal
        clearance={selectedClearanceForBill}
        isOpen={!!selectedClearanceForBill}
        onClose={() => setSelectedClearanceForBill(null)}
      />

      {/* Dedicated Clearance Khata & Payment Ledger Modal */}
      <ClearanceKhataModal
        clearance={selectedClearanceForKhata}
        isOpen={!!selectedClearanceForKhata}
        onClose={() => setSelectedClearanceForKhata(null)}
      />

      {/* Record Payment (Adaigi) Modal */}
      <RecordClearancePaymentModal
        clearance={selectedClearanceForPayment}
        agent={selectedAgentForPayment}
        isOpen={isClearancePaymentOpen}
        onClose={() => {
          setIsClearancePaymentOpen(false);
          setSelectedClearanceForPayment(null);
          setSelectedAgentForPayment(null);
        }}
        onSuccess={(updated) => {
          if (selectedClearanceForKhata && updated && selectedClearanceForKhata.id === updated?.id) {
            setSelectedClearanceForKhata(updated);
          }
        }}
      />

      {/* Add / Edit Clearing Agent Khata Modal */}
      <AddClearingAgentModal
        isOpen={isAddAgentOpen}
        onClose={() => {
          setIsAddAgentOpen(false);
          setEditingAgent(null);
        }}
        editingAgent={editingAgent}
      />

    </div>
  );
};
