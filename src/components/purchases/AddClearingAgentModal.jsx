import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Anchor, FileText, Loader2, AlertCircle } from 'lucide-react';
import { showToast, showError } from '../../utils/sweetalert';
import { formatLakhCrore } from '../../utils/formatters';

const getTodayDate = () => new Date().toISOString().split('T')[0];

export const AddClearingAgentModal = ({ isOpen, onClose, editingAgent = null }) => {
  const { addClearingAgent, updateClearingAgent } = useApp();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [port, setPort] = useState('AKDP');
  const [party, setParty] = useState('');
  const [consignee, setConsignee] = useState('');
  const [agency, setAgency] = useState('');
  const [openingBalance, setOpeningBalance] = useState('');
  const [openingType, setOpeningType] = useState('PAYABLE'); // 'PAYABLE' | 'RECEIVABLE'
  const [initialBillNo, setInitialBillNo] = useState('');
  const [initialBillAmount, setInitialBillAmount] = useState('');
  const [initialBillType, setInitialBillType] = useState('PAYABLE'); // 'PAYABLE' | 'RECEIVABLE'
  const [initialBillDate, setInitialBillDate] = useState(getTodayDate);
  const [initialContainerNo, setInitialContainerNo] = useState('');
  const [notes, setNotes] = useState('');

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingAgent) {
      setName(editingAgent.agentName || editingAgent.name || '');
      setPhone(editingAgent.phone || '');
      setPort(editingAgent.port || 'AKDP');
      setParty(editingAgent.party || '');
      setConsignee(editingAgent.consignee || '');
      setAgency(editingAgent.agency || '');
      setOpeningBalance(editingAgent.openingBalance ? String(editingAgent.openingBalance) : '');
      setOpeningType(editingAgent.openingType === 'RECEIVABLE' ? 'RECEIVABLE' : 'PAYABLE');
      setNotes(editingAgent.notes || '');
    } else {
      setName('');
      setPhone('');
      setPort('AKDP');
      setParty('');
      setConsignee('');
      setAgency('');
      setOpeningBalance('');
      setOpeningType('PAYABLE');
      setInitialBillNo('');
      setInitialBillAmount('');
      setInitialBillType('PAYABLE');
      setInitialBillDate(getTodayDate());
      setInitialContainerNo('');
      setNotes('');
    }
    setError('');
    setIsSubmitting(false);
    isSubmittingRef.current = false;
  }, [isOpen, editingAgent]);

  if (!isOpen) return null;

  const isEditMode = Boolean(editingAgent);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmittingRef.current || isSubmitting) return;
    setError('');

    if (!name.trim()) {
      showError('Agent Name Required', 'Please enter Clearing Agent / Company Name.');
      setError('Clearing Agent / Company Name is required.');
      return;
    }

    const parsedOpening = Math.max(0, Number(openingBalance) || 0);
    const parsedBillAmt = Math.max(0, Number(initialBillAmount) || 0);

    if (!isEditMode && initialBillNo.trim() && parsedBillAmt <= 0) {
      showError('Bill Amount Required', 'Please enter a valid Bill Amount (PKR) along with the Bill #.');
      setError('Please enter a valid Bill Amount (PKR) along with the Bill #.');
      return;
    }

    isSubmittingRef.current = true;
    setIsSubmitting(true);

    try {
      const res = isEditMode
        ? await updateClearingAgent(editingAgent.id, {
            name: name.trim(),
            phone: phone.trim(),
            port: port.trim(),
            party: party.trim(),
            consignee: consignee.trim(),
            agency: agency.trim(),
            openingBalance: parsedOpening,
            openingType,
            notes: notes.trim()
          })
        : await addClearingAgent({
            name: name.trim(),
            phone: phone.trim(),
            port: port.trim(),
            party: party.trim(),
            consignee: consignee.trim(),
            agency: agency.trim(),
            openingBalance: parsedOpening,
            openingType,
            initialBillNo: initialBillNo.trim(),
            initialBillAmount: parsedBillAmt,
            initialBillType,
            initialBillDate: initialBillDate || getTodayDate(),
            initialContainerNo: initialContainerNo.trim(),
            notes: notes.trim()
          });

      if (!res || !res.success) {
        const msg = res?.message || 'Failed to save clearing agent Khata';
        showError(isEditMode ? 'Update Failed' : 'Cannot Create Agent Khata', msg);
        setError(msg);
        return;
      }

      const billNote = !isEditMode && parsedBillAmt > 0
        ? ` Initial Bill (Rs. ${parsedBillAmt.toLocaleString()}) added!`
        : '';
      showToast(
        isEditMode
          ? `Clearing Agent "${name.trim()}" updated successfully!`
          : `Clearing Agent "${name.trim()}" Khata created!${billNote}`,
        'success'
      );
      onClose();
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const parsedOpen = Number(openingBalance) || 0;
  const signedOpen = openingType === 'RECEIVABLE' ? -parsedOpen : parsedOpen;
  const parsedBill = Number(initialBillAmount) || 0;
  const signedBill = initialBillType === 'RECEIVABLE' ? -parsedBill : parsedBill;
  const totalInitialKhata = signedOpen + (isEditMode ? 0 : signedBill);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 transition-colors">

        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-200/60 dark:border-blue-800/50">
              <Anchor className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                {isEditMode ? 'Edit Clearing Agent Khata' : 'Add New Clearing Agent / Khata'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEditMode
                  ? 'Update agent details and opening balance'
                  : 'Register clearing agent account, opening balance, and optional initial bill'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !isSubmitting && onClose()}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
          <div className="p-6 space-y-4 flex-1">

            {error && (
              <div className="p-3 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-300 text-xs font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            {/* Row 1: Agent Name & Phone */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Clearing Agent / Company Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Barca Traders"
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-slate-900 dark:text-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-hidden transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Phone / Contact <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 0300-1234567"
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:border-blue-500 outline-hidden transition-all"
                />
              </div>
            </div>

            {/* Row 2: Port, Party, Consignee, Clearing Agency */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  DryPort / Port
                </label>
                <input
                  type="text"
                  value={port}
                  onChange={(e) => setPort(e.target.value)}
                  placeholder="e.g. AKDP"
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:border-blue-500 outline-hidden transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Party <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={party}
                  onChange={(e) => setParty(e.target.value)}
                  placeholder="e.g. TOOR HAJI"
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:border-blue-500 outline-hidden transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Consignee <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={consignee}
                  onChange={(e) => setConsignee(e.target.value)}
                  placeholder="e.g. GUL TRADER"
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:border-blue-500 outline-hidden transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Clearing Agency <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <input
                  type="text"
                  value={agency}
                  onChange={(e) => setAgency(e.target.value)}
                  placeholder="e.g. ABASEEN"
                  className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:border-blue-500 outline-hidden transition-all"
                />
              </div>
            </div>

            {/* Row 3: Opening Balance & Clear Balance Type Selector */}
            <div className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700/80">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Opening Balance (PKR) <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={openingBalance}
                    onChange={(e) => setOpeningBalance(e.target.value)}
                    placeholder="0"
                    className="w-full h-[42px] px-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-slate-400 dark:focus:border-slate-500 outline-hidden transition-all"
                  />
                  {parsedOpen > 0 && (
                    <span className={`text-[11px] font-semibold mt-1.5 block ${openingType === 'RECEIVABLE' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      {formatLakhCrore(parsedOpen)} • {openingType === 'RECEIVABLE' ? 'Receivable (Lena Hai)' : 'Payable (Dena Hai)'}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Opening Khata Type
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 h-[42px] rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => {
                        setOpeningType('PAYABLE');
                        if (!isEditMode) setInitialBillType('PAYABLE');
                      }}
                      className={`px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        openingType === 'PAYABLE'
                          ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${openingType === 'PAYABLE' ? 'bg-rose-500' : 'bg-slate-400/60'}`} />
                      <span>Payable (Dena)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpeningType('RECEIVABLE');
                        if (!isEditMode) setInitialBillType('RECEIVABLE');
                      }}
                      className={`px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        openingType === 'RECEIVABLE'
                          ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${openingType === 'RECEIVABLE' ? 'bg-emerald-500' : 'bg-slate-400/60'}`} />
                      <span>Receivable (Lena)</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                    {openingType === 'RECEIVABLE'
                      ? 'Agent se pichla baqaya / advance lena hai.'
                      : 'Agent ko pichla baqaya / kharcha dena hai.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Row 4: Optional Initial Clearance Bill (Create mode only) */}
            {!isEditMode && (
              <div className="p-4 rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Initial Clearance Bill <span className="text-slate-400 font-normal">(Optional)</span>
                    </span>
                    <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setInitialBillType('PAYABLE')}
                        className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                          initialBillType === 'PAYABLE'
                            ? 'bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        Payable (Dena)
                      </button>
                      <button
                        type="button"
                        onClick={() => setInitialBillType('RECEIVABLE')}
                        className={`px-2 py-0.5 rounded-md transition-all cursor-pointer ${
                          initialBillType === 'RECEIVABLE'
                            ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        Receivable (Lena)
                      </button>
                    </div>
                  </div>
                  {totalInitialKhata !== 0 && (
                    <span className={`text-[11px] font-mono font-bold ${totalInitialKhata < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                      Initial Balance: Rs. {Math.abs(totalInitialKhata).toLocaleString()} ({totalInitialKhata < 0 ? 'Receivable - Lena' : 'Payable - Dena'})
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Bill / Invoice #
                    </label>
                    <input
                      type="text"
                      value={initialBillNo}
                      onChange={(e) => setInitialBillNo(e.target.value)}
                      placeholder="e.g. 1110"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white focus:border-amber-500 outline-hidden transition-all"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        Bill Amount (PKR)
                      </label>
                      {Number(initialBillAmount) > 0 && (
                        <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 font-mono">
                          {formatLakhCrore(initialBillAmount)}
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      min="0"
                      value={initialBillAmount}
                      onChange={(e) => setInitialBillAmount(e.target.value)}
                      placeholder="0"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white focus:border-amber-500 outline-hidden transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Bill Date
                    </label>
                    <input
                      type="date"
                      value={initialBillDate}
                      onChange={(e) => setInitialBillDate(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white focus:border-amber-500 outline-hidden transition-all cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Container #
                    </label>
                    <input
                      type="text"
                      value={initialContainerNo}
                      onChange={(e) => setInitialContainerNo(e.target.value)}
                      placeholder="e.g. BMOU4084980"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-medium text-slate-900 dark:text-white focus:border-amber-500 outline-hidden transition-all"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Notes */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Notes <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. DryPort clearing & transport agent"
                className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:border-blue-500 outline-hidden transition-all"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-end gap-3 bg-slate-50/50 dark:bg-slate-900 shrink-0">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 disabled:opacity-60 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Anchor className="w-4 h-4" />}
              <span>{isEditMode ? 'Save Changes' : 'Create Agent Khata'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
