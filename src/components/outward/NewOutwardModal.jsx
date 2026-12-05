import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { X, Truck, AlertCircle, CheckCircle2, Search, User, Package, CreditCard, FileText, Loader2, Store, Building2 } from 'lucide-react';
import { showToast, showError, showWarning } from '../../utils/sweetalert';
import { formatLakhCrore, formatCustomerDisplayName } from '../../utils/formatters';
import { findDuplicateBill } from '../../utils/billValidation';

const getTodayDate = () => new Date().toISOString().split('T')[0];
const generateBillNo = () => `${Date.now().toString().slice(-5)}${Math.floor(10 + Math.random() * 90)}`;
const generateGatePass = () => `GP-${Date.now().toString().slice(-4)}`;

export const NewOutwardModal = () => {
  const { 
    isNewOutwardOpen, 
    setIsNewOutwardOpen, 
    articles, 
    cities, 
    customers, 
    outward = [],
    addOutward,
    selectedCustomerForBill,
    setSelectedCustomerForBill,
    selectedArticleForOutward,
    setSelectedArticleForOutward
  } = useApp();

  const [selectedArticleNo, setSelectedArticleNo] = useState('');
  const [quantity, setQuantity] = useState('');
  const [challanNo, setChallanNo] = useState('');
  const [date, setDate] = useState(getTodayDate);
  const [selectedCity, setSelectedCity] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [destination, setDestination] = useState('');
  const [unitSalePrice, setUnitSalePrice] = useState('');
  const [gatePassNo, setGatePassNo] = useState('');
  const [notes, setNotes] = useState('');

  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [isCustomArticle, setIsCustomArticle] = useState(false);
  const [customArticleNo, setCustomArticleNo] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [isWithoutStock, setIsWithoutStock] = useState(false);
  const [directBillAmount, setDirectBillAmount] = useState('');
  const [maalSource, setMaalSource] = useState('MK Collection');

  // Shop Transfer Dispatch Mode ('CUSTOMER' | 'SHOP')
  const [dispatchTargetType, setDispatchTargetType] = useState('CUSTOMER'); // 'CUSTOMER' | 'SHOP'
  const [selectedOwnShop, setSelectedOwnShop] = useState('MK Collection'); // 'MK Collection' | 'Khan Jacket House'

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isSubmittingRef = useRef(false);

  // Top Customer Quick Search Bar State
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const searchDropdownRef = useRef(null);

  const wasOpenRef = useRef(false);

  // Initialize or reset defaults when modal opens
  useEffect(() => {
    if (!isNewOutwardOpen) {
      wasOpenRef.current = false;
      return;
    }

    const justOpened = !wasOpenRef.current;
    wasOpenRef.current = true;

    if (justOpened) {
      setChallanNo('');
      setGatePassNo('');
      setQuantity('');
      setUnitSalePrice('');
      setPaidAmount('');
      setNotes('');
      setCustomArticleNo('');
      setCustomerSearchQuery('');
      setDate(getTodayDate());
      setIsWithoutStock(false);
      setDirectBillAmount('');
      setMaalSource('MK Collection');
      setDispatchTargetType('CUSTOMER');
      setSelectedOwnShop('MK Collection');
      setItemDescription('');
      setError('');
      setSuccess('');
      setIsSubmitting(false);
      isSubmittingRef.current = false;

      if (selectedCustomerForBill) {
        if (selectedCustomerForBill.city) setSelectedCity(selectedCustomerForBill.city);
        setSelectedCustomerId(selectedCustomerForBill.id || '');
        setCustomerName(formatCustomerDisplayName(selectedCustomerForBill.shopName, selectedCustomerForBill.shopkeeperName));
        setCustomerPhone(selectedCustomerForBill.phone || '');
        setDestination(selectedCustomerForBill.marketAddress || selectedCustomerForBill.city || '');
      } else {
        setSelectedCustomerId('');
        setCustomerName('');
        setCustomerPhone('');
        setDestination('');
        if (cities.length > 0) {
          setSelectedCity(prev => prev || cities[0].name);
        }
      }

      if (selectedArticleForOutward) {
        setIsCustomArticle(false);
        setSelectedArticleNo(selectedArticleForOutward.articleNo);
        if (selectedArticleForOutward.unitCost) {
          setUnitSalePrice(Math.round(selectedArticleForOutward.unitCost * 1.3));
        }
      } else {
        setIsCustomArticle(false);
        setSelectedArticleNo('');
        setUnitSalePrice('');
      }
    } else if (!selectedCity && cities.length > 0) {
      setSelectedCity(cities[0].name);
    }
  }, [isNewOutwardOpen, selectedCustomerForBill, selectedArticleForOutward, cities, selectedCity]);

  // Outside click listener for top customer search dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchDropdownRef.current && !searchDropdownRef.current.contains(e.target)) {
        setIsSearchDropdownOpen(false);
      }
    };
    if (isSearchDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isSearchDropdownOpen]);

  // Synchronize top search bar when modal opens or customer selected
  useEffect(() => {
    if (isNewOutwardOpen) {
      if (selectedCustomerForBill) {
        const cName = formatCustomerDisplayName(selectedCustomerForBill.shopName, selectedCustomerForBill.shopkeeperName);
        setCustomerSearchQuery(`${cName} - ${selectedCustomerForBill.city || ''}`);
      } else {
        setCustomerSearchQuery('');
      }
      setIsSearchDropdownOpen(false);
    }
  }, [isNewOutwardOpen, selectedCustomerForBill]);

  if (!isNewOutwardOpen) return null;

  const currentArticle = articles.find(a => a.articleNo === selectedArticleNo) || articles[0];
  const availableStock = currentArticle ? currentArticle.currentStock : 0;
  const cityCustomers = customers
    .filter(c => c.city.toLowerCase() === (selectedCity || '').toLowerCase())
    .sort((a, b) => (a.shopName || '').localeCompare(b.shopName || '', undefined, { sensitivity: 'base' }));

  // Live filtered customers for top search bar
  const filteredSearchCustomers = (customers || []).filter(c => {
    if (!customerSearchQuery.trim()) return true;
    const q = customerSearchQuery.toLowerCase();
    return (
      (c.shopName && c.shopName.toLowerCase().includes(q)) ||
      (c.shopkeeperName && c.shopkeeperName.toLowerCase().includes(q)) ||
      (c.city && c.city.toLowerCase().includes(q)) ||
      (c.phone && c.phone.toLowerCase().includes(q)) ||
      (c.marketAddress && c.marketAddress.toLowerCase().includes(q))
    );
  }).slice(0, 10);

  const handleSelectCustomerFromTopSearch = (c) => {
    setSelectedCustomerId(c.id);
    if (c.city) {
      const matchCity = cities.find(ct => ct.name.toLowerCase() === c.city.toLowerCase());
      setSelectedCity(matchCity ? matchCity.name : c.city);
    }
    const cName = formatCustomerDisplayName(c.shopName, c.shopkeeperName);
    setCustomerName(cName);
    setCustomerPhone(c.phone || '');
    setDestination(c.marketAddress || c.city || '');
    setCustomerSearchQuery(`${cName} - ${c.city}`);
    setIsSearchDropdownOpen(false);
  };

  const handleCityChange = (cityName) => {
    setSelectedCity(cityName);
    setSelectedCustomerId('');
    setDestination(cityName);
  };

  const handleCustomerSelect = (custId, opt) => {
    setSelectedCustomerId(custId);
    const found = opt || customers.find(c => c.id === custId);
    if (found) {
      if (found.city) setSelectedCity(found.city);
      const cName = formatCustomerDisplayName(found.shopName, found.shopkeeperName);
      setCustomerName(cName);
      setCustomerPhone(found.phone || '');
      setDestination(found.marketAddress || found.city);
      setCustomerSearchQuery(`${cName} - ${found.city}`);
    } else {
      setCustomerSearchQuery('');
    }
  };

  const handleArticleSelect = (code) => {
    if (!code) {
      setIsCustomArticle(false);
      setSelectedArticleNo('');
      setUnitSalePrice('');
      return;
    }
    if (code === '__NEW__') {
      setIsCustomArticle(true);
      return;
    }
    setIsCustomArticle(false);
    setSelectedArticleNo(code);
    const found = articles.find(a => a.articleNo === code);
    if (found && found.unitCost) {
      setUnitSalePrice(Math.round(found.unitCost * 1.3));
    }
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setIsNewOutwardOpen(false);
    if (setSelectedCustomerForBill) setSelectedCustomerForBill(null);
    if (setSelectedArticleForOutward) setSelectedArticleForOutward(null);
    setError('');
    setSuccess('');
    setIsSubmitting(false);
    isSubmittingRef.current = false;
  };

  const activeArticleCode = isCustomArticle ? customArticleNo.trim().toUpperCase() : selectedArticleNo;
  const totalBillAmount = isWithoutStock 
    ? (Number(directBillAmount) || 0)
    : ((Number(quantity) || 0) * (Number(unitSalePrice) || 0));

  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();

    // Prevent duplicate multi-clicks immediately (in-memory mutex lock)
    if (isSubmittingRef.current || isSubmitting) {
      return;
    }

    setError('');
    setSuccess('');

    const finalCustomerName = dispatchTargetType === 'SHOP' ? selectedOwnShop : customerName.trim();
    if (!finalCustomerName) {
      showError('Customer Required', 'Customer / Shop Name is required.');
      setError('Customer / Shop Name is required.');
      return;
    }

    try {
      isSubmittingRef.current = true;
      setIsSubmitting(true);

      // DIRECT BILL (WITHOUT STOCK) FLOW
      if (isWithoutStock) {
        const amount = Number(directBillAmount);
        if (!amount || amount <= 0) {
          showError('Total Bill Amount Required', 'Please enter a valid Total Bill Amount.');
          setError('Please enter a valid Total Bill Amount.');
          return;
        }
        const finalChallanNo = challanNo.trim() || generateBillNo();
        const dupCheck = findDuplicateBill(outward, {
          challanNo: finalChallanNo,
          isWithoutStock: true,
          articleNo: 'DIRECT-SALE',
          articleName: maalSource,
          notes: `Maal Source: ${maalSource}`
        });
        if (dupCheck) {
          showError('Duplicate Bill Number', dupCheck.message);
          setError(dupCheck.message);
          return;
        }

        const res = await addOutward({
          articleNo: 'DIRECT-SALE',
          articleName: maalSource,
          quantity: 1,
          unitSalePrice: amount,
          challanNo: finalChallanNo,
          date,
          city: selectedCity,
          customerId: selectedCustomerId || null,
          customerName: finalCustomerName,
          customerPhone: customerPhone.trim(),
          destination: destination.trim() || selectedCity,
          paidAmount: 0,
          paymentMethod: 'CASH',
          gatePassNo: 'DIRECT',
          notes: `Maal Source: ${maalSource}`,
          isWithoutStock: true
        });

        if (!res || !res.success) {
          const msg = res?.message || 'Error recording outward dispatch';
          const title = msg.toLowerCase().includes('duplicate bill') ? 'Duplicate Bill Number' : 'Dispatch Failed';
          showError(title, msg);
          setError(msg);
          return;
        }

        showToast(`Bill #${finalChallanNo}: Rs. ${amount.toLocaleString()} (${maalSource}) billed to ${finalCustomerName}!`, 'success');
        handleClose();
        return;
      }

      // STANDARD INVENTORY WITH-STOCK FLOW
      if (!activeArticleCode) {
        showError('Article Required', 'Please select or enter an Article Code to dispatch.');
        setError('Please select or enter an Article Code to dispatch.');
        return;
      }

      const numQty = Number(quantity);
      if (!numQty || numQty <= 0) {
        showError('Invalid Quantity', 'Quantity must be greater than zero.');
        setError('Quantity must be greater than zero.');
        return;
      }

      if (!isCustomArticle && numQty > availableStock) {
        showWarning('Stock Alert', `Dispatching ${numQty} pcs. Warehouse recorded stock is ${availableStock} pcs.`);
      }

      const finalDestination = dispatchTargetType === 'SHOP' 
        ? `${selectedOwnShop} Outlet` 
        : (destination.trim() || selectedCity);

      const finalNotes = dispatchTargetType === 'SHOP'
        ? `Warehouse to ${selectedOwnShop} Stock Transfer${notes.trim() ? ` • ${notes.trim()}` : ''}`
        : notes.trim();

      const finalChallanNo = challanNo.trim() || generateBillNo();
      const dupCheck = findDuplicateBill(outward, {
        challanNo: finalChallanNo,
        isWithoutStock: false,
        articleNo: activeArticleCode,
        notes: finalNotes
      });
      if (dupCheck) {
        showError('Duplicate Bill Number', dupCheck.message);
        setError(dupCheck.message);
        return;
      }

      const res = await addOutward({
        articleNo: activeArticleCode,
        articleName: undefined,
        quantity: numQty,
        challanNo: finalChallanNo,
        date,
        city: selectedCity,
        customerId: dispatchTargetType === 'SHOP' ? null : (selectedCustomerId || null),
        customerName: finalCustomerName,
        customerPhone: dispatchTargetType === 'SHOP' ? '' : customerPhone.trim(),
        destination: finalDestination,
        unitSalePrice: Number(unitSalePrice) || 0,
        paidAmount: Number(paidAmount) || 0,
        paymentMethod,
        gatePassNo: gatePassNo.trim(),
        notes: finalNotes,
        isWithoutStock: false
      });

      if (!res || !res.success) {
        const msg = res?.message || 'Error recording outward dispatch';
        const title = msg.toLowerCase().includes('duplicate bill') ? 'Duplicate Bill Number' : 'Dispatch Failed';
        showError(title, msg);
        setError(msg);
        return;
      }

      const paidNotice = Number(paidAmount) > 0 ? ` [Wasooli Rs. ${Number(paidAmount).toLocaleString()}]` : '';
      showToast(`Bill #${finalChallanNo}: ${numQty} pcs dispatched to ${finalCustomerName}!${paidNotice}`, 'success');
      handleClose();
    } finally {
      isSubmittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150 transition-colors">
        
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-3">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isWithoutStock
                ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400'
                : 'bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400'
            }`}>
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  New Bill / Dispatch Challan
                </h2>
                {isWithoutStock && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-300/50 dark:border-amber-800">
                    Direct Bill (No Stock Deduct)
                  </span>
                )}
                {selectedCustomerForBill && (
                  <span className="text-xs text-slate-400">•</span>
                )}
                {selectedCustomerForBill && (
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {selectedCustomerForBill.shopName}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Create outward bill & update customer khata balance
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body - Visual Cards & Spacious Flow */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1 bg-slate-50/50 dark:bg-slate-950/40">
          
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Top Customer Live Search Bar */}
          <div className="relative">
            <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all shadow-xs">
              <Search className="w-4 h-4 text-blue-500 shrink-0" />
              <input
                type="text"
                value={customerSearchQuery}
                onChange={(e) => {
                  setCustomerSearchQuery(e.target.value);
                  setIsSearchDropdownOpen(true);
                }}
                onFocus={(e) => {
                  e.target.select();
                  setIsSearchDropdownOpen(true);
                }}
                placeholder="Search Customer / Shopkeeper (Type Shop Name, Dukandar, City, or Phone)..."
                className="w-full bg-transparent text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none"
              />
              {customerSearchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setCustomerSearchQuery('');
                    setSelectedCustomerId('');
                    setCustomerName('');
                    setCustomerPhone('');
                    setDestination(selectedCity || '');
                    setIsSearchDropdownOpen(true);
                  }}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Live Filter Autocomplete Dropdown */}
            {isSearchDropdownOpen && (
              <div 
                ref={searchDropdownRef}
                className="absolute z-50 left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-800 max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in zoom-in-95 duration-100"
              >
                {filteredSearchCustomers.length > 0 ? (
                  filteredSearchCustomers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectCustomerFromTopSearch(c)}
                      className="w-full text-left px-4 py-2.5 text-xs hover:bg-blue-50/70 dark:hover:bg-slate-800/80 flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    >
                      <div className="truncate flex-1">
                        <div className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                          {c.shopName}
                        </div>
                        <div className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5">
                          {c.shopkeeperName ? `${c.shopkeeperName} • ` : ''}{c.phone || ''} {c.marketAddress ? `• ${c.marketAddress}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 border border-blue-200/60 dark:border-blue-900/60">
                          {c.city}
                        </span>
                        {Number(c.remainingBalance) > 0 && (
                          <span className="text-[10px] font-mono text-rose-600 dark:text-rose-400 font-bold bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded border border-rose-200/60 dark:border-rose-900/60">
                            Baqaya: Rs. {Number(c.remainingBalance).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="px-4 py-3 text-center text-xs text-slate-400 dark:text-slate-500">
                    No customer found matching "{customerSearchQuery}"
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 1: Customer & Destination Card */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3 gap-2">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <User className="w-3.5 h-3.5" />
                </div>
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                  Dispatch Destination / Maal Rawangi Manzil
                </h3>
              </div>

              {/* Target Type Switcher: External Customer vs Own Shop Transfer */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setDispatchTargetType('CUSTOMER')}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    dispatchTargetType === 'CUSTOMER'
                      ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <User className="w-3 h-3" />
                  <span>External Customer</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDispatchTargetType('SHOP');
                    setSelectedCustomerId('');
                    setCustomerName('');
                    setCustomerPhone('');
                    setSelectedCustomerForBill(null);
                  }}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    dispatchTargetType === 'SHOP'
                      ? 'bg-blue-600 text-white shadow-2xs font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Store className="w-3 h-3" />
                  <span>Own Shop Transfer</span>
                </button>
              </div>
            </div>

            {/* If Dispatch Target is OWN SHOP TRANSFER */}
            {dispatchTargetType === 'SHOP' ? (
              <div className="p-4 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/60 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-900 dark:text-blue-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Store className="w-4 h-4 text-blue-600" />
                    Select Own Shop (Apni Dukan Chunein)
                  </span>
                  <span className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold bg-blue-100 dark:bg-blue-900/60 px-2 py-0.5 rounded">
                    Warehouse ➔ Shop
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label
                    onClick={() => setSelectedOwnShop('MK Collection')}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border-2 transition-all cursor-pointer select-none ${
                      selectedOwnShop === 'MK Collection'
                        ? 'border-blue-600 bg-white dark:bg-slate-900 shadow-xs'
                        : 'border-blue-200/80 dark:border-blue-900/40 bg-white/60 dark:bg-slate-900/60 hover:border-blue-400'
                    }`}
                  >
                    <input
                      type="radio"
                      name="own_shop_dest"
                      checked={selectedOwnShop === 'MK Collection'}
                      onChange={() => setSelectedOwnShop('MK Collection')}
                      className="w-4 h-4 text-blue-600 accent-blue-600 cursor-pointer"
                    />
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">MK Collection</div>
                      <div className="text-[11px] text-slate-500">Stock will be added to MK Collection Shop Flow</div>
                    </div>
                  </label>

                  <label
                    onClick={() => setSelectedOwnShop('Khan Jacket House')}
                    className={`flex items-center gap-3 p-3.5 rounded-xl border-2 transition-all cursor-pointer select-none ${
                      selectedOwnShop === 'Khan Jacket House'
                        ? 'border-blue-600 bg-white dark:bg-slate-900 shadow-xs'
                        : 'border-blue-200/80 dark:border-blue-900/40 bg-white/60 dark:bg-slate-900/60 hover:border-blue-400'
                    }`}
                  >
                    <input
                      type="radio"
                      name="own_shop_dest"
                      checked={selectedOwnShop === 'Khan Jacket House'}
                      onChange={() => setSelectedOwnShop('Khan Jacket House')}
                      className="w-4 h-4 text-blue-600 accent-blue-600 cursor-pointer"
                    />
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">Khan Jacket House</div>
                      <div className="text-[11px] text-slate-500">Stock will be added to Khan Jacket House Shop Flow</div>
                    </div>
                  </label>
                </div>
              </div>
            ) : selectedCustomerForBill ? (
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700">
                <div className="flex items-center gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                    Customer Active
                  </span>
                  <div>
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {selectedCustomerForBill.shopName}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 ml-1.5">
                      {selectedCustomerForBill.shopkeeperName ? `(${selectedCustomerForBill.shopkeeperName})` : ''} • {selectedCustomerForBill.city} {selectedCustomerForBill.phone ? `• ${selectedCustomerForBill.phone}` : ''} {selectedCustomerForBill.marketAddress ? `• ${selectedCustomerForBill.marketAddress}` : ''}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCustomerForBill(null)}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer shrink-0"
                >
                  Change
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    City / Branch <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={selectedCity}
                    onChange={e => handleCityChange(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-hidden focus:border-blue-500 transition-all cursor-pointer"
                  >
                    {cities.map(c => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Select Customer
                  </label>
                  <select
                    value={selectedCustomerId}
                    onChange={e => handleCustomerSelect(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-hidden focus:border-blue-500 transition-all cursor-pointer"
                  >
                    <option value="">-- Choose or Type Below --</option>
                    {cityCustomers.map(c => (
                      <option key={c.id} value={c.id}>
                        {formatCustomerDisplayName(c.shopName, c.shopkeeperName)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Customer / Shop Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Al-Madina Garments"
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-hidden focus:border-blue-500 transition-all"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Delivery Location
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Raja Bazaar"
                    value={destination}
                    onChange={e => setDestination(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-hidden focus:border-blue-500 transition-all"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Mode Switcher Banner: With Stock vs Without Stock */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs gap-3">
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                isWithoutStock
                  ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300'
                  : 'bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300'
              }`}>
                {isWithoutStock ? '⚡' : '📦'}
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Billing Mode: {isWithoutStock ? 'Without Stock (Direct Bill)' : 'With Stock (Inventory Dispatch)'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {isWithoutStock 
                    ? 'Sirf Bill #, Bill Raqam, Date aur Maal Source — Stock deduct nahi hoga'
                    : 'Godam inventory se stock pieces minus honge aur customer khata update hoga'}
                </div>
              </div>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setIsWithoutStock(false)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  !isWithoutStock
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                With Stock
              </button>
              <button
                type="button"
                onClick={() => setIsWithoutStock(true)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  isWithoutStock
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Without Stock
              </button>
            </div>
          </div>

          {isWithoutStock ? (
            /* WITHOUT STOCK MODE: Strictly 4 fields (Bill #, Total Bill Amount, Date, Kis Jaga Se Maal Aya) */
            <div className="bg-white dark:bg-slate-900 rounded-2xl border-2 border-amber-500/40 dark:border-amber-500/30 p-5 sm:p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                      Direct Bill Details (Without Stock)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Total Bill Amount seedha customer khata ma add hogi
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800">
                  4 Fields Only
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                {/* 1. Bill # (Parcha / Invoice) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Bill # (Parcha / Invoice) <span className="text-slate-400 font-normal text-[11px]">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    value={challanNo}
                    onChange={e => setChallanNo(e.target.value)}
                    placeholder="e.g. 5318 (or leave blank)"
                    className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white outline-hidden focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">Bill / Challan number</span>
                </div>

                {/* 2. Total Bill Amount (PKR) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Total Bill Amount (PKR) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                      Rs.
                    </span>
                    <input
                      type="number"
                      required
                      min="1"
                      value={directBillAmount}
                      onChange={e => setDirectBillAmount(e.target.value)}
                      placeholder="e.g. 50000"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white outline-hidden focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all"
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 block">Kul bill ki direct raqam</span>
                </div>

                {/* 3. Date */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={e => setDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-hidden focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all cursor-pointer"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">Bill dispatch tareekh</span>
                </div>

                {/* 4. Kis Jaga Se Maal Aya? */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Kis Jaga Se Maal Aya? <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={maalSource}
                    onChange={e => setMaalSource(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-amber-50/60 hover:bg-amber-50 dark:bg-slate-800 dark:hover:bg-slate-750 border-2 border-amber-400/80 dark:border-amber-600/80 rounded-xl text-sm font-bold text-slate-900 dark:text-white outline-hidden focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all cursor-pointer"
                  >
                    <option value="MK Collection">MK Collection</option>
                    <option value="Khan Jacket House">Khan Jacket House</option>
                    <option value="Warehouse">Warehouse</option>
                  </select>
                  <span className="text-[10px] text-slate-400 mt-1 block">Maal source option</span>
                </div>
              </div>
            </div>
          ) : (
            /* WITH STOCK MODE: Full Inventory Garments, Pricing & Logistics */
            <>
              {/* Section 2: Items & Financials (2 Roomy Cards) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
                
                {/* Card 2A: Garment & Stock */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3 mb-3.5">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                          <Package className="w-3.5 h-3.5" />
                        </div>
                        <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                          Garment & Stock
                        </h3>
                      </div>
                      <span className="text-[11px] text-slate-400 font-medium">Article & Pieces</span>
                    </div>

                    {/* WITH STOCK: Full Article Code Selector */}
                    <div className="mb-4">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          Article / Garment Code <span className="text-rose-500">*</span>
                        </label>
                        {!isCustomArticle && (
                          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                            Godam Stock: <strong className="text-slate-800 dark:text-slate-200">{availableStock.toLocaleString()}</strong> pcs
                          </span>
                        )}
                      </div>

                      {!isCustomArticle ? (
                        <select
                          value={selectedArticleNo}
                          onChange={e => handleArticleSelect(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-blue-500 outline-hidden transition-all cursor-pointer"
                        >
                          <option value="">-- Select Article --</option>
                          {articles.filter(a => a.articleNo !== 'DIRECT-SALE').map(a => (
                            <option key={a.articleNo} value={a.articleNo}>
                              {a.articleNo} — {a.name} ({a.currentStock} pcs stock)
                            </option>
                          ))}
                          <option value="__NEW__">+ Custom Article Code...</option>
                        </select>
                      ) : (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            required
                            placeholder="e.g. JK-2026"
                            value={customArticleNo}
                            onChange={e => setCustomArticleNo(e.target.value)}
                            className="flex-1 px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-medium text-slate-900 dark:text-white outline-hidden focus:border-blue-500 transition-all"
                          />
                          <button
                            type="button"
                            onClick={() => setIsCustomArticle(false)}
                            className="px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-200 dark:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                          >
                            List
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Quantity Input */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                        Quantity (Pieces) <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="number"
                        required
                        min="1"
                        placeholder="e.g. 100"
                        value={quantity}
                        onChange={e => setQuantity(e.target.value)}
                        className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base font-mono font-bold text-slate-900 dark:text-white focus:border-blue-500 outline-hidden transition-all"
                      />
                    </div>
                  </div>

                  {/* Quick Fill Pills & Stock Preview */}
                  <div className="flex items-center justify-between text-xs pt-3 flex-wrap gap-2 border-t border-slate-100 dark:border-slate-800/60">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-medium text-slate-400">Quick:</span>
                      {[50, 100, 200, 500].map(q => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setQuantity(q)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium transition-all cursor-pointer ${
                            Number(quantity) === q
                              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-semibold'
                              : 'bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {q}
                        </button>
                      ))}
                      {availableStock > 0 && (
                        <button
                          type="button"
                          onClick={() => setQuantity(availableStock)}
                          className="px-2.5 py-1 rounded-lg text-xs font-mono font-medium bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                          All ({availableStock})
                        </button>
                      )}
                    </div>

                    {!isCustomArticle && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Remaining: <strong className="font-mono text-slate-700 dark:text-slate-200">{Math.max(0, availableStock - Number(quantity || 0)).toLocaleString()} pcs</strong>
                      </span>
                    )}
                  </div>
                </div>

                {/* Card 2B: Pricing & Khata */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3 mb-3.5">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                          <CreditCard className="w-3.5 h-3.5" />
                        </div>
                        <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                          Pricing & Khata
                        </h3>
                      </div>
                      <span className="text-[11px] text-slate-400 font-medium">Sale rate & payment</span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Rate per Piece (PKR)
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="e.g. 3400"
                          value={unitSalePrice}
                          onChange={e => setUnitSalePrice(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-semibold text-slate-900 dark:text-white outline-hidden focus:border-blue-500 transition-all"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Total Bill Amount
                        </label>
                        <div className="w-full px-3.5 py-2.5 bg-slate-100/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-white flex items-center justify-between">
                          <span className="text-xs text-slate-400 font-sans font-medium">PKR</span>
                          <span>Rs. {totalBillAmount.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    {/* Upfront Payment Fields */}
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Payment Received (Optional)
                        </label>
                        <input
                          type="number"
                          min="0"
                          placeholder="0 (if unpaid)"
                          value={paidAmount}
                          onChange={e => setPaidAmount(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-medium text-slate-900 dark:text-white outline-hidden focus:border-blue-500 transition-all"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Payment Method
                        </label>
                        <select
                          value={paymentMethod}
                          onChange={e => setPaymentMethod(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white outline-hidden cursor-pointer transition-all"
                        >
                          <option value="CASH">Cash</option>
                          <option value="BANK_TRANSFER">Bank Transfer</option>
                          <option value="CHEQUE">Cheque</option>
                          <option value="ONLINE">Online / Easypaisa</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Live Khata Balance Strip */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between text-xs font-mono">
                    <span className="text-slate-500 dark:text-slate-400 font-sans text-xs">
                      Bill: <strong className="font-mono text-slate-800 dark:text-slate-200">Rs. {totalBillAmount.toLocaleString()}</strong>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 font-sans text-xs">
                      Received: <strong className="font-mono text-emerald-600 dark:text-emerald-400">Rs. {(Number(paidAmount) || 0).toLocaleString()}</strong>
                    </span>
                    <span className="text-slate-700 dark:text-slate-200 font-sans text-xs">
                      Net Baqaya: <strong className="font-mono text-rose-600 dark:text-rose-400 font-bold">Rs. {Math.max(0, totalBillAmount - (Number(paidAmount) || 0)).toLocaleString()}</strong>
                    </span>
                  </div>
                </div>

              </div>

              {/* Section 3: Logistics & Documentation Card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800/80 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center">
                      <FileText className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                      Logistics & Documentation
                    </h3>
                  </div>
                  <span className="text-[11px] text-slate-400 font-medium">Challan & Gate Pass Details</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Bill # (Parcha / Invoice) <span className="text-slate-400 font-normal text-[11px]">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      value={challanNo}
                      onChange={e => setChallanNo(e.target.value)}
                      placeholder="e.g. 5318 (or leave blank)"
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-medium text-slate-800 dark:text-slate-200 outline-hidden transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Dispatch Date
                    </label>
                    <input
                      type="date"
                      value={date}
                      onChange={e => setDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-200 outline-hidden transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Gate Pass # <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. GP-101"
                      value={gatePassNo}
                      onChange={e => setGatePassNo(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono font-medium text-slate-800 dark:text-slate-200 outline-hidden transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Transport / Remarks <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Goods Transport"
                      value={notes}
                      onChange={e => setNotes(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50/70 hover:bg-slate-50 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-200 outline-hidden transition-all"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

        </form>

        {/* Modal Footer - Clean, Spacious, High-Contrast */}
        <div className="px-6 py-4 bg-white dark:bg-slate-900 border-t border-slate-200/90 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <div className="flex flex-col">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Invoice</span>
              <span className="text-base font-extrabold font-mono text-slate-900 dark:text-white">
                Rs. {totalBillAmount.toLocaleString()}
              </span>
            </div>
            {Number(paidAmount) > 0 && (
              <>
                <div className="h-7 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />
                <div className="flex flex-col">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Net Baqaya</span>
                  <span className="text-sm font-bold font-mono text-rose-600 dark:text-rose-400">
                    Rs. {Math.max(0, totalBillAmount - (Number(paidAmount) || 0)).toLocaleString()}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleClose}
              className="px-4 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmit}
              className={`px-5 py-2.5 text-xs font-bold text-white rounded-xl shadow-xs transition-all flex items-center gap-2 ${
                isSubmitting ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'
              } ${
                isWithoutStock
                  ? 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800 shadow-amber-600/25'
                  : 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 shadow-blue-600/25'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Recording Dispatch...</span>
                </>
              ) : (
                <>
                  <Truck className="w-4 h-4" />
                  <span>{isWithoutStock ? 'Dispatch Bill (Without Stock)' : 'Dispatch & Generate Bill'}</span>
                </>
              )}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
