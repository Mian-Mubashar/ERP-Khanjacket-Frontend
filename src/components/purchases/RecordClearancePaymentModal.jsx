import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { 
  X, 
  CreditCard, 
  Calendar, 
  DollarSign, 
  FileText, 
  CheckCircle2, 
  AlertCircle,
  Anchor,
  Ship,
  Sparkles
} from 'lucide-react';
import { showToast, showError } from '../../utils/sweetalert';

export const RecordClearancePaymentModal = ({ clearance, agent = null, isOpen, onClose, onSuccess }) => {
  const { recordClearancePayment, recordAgentClearancePayment, clearances = [], clearingAgents = [] } = useApp();

  // targetValue format: 'BILL::<clearanceId>' | 'AGENT::<agentId>'
  const [targetValue, setTargetValue] = useState('');
  const [paymentType, setPaymentType] = useState('PAID'); // 'PAID' (Humne Diya) | 'RECEIVED' (Humein Mila)
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState('Bank Transfer / Wire');
  const [refNo, setRefNo] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    setPaymentType('PAID');
    if (clearance?.id) {
      setTargetValue(`BILL::${clearance.id}`);
    } else if (agent?.id && !String(agent.id).startsWith('agent-')) {
      setTargetValue(`AGENT::${agent.id}`);
      if (Number(agent.netBalance ?? agent.totalRemaining ?? 0) < 0) {
        setPaymentType('RECEIVED');
      }
    } else if (clearingAgents.length > 0) {
      const withBalance = clearingAgents.find(a => Number(a.netBalance ?? a.totalRemaining ?? 0) !== 0) || clearingAgents[0];
      setTargetValue(`AGENT::${withBalance.id}`);
      if (Number(withBalance.netBalance ?? withBalance.totalRemaining ?? 0) < 0) {
        setPaymentType('RECEIVED');
      }
    } else if (clearances.length > 0) {
      const withDue = clearances.find(c => {
        const grand = Number(c.grandTotal || 0);
        const paid = Number(c.paidAmount || 0);
        const rem = Number(c.remainingAmount !== undefined ? c.remainingAmount : Math.max(0, grand - paid));
        return rem > 0;
      }) || clearances[0];
      setTargetValue(`BILL::${withDue.id}`);
    } else {
      setTargetValue('');
    }
  }, [clearance, agent, clearances, clearingAgents, isOpen]);

  if (!isOpen) return null;

  const isAgentTarget = targetValue.startsWith('AGENT::');
  const targetId = targetValue.replace(/^(BILL|AGENT)::/, '');

  const currentAgent = isAgentTarget
    ? (clearingAgents.find(a => String(a.id) === String(targetId)) || agent)
    : null;
  const currentClearance = !isAgentTarget
    ? (clearances.find(c => String(c.id) === String(targetId)) || clearance)
    : null;

  if (!currentAgent && !currentClearance && clearances.length === 0 && clearingAgents.length === 0) {
    return (
      <div className="fixed inset-0 z-[90] overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 text-center">
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">
            No clearing agents or clearance bills found. Click "+ Add Agent Khata" first.
          </p>
          <button onClick={onClose} className="px-4 py-2 bg-blue-600 text-white rounded-xl text-xs font-semibold cursor-pointer">Close</button>
        </div>
      </div>
    );
  }

  const grandTotal = isAgentTarget
    ? (Number(currentAgent?.totalGrand) || 0)
    : (Number(currentClearance?.grandTotal) || 0);
  const paidAmount = isAgentTarget
    ? (Number(currentAgent?.totalPaid) || 0)
    : (Number(currentClearance?.paidAmount) || 0);
  const currentNetBalance = isAgentTarget
    ? Number(currentAgent?.netBalance ?? currentAgent?.totalRemaining ?? 0)
    : Number(currentClearance?.remainingAmount !== undefined ? currentClearance.remainingAmount : (grandTotal - paidAmount));

  const displayAgentName = isAgentTarget
    ? (currentAgent?.agentName || currentAgent?.name || 'Agent')
    : (currentClearance?.clearingAgent || 'Agent');

  const payNum = Math.max(0, Number(amount) || 0);
  // PAID moves balance towards negative (reduces Payable / increases Receivable)
  // RECEIVED moves balance towards positive (reduces Receivable / increases Payable)
  const projectedBalance = paymentType === 'RECEIVED'
    ? currentNetBalance + payNum
    : currentNetBalance - payNum;

  const formatSignedStatus = (bal) => {
    if (bal > 0) return `Rs. ${Math.round(bal).toLocaleString()} Payable (Dena)`;
    if (bal < 0) return `Rs. ${Math.round(Math.abs(bal)).toLocaleString()} Receivable (Lena)`;
    return 'Rs. 0 (Settled)';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!amount || payNum <= 0) {
      setErrorMsg('Please enter a valid payment amount greater than 0.');
      return;
    }

    try {
      setIsSubmitting(true);
      const payload = {
        amount: payNum,
        paymentType,
        date,
        paymentMethod,
        refNo: refNo.trim() || null,
        notes: notes.trim() || null
      };

      const res = isAgentTarget
        ? await recordAgentClearancePayment(currentAgent.id, payload)
        : await recordClearancePayment(currentClearance.id, payload);

      if (res?.success) {
        const msgVerb = paymentType === 'RECEIVED' ? 'Received Rs.' : 'Paid Rs.';
        const msgPrep = paymentType === 'RECEIVED' ? 'from' : 'to';
        showToast(`${msgVerb} ${payNum.toLocaleString()} ${msgPrep} ${displayAgentName} saved!`, 'success');
        if (onSuccess) onSuccess(res.agent || res.clearance);
        onClose();
        setAmount('');
        setRefNo('');
        setNotes('');
      } else {
        setErrorMsg(res?.message || 'Failed to record clearance payment');
      }
    } catch (err) {
      setErrorMsg(err.message || 'An error occurred while recording payment');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150 transition-colors">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Record Clearance Payment
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Agent: <strong className="text-slate-800 dark:text-slate-200">{displayAgentName}</strong> • {isAgentTarget ? 'General Khata Adaigi' : `Bill #${currentClearance?.invoiceNo || 'N/A'}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Clean 2-Way Payment Direction Switcher */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">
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
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
              {paymentType === 'RECEIVED'
                ? 'Agent se wapas li gai ya advance wasooli record karein.'
                : 'Agent ko ada ki gai payment / kharcha record karein.'}
            </p>
          </div>

          {/* Select Clearing Agent Khata or Specific Bill */}
          {!clearance && (clearingAgents.length > 0 || clearances.length > 0) && (
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                Select Clearing Agent Khata / Bill <span className="text-rose-500">*</span>
              </label>
              <select
                value={targetValue}
                onChange={(e) => {
                  setTargetValue(e.target.value);
                  setAmount('');
                }}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white outline-hidden focus:border-slate-400 cursor-pointer"
              >
                {clearingAgents.length > 0 && (
                  <optgroup label="Clearing Agent Khatas">
                    {clearingAgents.map(ag => {
                      const net = Number(ag.netBalance ?? ag.totalRemaining ?? 0);
                      const tag = net > 0 ? `Payable: Rs. ${Math.round(net).toLocaleString()}` : net < 0 ? `Receivable: Rs. ${Math.round(Math.abs(net)).toLocaleString()}` : 'Settled';
                      return (
                        <option key={`AGENT::${ag.id}`} value={`AGENT::${ag.id}`}>
                          {ag.agentName || ag.name} — {tag}
                        </option>
                      );
                    })}
                  </optgroup>
                )}
                {clearances.length > 0 && (
                  <optgroup label="Specific Clearance Bills">
                    {clearances.map(c => {
                      const grand = Number(c.grandTotal || 0);
                      const paid = Number(c.paidAmount || 0);
                      const rem = Number(c.remainingAmount !== undefined ? c.remainingAmount : (grand - paid));
                      return (
                        <option key={`BILL::${c.id}`} value={`BILL::${c.id}`}>
                          {c.clearingAgent} — Bill #{c.invoiceNo} ({rem < 0 ? `Adv Rs. ${Math.round(Math.abs(rem)).toLocaleString()}` : `Due Rs. ${Math.round(rem).toLocaleString()}`})
                        </option>
                      );
                    })}
                  </optgroup>
                )}
              </select>
            </div>
          )}

          {/* Consignment Snapshot Banner */}
          <div className="grid grid-cols-3 gap-2 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/80 text-center">
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Total Billed</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                Rs. {Math.round(grandTotal).toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">Paid Out</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-xs">
                Rs. {Math.round(paidAmount).toLocaleString()}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 uppercase font-semibold block">
                {currentNetBalance < 0 ? 'Receivable (Lena)' : currentNetBalance > 0 ? 'Payable (Dena)' : 'Balance'}
              </span>
              <span className={`font-mono font-bold text-xs ${
                currentNetBalance > 0 ? 'text-rose-600 dark:text-rose-400' : currentNetBalance < 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
              }`}>
                Rs. {Math.round(Math.abs(currentNetBalance)).toLocaleString()}
              </span>
            </div>
          </div>

          {/* Amount & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                {paymentType === 'RECEIVED' ? 'Amount Received (PKR)' : 'Amount Paid (PKR)'} <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 50000"
                  required
                  autoFocus
                  className="w-full pl-3 pr-20 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono font-bold text-sm text-slate-900 dark:text-white outline-hidden focus:border-slate-500"
                />
                {Math.abs(currentNetBalance) > 0 && (
                  <button
                    type="button"
                    onClick={() => setAmount(Math.abs(currentNetBalance).toString())}
                    className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300 cursor-pointer"
                    title="Settle exact balance"
                  >
                    Full Settle
                  </button>
                )}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                Payment Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-white outline-hidden focus:border-blue-500"
              />
            </div>
          </div>

          {/* Payment Method & Ref No */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                Payment Mode
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-white outline-hidden focus:border-blue-500 cursor-pointer"
              >
                <option value="Bank Transfer / Wire">Bank Transfer / Online (HBL / MCB)</option>
                <option value="Pay Order">Pay Order / Banker Cheque</option>
                <option value="Cheque">Cross Cheque</option>
                <option value="Cash">Cash at Port / Office</option>
                <option value="Direct Duty Online">WeBOC / FBR Direct E-Payment</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                Ref / Slip / Cheque #
              </label>
              <input
                type="text"
                value={refNo}
                onChange={(e) => setRefNo(e.target.value)}
                placeholder="e.g. TXN-902144 / CHQ-104"
                className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-white outline-hidden focus:border-blue-500"
              />
            </div>
          </div>

          {/* Remarks */}
          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
              Payment Remarks / Description (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. DryPort Crane & Railway charges settlement"
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white outline-hidden focus:border-blue-500"
            />
          </div>

          {/* Live Balance Preview */}
          <div className="p-3 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
            <div>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold block">
                New Balance After Entry
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {paymentType === 'RECEIVED' ? 'Adding received Rs.' : 'Deducting paid Rs.'} {Math.round(payNum).toLocaleString()}
              </span>
            </div>
            <div className="text-right">
              <span className={`text-sm font-mono font-extrabold ${
                projectedBalance > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : projectedBalance < 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-slate-700 dark:text-slate-200'
              }`}>
                {formatSignedStatus(projectedBalance)}
              </span>
            </div>
          </div>

          {/* Modal Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || payNum <= 0}
              className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-xl transition-colors cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSubmitting ? 'Saving Payment...' : 'Save Payment'}</span>
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};

