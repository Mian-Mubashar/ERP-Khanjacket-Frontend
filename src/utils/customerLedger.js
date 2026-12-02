/**
 * Single Source of Truth for Customer Khata / Ledger matching and balance calculation.
 * Keeps Navbar Search, Customers List, Khata Statement Modal, Ugrahi, and Reports 100% synchronized.
 */

export function matchesCustomerShopName(recordCustomerName, shopName) {
  if (!recordCustomerName || !shopName) return false;
  const recName = String(recordCustomerName).trim().toLowerCase();
  const shopLower = String(shopName).trim().toLowerCase();
  if (!shopLower) return false;
  return recName === shopLower || recName.startsWith(`${shopLower} (`);
}

export function getCustomerLedgerRecords(
  customer,
  outward = [],
  customerPayments = [],
  customerReturns = [],
  validCustomerIds = null
) {
  if (!customer) {
    return { dispatches: [], payments: [], returns: [] };
  }

  const custId = customer.id;
  const shopName = customer.shopName || '';

  const belongsToCustomer = (rec) => {
    if (!rec) return false;
    if (rec.customerId) {
      if (rec.customerId === custId) return true;
      if (validCustomerIds && validCustomerIds.has(rec.customerId)) return false;
    }
    return matchesCustomerShopName(rec.customerName, shopName);
  };

  return {
    dispatches: (outward || []).filter(belongsToCustomer),
    payments: (customerPayments || []).filter(belongsToCustomer),
    returns: (customerReturns || []).filter(belongsToCustomer)
  };
}

export function computeCustomerKhataSummary(
  customer,
  outward = [],
  customerPayments = [],
  customerReturns = [],
  validCustomerIds = null
) {
  if (!customer) {
    return {
      dispatches: [],
      payments: [],
      returns: [],
      openingBalance: 0,
      dispatchesBilled: 0,
      totalBill: 0,
      totalPaid: 0,
      totalReturned: 0,
      remainingBalance: 0,
      totalPiecesReceived: 0
    };
  }

  const { dispatches, payments, returns } = getCustomerLedgerRecords(
    customer,
    outward,
    customerPayments,
    customerReturns,
    validCustomerIds
  );

  const dispatchesBilled = dispatches.reduce((s, d) => s + (Number(d.totalSaleAmount) || 0), 0);
  const totalPaid = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const totalReturned = returns.reduce((s, r) => s + (Number(r.totalAmount) || 0), 0);

  const explicitOpening = Number(customer.openingBalance) || 0;
  const recordedTotalBill = Number(customer.totalBill) || 0;
  const openingBalance = customer.ledgerReconciled
    ? explicitOpening
    : (explicitOpening > 0 ? explicitOpening : Math.max(0, recordedTotalBill - dispatchesBilled));

  const totalBill = openingBalance + dispatchesBilled;
  const remainingBalance = totalBill - (totalPaid + totalReturned);

  const dispatchesPieces = dispatches.reduce(
    (s, d) => s + (!d.isWithoutStock ? (Number(d.quantity) || 0) : 0),
    0
  );
  const returnedPieces = returns.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  const totalPiecesReceived = (dispatches.length > 0 || returns.length > 0)
    ? Math.max(0, dispatchesPieces - returnedPieces)
    : (Number(customer.totalPiecesReceived) || 0);

  return {
    dispatches,
    payments,
    returns,
    openingBalance,
    dispatchesBilled,
    totalBill,
    totalPaid,
    totalReturned,
    remainingBalance,
    totalPiecesReceived
  };
}
