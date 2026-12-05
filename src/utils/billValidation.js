/**
 * Canonicalize Maal Source / shop name so bill number uniqueness is scoped per shop
 */
export function normalizeSourceLabel(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  const lower = val.toLowerCase();
  if (lower === 'mk collection' || lower === 'mk-collection' || lower === 'mkcollection') {
    return 'MK Collection';
  }
  if (lower === 'khan jacket house' || lower === 'khan jacket' || lower === 'khan jacket shop') {
    return 'Khan Jacket House';
  }
  if (lower === 'warehouse' || lower === 'godam' || lower === 'direct sale (bina stock)') {
    return 'Warehouse';
  }
  return val;
}

/**
 * Resolve which shop / source issued an outward bill ('MK Collection' | 'Khan Jacket House' | 'Warehouse')
 */
export function resolveBillSource({ isWithoutStock, articleNo, articleName, notes } = {}) {
  const isDirect = Boolean(isWithoutStock) || String(articleNo || '').toUpperCase().trim() === 'DIRECT-SALE';
  if (!isDirect) {
    return 'Warehouse';
  }

  const noteStr = String(notes || '');
  const noteMatch = noteStr.match(/Maal Source:\s*([^\n|•]+)/i);
  if (noteMatch && noteMatch[1]) {
    const fromNotes = normalizeSourceLabel(noteMatch[1]);
    if (fromNotes) return fromNotes;
  }

  return normalizeSourceLabel(articleName) || 'Warehouse';
}

/**
 * Check if a Bill # (challanNo) already exists in the same Maal Source / shop.
 * Returns { duplicate, source, message } if found, or null if unique.
 */
export function findDuplicateBill(outwardList = [], billData = {}, excludeId = null) {
  const rawChallan = String(billData?.challanNo || '').trim();
  if (!rawChallan) return null;

  const normalizedTarget = rawChallan.replace(/^#/, '').trim().toLowerCase();
  if (!normalizedTarget) return null;

  const targetSource = resolveBillSource(billData);
  const targetSourceLower = targetSource.toLowerCase();

  const duplicate = (outwardList || []).find(row => {
    if (!row || (excludeId && row.id === excludeId)) return false;
    const rowChallan = String(row.challanNo || '').replace(/^#/, '').trim().toLowerCase();
    if (rowChallan !== normalizedTarget) return false;
    const rowSource = resolveBillSource(row).toLowerCase();
    return rowSource === targetSourceLower;
  });

  if (!duplicate) return null;

  const custInfo = duplicate.customerName ? ` (for "${duplicate.customerName}")` : '';
  const displayNo = rawChallan.replace(/^#/, '').trim();
  return {
    duplicate,
    source: targetSource,
    message: `Duplicate Bill Number: Bill #${displayNo} already exists in ${targetSource}${custInfo}. Each shop can only use a bill number once.`
  };
}
