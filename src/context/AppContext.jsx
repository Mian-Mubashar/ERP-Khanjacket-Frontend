import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { api, getAuthToken, setAuthToken } from '../services/api';
import { computeCustomerKhataSummary } from '../utils/customerLedger';

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();

  // Theme state: 'light' | 'dark'
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('kc_theme');
    if (saved) return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  // Apply theme class to <html>
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('kc_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  // Sidebar collapsed state (Desktop) & Mobile Drawer state
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const toggleSidebar = () => setSidebarCollapsed(prev => !prev);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const toggleMobileSidebar = () => setIsMobileSidebarOpen(prev => !prev);

  // Authentication State
  const [token, setToken] = useState(() => getAuthToken());
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('kc_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return null;
      }
    }
    return null;
  });

  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const isAuthenticated = Boolean(token && currentUser);
  const [isBackendConnected, setIsBackendConnected] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(false);

  // Derive active tab dynamically from current URL pathname
  const getTabFromPath = useCallback((pathname) => {
    const segment = pathname.replace(/^\//, '').split('/')[0];
    const validTabs = ['dashboard', 'branches', 'customers', 'articles', 'purchases', 'clearance', 'outward', 'shops', 'suppliers', 'reports', 'security', 'payment-collection', 'announcements', 'profile'];
    if (segment === 'ugrahi') return 'payment-collection';
    if (segment === 'clearances') return 'clearance';
    if (segment === 'shop-flow' || segment === 'shopflow') return 'shops';
    return validTabs.includes(segment) ? segment : 'dashboard';
  }, []);

  const activeTab = getTabFromPath(location.pathname);

  const setActiveTab = useCallback((tab) => {
    let target = tab;
    if (tab === 'ugrahi' || tab === 'payment-collection') target = 'payment-collection';
    else if (tab === 'clearances' || tab === 'clearance') target = 'clearance';
    navigate(`/${target}`);
  }, [navigate]);

  // Securely verify JWT session with Backend /auth/me on initial app boot or refresh
  useEffect(() => {
    let isMounted = true;
    const verifyAuth = async () => {
      const storedToken = getAuthToken();
      if (!storedToken) {
        if (isMounted) {
          setIsAuthLoading(false);
          setIsBackendConnected(false);
        }
        return;
      }

      try {
        const res = await api.auth.getMe();
        if (isMounted && res?.data) {
          setCurrentUser(res.data);
          localStorage.setItem('kc_user', JSON.stringify(res.data));
          setIsBackendConnected(true);
        }
      } catch (err) {
        console.warn('[AppContext] Secure token verification failed:', err.message);
        if (isMounted) {
          setAuthToken(null);
          setToken(null);
          setCurrentUser(null);
          localStorage.removeItem('kc_user');
          setIsBackendConnected(false);
        }
      } finally {
        if (isMounted) {
          setIsAuthLoading(false);
        }
      }
    };

    verifyAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  // Listen for global unauthorized 401 events
  useEffect(() => {
    const handleUnauthorized = () => {
      setAuthToken(null);
      setToken(null);
      setCurrentUser(null);
      localStorage.removeItem('kc_user');
      navigate('/login', { replace: true });
    };

    window.addEventListener('kc:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('kc:unauthorized', handleUnauthorized);
  }, [navigate]);

  // Clean legacy static mock caches from localStorage on boot
  useEffect(() => {
    const legacyCleaned = localStorage.getItem('kc_pure_dynamic_mode_v1');
    if (!legacyCleaned) {
      [
        'kc_articles',
        'kc_suppliers',
        'kc_purchases',
        'kc_outward',
        'kc_payments',
        'kc_devices',
        'kc_audit_logs',
        'kc_categories',
        'kc_cities',
        'kc_stuffs',
        'kc_customers',
        'kc_customer_payments'
      ].forEach(k => localStorage.removeItem(k));
      localStorage.setItem('kc_pure_dynamic_mode_v1', 'true');
    }
  }, []);

  // Pure Dynamic Core Data States (Empty by default, populated only from MySQL DB)
  const [articles, setArticles] = useState([]);
  const [stuffs, setStuffs] = useState([]);
  const [cities, setCities] = useState([]);
  const [areas, setAreas] = useState([]);
  const [rawCustomers, setRawCustomers] = useState([]);
  const setCustomers = setRawCustomers;
  const [ledgerDataReady, setLedgerDataReady] = useState(false);
  const [customerPayments, setCustomerPayments] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [outward, setOutward] = useState([]);
  const [payments, setPayments] = useState([]);
  const supplierPayments = payments;
  const setSupplierPayments = setPayments;
  const [devices, setDevices] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [isAuditLoading, setIsAuditLoading] = useState(false);
  const [categories, setCategories] = useState([]);
  const [warehouseLocations, setWarehouseLocations] = useState([]);
  const [clearances, setClearances] = useState([]);
  const [clearingAgents, setClearingAgents] = useState([]);
  const [customerReturns, setCustomerReturns] = useState([]);

  // SubTab & Modals visibility
  const [securitySubTab, setSecuritySubTab] = useState('devices');
  const [announcementsSubTab, setAnnouncementsSubTab] = useState('WASOOLI_BILLS');
  const [clearanceSubTab, setClearanceSubTab] = useState('BILLS');
  const [isRecordMaalWapsiOpen, setIsRecordMaalWapsiOpen] = useState(false);
  const [selectedCustomerForWapsi, setSelectedCustomerForWapsi] = useState(null);

  const [selectedArticleDetail, setSelectedArticleDetail] = useState(null);
  const [selectedArticleForOutward, setSelectedArticleForOutward] = useState(null);
  const [selectedSupplierDetail, setSelectedSupplierDetail] = useState(null);
  const [selectedSupplierForPayment, setSelectedSupplierForPayment] = useState(null);
  const [selectedSupplierForBill, setSelectedSupplierForBill] = useState(null);
  const [selectedInvoiceDetail, setSelectedInvoiceDetail] = useState(null);
  const [selectedCustomerKhata, setSelectedCustomerKhata] = useState(null);
  const [selectedCustomerForPayment, setSelectedCustomerForPayment] = useState(null);
  const [selectedCustomerForBill, setSelectedCustomerForBill] = useState(null);
  const [selectedDispatchForBill, setSelectedDispatchForBill] = useState(null);
  const [selectedClearanceDetail, setSelectedClearanceDetail] = useState(null);
  const [editingCity, setEditingCity] = useState(null);
  const [isQuickSearchOpen, setIsQuickSearchOpen] = useState(false);
  const [quickSearchTerm, setQuickSearchTerm] = useState('');

  const [isNewPurchaseOpen, setIsNewPurchaseOpen] = useState(false);
  const [isNewClearanceOpen, setIsNewClearanceOpen] = useState(false);
  const [isNewOutwardOpen, setIsNewOutwardOpen] = useState(false);
  const [isAddArticleOpen, setIsAddArticleOpen] = useState(false);
  const [editingArticle, setEditingArticle] = useState(null);
  const [isEditArticleOpen, setIsEditArticleOpen] = useState(false);
  const [isAddSupplierOpen, setIsAddSupplierOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [isEditSupplierOpen, setIsEditSupplierOpen] = useState(false);
  const [isRecordPaymentOpen, setIsRecordPaymentOpen] = useState(false);
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [isAddCityOpen, setIsAddCityOpen] = useState(false);
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [isEditCustomerOpen, setIsEditCustomerOpen] = useState(false);
  const [isRecordCustomerPaymentOpen, setIsRecordCustomerPaymentOpen] = useState(false);
  const [isAddStuffOpen, setIsAddStuffOpen] = useState(false);
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [isAddLocationOpen, setIsAddLocationOpen] = useState(false);
  const [customerFilterKey, setCustomerFilterKey] = useState(0);

  // ==========================================
  // FETCH LIVE DATA DYNAMICALLY FROM MYSQL
  // ==========================================
  const refreshData = useCallback(async () => {
    if (!token) return;
    setIsDataLoading(true);

    try {
      await api.health();
      setIsBackendConnected(true);

      const [
        articlesRes,
        suppliersRes,
        customersRes,
        purchasesRes,
        outwardRes,
        citiesRes,
        areasRes,
        stuffsRes,
        categoriesRes,
        locationsRes,
        devicesRes,
        customerPaymentsRes,
        supplierPaymentsRes,
        clearancesRes,
        clearingAgentsRes,
        customerReturnsRes
      ] = await Promise.allSettled([
        api.articles.list(),
        api.suppliers.list(),
        api.customers.list(),
        api.purchases.list(),
        api.outward.list(),
        api.cities.list(),
        api.areas.list(),
        api.stuffs.list(),
        api.stuffs.listCategories(),
        api.locations.list(),
        api.devices.list(),
        api.customers.listPayments(),
        api.suppliers.listPayments(),
        api.clearances.list(),
        api.clearances.listAgents(),
        api.customerReturns.list()
      ]);

      if (articlesRes.status === 'fulfilled' && articlesRes.value?.data) {
        setArticles(articlesRes.value.data);
      }
      if (suppliersRes.status === 'fulfilled' && suppliersRes.value?.data) {
        const sortedSuppliers = [...suppliersRes.value.data].sort((a, b) => 
          (a.company || a.name || '').localeCompare(b.company || b.name || '', undefined, { sensitivity: 'base' })
        );
        setSuppliers(sortedSuppliers);
        setSelectedSupplierDetail(prev => {
          if (!prev) return null;
          return sortedSuppliers.find(s => s.id === prev.id) || prev;
        });
      }
      if (customersRes.status === 'fulfilled' && customersRes.value?.data) {
        const sortedCustomers = [...customersRes.value.data].sort((a, b) => 
          (a.shopName || '').localeCompare(b.shopName || '', undefined, { sensitivity: 'base' })
        );
        setCustomers(sortedCustomers);
        setSelectedCustomerKhata(prev => {
          if (!prev) return null;
          return sortedCustomers.find(c => c.id === prev.id) || prev;
        });
      }
      if (purchasesRes.status === 'fulfilled' && purchasesRes.value?.data) {
        setPurchases(purchasesRes.value.data);
      }
      if (outwardRes.status === 'fulfilled' && outwardRes.value?.data) {
        setOutward(outwardRes.value.data);
      }
      if (citiesRes.status === 'fulfilled' && citiesRes.value?.data) {
        setCities(citiesRes.value.data);
      }
      if (areasRes.status === 'fulfilled' && areasRes.value?.data) {
        setAreas(areasRes.value.data);
      }
      if (stuffsRes.status === 'fulfilled' && stuffsRes.value?.data) {
        setStuffs(stuffsRes.value.data);
      }
      if (categoriesRes.status === 'fulfilled' && categoriesRes.value?.data) {
        setCategories(categoriesRes.value.data);
      }
      if (locationsRes.status === 'fulfilled' && locationsRes.value?.data) {
        setWarehouseLocations(locationsRes.value.data);
      }
      if (devicesRes.status === 'fulfilled' && devicesRes.value?.data) {
        setDevices(devicesRes.value.data);
      }
      if (customerPaymentsRes.status === 'fulfilled' && customerPaymentsRes.value?.data) {
        setCustomerPayments(customerPaymentsRes.value.data);
      }
      if (supplierPaymentsRes.status === 'fulfilled' && supplierPaymentsRes.value?.data) {
        setPayments(supplierPaymentsRes.value.data);
      }
      if (clearancesRes.status === 'fulfilled' && clearancesRes.value?.data) {
        setClearances(clearancesRes.value.data);
      }
      if (clearingAgentsRes.status === 'fulfilled' && clearingAgentsRes.value?.data) {
        setClearingAgents(clearingAgentsRes.value.data);
      }
      if (customerReturnsRes.status === 'fulfilled' && customerReturnsRes.value?.data) {
        setCustomerReturns(customerReturnsRes.value.data);
      }
      if (
        outwardRes.status === 'fulfilled' &&
        customerPaymentsRes.status === 'fulfilled' &&
        customerReturnsRes.status === 'fulfilled'
      ) {
        setLedgerDataReady(true);
      }
    } catch (err) {
      console.warn('[AppContext] Backend offline or unreachable:', err.message);
      setIsBackendConnected(false);
    } finally {
      setIsDataLoading(false);
    }
  }, [token]);

  // Load data immediately upon authentication
  useEffect(() => {
    if (isAuthenticated && !isAuthLoading) {
      refreshData();
    }
  }, [isAuthenticated, isAuthLoading, refreshData]);

  // ==========================================
  // AUTHENTICATION: LOGIN & LOGOUT
  // ==========================================
  const login = async (email, password) => {
    try {
      const res = await api.auth.login(email, password);
      if (res?.success && res?.data?.token) {
        const user = res.data.user;
        setAuthToken(res.data.token);
        setToken(res.data.token);
        setCurrentUser(user);
        localStorage.setItem('kc_user', JSON.stringify(user));
        setIsBackendConnected(true);
        refreshData();
        return { success: true, user };
      }
      return { success: false, message: res?.message || 'Login failed' };
    } catch (error) {
      return {
        success: false,
        message: error.message || 'Unable to connect to warehouse server.'
      };
    }
  };

  const logout = () => {
    api.auth.logout();
    setToken(null);
    setCurrentUser(null);
    setAuditLogs([]);
    setAuditTotal(0);
    localStorage.removeItem('kc_user');
    navigate('/login', { replace: true });
  };

  const deleteAccount = async (password = null) => {
    const res = await api.auth.deleteAccount(password);
    if (res?.success) {
      api.auth.logout();
      setToken(null);
      setCurrentUser(null);
      setAuditLogs([]);
      setAuditTotal(0);
      localStorage.removeItem('kc_user');
      return res;
    }
    throw new Error(res?.message || 'Failed to delete account');
  };

  // Lazy-load paginated audit logs only when Security / Audit Trail is opened
  const fetchAuditLogs = useCallback(async ({ page = 1, limit = 10, category = 'ALL', search = '' } = {}) => {
    if (!token) return { logs: [], total: 0 };
    setIsAuditLoading(true);
    try {
      const params = { page, limit };
      if (category && category !== 'ALL') params.category = category;
      if (search && search.trim()) params.search = search.trim();
      const res = await api.audit.list(params);
      const rows = Array.isArray(res?.data) ? res.data : [];
      const total = res?.meta?.pagination?.total ?? rows.length;
      setAuditLogs(rows);
      setAuditTotal(total);
      return { logs: rows, total };
    } catch (err) {
      console.warn('[AppContext] Failed to fetch audit logs:', err.message);
      return { logs: [], total: 0 };
    } finally {
      setIsAuditLoading(false);
    }
  }, [token]);

  // Add Local Audit Log for UI display (bounded to keep memory light)
  const addAuditLog = (action, category, details, impact) => {
    const newLog = {
      id: `AUD-${Date.now().toString().slice(-4)}`,
      timestamp: new Date().toLocaleString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).replace(',', ''),
      userName: currentUser ? `${currentUser.role} (${currentUser.name})` : 'Admin',
      userRole: currentUser?.role || 'Admin',
      action,
      category,
      details,
      impact
    };
    setAuditLogs(prev => [newLog, ...prev].slice(0, 10));
    setAuditTotal(prev => prev + 1);
  };

  // ==========================================
  // DYNAMIC ACTIONS: ARTICLES (PERSIST TO MYSQL)
  // ==========================================
  const addArticle = async (articleData) => {
    try {
      const res = await api.articles.create(articleData);
      if (res?.success && res?.data) {
        const newArt = res.data;
        setArticles(prev => [newArt, ...(prev || []).filter(a => a.articleNo !== newArt.articleNo)]);
        api.articles.list().then(r => r?.data && setArticles(r.data)).catch(() => {});
        return { success: true, article: newArt };
      }
      return { success: false, message: res?.message || 'Failed to create article in database' };
    } catch (err) {
      return { success: false, message: err.message || 'Error saving article to MySQL database' };
    }
  };

  const updateArticle = async (articleNo, updateData) => {
    try {
      const res = await api.articles.update(articleNo, updateData);
      if (res?.success && res?.data) {
        const updated = res.data;
        setArticles(prev => (prev || []).map(a => a.articleNo === articleNo ? { ...a, ...updated } : a));
        api.articles.list().then(r => r?.data && setArticles(r.data)).catch(() => {});
        return { success: true, article: updated };
      }
      return { success: false, message: res?.message || 'Failed to update article' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating article in MySQL database' };
    }
  };

  const deleteArticle = async (articleNo) => {
    try {
      const res = await api.articles.delete(articleNo);
      if (res?.success) {
        setArticles(prev => (prev || []).filter(a => a.articleNo !== articleNo));
        api.articles.list().then(r => r?.data && setArticles(r.data)).catch(() => {});
        return { success: true, message: res?.message || 'Article deleted successfully' };
      }
      return { success: false, message: res?.message || 'Failed to delete article' };
    } catch (err) {
      return { success: false, message: err?.data?.message || err.message || 'Error deleting article from database' };
    }
  };

  // ==========================================
  // DYNAMIC ACTIONS: PURCHASES (CHINA IMPORT)
  // ==========================================
  const addPurchase = async (purchaseData) => {
    try {
      const res = await api.purchases.create(purchaseData);
      if (res?.success && res?.data) {
        const newPurchase = res.data;
        setPurchases(prev => [newPurchase, ...(prev || [])]);

        // Optimistic stock update for items
        if (newPurchase.items && Array.isArray(newPurchase.items)) {
          setArticles(prev => (prev || []).map(art => {
            const matched = newPurchase.items.find(it => it.articleNo === art.articleNo);
            if (matched) {
              return { ...art, currentStock: Number(art.currentStock || 0) + Number(matched.quantity || 0) };
            }
            return art;
          }));
        }

        // Targeted background sync
        Promise.allSettled([
          api.purchases.list(),
          api.articles.list(),
          api.suppliers.list()
        ]).then(([pRes, aRes, sRes]) => {
          if (pRes.status === 'fulfilled' && pRes.value?.data) setPurchases(pRes.value.data);
          if (aRes.status === 'fulfilled' && aRes.value?.data) setArticles(aRes.value.data);
          if (sRes.status === 'fulfilled' && sRes.value?.data) setSuppliers(sRes.value.data);
        }).catch(() => {});

        return { success: true, purchase: newPurchase };
      }
      return { success: false, message: res?.message || 'Failed to save purchase bill in database' };
    } catch (err) {
      return { success: false, message: err.message || 'Error saving purchase to MySQL database' };
    }
  };

  const updatePurchase = async (id, data) => {
    try {
      const res = await api.purchases.update(id, data);
      if (res?.success) {
        Promise.allSettled([
          api.purchases.list(),
          api.articles.list(),
          api.suppliers.list()
        ]).then(([pRes, aRes, sRes]) => {
          if (pRes.status === 'fulfilled' && pRes.value?.data) setPurchases(pRes.value.data);
          if (aRes.status === 'fulfilled' && aRes.value?.data) setArticles(aRes.value.data);
          if (sRes.status === 'fulfilled' && sRes.value?.data) setSuppliers(sRes.value.data);
        }).catch(() => {});
        return { success: true, purchase: res.data };
      }
      return { success: false, message: res?.message || 'Failed to update purchase entry' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating purchase in database' };
    }
  };

  const deletePurchase = async (id) => {
    try {
      const res = await api.purchases.delete(id);
      if (res?.success) {
        setPurchases(prev => (prev || []).filter(p => p.id !== id));
        Promise.allSettled([
          api.purchases.list(),
          api.articles.list(),
          api.suppliers.list()
        ]).then(([pRes, aRes, sRes]) => {
          if (pRes.status === 'fulfilled' && pRes.value?.data) setPurchases(pRes.value.data);
          if (aRes.status === 'fulfilled' && aRes.value?.data) setArticles(aRes.value.data);
          if (sRes.status === 'fulfilled' && sRes.value?.data) setSuppliers(sRes.value.data);
        }).catch(() => {});
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete purchase entry' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting purchase from database' };
    }
  };

  // ==========================================
  // DYNAMIC ACTIONS: CONTAINER CLEARANCES & AGENT KHATAS
  // ==========================================
  const refreshClearanceState = () => {
    Promise.allSettled([api.clearances.list(), api.clearances.listAgents()])
      .then(([clrRes, agRes]) => {
        if (clrRes.status === 'fulfilled' && clrRes.value?.data) setClearances(clrRes.value.data);
        if (agRes.status === 'fulfilled' && agRes.value?.data) setClearingAgents(agRes.value.data);
      })
      .catch(() => {});
  };

  const addClearingAgent = async (agentData) => {
    try {
      const res = await api.clearances.createAgent(agentData);
      if (res?.success && res?.data) {
        setClearingAgents(prev => [...(prev || []).filter(a => a.id !== res.data.id), res.data].sort((a, b) =>
          (a.agentName || a.name || '').localeCompare(b.agentName || b.name || '', undefined, { sensitivity: 'base' })
        ));
        refreshClearanceState();
        return { success: true, agent: res.data };
      }
      return { success: false, message: res?.message || 'Failed to create clearing agent Khata' };
    } catch (err) {
      return { success: false, message: err.message || 'Error creating clearing agent Khata' };
    }
  };

  const updateClearingAgent = async (id, data) => {
    try {
      const res = await api.clearances.updateAgent(id, data);
      if (res?.success && res?.data) {
        setClearingAgents(prev => (prev || []).map(a => a.id === id ? res.data : a));
        refreshClearanceState();
        return { success: true, agent: res.data };
      }
      return { success: false, message: res?.message || 'Failed to update clearing agent' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating clearing agent' };
    }
  };

  const deleteClearingAgent = async (id) => {
    try {
      const res = await api.clearances.deleteAgent(id);
      if (res?.success) {
        setClearingAgents(prev => (prev || []).filter(a => a.id !== id));
        refreshClearanceState();
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete clearing agent' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting clearing agent' };
    }
  };

  const recordAgentClearancePayment = async (agentId, paymentData) => {
    try {
      const res = await api.clearances.recordAgentPayment(agentId, paymentData);
      if (res?.success && res?.data) {
        refreshClearanceState();
        return { success: true, payment: res.data.payment, agent: res.data.agent, clearance: res.data.clearance };
      }
      return { success: false, message: res?.message || 'Failed to record clearance payment' };
    } catch (err) {
      return { success: false, message: err.message || 'Error recording clearance payment' };
    }
  };

  const addClearance = async (clearanceData) => {
    try {
      const res = await api.clearances.create(clearanceData);
      if (res?.success && res?.data) {
        setClearances(prev => [res.data, ...(prev || [])]);
        refreshClearanceState();
        return { success: true, clearance: res.data };
      }
      return { success: false, message: res?.message || 'Failed to save clearance bill' };
    } catch (err) {
      return { success: false, message: err.message || 'Error saving clearance bill to database' };
    }
  };

  const updateClearance = async (id, data) => {
    try {
      const res = await api.clearances.update(id, data);
      if (res?.success && res?.data) {
        setClearances(prev => (prev || []).map(c => c.id === id ? res.data : c));
        refreshClearanceState();
        return { success: true, clearance: res.data };
      }
      return { success: false, message: res?.message || 'Failed to update clearance bill' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating clearance bill' };
    }
  };

  const deleteClearance = async (id) => {
    try {
      const res = await api.clearances.delete(id);
      if (res?.success) {
        setClearances(prev => (prev || []).filter(c => c.id !== id));
        refreshClearanceState();
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete clearance bill' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting clearance bill' };
    }
  };

  const recordClearancePayment = async (clearanceId, paymentData) => {
    try {
      const res = await api.clearances.recordPayment(clearanceId, paymentData);
      if (res?.success && res?.data) {
        if (res.data?.clearance) {
          setClearances(prev => (prev || []).map(c => c.id === clearanceId ? res.data.clearance : c));
        }
        refreshClearanceState();
        return { success: true, payment: res.data.payment, clearance: res.data.clearance };
      }
      return { success: false, message: res?.message || 'Failed to record clearance payment' };
    } catch (err) {
      return { success: false, message: err.message || 'Error recording clearance payment in database' };
    }
  };

  const deleteClearancePayment = async (paymentId, clearanceId) => {
    try {
      const res = await api.clearances.deletePayment(paymentId);
      if (res?.success) {
        if (res.data?.clearance) {
          setClearances(prev => (prev || []).map(c => c.id === res.data.clearance.id ? res.data.clearance : c));
        }
        refreshClearanceState();
        return { success: true, clearance: res.data?.clearance };
      }
      return { success: false, message: res?.message || 'Failed to delete clearance payment' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting clearance payment' };
    }
  };

  const updateClearancePayment = async (paymentId, clearanceId, paymentData) => {
    try {
      const res = await api.clearances.updatePayment(paymentId, paymentData);
      if (res?.success) {
        if (res.data?.clearance) {
          setClearances(prev => (prev || []).map(c => c.id === res.data.clearance.id ? res.data.clearance : c));
        }
        refreshClearanceState();
        return { success: true, payment: res.data?.payment, clearance: res.data?.clearance };
      }
      return { success: false, message: res?.message || 'Failed to update clearance payment' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating clearance payment' };
    }
  };

  // ==========================================
  // DYNAMIC ACTIONS: OUTWARD DISPATCHES
  // ==========================================
  const addOutward = async (outwardData) => {
    try {
      const res = await api.outward.create(outwardData);
      if (res?.success && res?.data) {
        const newDispatch = res.data;
        setOutward(prev => [newDispatch, ...(prev || [])]);

        // Optimistic stock decrement
        if (newDispatch.items && Array.isArray(newDispatch.items)) {
          setArticles(prev => (prev || []).map(art => {
            const matched = newDispatch.items.find(it => it.articleNo === art.articleNo);
            if (matched) {
              return { ...art, currentStock: Math.max(0, Number(art.currentStock || 0) - Number(matched.quantity || 0)) };
            }
            return art;
          }));
        }

        // Accurately compute bill amount & net balance addition
        const billAmt = Number(
          newDispatch.totalSaleAmount ??
          newDispatch.totalAmount ??
          ((Number(newDispatch.quantity) || 0) * (Number(newDispatch.unitSalePrice) || 0)) ??
          0
        );
        const paidAmt = Number(newDispatch.paidAmount) || 0;
        const netAddition = billAmt - paidAmt;
        const custId = newDispatch.customerId || outwardData.customerId;
        const addPieces = Number(newDispatch.quantity || outwardData.quantity || 0);

        // Optimistic customer balance addition
        if (custId) {
          setCustomers(prev => (prev || []).map(c => {
            if (c.id === custId) {
              const prevBal = Number(c.remainingBalance || 0);
              const prevBill = Number(c.totalBill || 0);
              const prevPaid = Number(c.totalPaid || 0);
              const prevPieces = Number(c.totalPiecesReceived || 0);
              return {
                ...c,
                totalPiecesReceived: prevPieces + addPieces,
                totalBill: prevBill + billAmt,
                totalPaid: prevPaid + paidAmt,
                remainingBalance: prevBal + netAddition
              };
            }
            return c;
          }));

          setSelectedCustomerKhata(prev => {
            if (!prev || prev.id !== custId) return prev;
            const prevBal = Number(prev.remainingBalance || 0);
            const prevBill = Number(prev.totalBill || 0);
            const prevPaid = Number(prev.totalPaid || 0);
            const prevPieces = Number(prev.totalPiecesReceived || 0);
            return {
              ...prev,
              totalPiecesReceived: prevPieces + addPieces,
              totalBill: prevBill + billAmt,
              totalPaid: prevPaid + paidAmt,
              remainingBalance: prevBal + netAddition
            };
          });
        }

        // Targeted background sync
        Promise.allSettled([
          api.outward.list(),
          api.articles.list(),
          api.customers.list(),
          api.customers.listPayments()
        ]).then(([oRes, aRes, cRes, payRes]) => {
          if (oRes.status === 'fulfilled' && oRes.value?.data) setOutward(oRes.value.data);
          if (aRes.status === 'fulfilled' && aRes.value?.data) setArticles(aRes.value.data);
          if (payRes.status === 'fulfilled' && payRes.value?.data) setCustomerPayments(payRes.value.data);
          if (cRes.status === 'fulfilled' && cRes.value?.data) {
            const sorted = [...cRes.value.data].sort((a, b) => 
              (a.shopName || '').localeCompare(b.shopName || '', undefined, { sensitivity: 'base' })
            );
            setCustomers(sorted);
            setSelectedCustomerKhata(prev => {
              if (!prev) return null;
              return sorted.find(c => c.id === prev.id) || prev;
            });
          }
        }).catch(() => {});

        return { success: true, outward: newDispatch };
      }
      return { success: false, message: res?.message || 'Failed to record outward dispatch' };
    } catch (err) {
      return { success: false, message: err.message || 'Error recording outward dispatch in MySQL' };
    }
  };

  const updateOutward = async (id, data) => {
    try {
      const res = await api.outward.update(id, data);
      if (res?.success) {
        if (res.data) {
          setOutward(prev => (prev || []).map(o => o.id === id ? { ...o, ...res.data } : o));
        }
        Promise.allSettled([
          api.outward.list(),
          api.articles.list(),
          api.customers.list()
        ]).then(([oRes, aRes, cRes]) => {
          if (oRes.status === 'fulfilled' && oRes.value?.data) setOutward(oRes.value.data);
          if (aRes.status === 'fulfilled' && aRes.value?.data) setArticles(aRes.value.data);
          if (cRes.status === 'fulfilled' && cRes.value?.data) {
            const sorted = [...cRes.value.data].sort((a, b) => 
              (a.shopName || '').localeCompare(b.shopName || '', undefined, { sensitivity: 'base' })
            );
            setCustomers(sorted);
            setSelectedCustomerKhata(prev => {
              if (!prev) return null;
              return sorted.find(c => c.id === prev.id) || prev;
            });
          }
        }).catch(() => {});
        return { success: true, outward: res.data };
      }
      return { success: false, message: res?.message || 'Failed to update outward dispatch' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating outward in database' };
    }
  };

  const deleteOutward = async (id) => {
    try {
      const res = await api.outward.delete(id);
      if (res?.success) {
        setOutward(prev => (prev || []).filter(o => o.id !== id));
        Promise.allSettled([
          api.outward.list(),
          api.articles.list(),
          api.customers.list()
        ]).then(([oRes, aRes, cRes]) => {
          if (oRes.status === 'fulfilled' && oRes.value?.data) setOutward(oRes.value.data);
          if (aRes.status === 'fulfilled' && aRes.value?.data) setArticles(aRes.value.data);
          if (cRes.status === 'fulfilled' && cRes.value?.data) {
            const sorted = [...cRes.value.data].sort((a, b) => 
              (a.shopName || '').localeCompare(b.shopName || '', undefined, { sensitivity: 'base' })
            );
            setCustomers(sorted);
            setSelectedCustomerKhata(prev => {
              if (!prev) return null;
              return sorted.find(c => c.id === prev.id) || prev;
            });
          }
        }).catch(() => {});
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete outward dispatch' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting outward dispatch from database' };
    }
  };

  // ==========================================
  // DYNAMIC ACTIONS: SUPPLIERS & VENDOR PAYMENTS
  // ==========================================
  const addSupplier = async (supplierData) => {
    try {
      const res = await api.suppliers.create(supplierData);
      if (res?.success && res?.data) {
        setSuppliers(prev => [...(prev || []), res.data]);
        api.suppliers.list().then(r => r?.data && setSuppliers(r.data)).catch(() => {});
        return { success: true, supplier: res.data };
      }
      return { success: false, message: res?.message || 'Failed to register supplier' };
    } catch (err) {
      return { success: false, message: err.message || 'Error saving supplier to MySQL' };
    }
  };

  const updateSupplier = async (id, updateData) => {
    try {
      const res = await api.suppliers.update(id, updateData);
      if (res?.success) {
        setSuppliers(prev => (prev || []).map(s => s.id === id ? { ...s, ...(res.data || updateData) } : s));
        api.suppliers.list().then(r => r?.data && setSuppliers(r.data)).catch(() => {});
        return { success: true, supplier: res.data };
      }
      return { success: false, message: res?.message || 'Failed to update supplier' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating supplier in MySQL' };
    }
  };

  const deleteSupplier = async (id) => {
    try {
      const res = await api.suppliers.delete(id);
      if (res?.success) {
        setSuppliers(prev => (prev || []).filter(s => s.id !== id));
        setSelectedSupplierDetail(prev => (prev?.id === id ? null : prev));
        api.suppliers.list().then(r => r?.data && setSuppliers(r.data)).catch(() => {});
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete supplier' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting supplier from MySQL' };
    }
  };

  const recordPayment = async (paymentData) => {
    try {
      const res = await api.suppliers.recordPayment(paymentData);
      if (res?.success && res?.data) {
        const payAmt = Number(paymentData.amount) || 0;
        const newPayment = res.data;

        // 1. Instant local state updates (0ms delay for UI)
        setSuppliers(prev => (prev || []).map(s => {
          if (s.id === paymentData.supplierId) {
            const currentBal = Number(s.remainingBalance || 0);
            const currentPaid = Number(s.totalPayments || 0);
            return {
              ...s,
              totalPayments: currentPaid + payAmt,
              remainingBalance: Math.max(0, currentBal - payAmt)
            };
          }
          return s;
        }));

        setPayments(prev => {
          const list = prev || [];
          if (list.some(p => p.id === newPayment.id)) return list;
          return [newPayment, ...list];
        });

        setSelectedSupplierDetail(prev => {
          if (!prev || prev.id !== paymentData.supplierId) return prev;
          const currentBal = Number(prev.remainingBalance || 0);
          const currentPaid = Number(prev.totalPayments || 0);
          return {
            ...prev,
            totalPayments: currentPaid + payAmt,
            remainingBalance: Math.max(0, currentBal - payAmt)
          };
        });

        // 2. Non-blocking targeted background refresh for suppliers and payments only
        Promise.allSettled([
          api.suppliers.list(),
          api.suppliers.listPayments()
        ]).then(([supRes, payRes]) => {
          if (supRes.status === 'fulfilled' && supRes.value?.data) {
            const sortedSuppliers = [...supRes.value.data].sort((a, b) => 
              (a.company || a.name || '').localeCompare(b.company || b.name || '', undefined, { sensitivity: 'base' })
            );
            setSuppliers(sortedSuppliers);
          }
          if (payRes.status === 'fulfilled' && payRes.value?.data) {
            setPayments(payRes.value.data);
          }
        }).catch(() => {});

        addAuditLog(
          'Supplier Payment Recorded',
          'Supplier Payment',
          `Paid Rs. ${payAmt.toLocaleString()} to vendor`,
          `Recorded in MySQL ledger`
        );
        return { success: true, payment: newPayment };
      }
      return { success: false, message: res?.message || 'Failed to record payment' };
    } catch (err) {
      return { success: false, message: err.message || 'Error recording payment in MySQL' };
    }
  };

  const updateSupplierPayment = async (id, data) => {
    try {
      const res = await api.suppliers.updatePayment(id, data);
      if (res?.success) {
        Promise.allSettled([
          api.suppliers.list(),
          api.suppliers.listPayments()
        ]).then(([supRes, payRes]) => {
          if (supRes.status === 'fulfilled' && supRes.value?.data) setSuppliers(supRes.value.data);
          if (payRes.status === 'fulfilled' && payRes.value?.data) setPayments(payRes.value.data);
        }).catch(() => {});
        return { success: true, payment: res.data };
      }
      return { success: false, message: res?.message || 'Failed to update payment entry' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating payment in database' };
    }
  };

  const deleteSupplierPayment = async (id) => {
    try {
      const res = await api.suppliers.deletePayment(id);
      if (res?.success) {
        setPayments(prev => (prev || []).filter(p => p.id !== id));
        Promise.allSettled([
          api.suppliers.list(),
          api.suppliers.listPayments()
        ]).then(([supRes, payRes]) => {
          if (supRes.status === 'fulfilled' && supRes.value?.data) setSuppliers(supRes.value.data);
          if (payRes.status === 'fulfilled' && payRes.value?.data) setPayments(payRes.value.data);
        }).catch(() => {});
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete payment entry' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting payment from database' };
    }
  };

  // ==========================================
  // DYNAMIC ACTIONS: CUSTOMERS & SHOPKEEPER KHATA
  // ==========================================
  const addCustomer = async (custData) => {
    try {
      const res = await api.customers.create(custData);
      if (res?.success && res?.data) {
        const { initialOutward, ...newCust } = res.data;
        if (initialOutward) {
          setOutward(prev => [initialOutward, ...(prev || [])]);
          api.outward.list().then(r => r?.data && setOutward(r.data)).catch(() => {});
        }
        setCustomers(prev => [...(prev || []).filter(c => c.id !== newCust.id), newCust].sort((a, b) => 
          (a.shopName || '').localeCompare(b.shopName || '', undefined, { sensitivity: 'base' })
        ));
        setCustomerFilterKey(prev => prev + 1);
        api.customers.list().then(r => r?.data && setCustomers(r.data)).catch(() => {});
        addAuditLog(
          'Shopkeeper Registered', 
          'Wholesale Customers', 
          `Added shop ${newCust.shopName} in ${newCust.city}${initialOutward ? ` with Bill #${initialOutward.challanNo} (${initialOutward.articleName})` : ''}`, 
          `Saved to MySQL Khata`
        );
        return { success: true, customer: newCust, initialOutward };
      }
      return { success: false, message: res?.message || 'Failed to register customer' };
    } catch (err) {
      return { success: false, message: err.message || 'Error saving customer to MySQL' };
    }
  };

  const updateCustomer = async (id, data) => {
    try {
      const res = await api.customers.update(id, data);
      if (res?.success) {
        setCustomers(prev => (prev || []).map(c => c.id === id ? { ...c, ...(res.data || data) } : c));
        setSelectedCustomerKhata(prev => (prev && prev.id === id ? { ...prev, ...(res.data || data) } : prev));
        api.customers.list().then(r => {
          if (r?.data) {
            setCustomers(r.data);
            setSelectedCustomerKhata(prev => {
              if (!prev || prev.id !== id) return prev;
              const fresh = r.data.find(c => c.id === id);
              return fresh || prev;
            });
          }
        }).catch(() => {});
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to update customer' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating customer in MySQL' };
    }
  };

  const deleteCustomer = async (id) => {
    try {
      const res = await api.customers.delete(id);
      if (res?.success) {
        setCustomers(prev => (prev || []).filter(c => c.id !== id));
        api.customers.list().then(r => r?.data && setCustomers(r.data)).catch(() => {});
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete customer' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting customer from MySQL' };
    }
  };

  const recordCustomerPayment = async (paymentData) => {
    try {
      const res = await api.customers.recordPayment(paymentData);
      if (res?.success && res?.data) {
        const payAmt = Number(paymentData.amount) || 0;
        const newPayment = res.data;

        // 1. Instant local state updates (0ms delay for UI)
        setCustomers(prev => (prev || []).map(c => {
          if (c.id === paymentData.customerId) {
            const currentBal = Number(c.remainingBalance || 0);
            const currentPaid = Number(c.totalPaid || 0);
            return {
              ...c,
              totalPaid: currentPaid + payAmt,
              remainingBalance: currentBal - payAmt
            };
          }
          return c;
        }));

        setCustomerPayments(prev => {
          const list = prev || [];
          if (list.some(p => p.id === newPayment.id)) return list;
          return [newPayment, ...list];
        });

        setSelectedCustomerKhata(prev => {
          if (!prev || prev.id !== paymentData.customerId) return prev;
          const currentBal = Number(prev.remainingBalance || 0);
          const currentPaid = Number(prev.totalPaid || 0);
          return {
            ...prev,
            totalPaid: currentPaid + payAmt,
            remainingBalance: currentBal - payAmt
          };
        });

        // 2. Non-blocking targeted background refresh for customers and payments only
        Promise.allSettled([
          api.customers.list(),
          api.customers.listPayments()
        ]).then(([custRes, payRes]) => {
          if (custRes.status === 'fulfilled' && custRes.value?.data) {
            const sortedCustomers = [...custRes.value.data].sort((a, b) => 
              (a.shopName || '').localeCompare(b.shopName || '', undefined, { sensitivity: 'base' })
            );
            setCustomers(sortedCustomers);
            setSelectedCustomerKhata(prev => {
              if (!prev || prev.id !== paymentData.customerId) return prev;
              const fresh = sortedCustomers.find(c => c.id === paymentData.customerId);
              return fresh || prev;
            });
          }
          if (payRes.status === 'fulfilled' && payRes.value?.data) {
            setCustomerPayments(payRes.value.data);
          }
        }).catch(() => {});

        addAuditLog(
          'Customer Payment Received',
          'Customer Khata',
          `Received payment of Rs. ${payAmt.toLocaleString()}`,
          `Recorded in MySQL ledger`
        );
        return { success: true, payment: newPayment };
      }
      return { success: false, message: res?.message || 'Failed to record customer receipt' };
    } catch (err) {
      return { success: false, message: err.message || 'Error recording customer receipt in MySQL' };
    }
  };

  const updateCustomerPayment = async (id, data) => {
    try {
      const res = await api.customers.updatePayment(id, data);
      if (res?.success) {
        if (res.data) {
          setCustomerPayments(prev => (prev || []).map(p => p.id === id ? { ...p, ...res.data } : p));
        }
        Promise.allSettled([
          api.customers.list(),
          api.customers.listPayments()
        ]).then(([custRes, payRes]) => {
          if (custRes.status === 'fulfilled' && custRes.value?.data) {
            setCustomers(custRes.value.data);
            setSelectedCustomerKhata(prev => {
              if (!prev) return prev;
              const fresh = custRes.value.data.find(c => c.id === prev.id);
              return fresh || prev;
            });
          }
          if (payRes.status === 'fulfilled' && payRes.value?.data) setCustomerPayments(payRes.value.data);
        }).catch(() => {});
        return { success: true, payment: res.data };
      }
      return { success: false, message: res?.message || 'Failed to update customer payment' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating customer payment in database' };
    }
  };

  const deleteCustomerPayment = async (id) => {
    try {
      const res = await api.customers.deletePayment(id);
      if (res?.success) {
        setCustomerPayments(prev => (prev || []).filter(p => p.id !== id));
        Promise.allSettled([
          api.customers.list(),
          api.customers.listPayments()
        ]).then(([custRes, payRes]) => {
          if (custRes.status === 'fulfilled' && custRes.value?.data) {
            setCustomers(custRes.value.data);
            setSelectedCustomerKhata(prev => {
              if (!prev) return prev;
              const fresh = custRes.value.data.find(c => c.id === prev.id);
              return fresh || prev;
            });
          }
          if (payRes.status === 'fulfilled' && payRes.value?.data) setCustomerPayments(payRes.value.data);
        }).catch(() => {});
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete customer payment' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting customer payment from database' };
    }
  };

  const recordCustomerReturn = async (returnData) => {
    try {
      const res = await api.customerReturns.create(returnData);
      if (res?.success) {
        const returnRecord = res.data?.returnRecord;
        if (returnRecord) {
          setCustomerReturns(prev => [returnRecord, ...(prev || [])]);
        }
        Promise.allSettled([
          api.customerReturns.list(),
          api.customers.list(),
          api.articles.list()
        ]).then(([retRes, custRes, artRes]) => {
          if (retRes.status === 'fulfilled' && retRes.value?.data) setCustomerReturns(retRes.value.data);
          if (custRes.status === 'fulfilled' && custRes.value?.data) {
            setCustomers(custRes.value.data);
            setSelectedCustomerKhata(prev => {
              if (!prev) return prev;
              const fresh = custRes.value.data.find(c => c.id === prev.id);
              return fresh || prev;
            });
          }
          if (artRes.status === 'fulfilled' && artRes.value?.data) setArticles(artRes.value.data);
        }).catch(() => {});
        return { success: true, returnRecord };
      }
      return { success: false, message: res?.message || 'Failed to record sales return' };
    } catch (err) {
      return { success: false, message: err.message || 'Error recording sales return in database' };
    }
  };

  const deleteCustomerReturn = async (id) => {
    try {
      const res = await api.customerReturns.delete(id);
      if (res?.success) {
        setCustomerReturns(prev => (prev || []).filter(r => r.id !== id));
        Promise.allSettled([
          api.customerReturns.list(),
          api.customers.list(),
          api.articles.list()
        ]).then(([retRes, custRes, artRes]) => {
          if (retRes.status === 'fulfilled' && retRes.value?.data) setCustomerReturns(retRes.value.data);
          if (custRes.status === 'fulfilled' && custRes.value?.data) {
            setCustomers(custRes.value.data);
            setSelectedCustomerKhata(prev => {
              if (!prev) return prev;
              const fresh = custRes.value.data.find(c => c.id === prev.id);
              return fresh || prev;
            });
          }
          if (artRes.status === 'fulfilled' && artRes.value?.data) setArticles(artRes.value.data);
        }).catch(() => {});
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete return entry' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting return entry' };
    }
  };

  // ==========================================
  // DYNAMIC ACTIONS: CITIES & STUFFS
  // ==========================================
  const addCity = async ({ name }) => {
    const trimmed = name.trim();
    if (!trimmed) return { success: false, message: 'City name is required' };
    try {
      const res = await api.cities.create({ name: trimmed });
      if (res?.success && res?.data) {
        setCities(prev => [...prev, res.data]);
        return { success: true, city: res.data };
      }
      return { success: false, message: res?.message || 'Failed to add branch' };
    } catch (err) {
      return { success: false, message: err.message || 'Error adding city branch to MySQL' };
    }
  };

  const updateCity = async (id, { name }) => {
    const trimmed = name.trim();
    if (!trimmed) return { success: false, message: 'City name is required' };
    try {
      const res = await api.cities.update(id, { name: trimmed });
      if (res?.success && res?.data) {
        setCities(prev => prev.map(c => c.id === id ? res.data : c));
        return { success: true, city: res.data };
      }
      return { success: false, message: res?.message || 'Failed to rename branch' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating city branch in MySQL' };
    }
  };

  const deleteCity = async (id) => {
    try {
      const res = await api.cities.delete(id);
      if (res?.success) {
        setCities(prev => prev.filter(c => c.id !== id));
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete branch' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting city branch from MySQL' };
    }
  };

  const addArea = async ({ name, cityName }) => {
    const trimmedName = (name || '').trim();
    const trimmedCity = (cityName || '').trim();
    if (!trimmedName || !trimmedCity) {
      return { success: false, message: 'Area name and City name are required' };
    }
    try {
      const res = await api.areas.create({ name: trimmedName, cityName: trimmedCity });
      if (res?.success && res?.data) {
        setAreas(prev => [...prev.filter(a => a.id !== res.data.id), res.data]);
        return { success: true, area: res.data };
      }
      return { success: false, message: res?.message || 'Failed to add area' };
    } catch (err) {
      return { success: false, message: err.message || 'Error adding area to MySQL' };
    }
  };

  const deleteArea = async (id) => {
    try {
      const res = await api.areas.delete(id);
      if (res?.success) {
        setAreas(prev => prev.filter(a => a.id !== id));
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete area' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting area from MySQL' };
    }
  };

  const addStuff = async (stuffName) => {
    const trimmed = stuffName.trim();
    if (!trimmed) return { success: false, message: 'Stuff / fabric name is required' };
    try {
      const res = await api.stuffs.create(trimmed);
      if (res?.success && res?.data) {
        setStuffs(prev => [...prev, res.data]);
        return { success: true, stuff: res.data };
      }
      return { success: false, message: res?.message || 'Failed to add fabric' };
    } catch (err) {
      return { success: false, message: err.message || 'Error adding fabric to MySQL' };
    }
  };

  const addCategory = async (categoryName) => {
    const trimmed = categoryName.trim();
    if (!trimmed) return { success: false, message: 'Category name is required' };
    try {
      const res = await api.stuffs.createCategory(trimmed);
      if (res?.success && res?.data) {
        setCategories(prev => {
          if (prev.includes(res.data)) return prev;
          return [...prev, res.data].sort();
        });
        return { success: true, category: res.data };
      }
      return { success: false, message: res?.message || 'Failed to add category' };
    } catch (err) {
      return { success: false, message: err.message || 'Error adding category to database' };
    }
  };

  const updateCategory = async (oldName, newName) => {
    const trimmedOld = oldName.trim();
    const trimmedNew = newName.trim();
    if (!trimmedNew) return { success: false, message: 'New category name is required' };
    try {
      const res = await api.stuffs.updateCategory(trimmedOld, trimmedNew);
      if (res?.success) {
        setCategories(prev => prev.map(c => c === trimmedOld ? trimmedNew : c).sort());
        api.stuffs.listCategories().then(r => r?.data && setCategories(r.data)).catch(() => {});
        return { success: true, category: trimmedNew };
      }
      return { success: false, message: res?.message || 'Failed to update category' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating category in database' };
    }
  };

  const deleteCategory = async (categoryName) => {
    const trimmed = categoryName.trim();
    try {
      const res = await api.stuffs.deleteCategory(trimmed);
      if (res?.success) {
        setCategories(prev => prev.filter(c => c !== trimmed));
        api.stuffs.listCategories().then(r => r?.data && setCategories(r.data)).catch(() => {});
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete category' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting category from database' };
    }
  };

  const addWarehouseLocation = async (locationName) => {
    const trimmed = locationName.trim();
    if (!trimmed) return { success: false, message: 'Warehouse location / rack name is required' };
    try {
      const res = await api.locations.create(trimmed);
      if (res?.success && res?.data) {
        setWarehouseLocations(prev => {
          if (prev.includes(res.data)) return prev;
          return [...prev, res.data].sort();
        });
        return { success: true, location: res.data };
      }
      return { success: false, message: res?.message || 'Failed to add location' };
    } catch (err) {
      return { success: false, message: err.message || 'Error adding warehouse location to database' };
    }
  };

  const deleteWarehouseLocation = async (locationName) => {
    const trimmed = locationName.trim();
    try {
      const res = await api.locations.delete(trimmed);
      if (res?.success) {
        setWarehouseLocations(prev => prev.filter(l => l !== trimmed));
        api.locations.list().then(r => r?.data && setWarehouseLocations(r.data)).catch(() => {});
        return { success: true };
      }
      return { success: false, message: res?.message || 'Failed to delete warehouse location' };
    } catch (err) {
      return { success: false, message: err.message || 'Error deleting location from database' };
    }
  };

  // ==========================================
  // DYNAMIC ACTIONS: HARDWARE DEVICES
  // ==========================================
  const toggleDeviceStatus = async (deviceId) => {
    try {
      const res = await api.devices.toggle(deviceId);
      if (res?.success && res?.data) {
        setDevices(prev => prev.map(d => d.id === deviceId ? res.data : d));
        return { success: true, device: res.data };
      }
      return { success: false, message: res?.message || 'Failed to toggle device access' };
    } catch (err) {
      return { success: false, message: err.message || 'Error updating device status in MySQL' };
    }
  };

  const addDevice = async (deviceData) => {
    try {
      const res = await api.devices.create(deviceData);
      if (res?.success && res?.data) {
        setDevices(prev => [...prev, res.data]);
        return { success: true, device: res.data };
      }
      return { success: false, message: res?.message || 'Failed to authorize device' };
    } catch (err) {
      return { success: false, message: err.message || 'Error authorizing device in MySQL' };
    }
  };

  // Switch User Role (for previewing role permissions)
  const switchRole = async (newRole) => {
    try {
      const res = await api.auth.switchRole(newRole);
      if (res?.data?.token) {
        setAuthToken(res.data.token);
        setToken(res.data.token);
      }
      if (res?.data?.user) {
        setCurrentUser(res.data.user);
        localStorage.setItem('kc_user', JSON.stringify(res.data.user));
      }
    } catch (err) {
      console.warn('Switch role error:', err);
      setCurrentUser(prev => ({
        ...prev,
        role: newRole,
        isOriginalAdmin: true
      }));
    }
  };

  /**
   * Update Profile (Name & Avatar)
   */
  const updateProfile = async ({ name, avatar }) => {
    try {
      const res = await api.auth.updateProfile({ name, avatar });
      const updatedUser = res?.data || res;
      if (updatedUser) {
        setCurrentUser(prev => ({
          ...prev,
          ...updatedUser
        }));
        localStorage.setItem('kc_user', JSON.stringify({
          ...(currentUser || {}),
          ...updatedUser
        }));
        return updatedUser;
      }
    } catch (err) {
      console.warn('[AppContext] Profile update fallback:', err.message);
      const fallback = {
        ...currentUser,
        ...(name && { name }),
        ...(avatar !== undefined && { avatar })
      };
      setCurrentUser(fallback);
      localStorage.setItem('kc_user', JSON.stringify(fallback));
      return fallback;
    }
  };

  // Role-Based Access Control Flags
  const userRole = (currentUser?.role || 'Admin').toLowerCase();
  const isAdmin = userRole === 'admin';
  const isStaff = userRole === 'staff';
  const isViewer = userRole === 'viewer';
  const canEdit = !isViewer;
  const canDelete = isAdmin;

  // Single Source of Truth: always derive reconciled customer khata totals from live ledger
  const customers = useMemo(() => {
    if (!ledgerDataReady) return rawCustomers;
    const validCustomerIds = new Set((rawCustomers || []).map(c => c.id).filter(Boolean));
    return (rawCustomers || []).map(cust => {
      const summary = computeCustomerKhataSummary(
        cust,
        outward,
        customerPayments,
        customerReturns,
        validCustomerIds
      );
      return {
        ...cust,
        openingBalance: summary.openingBalance,
        totalBill: summary.totalBill,
        totalPaid: summary.totalPaid,
        totalReturned: summary.totalReturned,
        remainingBalance: summary.remainingBalance,
        totalPiecesReceived: summary.totalPiecesReceived
      };
    });
  }, [rawCustomers, outward, customerPayments, customerReturns, ledgerDataReady]);

  return (
    <AppContext.Provider
      value={{
        // Theme
        theme,
        toggleTheme,

        // Role-Based Access Control (RBAC)
        isAdmin,
        isStaff,
        isViewer,
        canEdit,
        canDelete,
        userRole,

        // Sidebar
        sidebarCollapsed,
        toggleSidebar,
        isMobileSidebarOpen,
        setIsMobileSidebarOpen,
        toggleMobileSidebar,

        // Authentication & Live Backend Status
        isAuthenticated,
        currentUser,
        isAuthLoading,
        login,
        logout,
        deleteAccount,
        updateProfile,
        isBackendConnected,
        isDataLoading,
        refreshData,

        // Pure Dynamic Database States
        articles,
        stuffs,
        cities,
        areas,
        setAreas,
        customers,
        customerPayments,
        customerReturns,
        suppliers,
        purchases,
        outward,
        payments,
        supplierPayments: payments,
        setSupplierPayments: setPayments,
        devices,
        auditLogs,
        auditTotal,
        isAuditLoading,
        fetchAuditLogs,
        categories,
        warehouseLocations,
        setWarehouseLocations,
        clearances,
        clearingAgents,

        // Dynamic MySQL Persistence Actions
        addArticle,
        updateArticle,
        deleteArticle,
        addCategory,
        updateCategory,
        deleteCategory,
        addWarehouseLocation,
        deleteWarehouseLocation,
        addStuff,
        addCity,
        updateCity,
        deleteCity,
        addArea,
        deleteArea,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        recordCustomerPayment,
        updateCustomerPayment,
        deleteCustomerPayment,
        recordCustomerReturn,
        deleteCustomerReturn,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        addPurchase,
        updatePurchase,
        deletePurchase,
        addClearance,
        updateClearance,
        deleteClearance,
        recordClearancePayment,
        deleteClearancePayment,
        updateClearancePayment,
        addClearingAgent,
        updateClearingAgent,
        deleteClearingAgent,
        recordAgentClearancePayment,
        addOutward,
        updateOutward,
        deleteOutward,
        recordPayment,
        updateSupplierPayment,
        deleteSupplierPayment,
        toggleDeviceStatus,
        addDevice,
        switchRole,

        // Modal Controls & Selected entities
        selectedArticleDetail,
        setSelectedArticleDetail,
        selectedArticleForOutward,
        setSelectedArticleForOutward,
        selectedSupplierDetail,
        setSelectedSupplierDetail,
        selectedSupplierForPayment,
        setSelectedSupplierForPayment,
        selectedSupplierForBill,
        setSelectedSupplierForBill,
        selectedInvoiceDetail,
        setSelectedInvoiceDetail,
        selectedCustomerKhata,
        setSelectedCustomerKhata,
        selectedCustomerForPayment,
        setSelectedCustomerForPayment,
        selectedCustomerForBill,
        setSelectedCustomerForBill,
        selectedDispatchForBill,
        setSelectedDispatchForBill,
        selectedClearanceDetail,
        setSelectedClearanceDetail,
        editingCity,
        setEditingCity,

        isQuickSearchOpen,
        setIsQuickSearchOpen,
        quickSearchTerm,
        setQuickSearchTerm,

        isNewPurchaseOpen,
        setIsNewPurchaseOpen,
        isNewClearanceOpen,
        setIsNewClearanceOpen,
        isNewOutwardOpen,
        setIsNewOutwardOpen,
        isAddArticleOpen,
        setIsAddArticleOpen,
        editingArticle,
        setEditingArticle,
        isEditArticleOpen,
        setIsEditArticleOpen,
        isAddSupplierOpen,
        setIsAddSupplierOpen,
        editingSupplier,
        setEditingSupplier,
        isEditSupplierOpen,
        setIsEditSupplierOpen,
        isRecordPaymentOpen,
        setIsRecordPaymentOpen,
        isSecurityModalOpen,
        setIsSecurityModalOpen,
        isAuditModalOpen,
        setIsAuditModalOpen,
        isAddCityOpen,
        setIsAddCityOpen,
        isAddCustomerOpen,
        setIsAddCustomerOpen,
        editingCustomer,
        setEditingCustomer,
        isEditCustomerOpen,
        setIsEditCustomerOpen,
        isRecordCustomerPaymentOpen,
        setIsRecordCustomerPaymentOpen,
        isRecordMaalWapsiOpen,
        setIsRecordMaalWapsiOpen,
        selectedCustomerForWapsi,
        setSelectedCustomerForWapsi,
        isAddStuffOpen,
        setIsAddStuffOpen,
        isAddCategoryOpen,
        setIsAddCategoryOpen,
        isAddLocationOpen,
        setIsAddLocationOpen,
        customerFilterKey,
        securitySubTab,
        setSecuritySubTab,
        announcementsSubTab,
        setAnnouncementsSubTab,
        clearanceSubTab,
        setClearanceSubTab,
        activeTab,
        setActiveTab
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
