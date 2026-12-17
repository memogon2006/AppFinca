import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { 
  db, 
  initializeDatabase, 
  deleteDemoData, 
  isDemoAnimal, 
  logActivity,
  saveMilkRecord,
  saveBatchMilkRecords,
  deleteMilkRecord,
  saveMilkDelivery,
  deleteMilkDelivery,
  saveDailyMilkLog,
  deleteDailyMilkLog,
  saveMilkSettlement,
  deleteMilkSettlement,
  saveRainfallRecord,
  deleteRainfallRecord
} from './services/db';
import { useAuth } from './context/AuthContext';
import { cloudPushData, syncCloudAndLocal, markPendingSync, markPendingDelete, isInitialPullCompleted, hasPendingSync, purgeForeignLocalData } from './services/cloudSync';
import { AuthView } from './components/Auth/AuthView';
import { Navbar } from './components/Navbar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { DashboardView } from './components/Dashboard/DashboardView';
import { CattleListView } from './components/Cattle/CattleListView';
import { UpdateNotificationBanner } from './components/Common/UpdateNotificationBanner';

// Carga diferida (Code-Splitting) de vistas secundarias y modales pesados para arranque instantáneo
const SuperAdminView = lazy(() => import('./components/Admin/SuperAdminView').then(m => ({ default: m.SuperAdminView })));
const WeightsView = lazy(() => import('./components/Weights/WeightsView').then(m => ({ default: m.WeightsView })));
const QuickWeighinView = lazy(() => import('./components/Weights/QuickWeighinView').then(m => ({ default: m.QuickWeighinView })));
const FemalesView = lazy(() => import('./components/Females/FemalesView').then(m => ({ default: m.FemalesView })));
const QuickPalpationView = lazy(() => import('./components/Females/QuickPalpationView').then(m => ({ default: m.QuickPalpationView })));
const CalvingRecordModal = lazy(() => import('./components/Females/CalvingRecordModal').then(m => ({ default: m.CalvingRecordModal })));
const DairyView = lazy(() => import('./components/Dairy/DairyView').then(m => ({ default: m.DairyView })));
const BatchAnalyticsView = lazy(() => import('./components/Batches/BatchAnalyticsView').then(m => ({ default: m.BatchAnalyticsView })));
const PaddocksView = lazy(() => import('./components/Paddocks/PaddocksView').then(m => ({ default: m.PaddocksView })));
const RainfallView = lazy(() => import('./components/Rainfall/RainfallView').then(m => ({ default: m.RainfallView })));
const RainfallModal = lazy(() => import('./components/Rainfall/RainfallModal').then(m => ({ default: m.RainfallModal })));
const FinancesView = lazy(() => import('./components/Finances/FinancesView').then(m => ({ default: m.FinancesView })));
const AccountingView = lazy(() => import('./components/Accounting/AccountingView').then(m => ({ default: m.AccountingView })));
const ExpenseModal = lazy(() => import('./components/Accounting/ExpenseModal').then(m => ({ default: m.ExpenseModal })));
const IncomeModal = lazy(() => import('./components/Accounting/IncomeModal').then(m => ({ default: m.IncomeModal })));
const CattleFormModal = lazy(() => import('./components/Cattle/CattleFormModal').then(m => ({ default: m.CattleFormModal })));
const CattleDetailModal = lazy(() => import('./components/Cattle/CattleDetailModal').then(m => ({ default: m.CattleDetailModal })));
const BrandingRecordModal = lazy(() => import('./components/Cattle/BrandingRecordModal').then(m => ({ default: m.BrandingRecordModal })));
const SellModal = lazy(() => import('./components/Cattle/SellModal').then(m => ({ default: m.SellModal })));
const DeathModal = lazy(() => import('./components/Cattle/DeathModal').then(m => ({ default: m.DeathModal })));
const WeightLogModal = lazy(() => import('./components/Weights/WeightLogModal').then(m => ({ default: m.WeightLogModal })));
const ExportImportModal = lazy(() => import('./components/Common/ExportImportModal').then(m => ({ default: m.ExportImportModal })));
const ProfileModal = lazy(() => import('./components/Auth/ProfileModal').then(m => ({ default: m.ProfileModal })));
const WorkersManagementModal = lazy(() => import('./components/Auth/WorkersManagementModal').then(m => ({ default: m.WorkersManagementModal })));
const GlossaryModal = lazy(() => import('./components/Common/GlossaryModal').then(m => ({ default: m.GlossaryModal })));
const PartnershipSettlementModal = lazy(() => import('./components/Finances/PartnershipSettlementModal').then(m => ({ default: m.PartnershipSettlementModal })));
const BatchEntryModal = lazy(() => import('./components/Cattle/BatchEntryModal').then(m => ({ default: m.BatchEntryModal })));
const WhatsAppReportModal = lazy(() => import('./components/Common/WhatsAppReportModal').then(m => ({ default: m.WhatsAppReportModal })));
const FarmCalendarModal = lazy(() => import('./components/Calendar/FarmCalendarModal').then(m => ({ default: m.FarmCalendarModal })));
const VaccinationRecordModal = lazy(() => import('./components/Vaccinations/VaccinationRecordModal').then(m => ({ default: m.VaccinationRecordModal })));
const VaccinationCensusModal = lazy(() => import('./components/Vaccinations/VaccinationCensusModal').then(m => ({ default: m.VaccinationCensusModal })));
const InventoryChecklistModal = lazy(() => import('./components/Checklist/InventoryChecklistModal').then(m => ({ default: m.InventoryChecklistModal })));
const ForcePasswordChangeModal = lazy(() => import('./components/Auth/ForcePasswordChangeModal').then(m => ({ default: m.ForcePasswordChangeModal })));
import { calculateWeightMetrics, formatCurrency, formatNumber, formatDate, getLocalDateString, getDaysDifference } from './services/calculations';
import { triggerFeedback } from './services/soundService';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { saveActiveUIState, loadActiveUIState, clearActiveUIModal } from './services/draftService';
import { useActiveModules, MODULE_KEYS, autoActivateModulesForAnimal, setActiveModules, getActiveModules } from './services/moduleService';
import { SANITARY_CATEGORIES, calculateSanitaryCosts } from './services/sanitarySessionService';
import { CheckCircle2, Sparkles, Trash2, AlertCircle, X } from 'lucide-react';

export default function App() {
  const { currentUser, isAuthenticated, loading: authLoading, isWorker, effectiveUserId, canAccessModule } = useAuth();
  const [currentView, setCurrentView] = useState('dashboard');
  const [isInitialized, setIsInitialized] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const toastTimeoutRef = useRef(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isWorkersModalOpen, setIsWorkersModalOpen] = useState(false);

  // Monitor de conexión en tiempo real & Auto-Sync al recuperar señal
  const { isOnline } = useOnlineStatus(() => {
    const targetSyncId = effectiveUserId || currentUser?.id;
    if (targetSyncId) {
      setIsSyncing(true);
      syncCloudAndLocal(targetSyncId)
        .then(() => {
          setIsSyncing(false);
          showToast('📡 ¡Señal recuperada! Datos sincronizados con la nube ☁️', 'success');
          triggerFeedback('success');
        })
        .catch(() => {
          setIsSyncing(false);
        });
    }
  });

  // Modales
  const [isChecklistOpen, setIsChecklistOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isVaccinationModalOpen, setIsVaccinationModalOpen] = useState(false);
  const [isCensusModalOpen, setIsCensusModalOpen] = useState(false);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingAnimal, setEditingAnimal] = useState(null);

  const [isBatchEntryModalOpen, setIsBatchEntryModalOpen] = useState(false);

  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedAnimal, setSelectedAnimal] = useState(null);

  const [isSellModalOpen, setIsSellModalOpen] = useState(false);
  const [sellingAnimal, setSellingAnimal] = useState(null);

  const [isDeathModalOpen, setIsDeathModalOpen] = useState(false);
  const [deathAnimal, setDeathAnimal] = useState(null);

  const [isWeightModalOpen, setIsWeightModalOpen] = useState(false);
  const [weighingAnimal, setWeighingAnimal] = useState(null);

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isGlossaryOpen, setIsGlossaryOpen] = useState(false);
  const [isPartnershipModalOpen, setIsPartnershipModalOpen] = useState(false);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [isIncomeModalOpen, setIsIncomeModalOpen] = useState(false);
  const [editingIncome, setEditingIncome] = useState(null);

  const [isCalvingModalOpen, setIsCalvingModalOpen] = useState(false);
  const [calvingMotherAnimal, setCalvingMotherAnimal] = useState(null);

  const [isRainfallModalOpen, setIsRainfallModalOpen] = useState(false);
  const [editingRainfall, setEditingRainfall] = useState(null);

  const [isBrandingModalOpen, setIsBrandingModalOpen] = useState(false);
  const [brandingAnimal, setBrandingAnimal] = useState(null);

  const handleOpenCalving = (motherAnimal = null) => {
    setCalvingMotherAnimal(motherAnimal);
    setIsCalvingModalOpen(true);
  };

  const handleOpenBranding = (animal = null) => {
    setBrandingAnimal(animal);
    setIsBrandingModalOpen(true);
  };

  // Mostrar notificación de confirmación de acción
  const showToast = (text, type = 'success') => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage({ text, type });
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Limpieza automática de parámetros técnicos de la barra de direcciones (?_v=...) para una URL 100% limpia
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search) {
      const params = new URLSearchParams(window.location.search);
      if (params.has('_v')) {
        params.delete('_v');
        const newSearch = params.toString() ? `?${params.toString()}` : '';
        const cleanUrl = window.location.pathname + newSearch + window.location.hash;
        window.history.replaceState({}, document.title, cleanUrl);
      }
    }
  }, []);

  // Inicializar base de datos con salvaguarda de timeout para arranque offline instantáneo
  useEffect(() => {
    let isMounted = true;
    async function init() {
      try {
        const initPromise = initializeDatabase();
        const timeoutPromise = new Promise(resolve => setTimeout(resolve, 800));
        await Promise.race([initPromise, timeoutPromise]);
      } catch (err) {
        console.warn('Nota: inicialización de almacenamiento local:', err);
      } finally {
        if (isMounted) {
          setIsInitialized(true);
        }
      }
    }
    init();
    return () => {
      isMounted = false;
    };
  }, []);

  // Restaurar vista y modal activo al recargar la aplicación si ya hay sesión previa
  const hasRestoredUIStateRef = useRef(false);
  useEffect(() => {
    if (hasRestoredUIStateRef.current) return;
    const savedUI = loadActiveUIState();
    if (savedUI) {
      hasRestoredUIStateRef.current = true;
      if (savedUI.currentView && typeof savedUI.currentView === 'string') {
        setCurrentView(savedUI.currentView);
      }
      if (savedUI.activeModal) {
        if (savedUI.activeModal === 'batchEntry') {
          setIsBatchEntryModalOpen(true);
        } else if (savedUI.activeModal === 'cattleForm') {
          setEditingAnimal(savedUI.modalPayload?.editingAnimal || null);
          setIsFormModalOpen(true);
        } else if (savedUI.activeModal === 'expense') {
          setEditingExpense(savedUI.modalPayload?.editingExpense || null);
          setIsExpenseModalOpen(true);
        } else if (savedUI.activeModal === 'income') {
          setEditingIncome(savedUI.modalPayload?.editingIncome || null);
          setIsIncomeModalOpen(true);
        } else if (savedUI.activeModal === 'calendar') {
          setIsCalendarOpen(true);
        } else if (savedUI.activeModal === 'checklist') {
          setIsChecklistOpen(true);
        }
      }
    }
  }, []);

  // Garantizar que al iniciar sesión o ingresar a la plataforma siempre se posicione en el Tablero Principal
  const prevUserRef = useRef(null);
  useEffect(() => {
    if (currentUser) {
      if (!prevUserRef.current || prevUserRef.current.id !== currentUser.id) {
        setCurrentView('dashboard');
        clearActiveUIModal();
        try {
          const saved = loadActiveUIState() || {};
          saveActiveUIState({ ...saved, currentView: 'dashboard', activeModal: null, modalPayload: null });
        } catch (e) {}

        // Sincronizar módulos específicos de la cuenta que acaba de ingresar
        const farmId = currentUser.role === 'worker' ? (currentUser.ownerId || currentUser.id) : currentUser.id;
        const currentModules = getActiveModules(farmId);
        window.dispatchEvent(new CustomEvent('ganado_modules_changed', { detail: currentModules }));
      }
    }
    prevUserRef.current = currentUser;
  }, [currentUser]);

  // Persistir automáticamente la vista y el modal activo en tiempo real
  useEffect(() => {
    let activeModal = null;
    let modalPayload = null;

    if (isBatchEntryModalOpen) {
      activeModal = 'batchEntry';
    } else if (isFormModalOpen) {
      activeModal = 'cattleForm';
      modalPayload = { editingAnimal };
    } else if (isExpenseModalOpen) {
      activeModal = 'expense';
      modalPayload = { editingExpense };
    } else if (isIncomeModalOpen) {
      activeModal = 'income';
      modalPayload = { editingIncome };
    } else if (isDetailModalOpen && selectedAnimal) {
      activeModal = 'cattleDetail';
      modalPayload = { animalId: selectedAnimal.id };
    } else if (isWeightModalOpen && weighingAnimal) {
      activeModal = 'weight';
      modalPayload = { animalId: weighingAnimal.id };
    } else if (isSellModalOpen && sellingAnimal) {
      activeModal = 'sell';
      modalPayload = { animalId: sellingAnimal.id };
    } else if (isDeathModalOpen && deathAnimal) {
      activeModal = 'death';
      modalPayload = { animalId: deathAnimal.id };
    } else if (isCalendarOpen) {
      activeModal = 'calendar';
    } else if (isChecklistOpen) {
      activeModal = 'checklist';
    }

    saveActiveUIState({
      currentView,
      activeModal,
      modalPayload
    });
  }, [
    currentView,
    isBatchEntryModalOpen,
    isFormModalOpen,
    editingAnimal,
    isExpenseModalOpen,
    editingExpense,
    isIncomeModalOpen,
    editingIncome,
    isDetailModalOpen,
    selectedAnimal,
    isWeightModalOpen,
    weighingAnimal,
    isSellModalOpen,
    sellingAnimal,
    isDeathModalOpen,
    deathAnimal,
    isCalendarOpen,
    isChecklistOpen
  ]);

  const userId = effectiveUserId || currentUser?.id;

  const { isModuleActive } = useActiveModules();

  // Redirigir a vista permitida si un trabajador o usuario intenta acceder a un módulo inactivo o no autorizado
  useEffect(() => {
    // Si es trabajador y no tiene permitido el módulo de la vista actual, redirigir a su primera vista autorizada
    if (isWorker && canAccessModule && !canAccessModule(currentView)) {
      const candidateViews = ['dashboard', 'cattle', 'quickWeigh', 'weights', 'checklist', 'palpation', 'females', 'dairy', 'paddocks', 'batches', 'rainfall'];
      const firstAllowed = candidateViews.find(v => canAccessModule(v)) || 'cattle';
      setCurrentView(firstAllowed);
      return;
    }
    if (currentView === 'batches' && !isModuleActive(MODULE_KEYS.CEBA_BATCHES)) {
      setCurrentView('dashboard');
    }
    if ((currentView === 'weights' || currentView === 'quickWeigh') && !isModuleActive(MODULE_KEYS.WEIGHTS)) {
      setCurrentView('dashboard');
    }
    if ((currentView === 'palpation' || currentView === 'females') && !isModuleActive(MODULE_KEYS.REPRODUCTION) && !isModuleActive(MODULE_KEYS.DAIRY)) {
      setCurrentView('dashboard');
    }
    if (currentView === 'dairy' && !isModuleActive(MODULE_KEYS.MILK) && !isModuleActive(MODULE_KEYS.DAIRY)) {
      setCurrentView('dashboard');
    }
    if (currentView === 'paddocks' && !isModuleActive(MODULE_KEYS.PADDOCKS)) {
      setCurrentView('dashboard');
    }
    if (currentView === 'rainfall' && !isModuleActive(MODULE_KEYS.RAINFALL)) {
      setCurrentView('dashboard');
    }
  }, [isWorker, currentView, isModuleActive, canAccessModule, currentUser?.allowedModules]);

  // Sincronización automática con la nube multi-dispositivo en tiempo real
  useEffect(() => {
    if (!userId) return;

    let isSyncingNow = false;
    async function sync() {
      if (isSyncingNow || !navigator.onLine) return;
      isSyncingNow = true;
      setIsSyncing(true);
      try {
        await syncCloudAndLocal(userId);
      } finally {
        setIsSyncing(false);
        isSyncingNow = false;
      }
    }

    // 1. Aislar el dispositivo a esta finca y sincronizar de inmediato al entrar
    purgeForeignLocalData(userId).catch(() => null).finally(() => sync());

    // 2. Sincronizar al reconectarse, volver a la ventana, enfocar la pantalla o restaurar desde hibernación móvil (pageshow)
    const handleSyncTrigger = () => sync();
    window.addEventListener('online', handleSyncTrigger);
    window.addEventListener('focus', handleSyncTrigger);
    window.addEventListener('pageshow', handleSyncTrigger);
    
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    // 3. Sondeo en vivo cada 20 segundos para descargar cambios de otros dispositivos sin saturar conexiones lentas
    const syncInterval = setInterval(() => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        sync();
      }
    }, 20000);

    return () => {
      window.removeEventListener('online', handleSyncTrigger);
      window.removeEventListener('focus', handleSyncTrigger);
      window.removeEventListener('pageshow', handleSyncTrigger);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(syncInterval);
    };
  }, [userId]);

  // Scroll automático al tope superior cada vez que se cambia de pestaña / vista
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [currentView]);

  // AISLAMIENTO ESTRICTO: solo se muestran registros cuyo dueño es exactamente la finca activa
  // (sin 'default', sin registros huérfanos y sin datos de otras cuentas usadas en este dispositivo)
  const rawAllowedIds = [userId].filter(Boolean);

  const allowedUserIds = new Set([
    ...rawAllowedIds,
    ...rawAllowedIds.map(id => String(id)),
    ...rawAllowedIds.map(id => (typeof id === 'string' && !isNaN(Number(id)) ? Number(id) : null)).filter(n => n !== null)
  ]);

  // Consultas reactivas filtradas por el usuario y predio activo (Multi-Tenancy)
  const cattle = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.cattle.filter(c => allowedUserIds.has(c.userId) || allowedUserIds.has(String(c.userId))).toArray();
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  // Restaurar modales asociados a un animal específico cuando el inventario esté listo
  const hasRestoredAnimalModalRef = useRef(false);
  useEffect(() => {
    if (hasRestoredAnimalModalRef.current || !cattle || cattle.length === 0) return;
    const savedUI = loadActiveUIState();
    if (savedUI && savedUI.activeModal && savedUI.modalPayload?.animalId) {
      const match = cattle.find(c => c.id === savedUI.modalPayload.animalId);
      if (match) {
        hasRestoredAnimalModalRef.current = true;
        if (savedUI.activeModal === 'cattleDetail') {
          setSelectedAnimal(match);
          setIsDetailModalOpen(true);
        } else if (savedUI.activeModal === 'weight') {
          setWeighingAnimal(match);
          setIsWeightModalOpen(true);
        } else if (savedUI.activeModal === 'sell') {
          setSellingAnimal(match);
          setIsSellModalOpen(true);
        } else if (savedUI.activeModal === 'death') {
          setDeathAnimal(match);
          setIsDeathModalOpen(true);
        }
      }
    }
  }, [cattle]);

  // Sincronización de fechas de destete lógicas en crías
  useEffect(() => {
    if (!cattle || cattle.length === 0 || !userId) return;
    const now = new Date();
    cattle.forEach(async (c) => {
      if ((c.category === 'Ternero' || c.category === 'Ternera' || c.entryType === 'Nacimiento') && !c.isWeaned) {
        let needsUpdate = false;
        const updates = {};

        const effectiveBirth = c.birthDate || c.entryDate;
        if (effectiveBirth) {
          const ageDays = getDaysDifference(effectiveBirth, now);
          // Si el ternero tiene menos de 120 días (~4 meses) pero su destete quedó programado en el pasado
          if (ageDays < 120 && c.weaningPlannedDate) {
            const p = c.weaningPlannedDate.split('-');
            if (p.length === 3) {
              const wDate = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
              if (wDate < now) {
                // Recalcular destete a 210 días (7 meses ICA) desde la fecha de nacimiento
                const realWeaning = new Date(effectiveBirth);
                realWeaning.setDate(realWeaning.getDate() + 210);
                const y = realWeaning.getFullYear();
                const m = String(realWeaning.getMonth() + 1).padStart(2, '0');
                const d = String(realWeaning.getDate()).padStart(2, '0');
                updates.weaningPlannedDate = `${y}-${m}-${d}`;
                needsUpdate = true;
              }
            }
          }
        }

        if (needsUpdate) {
          updates.updatedAt = new Date().toISOString();
          await db.cattle.update(c.id, updates);
          markPendingSync(userId, c.id);
        }
      }
    });
  }, [cattle, userId]);

  const weighings = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.weighings.filter(w => allowedUserIds.has(w.userId)).toArray();
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const vaccinations = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.vaccinations ? db.vaccinations.filter(v => allowedUserIds.has(v.userId)).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const audits = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) {
        return db.audits ? db.audits.toArray() : [];
      }
      return db.audits ? db.audits.filter(a => {
        if (!a.userId || a.userId === 'default') return false;
        return allowedUserIds.has(a.userId) || allowedUserIds.has(String(a.userId));
      }).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const palpations = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.palpations ? db.palpations.filter(p => allowedUserIds.has(p.userId)).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const calendarNotes = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.calendarNotes ? db.calendarNotes.filter(n => allowedUserIds.has(n.userId)).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const farmExpenses = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.farmExpenses ? db.farmExpenses.filter(e => allowedUserIds.has(e.userId)).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const farmIncomes = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.farmIncomes ? db.farmIncomes.filter(i => allowedUserIds.has(i.userId)).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const paddocks = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.paddocks ? db.paddocks.filter(p => allowedUserIds.has(p.userId)).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const milkRecords = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.milkRecords ? db.milkRecords.filter(m => allowedUserIds.has(m.userId)).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const milkDeliveries = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.milkDeliveries ? db.milkDeliveries.filter(d => allowedUserIds.has(d.userId)).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const dailyMilkLogs = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.dailyMilkLogs ? db.dailyMilkLogs.filter(l => allowedUserIds.has(l.userId)).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const milkSettlements = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.milkSettlements ? db.milkSettlements.filter(s => allowedUserIds.has(s.userId)).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  const rainfall = useLiveQuery(
    () => {
      if (!userId && !currentUser?.id) return [];
      return db.rainfall ? db.rainfall.filter(r => allowedUserIds.has(r.userId)).toArray() : [];
    },
    [userId, currentUser?.id, currentUser?.ownerId, effectiveUserId]
  ) || [];

  // Auto-reparación y optimización de datos de pesajes al cargar (SOLO tras PULL inicial confirmado)
  useEffect(() => {
    if (!userId || !isInitialPullCompleted() || cattle.length === 0 || weighings.length === 0) return;

    let changed = false;

    async function cleanupDuplicateWeighings() {
      for (const animal of cattle) {
        const animalWeighs = weighings.filter(w => String(w.cattleId) === String(animal.id));
        const entryWeight = parseFloat(animal.entryWeight) || 0;

        // 1. Detectar pesajes iniciales duplicados generados con fecha posterior
        const duplicateInitialWeighs = animalWeighs.filter(w => {
          if (entryWeight > 0 && 
              (w.notes === 'Peso inicial de registro' || 
               w.notes === 'Peso inicial de registro por lote' || 
               w.notes === 'Peso inicial de ingreso' || 
               (w.notes && w.notes.toLowerCase().includes('inicial'))) && 
              parseFloat(w.weight) === entryWeight &&
              w.date !== animal.entryDate) {
            return true;
          }
          return false;
        });

        for (const dup of duplicateInitialWeighs) {
          await db.weighings.delete(dup.id);
          changed = true;
        }

        // 2. Recalcular y corregir currentWeight del animal si difiere del último pesaje real
        const remainingWeighs = animalWeighs.filter(w => !duplicateInitialWeighs.some(d => d.id === w.id));
        const metrics = calculateWeightMetrics(animal, remainingWeighs);
        
        if (metrics.currentWeight > 0 && animal.currentWeight !== metrics.currentWeight) {
          await db.cattle.update(animal.id, {
            currentWeight: metrics.currentWeight,
            updatedAt: new Date().toISOString()
          });
          changed = true;
        }
      }

      // No disparar cloudPushData automático al montar para evitar que un cliente con caché parcial sobreescriba la nube
      void changed;
    }

    cleanupDuplicateWeighings().catch(err => console.warn('Error en auto-reparación de pesajes:', err));
  }, [userId, cattle.length, weighings.length]);

  // Sincronización Automática de Liquidaciones de Leche existentes hacia Contabilidad (farmIncomes)
  useEffect(() => {
    if (!userId || !isInitialPullCompleted() || !milkSettlements || milkSettlements.length === 0 || !db.farmIncomes) return;

    const syncMissingMilkIncomes = async () => {
      try {
        let syncedCount = 0;
        for (const st of milkSettlements) {
          if (st.registerIncome !== false && st.totalValue > 0) {
            const incId = 'inc_milk_' + st.id;
            const existingInc = await db.farmIncomes.get(incId);
            if (!existingInc) {
              const incomeRecord = {
                id: incId,
                date: st.paymentDate || st.endDate || getLocalDateString(),
                concept: `Venta de Leche - Liquidación ${st.periodType?.toUpperCase() || 'QUINCENAL'} (${formatNumber(st.totalLiters, 1)} L @ ${formatCurrency(st.pricePerLiter)}) - ${st.buyer || 'Planta'}`,
                category: 'leche',
                amount: st.totalValue,
                paymentMethod: 'Transferencia',
                notes: `Liquidación período ${formatDate(st.startDate)} al ${formatDate(st.endDate)}. Comprador: ${st.buyer || 'N/A'}. Bonificaciones: ${formatCurrency(st.bonuses || 0)}, Deducciones: ${formatCurrency(st.deductions || 0)}`,
                settlementId: st.id,
                totalLiters: st.totalLiters,
                pricePerLiter: st.pricePerLiter,
                buyer: st.buyer,
                periodType: st.periodType,
                startDate: st.startDate,
                endDate: st.endDate,
                bonuses: st.bonuses || 0,
                deductions: st.deductions || 0,
                deductionsBreakdown: st.deductionsBreakdown || null,
                isMilkSettlement: true,
                userId: st.userId || userId,
                createdAt: st.createdAt || new Date().toISOString(),
                updatedAt: new Date().toISOString()
              };
              await db.farmIncomes.put(incomeRecord);
              markPendingSync(userId, incId);
              syncedCount++;
            }
          }
        }
        if (syncedCount > 0) {
          cloudPushData(userId);
        }
      } catch (e) {
        console.warn('Error auto-syncing milk settlements to farmIncomes:', e);
      }
    };

    syncMissingMilkIncomes();
  }, [userId, milkSettlements?.length]);

  // Sincronización automática de costos de vacunaciones históricas hacia farmExpenses
  useEffect(() => {
    if (!userId || !isInitialPullCompleted() || !vaccinations || vaccinations.length === 0 || !db.farmExpenses) return;

    const syncMissingVaccinationExpenses = async () => {
      try {
        let syncedCount = 0;
        for (const vac of vaccinations) {
          const costVal = parseFloat(vac.cost) || 0;
          if (costVal > 0 && vac.registerExpense !== false) {
            const expId = 'exp_vac_' + vac.id;
            const existingExp = await db.farmExpenses.get(expId);
            if (!existingExp) {
              const expenseRecord = {
                id: expId,
                date: vac.date || getLocalDateString(),
                concept: `Vacunación / Plan Sanitario: ${vac.vaccineType || 'Vacuna'} (${vac.targetLabel || 'Hato'})${vac.officialCycle ? ` - ${vac.officialCycle}` : ''}`,
                category: 'sanidad',
                type: 'Variable',
                amount: costVal,
                paymentMethod: vac.paymentMethod || 'Efectivo',
                notes: `Registro oficial sanitario. RUV: ${vac.ruvNumber || 'N/A'}. Lote: ${vac.biologicalBatch || 'N/A'}. Vacunador: ${vac.vaccinator || 'N/A'}. Cobertura: ${vac.animalCount || 0} bovinos.${vac.notes ? ` Notas: ${vac.notes}` : ''}`,
                vaccinationId: vac.id,
                isVaccinationExpense: true,
                userId: vac.userId || userId,
                createdAt: vac.createdAt || new Date().toISOString(),
                updatedAt: new Date().toISOString()
              };
              await db.farmExpenses.put(expenseRecord);
              markPendingSync(userId, expId);
              syncedCount++;
            }
          }
        }
        if (syncedCount > 0) {
          cloudPushData(userId);
        }
      } catch (e) {
        console.warn('Error auto-syncing vaccination expenses to farmExpenses:', e);
      }
    };

    syncMissingVaccinationExpenses();
  }, [userId, vaccinations?.length]);

  if (authLoading || !isInitialized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900 text-white space-y-4">
        <div className="w-20 h-20 rounded-3xl bg-slate-900 border border-emerald-500/30 flex items-center justify-center shadow-2xl shadow-emerald-500/20 overflow-hidden p-0.5 animate-pulse">
          <img src="/icon-512.png" alt="Logo" className="w-full h-full object-cover rounded-2xl" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-lg font-black tracking-tight uppercase">Inventario Ganadero</h2>
          <p className="text-xs text-slate-400">Cargando base de datos segura y sincronización...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthView />;
  }

  const activeCattleCount = cattle.filter(c => c.status === 'Activo').length;

  const handleSaveAnimal = async (animalData) => {
    if (!userId) return;

    // Detectar y auto-activar módulos si el animal tiene características de leche, cría, IATF, compañía, lote, peso, etc.
    const activatedModules = autoActivateModulesForAnimal(animalData);

    const nowIso = new Date().toISOString();

    if (animalData.id) {
      const updated = { ...animalData, userId, updatedAt: nowIso };
      await db.cattle.put(updated);
      markPendingSync(userId, updated.id);

      // Si el peso de entrada cambió, actualizar pesaje inicial si existe
      if (updated.entryWeight !== undefined && updated.entryWeight !== null) {
        try {
          const allAnimalWeighings = await db.weighings.where('cattleId').equals(String(updated.id)).toArray();
          const initialWeighing = allAnimalWeighings.find(w => w.notes && w.notes.includes('inicial'));
          if (initialWeighing) {
            await db.weighings.update(initialWeighing.id, {
              weight: parseFloat(updated.entryWeight) || 0,
              date: updated.entryDate || initialWeighing.date,
              updatedAt: nowIso
            });
            markPendingSync(userId, initialWeighing.id);
          }
        } catch (e) {
          console.warn('Error sincronizando pesaje inicial:', e);
        }
      }

      // Actualizar inmediatamente el animal seleccionado si está abierto en CattleDetailModal
      if (selectedAnimal && String(selectedAnimal.id) === String(animalData.id)) {
        setSelectedAnimal(updated);
      }

      // Registrar acción en bitácora de auditoría
      await logActivity({
        action: 'animal_updated',
        description: `Modificó datos del bovino Chapa #${animalData.tagNumber || 'S/N'}${animalData.color ? ` (Color: ${animalData.color})` : ''}${animalData.sex ? ` (Sexo: ${animalData.sex})` : ''}${animalData.entryBatch ? ` (Lote: ${animalData.entryBatch})` : ''}${animalData.entryWeight ? ` (Peso entrada: ${animalData.entryWeight} kg)` : ''}${animalData.category ? ` (Categoría: ${animalData.category})` : ''}`,
        tagNumber: animalData.tagNumber,
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);

      setIsFormModalOpen(false);
      setEditingAnimal(null);
      cloudPushData(userId);
      triggerFeedback('single');
      if (activatedModules && activatedModules.length > 0) {
        showToast(`✨ Modificado Chapa #${animalData.tagNumber}. Se activaron: ${activatedModules.join(', ')}`, 'success');
      } else {
        showToast(`Bovino ${animalData.tagNumber} actualizado y sincronizado en la nube ☁️`);
      }
    } else {
      const newId = 'c_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
      const created = {
        ...animalData,
        id: newId,
        userId,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await db.cattle.put(created);
      markPendingSync(userId, newId);

      if (created.entryWeight && parseFloat(created.entryWeight) > 0) {
        const weighId = 'w_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        await db.weighings.put({
          id: weighId,
          cattleId: String(newId),
          userId,
          date: created.entryDate || getLocalDateString(),
          weight: parseFloat(created.entryWeight),
          conditionScore: 3.5,
          notes: 'Peso inicial de registro',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        markPendingSync(userId, weighId);
      }

      // Registrar acción en bitácora de auditoría
      await logActivity({
        action: 'animal_created',
        description: `Ingresó bovino nuevo Chapa #${created.tagNumber || 'S/N'}${created.entryWeight ? ` (Peso inicial: ${created.entryWeight} kg)` : ''}${created.color ? `, Color: ${created.color}` : ''}${created.sex ? `, Sexo: ${created.sex}` : ''}${created.category ? `, Categoría: ${created.category}` : ''}${created.entryBatch ? `, Lote: ${created.entryBatch}` : ''}${created.origin ? `, Procedencia: ${created.origin}` : ''}`,
        tagNumber: created.tagNumber,
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);

      setIsFormModalOpen(false);
      setEditingAnimal(null);
      cloudPushData(userId);
      triggerFeedback('single');
      if (activatedModules && activatedModules.length > 0) {
        showToast(`✨ ¡Bovino #${created.tagNumber} guardado! Se activaron: ${activatedModules.join(', ')}`, 'success');
      } else {
        showToast(`¡Bovino ${created.tagNumber} registrado y sincronizado en la nube! ☁️`);
      }
    }
  };

  // Guardar Registro de Parto & Programación de Destete Automático
  const handleSaveCalving = async (calvingData) => {
    if (!userId || !calvingData) return;
    const { mother, calvingDate, calvingType, calvingEase, motherPostStatus, selectedPaddock, scheduleWeaning, weaningDate, weaningMonths, fatherType, fatherTag, fatherId, notes, calves } = calvingData;

    try {
      const createdCalvesList = [];

      // 1. Crear cría(s) en db.cattle y registrar pesaje inicial al nacer
      for (const calf of calves) {
        const calfId = 'c_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        const calfAnimal = {
          id: calfId,
          tagNumber: String(calf.tagNumber || '').trim(),
          name: String(calf.name || '').trim(),
          sex: calf.sex || 'Macho',
          category: calf.category || (calf.sex === 'Hembra' ? 'Ternera' : 'Ternero'),
          productionType: motherPostStatus === 'Producción de leche' ? 'Lechería' : (motherPostStatus === 'Doble Propósito' ? 'Doble Propósito' : (mother?.productionType || 'Cría')),
          status: 'Activo',
          entryType: 'Nacimiento',
          entryDate: calvingDate || getLocalDateString(),
          birthDate: calvingDate || getLocalDateString(),
          entryWeight: parseFloat(calf.birthWeight) || 35,
          currentWeight: parseFloat(calf.birthWeight) || 35,
          entryPrice: 0,
          motherId: String(mother?.id || ''),
          motherTag: String(mother?.tagNumber || ''),
          fatherId: String(fatherId || ''),
          fatherTag: String(fatherTag || ''),
          fatherType: fatherType || 'Monta Natural',
          ironBrand: mother?.ironBrand || '',
          owner: mother?.owner || 'Hacienda Principal',
          paddock: selectedPaddock || mother?.paddock || '',
          entryBatch: `Cría #${mother?.tagNumber || 'S/N'}`,
          color: calf.color || mother?.color || 'Sin color',
          breed: calf.breed || mother?.breed || 'Cebú Comercial',
          birthCalvingType: calvingType,
          birthCalvingEase: calvingEase,
          vigor: calf.vigor || 'Vigoroso',
          navelTreated: Boolean(calf.navelTreated),
          colostrumConsumed: Boolean(calf.colostrumConsumed),
          isTemporaryTag: Boolean(calf.isTemporaryTag),
          temporaryTagNumber: calf.isTemporaryTag ? String(calf.tagNumber || '').trim() : '',
          earTattoo: String(calf.earTattoo || '').trim(),
          tattooEarLocation: String(calf.tattooEarLocation || 'OD'),
          weaningPlannedDate: scheduleWeaning ? (weaningDate || null) : null,
          isWeaned: false,
          notes: notes ? `Parto ${calvingType}. ${notes}` : `Parto ${calvingType}.`,
          userId,
          createdAt: new Date().toISOString(),
        };

        await db.cattle.put(calfAnimal);
        markPendingSync(userId, calfId);
        createdCalvesList.push(calfAnimal);

        // Pesaje inicial al nacer
        if (calf.birthWeight && parseFloat(calf.birthWeight) > 0) {
          const weighId = 'w_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
          await db.weighings.put({
            id: weighId,
            cattleId: String(calfId),
            userId,
            date: calvingDate || getLocalDateString(),
            weight: parseFloat(calf.birthWeight),
            conditionScore: 3.5,
            notes: `Peso al nacer (Parto ${calvingType}${calf.vigor ? ` - ${calf.vigor}` : ''})`,
          });
          markPendingSync(userId, weighId);
        }

        // Tarea / Alerta de Destete en Calendario
        if (scheduleWeaning && weaningDate && db.calendarNotes) {
          const noteId = 'cn_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
          await db.calendarNotes.put({
            id: noteId,
            date: weaningDate,
            title: `🍼 Destete programado: Cría #${calf.tagNumber} (Madre: #${mother?.tagNumber || 'S/N'})`,
            category: 'reproduccion',
            completed: false,
            notes: `Cría ${calf.category} #${calf.tagNumber} nacida el ${calvingDate}. Peso al nacer: ${calf.birthWeight} kg. Destete programado a los ${weaningMonths || 7} meses. Realizar pesaje de destete y separación de lote.`,
            cattleId: String(calfId),
            motherId: String(mother?.id || ''),
            userId,
            createdAt: new Date().toISOString(),
          });
          markPendingSync(userId, noteId);
        }
      }

      // 2. Actualizar estado productivo y reproductivo de la madre
      if (mother?.id) {
        let updatedFemaleStatuses = ['Levante de cría'];
        let entersMilking = false;
        if (motherPostStatus === 'Producción de leche') {
          updatedFemaleStatuses = ['Producción de leche'];
          entersMilking = true;
        } else if (motherPostStatus === 'Doble Propósito') {
          updatedFemaleStatuses = ['Producción de leche', 'Levante de cría'];
          entersMilking = true;
        }

        const updatedMother = {
          ...mother,
          femaleStatuses: updatedFemaleStatuses,
          femaleStatus: updatedFemaleStatuses.join(', '),
          reproductiveStatus: 'Parida / Lactancia',
          serviceDate: '', // Resetea gestación activa anterior
          expectedCalvingDate: '',
          pregnancyDays: '',
          lastCalvingDate: calvingDate,
          totalCalvings: (parseInt(mother.totalCalvings) || 0) + 1,
          paddock: selectedPaddock || mother.paddock,
          milkingStatus: entersMilking ? 'En ordeño' : (mother.milkingStatus === 'En ordeño' ? 'En ordeño' : 'Seca'),
          daysInMilk: entersMilking ? 0 : (mother.daysInMilk || 0),
          lactationNumber: entersMilking ? ((parseInt(mother.lactationNumber) || 0) + 1) : (mother.lactationNumber || 1),
          userId,
          updatedAt: new Date().toISOString()
        };
        await db.cattle.put(updatedMother);
        markPendingSync(userId, updatedMother.id);

        if (selectedAnimal && String(selectedAnimal.id) === String(mother.id)) {
          setSelectedAnimal(updatedMother);
        }
      }

      // 3. Registrar en Bitácora de Auditoría
      const calfTagsStr = calves.map(c => `#${c.tagNumber} (${c.sex}, ${c.birthWeight} kg)`).join(', ');
      await logActivity({
        action: 'calving_registered',
        description: `Registró parto ${calvingType} de vaca #${mother?.tagNumber || 'S/N'}. Nacimiento de cría(s): ${calfTagsStr}. Destete programado para el ${weaningDate ? formatDate(weaningDate) : 'N/A'}.`,
        tagNumber: mother?.tagNumber || calves[0]?.tagNumber || '',
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);

      // Auto-activación de módulos de cría / reproducción si corresponde
      autoActivateModulesForAnimal({ sex: 'Hembra', femaleStatus: 'Levante de cría' });

      // 4. Finalizar y sincronizar
      setIsCalvingModalOpen(false);
      setCalvingMotherAnimal(null);
      cloudPushData(userId);
      triggerFeedback('single');
      showToast(`🍼 ¡Parto registrado exitosamente! Cría(s) ${calves.map(c => `#${c.tagNumber}`).join(', ')} agregada(s) al hato.`);
    } catch (err) {
      console.error('Error al guardar parto:', err);
      showToast('Ocurrió un error al registrar el parto.', 'error');
    }
  };

  // Guardar Marcación, Chapeteo Oficial y Consecutivo Definitivo
  const handleSaveBranding = async (brandingData) => {
    const targetUserId = effectiveUserId || currentUser?.id;
    if (!targetUserId || !brandingData?.animal) return;
    const { animal, newTagNumber, ironBrand, brandingDate, weighingWeight, earTattoo, tattooEarLocation, category, paddock, notes } = brandingData;

    try {
      const prevTag = animal.tagNumber;
      const updatedAnimal = {
        ...animal,
        tagNumber: String(newTagNumber).trim(),
        previousTemporaryTag: animal.isTemporaryTag ? prevTag : (animal.previousTemporaryTag || ''),
        isTemporaryTag: false,
        ironBrand: String(ironBrand || '').trim(),
        brandedDate: brandingDate || getLocalDateString(),
        earTattoo: String(earTattoo || '').trim(),
        tattooEarLocation: earTattoo ? tattooEarLocation : '',
        category: category || animal.category,
        paddock: paddock || animal.paddock,
        notes: notes ? `${animal.notes ? animal.notes + ' | ' : ''}Marcación oficial el ${brandingDate}: Chapa #${newTagNumber} con marca ${ironBrand}. ${notes}` : animal.notes,
        updatedAt: new Date().toISOString(),
      };

      if (weighingWeight && parseFloat(weighingWeight) > 0) {
        updatedAnimal.currentWeight = parseFloat(weighingWeight);
      }

      await db.cattle.put(updatedAnimal);
      markPendingSync(targetUserId, updatedAnimal.id);

      // Si se registró pesaje en manga durante la marcación
      if (weighingWeight && parseFloat(weighingWeight) > 0) {
        const weighId = 'w_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        await db.weighings.put({
          id: weighId,
          cattleId: String(updatedAnimal.id),
          userId: targetUserId,
          date: brandingDate || getLocalDateString(),
          weight: parseFloat(weighingWeight),
          conditionScore: 3.5,
          notes: `Pesaje en manga durante marcación y chapeteo oficial (Chapa anterior #${prevTag})`,
        });
        markPendingSync(targetUserId, weighId);
      }

      await logActivity(
        'cattle_branded',
        `Marcación y chapeteo oficial: Cría #${prevTag} pasa a ser #${newTagNumber} con marca ${ironBrand || 'de la finca'}.`,
        targetUserId,
        { cattleId: updatedAnimal.id, oldTag: prevTag, newTag: newTagNumber }
      ).catch(() => null);

      setIsBrandingModalOpen(false);
      setBrandingAnimal(null);
      cloudPushData(targetUserId);
      triggerFeedback('success');
      showToast(`🏷️ ¡Bovino #${newTagNumber} marcado y chapeteado oficialmente con éxito!`, 'success');
    } catch (err) {
      console.error('Error al guardar marcación:', err);
      showToast('Error al oficializar el animal: ' + err.message, 'error');
    }
  };

  // Guardar Lote Completo de Bovinos
  const handleSaveBatchCattle = async (batchAnimals) => {
    if (!userId || !batchAnimals || batchAnimals.length === 0) return;

    // Auto-activación de módulos para todos los animales del lote
    const allActivated = new Set();
    for (const bAnimal of batchAnimals) {
      const newly = autoActivateModulesForAnimal(bAnimal);
      if (Array.isArray(newly)) {
        newly.forEach(m => allActivated.add(m));
      }
    }
    const activatedList = Array.from(allActivated);

    const createdIds = [];
    const nowIso = new Date().toISOString();
    for (let i = 0; i < batchAnimals.length; i++) {
      const animalData = batchAnimals[i];
      const newId = 'c_' + Date.now() + '_' + i + '_' + Math.random().toString(36).substr(2, 4);
      const created = {
        ...animalData,
        id: newId,
        userId,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await db.cattle.put(created);
      createdIds.push(newId);

      if (created.entryWeight && parseFloat(created.entryWeight) > 0) {
        const weighId = 'w_' + Date.now() + '_' + i + '_' + Math.random().toString(36).substr(2, 4);
        await db.weighings.put({
          id: weighId,
          cattleId: String(newId),
          userId,
          date: created.entryDate || getLocalDateString(),
          weight: parseFloat(created.entryWeight),
          conditionScore: 3.5,
          notes: 'Peso inicial de registro por lote',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        createdIds.push(weighId);
      }
    }
    markPendingSync(userId, ...createdIds);

    // Registrar acción en bitácora de auditoría
    const batchTags = batchAnimals.slice(0, 5).map(a => '#' + a.tagNumber).join(', ');
    const extraCount = batchAnimals.length > 5 ? ` y ${batchAnimals.length - 5} más` : '';
    await logActivity({
      action: 'batch_created',
      description: `Ingresó lote de ${batchAnimals.length} bovinos nuevos (Chapas: ${batchTags}${extraCount})${batchAnimals[0]?.entryBatch ? ` en Lote: ${batchAnimals[0].entryBatch}` : ''}${batchAnimals[0]?.sex ? ` (Sexo: ${batchAnimals[0].sex})` : ''}${batchAnimals[0]?.entryWeight ? ` (Peso: ${batchAnimals[0].entryWeight} kg)` : ''}`,
      tagNumber: batchAnimals.length === 1 ? batchAnimals[0].tagNumber : `${batchAnimals[0]?.tagNumber || ''}-${batchAnimals[batchAnimals.length - 1]?.tagNumber || ''}`,
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    setIsBatchEntryModalOpen(false);
    cloudPushData(userId);
    triggerFeedback('batch');
    if (activatedList.length > 0) {
      showToast(`¡Lote guardado! Se activaron automáticamente: ${activatedList.join(', ')} 🚀`, 'success');
    } else {
      showToast(`¡Lote de ${batchAnimals.length} bovinos registrado y guardado exitosamente! 📦☁️`, 'success');
    }
  };

  const handleSaveWeight = async ({ cattleId, date, weight, conditionScore, notes }) => {
    if (!userId) return;
    if (!isModuleActive(MODULE_KEYS.WEIGHTS)) {
      setActiveModules({ [MODULE_KEYS.WEIGHTS]: true });
    }
    const weighId = 'w_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
    const nowIso = new Date().toISOString();
    
    const animal = await db.cattle.get(cattleId) || await db.cattle.get(Number(cattleId));
    const targetId = animal ? animal.id : cattleId;

    await db.weighings.put({
      id: weighId,
      cattleId: String(targetId),
      userId,
      date,
      weight: parseFloat(weight),
      conditionScore: parseFloat(conditionScore),
      notes: notes || '',
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    const allWeighs = await db.weighings.where('cattleId').equals(String(targetId)).toArray();
    const metrics = calculateWeightMetrics(animal || { id: targetId }, allWeighs);
    const newWeight = metrics.currentWeight > 0 ? metrics.currentWeight : parseFloat(weight);

    await db.cattle.update(targetId, {
      currentWeight: newWeight,
      updatedAt: nowIso,
    });

    if (selectedAnimal && String(selectedAnimal.id) === String(targetId)) {
      setSelectedAnimal(prev => ({ ...prev, currentWeight: newWeight }));
    }

    markPendingSync(userId, weighId, targetId);

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'weighing',
      description: `Registró pesaje de ${weight} kg para el bovino Chapa #${animal?.tagNumber || targetId}${conditionScore ? ` (Condición: ${conditionScore}/5)` : ''}${notes ? ` (Nota: "${notes}")` : ''}`,
      tagNumber: animal?.tagNumber || '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    setIsWeightModalOpen(false);
    setWeighingAnimal(null);
    cloudPushData(userId);
    triggerFeedback('single');
    showToast(`Pesaje de ${weight} kg registrado y sincronizado en la nube ☁️`);
  };

  const handleDeleteWeight = async (weighingId, cattleId, date, weight) => {
    if (!userId) return;

    let targetWeighing = null;
    if (weighingId && weighingId !== 'entry' && weighingId !== 'exit') {
      targetWeighing = await db.weighings.get(weighingId) || await db.weighings.get(Number(weighingId));
    }

    if (!targetWeighing && cattleId) {
      const matches = await db.weighings.where('cattleId').equals(String(cattleId)).toArray();
      targetWeighing = matches.find(w => w.date === date && (weight ? Math.abs(parseFloat(w.weight) - parseFloat(weight)) < 0.01 : true)) || matches[matches.length - 1];
    }

    if (targetWeighing) {
      await db.weighings.delete(targetWeighing.id);
      markPendingDelete(userId, 'weighings', targetWeighing.id);
    }

    const animal = await db.cattle.get(cattleId) || await db.cattle.get(Number(cattleId));
    if (animal) {
      const remaining = await db.weighings.where('cattleId').equals(String(animal.id)).toArray();
      remaining.sort((a, b) => new Date(a.date) - new Date(b.date));

      let newCurrentWeight = parseFloat(animal.entryWeight) || 0;
      if (remaining.length > 0) {
        newCurrentWeight = parseFloat(remaining[remaining.length - 1].weight) || newCurrentWeight;
      }

      await db.cattle.update(animal.id, {
        currentWeight: newCurrentWeight > 0 ? newCurrentWeight : undefined,
        updatedAt: new Date().toISOString()
      });
      markPendingSync(userId, animal.id);

      if (selectedAnimal && String(selectedAnimal.id) === String(animal.id)) {
        setSelectedAnimal(prev => ({
          ...prev,
          currentWeight: newCurrentWeight > 0 ? newCurrentWeight : undefined,
        }));
      }
    }

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'weight_deleted',
      description: `Eliminó registro de pesaje de ${targetWeighing?.weight || weight || ''} kg del bovino Chapa #${animal?.tagNumber || cattleId}${date ? ` (Fecha: ${date})` : ''}`,
      tagNumber: animal?.tagNumber || '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('warning');
    showToast('Registro de pesaje eliminado y peso actual recalculado ⚖️');
  };

  const handleConfirmSale = async ({ id, exitDate, exitWeight, exitPrice, saleBuyer, saleReason, exitType, partnershipDetails }) => {
    const animal = await db.cattle.get(id) || await db.cattle.get(Number(id));
    const targetId = animal ? animal.id : id;

    const saleUpdates = {
      status: 'Vendido',
      exitDate,
      exitWeight: parseFloat(exitWeight),
      exitPrice: parseFloat(exitPrice),
      saleBuyer: saleBuyer || '',
      saleReason: saleReason || '',
      exitType: exitType || 'En Pie',
      currentWeight: parseFloat(exitWeight),
      partnershipDetails: partnershipDetails || null,
      updatedAt: new Date().toISOString(),
    };

    await db.cattle.update(targetId, saleUpdates);
    markPendingSync(userId, targetId);

    if (selectedAnimal && String(selectedAnimal.id) === String(targetId)) {
      setSelectedAnimal(prev => ({ ...prev, ...saleUpdates }));
    }

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'sale',
      description: `Liquidó venta de bovino Chapa #${animal?.tagNumber || targetId}${exitWeight ? ` (Peso salida: ${exitWeight} kg)` : ''}${exitPrice ? ` (Valor: $${parseFloat(exitPrice).toLocaleString('es-CO')})` : ''}${saleBuyer ? ` (Comprador: ${saleBuyer})` : ''}${exitType ? ` (Modalidad: ${exitType})` : ''}`,
      tagNumber: animal?.tagNumber || '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    setIsSellModalOpen(false);
    setSellingAnimal(null);
    cloudPushData(userId);
    triggerFeedback('single');
    showToast(`Venta liquidada y sincronizada en la nube ☁️`);
  };

  const handleConfirmBatchSale = async (batchList) => {
    if (!userId || !batchList || batchList.length === 0) return;

    const updatedIds = [];
    for (const item of batchList) {
      const animal = await db.cattle.get(item.id) || await db.cattle.get(Number(item.id));
      const targetId = animal ? animal.id : item.id;

      await db.cattle.update(targetId, {
        status: 'Vendido',
        exitDate: item.exitDate,
        exitWeight: parseFloat(item.exitWeight),
        exitPrice: parseFloat(item.exitPrice),
        saleBuyer: item.saleBuyer || '',
        saleReason: item.saleReason || 'Venta en Compañía',
        exitType: item.exitType || 'En Compañía',
        currentWeight: parseFloat(item.exitWeight),
        partnershipDetails: item.partnershipDetails || null,
        updatedAt: new Date().toISOString(),
      });
      updatedIds.push(targetId);
    }
    markPendingSync(userId, ...updatedIds);

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'sale_batch',
      description: `Liquidó venta grupal de ${batchList.length} bovinos en compañía (Comprador: ${batchList[0]?.saleBuyer || 'Venta grupal'}, Modalidad: ${batchList[0]?.exitType || 'En Compañía'})`,
      tagNumber: `${batchList.length} bovinos`,
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('batch');
    showToast(`¡Liquidación de ${batchList.length} bovinos asentada y sincronizada en la nube! ☁️`);
  };

  const handleConfirmDeath = async (arg1, arg2) => {
    let id, deathDate, deathReason, deathNotes;
    if (typeof arg1 === 'object' && arg1 !== null) {
      ({ id, deathDate, deathReason, deathNotes } = arg1);
    } else {
      id = arg1;
      if (arg2) {
        ({ deathDate, deathReason, deathNotes } = arg2);
      }
    }

    if (!id) {
      console.error('handleConfirmDeath: No id provided');
      return;
    }

    const numId = Number(id);
    const animal = (await db.cattle.get(id)) || (!isNaN(numId) ? await db.cattle.get(numId) : null);
    const targetId = animal ? animal.id : (isNaN(numId) ? id : numId);

    const deathUpdates = {
      status: 'Muerto',
      deathDate: deathDate || getLocalDateString(),
      deathReason: deathReason || 'Enfermedad',
      deathNotes: deathNotes || '',
      updatedAt: new Date().toISOString(),
    };

    await db.cattle.update(targetId, deathUpdates);
    markPendingSync(userId, targetId);

    if (selectedAnimal && String(selectedAnimal.id) === String(targetId)) {
      setSelectedAnimal(prev => ({ ...prev, ...deathUpdates }));
    }

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'death',
      description: `Reportó baja por muerte del bovino Chapa #${animal?.tagNumber || targetId} (Causa: ${deathReason || 'Enfermedad'}${deathDate ? `, Fecha: ${deathDate}` : ''}${deathNotes ? `, Notas: "${deathNotes}"` : ''})`,
      tagNumber: animal?.tagNumber || '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    setIsDeathModalOpen(false);
    setDeathAnimal(null);
    cloudPushData(userId);
    triggerFeedback('warning');
    showToast(`Bovino dado de baja por muerte y sincronizado ☁️`);
  };

  const handleRevertDeath = async (animalId) => {
    const animal = await db.cattle.get(animalId) || await db.cattle.get(Number(animalId));
    const targetId = animal ? animal.id : animalId;

    const revertUpdates = {
      status: 'Activo',
      deathDate: null,
      deathReason: null,
      deathNotes: null,
    };

    await db.cattle.update(targetId, revertUpdates);
    markPendingSync(userId, targetId);

    if (selectedAnimal && String(selectedAnimal.id) === String(targetId)) {
      setSelectedAnimal(prev => ({ ...prev, ...revertUpdates }));
    }

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'death_reverted',
      description: `Reactivó en inventario activo el bovino Chapa #${animal?.tagNumber || targetId} (Anuló reporte de muerte)`,
      tagNumber: animal?.tagNumber || '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    showToast(`Bovino reactivado en el inventario ☁️`);
  };

  const handleRevertSale = async (animalId) => {
    const animal = await db.cattle.get(animalId) || await db.cattle.get(Number(animalId));
    const targetId = animal ? animal.id : animalId;

    const revertUpdates = {
      status: 'Activo',
      exitDate: null,
      exitWeight: null,
      exitPrice: null,
      saleBuyer: null,
      saleReason: null,
      exitType: null,
      partnershipDetails: null,
    };

    await db.cattle.update(targetId, revertUpdates);
    markPendingSync(userId, targetId);

    if (selectedAnimal && String(selectedAnimal.id) === String(targetId)) {
      setSelectedAnimal(prev => ({ ...prev, ...revertUpdates }));
    }

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'sale_reverted',
      description: `Anuló venta y reincorporó al inventario activo el bovino Chapa #${animal?.tagNumber || targetId}`,
      tagNumber: animal?.tagNumber || '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    showToast(`Venta anulada. El animal volvió al inventario activo ☁️`);
  };

  const handleSaveBatchWeighings = async (batch) => {
    if (!userId) return;
    if (!isModuleActive(MODULE_KEYS.WEIGHTS)) {
      setActiveModules({ [MODULE_KEYS.WEIGHTS]: true });
    }
    const syncIds = [];
    for (const item of batch) {
      const weighId = 'w_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
      const animal = await db.cattle.get(item.cattleId) || await db.cattle.get(Number(item.cattleId));
      const targetId = animal ? animal.id : item.cattleId;

      await db.weighings.put({
        id: weighId,
        cattleId: String(targetId),
        userId,
        date: item.date,
        weight: parseFloat(item.weight),
        conditionScore: item.conditionScore || 3.5,
        notes: item.notes || 'Pesaje rápido de báscula',
        source: item.source || 'quick_weigh',
        createdAt: new Date().toISOString(),
      });

      const allWeighs = await db.weighings.where('cattleId').equals(String(targetId)).toArray();
      const metrics = calculateWeightMetrics(animal || { id: targetId }, allWeighs);

      await db.cattle.update(targetId, {
        currentWeight: metrics.currentWeight > 0 ? metrics.currentWeight : parseFloat(item.weight),
      });
      syncIds.push(weighId, targetId);
    }
    markPendingSync(userId, ...syncIds);

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'weighing_batch',
      description: `Registró pesajes masivos en báscula para ${batch.length} bovinos (Fecha: ${batch[0]?.date || getLocalDateString()})`,
      tagNumber: `${batch.length} bovinos`,
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    showToast(`Se guardaron y sincronizaron ${batch.length} pesajes ☁️`);
  };

  const handleDeleteAnimal = async (animalId) => {
    if (!animalId && animalId !== 0) return;

    // 1. Localizar el animal por ID numérico o string
    const animal = (await db.cattle.get(animalId)) || 
                   (!isNaN(Number(animalId)) ? await db.cattle.get(Number(animalId)) : null) ||
                   (await db.cattle.filter(c => String(c.id) === String(animalId)).first());

    const targetId = animal ? animal.id : animalId;
    const tag = animal?.tagNumber || 'Bovino';

    // 2. Marcar de inmediato en la lista de eliminaciones pendientes y tombstones
    const deleteIds = [String(targetId), String(animalId)];
    if (!isNaN(Number(targetId))) deleteIds.push(String(Number(targetId)));
    if (!isNaN(Number(animalId))) deleteIds.push(String(Number(animalId)));
    markPendingDelete(userId, 'cattle', ...deleteIds);

    // 3. Eliminar de IndexedDB con todas las variantes de ID
    await db.cattle.delete(targetId).catch(() => null);
    if (!isNaN(Number(targetId))) {
      await db.cattle.delete(Number(targetId)).catch(() => null);
    }
    await db.cattle.delete(String(targetId)).catch(() => null);
    await db.cattle.filter(c => String(c.id) === String(targetId) || String(c.id) === String(animalId)).delete().catch(() => null);

    // 4. Eliminar registros vinculados (pesajes, palpaciones)
    const idStrings = new Set(deleteIds);
    const relatedWeighings = await db.weighings.filter(w => idStrings.has(String(w.cattleId))).toArray();
    if (relatedWeighings.length > 0) {
      const wIds = relatedWeighings.map(w => String(w.id));
      await db.weighings.filter(w => idStrings.has(String(w.cattleId))).delete().catch(() => null);
      markPendingDelete(userId, 'weighings', ...wIds);
    }

    if (db.palpations) {
      const relatedPalpations = await db.palpations.filter(p => idStrings.has(String(p.cattleId))).toArray();
      if (relatedPalpations.length > 0) {
        const pIds = relatedPalpations.map(p => String(p.id));
        await db.palpations.filter(p => idStrings.has(String(p.cattleId))).delete().catch(() => null);
        markPendingDelete(userId, 'palpations', ...pIds);
      }
    }

    if (selectedAnimal && idStrings.has(String(selectedAnimal.id))) {
      setIsDetailModalOpen(false);
      setSelectedAnimal(null);
    }

    // 5. Registrar en bitácora de auditoría
    await logActivity({
      action: 'animal_deleted',
      description: `Eliminó del inventario el bovino Chapa #${animal?.tagNumber || tag}${animal?.color ? ` (Color: ${animal.color})` : ''}${animal?.sex ? ` (Sexo: ${animal.sex})` : ''}${animal?.entryBatch ? ` (Lote: ${animal.entryBatch})` : ''}${animal?.currentWeight ? ` (Peso: ${animal.currentWeight} kg)` : ''}`,
      tagNumber: animal?.tagNumber || tag,
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    // 6. Subir de inmediato y de forma segura a Firebase
    await cloudPushData(userId);
    showToast(`Bovino ${tag} eliminado del inventario 🗑️`, 'danger');
  };

  const handleSaveVaccination = async (vaccinationData) => {
    if (!userId) return;
    const vacRecord = {
      ...vaccinationData,
      userId
    };
    if (db.vaccinations) {
      await db.vaccinations.put(vacRecord);
      markPendingSync(userId, vacRecord.id);
    }

    // 1. Integración Financiera Automática: Registrar en farmExpenses si tiene costo
    const vacCost = parseFloat(vacRecord.cost) || 0;
    if (vacCost > 0 && vacRecord.registerExpense !== false && db.farmExpenses) {
      const expId = 'exp_vac_' + vacRecord.id;
      const expenseRecord = {
        id: expId,
        date: vacRecord.date || getLocalDateString(),
        concept: `Vacunación / Plan Sanitario: ${vacRecord.vaccineType || 'Vacuna'} (${vacRecord.targetLabel || 'Hato'})${vacRecord.officialCycle ? ` - ${vacRecord.officialCycle}` : ''}`,
        category: 'sanidad',
        type: 'Variable',
        amount: vacCost,
        paymentMethod: vacRecord.paymentMethod || 'Efectivo',
        notes: `Registro oficial sanitario. RUV: ${vacRecord.ruvNumber || 'N/A'}. Lote: ${vacRecord.biologicalBatch || 'N/A'}. Vacunador: ${vacRecord.vaccinator || 'N/A'}. Cobertura: ${vacRecord.animalCount || 0} bovinos.${vacRecord.notes ? ` Notas: ${vacRecord.notes}` : ''}`,
        vaccinationId: vacRecord.id,
        isVaccinationExpense: true,
        userId,
        createdAt: vacRecord.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await db.farmExpenses.put(expenseRecord);
      markPendingSync(userId, expId);
    }

    // 2. Si tiene revacunación/refuerzo programado, agendar automáticamente en el calendario de la finca
    if (vacRecord.requiresBooster && vacRecord.boosterDate && db.calendarNotes) {
      const noteId = 'note_booster_' + vacRecord.id;
      await db.calendarNotes.put({
        id: noteId,
        date: vacRecord.boosterDate,
        title: `💉 Revacunación: ${vacRecord.vaccineType} (${vacRecord.targetLabel || 'Hato'})`,
        category: 'sanitary',
        completed: false,
        userId,
        createdAt: new Date().toISOString()
      }).catch(() => null);
      markPendingSync(userId, noteId);
    }

    // 3. Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'vaccination',
      description: `Registró vacunación/sanidad: ${vaccinationData.vaccineType || 'Vacuna'} (${vaccinationData.batchName ? `Lote: ${vaccinationData.batchName}` : `Chapa #${vaccinationData.tagNumber || 'General'}`}${vaccinationData.officialCycle ? `, Ciclo: ${vaccinationData.officialCycle}` : ''}${vaccinationData.ruvNumber ? `, RUV: ${vaccinationData.ruvNumber}` : ''}${vacCost > 0 ? ` • Costo: ${formatCurrency(vacCost)}` : ''}${vaccinationData.requiresBooster ? ` • Refuerzo en ${vaccinationData.boosterDays}d (${vaccinationData.boosterDate})` : ''})`,
      tagNumber: vaccinationData.tagNumber || vaccinationData.batchName || '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('success');
    showToast(`Registro sanitario de ${vaccinationData.vaccineType} guardado exitosamente 💉${vacCost > 0 ? ` (Gasto de ${formatCurrency(vacCost)} registrado en Finanzas 💰)` : ''}${vaccinationData.requiresBooster ? ' (Alarma de refuerzo configurada)' : ''}`);
  };

  /**
   * Registra una dosis, vacuna, ivermectina, droga o metabólico aplicado en caliente
   * desde la Báscula Rápida o desde el Checklist de Inventario con conexión financiera directa.
   */
  const handleSaveSanitaryTreatment = async ({
    cattleIds = [],
    cattleTags = [],
    date = getLocalDateString(),
    treatmentDraft = {},
    sourceLabel = 'Manga'
  }) => {
    if (!userId || !cattleIds.length || !treatmentDraft) return null;

    const cat = SANITARY_CATEGORIES.find(c => c.id === treatmentDraft.category);
    const categoryName = cat ? cat.shortName : 'Tratamiento';
    const productName = (treatmentDraft.productName || '').trim() || categoryName;
    const title = `${cat?.icon || '💉'} ${categoryName}: ${productName}`;
    const costs = calculateSanitaryCosts(treatmentDraft, cattleIds.length);

    const vacId = 'vac_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
    const isSingle = cattleIds.length === 1;

    const vacRecord = {
      id: vacId,
      date: date || getLocalDateString(),
      vaccineType: title,
      vaccineCategory: treatmentDraft.category || 'droga',
      productName,
      doseAmount: treatmentDraft.doseAmount || '',
      targetType: isSingle ? 'individual' : 'multiple',
      targetLabel: isSingle ? `Individual: #${cattleTags[0] || 'Bovino'}` : `${cattleIds.length} bovinos (${sourceLabel})`,
      cattleId: isSingle ? String(cattleIds[0]) : null,
      selectedCattleIds: cattleIds.map(String),
      selectedTags: cattleTags,
      animalCount: cattleIds.length,
      officialCycle: treatmentDraft.category === 'vacuna' ? 'Plan Sanitario de Manga' : 'Manejo Sanitario en Manga',
      cost: costs.totalCost,
      unitCost: costs.unitCost,
      notes: `${sourceLabel} - Dosis: ${treatmentDraft.doseAmount || 'Estándar'}.${treatmentDraft.notes ? ` Notas: ${treatmentDraft.notes}` : ''}`,
      userId,
      createdAt: new Date().toISOString()
    };

    if (db.vaccinations) {
      await db.vaccinations.put(vacRecord);
      markPendingSync(userId, vacId);
    }

    // 1. Integración Financiera: Farm Expenses (Contabilidad de la Finca - Costo por Litro y Kilo)
    if (costs.totalCost > 0 && db.farmExpenses) {
      const expId = 'exp_vac_' + vacId;
      const expenseRecord = {
        id: expId,
        date: date || getLocalDateString(),
        concept: `Sanidad Manga (${categoryName}): ${productName} (${cattleIds.length} cabezas)`,
        category: 'sanidad',
        type: 'Variable',
        amount: costs.totalCost,
        paymentMethod: 'Efectivo',
        notes: `Tratamiento en ${sourceLabel}. Animales: ${cattleTags.slice(0, 10).join(', ')}${cattleTags.length > 10 ? '...' : ''}. Costo unitario: $${costs.unitCost.toLocaleString('es-CO')}`,
        vaccinationId: vacId,
        isVaccinationExpense: true,
        userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await db.farmExpenses.put(expenseRecord);
      markPendingSync(userId, expId);
    }

    // 2. Integración Individual: db.expenses y actualización de additionalCosts en cada animal
    if (costs.unitCost > 0) {
      for (let i = 0; i < cattleIds.length; i++) {
        const cId = String(cattleIds[i]);
        if (db.expenses) {
          const indExpId = 'ind_exp_' + Date.now() + '_' + i + '_' + Math.random().toString(36).substr(2, 4);
          await db.expenses.put({
            id: indExpId,
            cattleId: cId,
            date: date || getLocalDateString(),
            category: 'Medicamentos',
            concept: `${productName} (${categoryName})`,
            amount: costs.unitCost,
            notes: `Aplicado en ${sourceLabel}. Dosis: ${treatmentDraft.doseAmount || 'estándar'}`,
            userId,
            createdAt: new Date().toISOString()
          }).catch(() => null);
          markPendingSync(userId, indExpId);
        }

        // Incrementar additionalCosts en la ficha del bovino para calcular inversión real acumulada
        try {
          const animalObj = await db.cattle.get(Number(cId)) || await db.cattle.get(cId);
          if (animalObj) {
            const currentAdd = parseFloat(animalObj.additionalCosts) || 0;
            await db.cattle.update(animalObj.id, {
              additionalCosts: currentAdd + costs.unitCost
            });
            markPendingSync(userId, animalObj.id);
          }
        } catch (e) {
          console.warn('Error actualizando additionalCosts en bovino:', e);
        }
      }
    }

    logActivity({
      action: 'vaccination',
      description: `Registró ${title} (${cattleIds.length} bovinos) en ${sourceLabel}.${costs.totalCost > 0 ? ` Costo total: $${costs.totalCost.toLocaleString('es-CO')}` : ''}`,
      tagNumber: isSingle ? cattleTags[0] : '',
      operatorName: currentUser?.name || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId
    }).catch(() => null);

    cloudPushData(userId);
    return vacRecord;
  };

  const handleCompleteBooster = async (vacId) => {
    if (!userId || !db.vaccinations) return;
    const vac = await db.vaccinations.get(vacId);
    if (!vac) return;

    const completedAt = new Date().toISOString();
    await db.vaccinations.update(vacId, {
      boosterCompleted: true,
      boosterCompletedAt: completedAt
    });
    markPendingSync(userId, vacId);

    if (db.calendarNotes) {
      const noteId = 'note_booster_' + vacId;
      const note = await db.calendarNotes.get(noteId);
      if (note) {
        await db.calendarNotes.update(noteId, { completed: true });
        markPendingSync(userId, noteId);
      }
    }

    await logActivity({
      action: 'booster_completed',
      description: `Marcó revacunación/refuerzo como aplicada: ${vac.vaccineType || 'Vacuna'} (${vac.targetLabel || 'Hato'})`,
      tagNumber: vac.targetLabel || '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('success');
    showToast(`¡Revacunación de ${vac.vaccineType} marcada como completada! 🎉`);
  };

  const handleDeleteVaccination = async (vacId) => {
    if (!userId || !db.vaccinations) return;
    await db.vaccinations.delete(vacId);
    markPendingDelete(userId, 'vaccinations', vacId);

    if (db.calendarNotes) {
      const noteId = 'note_booster_' + vacId;
      await db.calendarNotes.delete(noteId).catch(() => null);
      markPendingDelete(userId, 'calendarNotes', noteId);
    }

    if (db.farmExpenses) {
      const expId = 'exp_vac_' + vacId;
      await db.farmExpenses.delete(expId).catch(() => null);
      markPendingDelete(userId, 'farmExpenses', expId);
    }

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'vaccination_deleted',
      description: `Eliminó registro de vacunación / plan sanitario`,
      tagNumber: '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('warning');
    showToast('Registro de vacunación y gasto sanitario eliminados 🗑️');
  };

  const handleSavePalpation = async (palpationData) => {
    if (!userId) return;
    if (!isModuleActive(MODULE_KEYS.REPRODUCTION)) {
      setActiveModules({ [MODULE_KEYS.REPRODUCTION]: true });
    }
    const { animalId, tagNumber, date, diagnosis, pregnancyDays, serviceDate, expectedCalvingDate, findings, bodyCondition, veterinarian, method, notes, recheckDays } = palpationData;

    const animal = await db.cattle.get(animalId) || await db.cattle.get(Number(animalId));
    if (!animal) return;

    let currentStatuses = Array.isArray(animal.femaleStatuses) ? [...animal.femaleStatuses] : (animal.femaleStatus ? [animal.femaleStatus] : ['Vacía']);

    if (diagnosis === 'Preñada') {
      currentStatuses = currentStatuses.filter(s => s !== 'Vacía');
      if (!currentStatuses.includes('Gestación')) {
        currentStatuses.push('Gestación');
      }
    } else if (diagnosis === 'Vacía') {
      currentStatuses = currentStatuses.filter(s => s !== 'Gestación');
      if (currentStatuses.length === 0 || (!currentStatuses.includes('Producción de leche') && !currentStatuses.includes('Levante de cría') && !currentStatuses.includes('Ceba / Levante / Engorde'))) {
        if (!currentStatuses.includes('Vacía')) currentStatuses.push('Vacía');
      }
    }

    const animalUpdates = {
      femaleStatuses: currentStatuses,
      femaleStatus: currentStatuses.join(', '),
      reproductiveStatus: diagnosis === 'Preñada' ? 'Preñada' : 'Vacía',
      pregnancyDays: diagnosis === 'Preñada' ? (parseInt(pregnancyDays) || 0) : 0,
      serviceDate: diagnosis === 'Preñada' ? (serviceDate || '') : '',
      expectedCalvingDate: diagnosis === 'Preñada' ? (expectedCalvingDate || '') : '',
      lastPalpationDate: date,
      lastPalpationDiagnosis: diagnosis,
      lastPalpationFindings: findings,
      bodyCondition: bodyCondition || animal.bodyCondition || '3.0',
      lastPalpationVet: veterinarian || '',
    };

    await db.cattle.update(animal.id, animalUpdates);
    markPendingSync(userId, animal.id);

    if (db.palpations) {
      const palpId = 'palp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
      await db.palpations.put({
        id: palpId,
        cattleId: String(animal.id),
        tagNumber: tagNumber || animal.tagNumber,
        date,
        diagnosis,
        pregnancyDays: diagnosis === 'Preñada' ? (parseInt(pregnancyDays) || 0) : 0,
        serviceDate: serviceDate || '',
        expectedCalvingDate: expectedCalvingDate || '',
        findings: findings || [],
        bodyCondition: bodyCondition || '3.0',
        veterinarian: veterinarian || '',
        method: method || 'Palpación Rectal',
        notes: notes || '',
        recheckDays: recheckDays || '',
        userId,
        createdAt: new Date().toISOString()
      });
      markPendingSync(userId, palpId);
    }

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'palpation',
      description: `Registró palpación ginecológica en hembra Chapa #${tagNumber || animal.tagNumber}: Diagnóstico "${diagnosis}"${diagnosis === 'Preñada' && pregnancyDays ? ` (~${pregnancyDays} días de gestación, FPP: ${expectedCalvingDate || 'Por calcular'})` : ''}${veterinarian ? ` (Palpador: ${veterinarian})` : ''}${findings && findings.length > 0 ? ` (Hallazgos: ${findings.join(', ')})` : ''}`,
      tagNumber: tagNumber || animal.tagNumber || '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    showToast(`Diagnóstico de ${animal.tagNumber} (${diagnosis}) guardado y sincronizado 🩺☁️`);
  };

  const handleSaveBatchPalpations = async (batchPalpations) => {
    if (!userId || !batchPalpations || batchPalpations.length === 0) return;
    if (!isModuleActive(MODULE_KEYS.REPRODUCTION)) {
      setActiveModules({ [MODULE_KEYS.REPRODUCTION]: true });
    }

    const syncIds = [];
    for (const pData of batchPalpations) {
      const { animalId, tagNumber, date, diagnosis, pregnancyDays, serviceDate, expectedCalvingDate, findings, bodyCondition, veterinarian, method, notes, recheckDays } = pData;
      const animal = await db.cattle.get(animalId) || await db.cattle.get(Number(animalId));
      if (!animal) continue;

      let currentStatuses = Array.isArray(animal.femaleStatuses) ? [...animal.femaleStatuses] : (animal.femaleStatus ? [animal.femaleStatus] : ['Vacía']);

      if (diagnosis === 'Preñada') {
        currentStatuses = currentStatuses.filter(s => s !== 'Vacía');
        if (!currentStatuses.includes('Gestación')) {
          currentStatuses.push('Gestación');
        }
      } else if (diagnosis === 'Vacía') {
        currentStatuses = currentStatuses.filter(s => s !== 'Gestación');
        if (currentStatuses.length === 0 || (!currentStatuses.includes('Producción de leche') && !currentStatuses.includes('Levante de cría') && !currentStatuses.includes('Ceba / Levante / Engorde'))) {
          if (!currentStatuses.includes('Vacía')) currentStatuses.push('Vacía');
        }
      }

      const animalUpdates = {
        femaleStatuses: currentStatuses,
        femaleStatus: currentStatuses.join(', '),
        reproductiveStatus: diagnosis === 'Preñada' ? 'Preñada' : 'Vacía',
        pregnancyDays: diagnosis === 'Preñada' ? (parseInt(pregnancyDays) || 0) : 0,
        serviceDate: diagnosis === 'Preñada' ? (serviceDate || '') : '',
        expectedCalvingDate: diagnosis === 'Preñada' ? (expectedCalvingDate || '') : '',
        lastPalpationDate: date,
        lastPalpationDiagnosis: diagnosis,
        lastPalpationFindings: findings,
        bodyCondition: bodyCondition || animal.bodyCondition || '3.0',
        lastPalpationVet: veterinarian || '',
      };

      await db.cattle.update(animal.id, animalUpdates);
      syncIds.push(animal.id);

      if (db.palpations) {
        const palpId = 'palp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
        await db.palpations.put({
          id: palpId,
          cattleId: String(animal.id),
          tagNumber: tagNumber || animal.tagNumber,
          date,
          diagnosis,
          pregnancyDays: diagnosis === 'Preñada' ? (parseInt(pregnancyDays) || 0) : 0,
          serviceDate: serviceDate || '',
          expectedCalvingDate: expectedCalvingDate || '',
          findings: findings || [],
          bodyCondition: bodyCondition || '3.0',
          veterinarian: veterinarian || '',
          method: method || 'Palpación Rectal',
          notes: notes || '',
          recheckDays: recheckDays || '',
          userId,
          createdAt: new Date().toISOString()
        });
        syncIds.push(palpId);
      }
    }
    markPendingSync(userId, ...syncIds);

    // Registrar acción en bitácora de auditoría
    const pregnantCount = batchPalpations.filter(p => p.diagnosis === 'Preñada').length;
    const emptyCount = batchPalpations.filter(p => p.diagnosis === 'Vacía').length;
    await logActivity({
      action: 'palpation_batch',
      description: `Registró jornada de palpación ginecológica para ${batchPalpations.length} hembras (${pregnantCount} Preñadas, ${emptyCount} Vacías)`,
      tagNumber: `${batchPalpations.length} hembras`,
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    showToast(`¡Jornada de ${batchPalpations.length} diagnósticos guardada y sincronizada en la nube! 🩺☁️`, 'success');
  };

  const handleSaveCalendarNote = async (noteData) => {
    if (!userId) return;
    const noteId = noteData.id || ('cn_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5));
    const record = {
      ...noteData,
      id: noteId,
      userId,
      createdAt: noteData.createdAt || new Date().toISOString()
    };
    if (db.calendarNotes) {
      await db.calendarNotes.put(record);
      markPendingSync(userId, noteId);
    }

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'calendar_note_created',
      description: `Agregó recordatorio/tarea en agenda: "${noteData.title}" para el día ${noteData.date}`,
      tagNumber: '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('success');
    showToast(`Recordatorio "${noteData.title}" guardado y sincronizado 📅☁️`);
  };

  const handleToggleCalendarNote = async (noteId) => {
    if (!userId || !db.calendarNotes) return;
    const note = await db.calendarNotes.get(noteId) || await db.calendarNotes.get(Number(noteId));
    if (note) {
      const updated = { ...note, completed: !note.completed };
      await db.calendarNotes.put(updated);
      markPendingSync(userId, updated.id);
      cloudPushData(userId);
      triggerFeedback('click');
    }
  };

  const handleDeleteCalendarNote = async (noteId) => {
    if (!userId || !db.calendarNotes) return;
    const note = await db.calendarNotes.get(noteId) || await db.calendarNotes.get(Number(noteId));
    const targetId = note ? note.id : noteId;
    await db.calendarNotes.delete(targetId);
    markPendingDelete(userId, 'calendarNotes', targetId);

    // Registrar acción en bitácora de auditoría
    await logActivity({
      action: 'calendar_note_deleted',
      description: `Eliminó recordatorio de agenda: "${note?.title || 'Tarea'}"`,
      tagNumber: '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('warning');
    showToast('Recordatorio eliminado del calendario 🗑️');
  };

  const handleSaveFarmExpense = async (expenseData) => {
    if (!userId) return;
    const expId = expenseData.id || ('exp_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5));
    const record = {
      ...expenseData,
      id: expId,
      userId,
      createdAt: expenseData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (db.farmExpenses) {
      await db.farmExpenses.put(record);
      markPendingSync(userId, expId);
    }

    await logActivity({
      action: 'farm_expense_saved',
      description: `Registró gasto: "${expenseData.concept}" (${formatCurrency(expenseData.amount)}) - ${expenseData.category}`,
      tagNumber: '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('success');
    showToast(`Gasto "${expenseData.concept}" guardado exitosamente 💵☁️`);
  };

  const handleDeleteFarmExpense = async (expId) => {
    if (!userId || !db.farmExpenses) return;
    const exp = await db.farmExpenses.get(expId) || await db.farmExpenses.get(Number(expId));
    const targetId = exp ? exp.id : expId;
    await db.farmExpenses.delete(targetId);
    markPendingDelete(userId, 'farmExpenses', targetId);

    await logActivity({
      action: 'farm_expense_deleted',
      description: `Eliminó gasto: "${exp?.concept || 'Gasto'}"`,
      tagNumber: '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('warning');
    showToast('Gasto eliminado de la contabilidad 🗑️');
  };

  const handleSaveFarmIncome = async (incomeData) => {
    if (!userId) return;
    const incId = incomeData.id || ('inc_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5));
    const record = {
      ...incomeData,
      id: incId,
      userId,
      createdAt: incomeData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (db.farmIncomes) {
      await db.farmIncomes.put(record);
      markPendingSync(userId, incId);
    }

    await logActivity({
      action: 'farm_income_saved',
      description: `Registró ingreso: "${incomeData.concept}" (${formatCurrency(incomeData.amount)})`,
      tagNumber: '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('success');
    showToast(`Ingreso "${incomeData.concept}" guardado exitosamente 💰☁️`);
  };

  const handleDeleteFarmIncome = async (incId) => {
    if (!userId) return;
    
    // 1. Buscar el ingreso en db.farmIncomes por string, number, o formato raw
    let inc = null;
    if (db.farmIncomes) {
      inc = await db.farmIncomes.get(incId) || 
            (!isNaN(Number(incId)) ? await db.farmIncomes.get(Number(incId)) : null) || 
            await db.farmIncomes.get(String(incId));
      if (!inc) {
        inc = await db.farmIncomes.filter(i => i.id == incId || ('inc_milk_' + i.settlementId) === String(incId)).first();
      }
    }
    const targetId = inc ? inc.id : incId;

    // 2. Eliminar de farmIncomes
    if (db.farmIncomes) {
      await db.farmIncomes.delete(targetId).catch(() => null);
      if (typeof targetId === 'string' && !isNaN(targetId)) {
        await db.farmIncomes.delete(Number(targetId)).catch(() => null);
      } else if (typeof targetId === 'number') {
        await db.farmIncomes.delete(String(targetId)).catch(() => null);
      }
      markPendingDelete(userId, 'farmIncomes', targetId, String(targetId));
    }

    // 3. Si el ingreso está enlazado a una liquidación de leche (settlementId o prefijo inc_milk_):
    let settlementId = inc?.settlementId || (typeof targetId === 'string' && targetId.startsWith('inc_milk_') ? targetId.replace('inc_milk_', '') : null);

    // Si aún no se encontró settlementId, buscar en db.milkSettlements por coincidencia de incomeId, ID, o fechas
    if (!settlementId && db.milkSettlements) {
      const matchSt = await db.milkSettlements.filter(s => 
        s.id == targetId || 
        s.incomeId == targetId || 
        ('inc_milk_' + s.id) === String(targetId) ||
        (inc && s.startDate === inc.startDate && s.endDate === inc.endDate)
      ).first();
      if (matchSt) {
        settlementId = matchSt.id;
      }
    }

    if (settlementId) {
      await deleteMilkSettlement(settlementId);
      markPendingDelete(userId, 'milkSettlements', settlementId, String(settlementId), !isNaN(Number(settlementId)) ? Number(settlementId) : null);
      markPendingDelete(userId, 'farmIncomes', 'inc_milk_' + settlementId, targetId, String(targetId));
    }

    // 4. Si targetId coincide directamente con el ID de una liquidación de leche
    if (db.milkSettlements) {
      const directSettlement = await db.milkSettlements.get(targetId) || (!isNaN(Number(targetId)) ? await db.milkSettlements.get(Number(targetId)) : null);
      if (directSettlement) {
        await deleteMilkSettlement(directSettlement.id);
        markPendingDelete(userId, 'milkSettlements', directSettlement.id, String(directSettlement.id));
      }
    }

    // 5. Si el ingreso está enlazado a una entrega/despacho de leche a tanque
    let deliveryId = inc?.deliveryId || (typeof targetId === 'string' && targetId.startsWith('inc_tank_') ? targetId.replace('inc_tank_', '') : null);
    if (!deliveryId && db.milkDeliveries) {
      const matchDel = await db.milkDeliveries.filter(d => d.id == targetId || ('inc_tank_' + d.id) === String(targetId)).first();
      if (matchDel) deliveryId = matchDel.id;
    }
    if (deliveryId) {
      await deleteMilkDelivery(deliveryId);
      markPendingDelete(userId, 'milkDeliveries', deliveryId, String(deliveryId));
      markPendingDelete(userId, 'farmIncomes', 'inc_tank_' + deliveryId, targetId, String(targetId));
    }

    await logActivity({
      action: 'farm_income_deleted',
      description: `Eliminó ingreso: "${inc?.concept || 'Ingreso'}"`,
      tagNumber: '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('warning');
    showToast('Ingreso eliminado de la contabilidad y liquidación desvinculada 🗑️');
  };

  const handleSaveMilkRecord = async (recordData) => {
    if (!userId) return;
    const record = await saveMilkRecord({
      ...recordData,
      userId
    });
    if (record) {
      markPendingSync(userId, record.id);
      
      await logActivity({
        action: 'milk_record_saved',
        description: `Registró pesaje de leche para chapa ${record.tagNumber || 'Bovino'} (${record.totalLiters} L: AM ${record.amLiters || 0}L / PM ${record.pmLiters || 0}L)`,
        tagNumber: record.tagNumber || '',
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);

      cloudPushData(userId);
      triggerFeedback('success');
      showToast(`Pesaje de leche guardado (${record.totalLiters} L) 🥛☁️`);
    }
  };

  const handleSaveBatchMilkRecords = async (records) => {
    if (!userId || !records || records.length === 0) return;
    const saved = await saveBatchMilkRecords(records, userId);
    if (saved && saved.length > 0) {
      const ids = saved.map(s => s.id);
      markPendingSync(userId, ...ids);

      const totalLitersBatch = saved.reduce((sum, r) => sum + (parseFloat(r.totalLiters) || 0), 0);
      await logActivity({
        action: 'milk_batch_saved',
        description: `Registró jornada de ordeño para ${saved.length} vacas (Total: ${formatNumber(totalLitersBatch, 1)} Litros)`,
        tagNumber: `${saved.length} vacas`,
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);

      cloudPushData(userId);
      triggerFeedback('success');
      showToast(`¡${saved.length} registros de ordeño guardados y sincronizados! 🥛☁️`);
    }
  };

  const handleDeleteMilkRecord = async (recordId) => {
    if (!userId) return;
    await deleteMilkRecord(recordId);
    markPendingDelete(userId, 'milkRecords', recordId);
    
    await logActivity({
      action: 'milk_record_deleted',
      description: `Eliminó registro de pesaje de leche ID ${recordId}`,
      tagNumber: '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('warning');
    showToast('Registro de leche eliminado 🗑️');
  };

  const handleSaveMilkDelivery = async (deliveryData) => {
    if (!userId) return;
    const saved = await saveMilkDelivery({
      ...deliveryData,
      userId
    });
    if (saved) {
      markPendingSync(userId, saved.id);

      // Si se liquidó a ingreso contable, registrar automáticamente en farmIncomes
      if (saved.registerIncome && saved.totalValue > 0) {
        const incomeId = 'inc_milk_' + saved.id;
        const incomeRecord = {
          id: incomeId,
          date: saved.date,
          concept: `Venta de Leche (${saved.totalLiters} L @ ${formatCurrency(saved.pricePerLiter)}) - ${saved.buyer || 'Tanque / Planta'}`,
          category: 'leche',
          amount: saved.totalValue,
          paymentMethod: 'Transferencia',
          notes: `Generado automáticamente desde Entrega a Tanque ID: ${saved.id}. Comprador: ${saved.buyer || 'N/A'}`,
          totalLiters: saved.totalLiters,
          pricePerLiter: saved.pricePerLiter,
          buyer: saved.buyer,
          isMilkSettlement: true,
          userId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        if (db.farmIncomes) {
          await db.farmIncomes.put(incomeRecord);
          markPendingSync(userId, incomeId);
        }
      }

      await logActivity({
        action: 'milk_delivery_saved',
        description: `Registró despacho a tanque/venta: ${saved.totalLiters} L a ${formatCurrency(saved.pricePerLiter)}/L (${formatCurrency(saved.totalValue)}) para "${saved.buyer || 'Planta'}"`,
        tagNumber: '',
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);

      cloudPushData(userId);
      triggerFeedback('success');
      showToast(`Entrega de ${saved.totalLiters} L a tanque guardada con éxito 🧊☁️`);
    }
  };

  const handleDeleteMilkDelivery = async (deliveryId) => {
    if (!userId) return;
    await deleteMilkDelivery(deliveryId);
    markPendingDelete(userId, 'milkDeliveries', deliveryId);
    
    // Si tenía un ingreso contable asociado, eliminarlo también
    const linkedIncomeId = 'inc_milk_' + deliveryId;
    if (db.farmIncomes) {
      await db.farmIncomes.delete(linkedIncomeId);
      markPendingDelete(userId, 'farmIncomes', linkedIncomeId);
    }

    await logActivity({
      action: 'milk_delivery_deleted',
      description: `Eliminó despacho a tanque ID ${deliveryId}`,
      tagNumber: '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('warning');
    showToast('Despacho de leche a tanque eliminado 🗑️');
  };

  const handleSaveDailyMilkLog = async (logData) => {
    if (!userId) return;
    const saved = await saveDailyMilkLog({
      ...logData,
      userId
    });
    if (saved) {
      markPendingSync(userId, saved.id);

      await logActivity({
        action: 'daily_milk_log_saved',
        description: `Registró producción diaria general: ${saved.totalLiters} L (AM: ${saved.amLiters || 0}L, PM: ${saved.pmLiters || 0}L) para el día ${saved.date}`,
        tagNumber: '',
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);

      cloudPushData(userId);
      triggerFeedback('success');
      showToast(`Producción diaria de ${saved.totalLiters} L guardada y sincronizada 🥛☁️`);
    }
  };

  const handleDeleteDailyMilkLog = async (logId) => {
    if (!userId) return;
    await deleteDailyMilkLog(logId);
    markPendingDelete(userId, 'dailyMilkLogs', logId);

    await logActivity({
      action: 'daily_milk_log_deleted',
      description: `Eliminó registro de producción diaria ID ${logId}`,
      tagNumber: '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('warning');
    showToast('Registro de producción diaria eliminado 🗑️');
  };

  const handleSaveMilkSettlement = async (settlementData) => {
    if (!userId) return;
    const saved = await saveMilkSettlement({
      ...settlementData,
      userId
    });
    if (saved) {
      markPendingSync(userId, saved.id);

      const incomeId = saved.incomeId || ('inc_milk_' + saved.id);

      // Si tiene marcado registrar ingreso contable (por defecto true), crear o actualizar entrada en farmIncomes
      if (saved.registerIncome !== false && saved.totalValue > 0) {
        const incomeRecord = {
          id: incomeId,
          date: saved.paymentDate || saved.endDate || getLocalDateString(),
          concept: `Venta de Leche - Liquidación ${saved.periodType?.toUpperCase() || 'QUINCENAL'} (${formatNumber(saved.totalLiters, 1)} L @ ${formatCurrency(saved.pricePerLiter)}) - ${saved.buyer || 'Planta'}`,
          category: 'leche',
          amount: saved.totalValue,
          paymentMethod: 'Transferencia',
          notes: `Liquidación período ${formatDate(saved.startDate)} al ${formatDate(saved.endDate)}. Comprador: ${saved.buyer || 'N/A'}. Bonificaciones: ${formatCurrency(saved.bonuses || 0)}, Deducciones: ${formatCurrency(saved.deductions || 0)}`,
          settlementId: saved.id,
          totalLiters: saved.totalLiters,
          pricePerLiter: saved.pricePerLiter,
          buyer: saved.buyer,
          periodType: saved.periodType,
          startDate: saved.startDate,
          endDate: saved.endDate,
          bonuses: saved.bonuses || 0,
          deductions: saved.deductions || 0,
          deductionsBreakdown: saved.deductionsBreakdown || null,
          isMilkSettlement: true,
          userId,
          createdAt: saved.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        if (db.farmIncomes) {
          await db.farmIncomes.put(incomeRecord);
          markPendingSync(userId, incomeId);
        }
      } else if (db.farmIncomes) {
        // Si se desmarcó registrar ingreso, remover el ingreso asociado
        await db.farmIncomes.delete(incomeId);
        markPendingDelete(userId, 'farmIncomes', incomeId);
      }

      await logActivity({
        action: 'milk_settlement_saved',
        description: `Registró liquidación de leche: ${formatNumber(saved.totalLiters, 1)} L por ${formatCurrency(saved.totalValue)} (${saved.buyer || 'Planta'}) - Período ${saved.startDate} a ${saved.endDate}`,
        tagNumber: '',
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);

      cloudPushData(userId);
      triggerFeedback('success');
      showToast(`¡Liquidación de ${formatCurrency(saved.totalValue)} guardada y cargada en Contabilidad! 💰📊`);
    }
  };

  const handleDeleteMilkSettlement = async (settlementId) => {
    if (!userId) return;
    await deleteMilkSettlement(settlementId);
    markPendingDelete(userId, 'milkSettlements', settlementId, String(settlementId), !isNaN(Number(settlementId)) ? Number(settlementId) : null);

    // Si tenía un ingreso contable asociado, eliminarlo también
    const linkedIncomeId = 'inc_milk_' + settlementId;
    if (db.farmIncomes) {
      await db.farmIncomes.delete(linkedIncomeId).catch(() => null);
      if (!isNaN(Number(settlementId))) {
        await db.farmIncomes.delete('inc_milk_' + Number(settlementId)).catch(() => null);
      }
      markPendingDelete(userId, 'farmIncomes', linkedIncomeId, 'inc_milk_' + String(settlementId), String(settlementId));
    }

    await logActivity({
      action: 'milk_settlement_deleted',
      description: `Eliminó liquidación de leche ID ${settlementId}`,
      tagNumber: '',
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('warning');
    showToast('Liquidación de leche eliminada de Lechería y Contabilidad 🗑️');
  };

  // ==================== POTREROS & PASTOREO ROTACIONAL ====================

  const handleSavePaddock = async (paddockData) => {
    if (!userId || !db.paddocks) return;
    let targetId = paddockData.id;
    if (paddockData.id) {
      await db.paddocks.update(paddockData.id, {
        ...paddockData,
        userId,
        updatedAt: new Date().toISOString(),
      });
      markPendingSync(userId, paddockData.id);
      await logActivity({
        action: 'paddock_updated',
        description: `Actualizó datos del potrero "${paddockData.name}" (${paddockData.areaHa} ha, Pasto: ${paddockData.pastureType})`,
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);
      showToast(`Potrero "${paddockData.name}" actualizado con éxito 🌾`);
    } else {
      const newId = 'pad_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4);
      targetId = newId;
      await db.paddocks.put({
        ...paddockData,
        id: newId,
        userId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      markPendingSync(userId, newId);
      await logActivity({
        action: 'paddock_created',
        description: `Registró nuevo potrero "${paddockData.name}" (${paddockData.areaHa} ha, Pasto: ${paddockData.pastureType})`,
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);
      showToast(`Potrero "${paddockData.name}" registrado en el catálogo 🌾`);
    }
    cloudPushData(userId);
    triggerFeedback('single');
  };

  const handleDeletePaddock = async (paddockId) => {
    if (!userId || !db.paddocks || !paddockId) return;
    const target = await db.paddocks.get(paddockId) || await db.paddocks.get(Number(paddockId));
    if (target) {
      await db.paddocks.delete(target.id);
      markPendingDelete(userId, 'paddocks', target.id);
      await logActivity({
        action: 'paddock_deleted',
        description: `Eliminó el potrero "${target.name}"`,
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);
      cloudPushData(userId);
      triggerFeedback('warning');
      showToast(`Potrero eliminado 🗑️`, 'warning');
    }
  };

  const handleRotateBatch = async ({ 
    fromPaddockId, 
    toPaddockId, 
    batchName, 
    animalCount = 0, 
    selectedAnimalIds = [], 
    selectedTagNumbers = [], 
    date, 
    updateCattleLocation = true, 
    notes = '' 
  }) => {
    if (!userId || !db.paddocks) return;
    const todayStr = date || getLocalDateString();
    const changedPaddockIds = [];

    // 1. Potrero origen pasa a descanso
    if (fromPaddockId && fromPaddockId !== 'none') {
      const fromP = await db.paddocks.get(fromPaddockId) || await db.paddocks.get(Number(fromPaddockId));
      if (fromP) {
        await db.paddocks.update(fromP.id, {
          status: 'descanso',
          currentBatchId: '',
          currentBatchName: '',
          currentAnimalCount: 0,
          assignedTagNumbers: [],
          exitDate: todayStr,
          lastRestStartDate: todayStr,
          updatedAt: new Date().toISOString(),
        });
        changedPaddockIds.push(fromP.id);
      }
    }

    // 2. Potrero destino pasa a ocupado con cantidad y lote
    let destPaddockName = '';
    const cleanBatchName = (batchName || '').trim();
    const effectiveCount = parseInt(animalCount, 10) || selectedAnimalIds.length || selectedTagNumbers.length || 0;

    if (toPaddockId && toPaddockId !== 'none') {
      const toP = await db.paddocks.get(toPaddockId) || await db.paddocks.get(Number(toPaddockId));
      if (toP) {
        destPaddockName = toP.name;
        await db.paddocks.update(toP.id, {
          status: 'ocupado',
          currentBatchName: cleanBatchName,
          currentAnimalCount: effectiveCount,
          assignedTagNumbers: selectedTagNumbers || [],
          entryDate: todayStr,
          exitDate: '',
          updatedAt: new Date().toISOString(),
        });
        changedPaddockIds.push(toP.id);
      }
    }

    // 3. Si se marcó actualizar ubicación del ganado, actualizar su potrero
    const changedCattleIds = [];
    if (updateCattleLocation && destPaddockName) {
      // Caso A: Se seleccionaron IDs específicos de animales
      if (selectedAnimalIds && selectedAnimalIds.length > 0) {
        for (const animalId of selectedAnimalIds) {
          const updateData = {
            paddock: destPaddockName,
            updatedAt: new Date().toISOString(),
          };
          if (cleanBatchName) updateData.entryBatch = cleanBatchName;
          await db.cattle.update(animalId, updateData);
          changedCattleIds.push(animalId);
        }
      } 
      // Caso B: Se tienen los números de arete
      else if (selectedTagNumbers && selectedTagNumbers.length > 0) {
        const matched = cattle.filter(c => 
          c.status === 'Activo' && 
          selectedTagNumbers.some(tag => String(tag).trim().toLowerCase() === String(c.tagNumber).trim().toLowerCase())
        );
        for (const animal of matched) {
          const updateData = {
            paddock: destPaddockName,
            updatedAt: new Date().toISOString(),
          };
          if (cleanBatchName) updateData.entryBatch = cleanBatchName;
          await db.cattle.update(animal.id, updateData);
          changedCattleIds.push(animal.id);
        }
      }
      // Caso C: Se rotó por lote existente
      else if (cleanBatchName) {
        const matched = cattle.filter(c => c.status === 'Activo' && (c.entryBatch === cleanBatchName || c.paddock === cleanBatchName));
        for (const animal of matched) {
          await db.cattle.update(animal.id, {
            paddock: destPaddockName,
            updatedAt: new Date().toISOString(),
          });
          changedCattleIds.push(animal.id);
        }
      }
      // Caso D: Se rotó desde un potrero origen y no se especificaron aretes individuales
      else if (fromPaddockId && fromPaddockId !== 'none') {
        const fromP = paddocks.find(p => String(p.id) === String(fromPaddockId));
        if (fromP) {
          const matched = cattle.filter(c => c.status === 'Activo' && c.paddock === fromP.name);
          for (const animal of matched) {
            await db.cattle.update(animal.id, {
              paddock: destPaddockName,
              updatedAt: new Date().toISOString(),
            });
            changedCattleIds.push(animal.id);
          }
        }
      }
    }

    markPendingSync(userId, ...changedPaddockIds, ...changedCattleIds);

    const logDesc = cleanBatchName 
      ? `Lote "${cleanBatchName}" (${effectiveCount} cabezas)` 
      : `${effectiveCount} ${effectiveCount === 1 ? 'animal' : 'animales'}`;

    await logActivity({
      action: 'batch_rotated',
      description: `Rotó ${logDesc} hacia el potrero "${destPaddockName || 'Destino'}"${changedCattleIds.length > 0 ? ` (${changedCattleIds.length} bovinos con arete reubicados)` : ''}${notes ? ` - "${notes}"` : ''}`,
      operatorName: currentUser?.name || currentUser?.username || 'Administrador',
      operatorRole: currentUser?.role || 'admin',
      userId,
    }).catch(() => null);

    cloudPushData(userId);
    triggerFeedback('batch');
    showToast(`¡${logDesc} rotado exitosamente hacia ${destPaddockName}! 🌾🔄`, 'success');
  };

  const handleSaveRainfall = async (record) => {
    if (!userId) return null;
    try {
      const saved = await saveRainfallRecord({ ...record, userId });
      if (saved?.id) {
        markPendingSync(userId, saved.id);
        await logActivity({
          action: 'rainfall_recorded',
          description: `Registró precipitación de ${saved.amountMm} mm (${saved.intensity || 'Normal'}) para el ${saved.date}`,
          operatorName: currentUser?.name || currentUser?.username || 'Administrador',
          operatorRole: currentUser?.role || 'admin',
          userId,
        }).catch(() => null);
        cloudPushData(userId).catch(() => null);
      }
      return saved;
    } catch (err) {
      console.error('Error guardando lluvia:', err);
      throw err;
    }
  };

  const handleDeleteRainfall = async (id) => {
    if (!userId || !id) return;
    try {
      await deleteRainfallRecord(id);
      markPendingDelete(userId, 'rainfall', id);
      await logActivity({
        action: 'rainfall_deleted',
        description: `Eliminó lectura pluviométrica`,
        operatorName: currentUser?.name || currentUser?.username || 'Administrador',
        operatorRole: currentUser?.role || 'admin',
        userId,
      }).catch(() => null);
      cloudPushData(userId).catch(() => null);
      showToast('Lectura pluviométrica eliminada 🗑️', 'info');
    } catch (err) {
      console.error('Error eliminando lluvia:', err);
      showToast('Error al eliminar registro', 'error');
    }
  };

  const handleOpenNewRain = () => {
    setEditingRainfall(null);
    setIsRainfallModalOpen(true);
  };

  const handleEditRain = (record) => {
    setEditingRainfall(record);
    setIsRainfallModalOpen(true);
  };

  const handleManualSync = async () => {
    if (!userId) return;
    setIsSyncing(true);
    await syncCloudAndLocal(userId, { forceAuthoritative: !hasPendingSync(userId) });
    setIsSyncing(false);
    showToast(`¡Sincronización con el último respaldo de la nube completada! ☁️`, 'success');
  };

  const handleOpenNew = (initialData = null) => {
    if (initialData && typeof initialData === 'object' && !initialData.nativeEvent) {
      setEditingAnimal({
        ...initialData,
        id: undefined
      });
    } else {
      setEditingAnimal(null);
    }
    setIsFormModalOpen(true);
  };

  const handleOpenEdit = (animal) => {
    setEditingAnimal(animal);
    setIsFormModalOpen(true);
  };

  const handleSelectAnimal = (animal) => {
    const fresh = cattle.find(c => c.id === animal.id) || animal;
    setSelectedAnimal(fresh);
    setIsDetailModalOpen(true);
  };

  const handleOpenSell = (animal) => {
    setSellingAnimal(animal);
    setIsSellModalOpen(true);
  };

  const handleOpenDeath = (animal) => {
    setDeathAnimal(animal);
    setIsDeathModalOpen(true);
  };

  const handleOpenAddWeight = (animal) => {
    setWeighingAnimal(animal);
    setIsWeightModalOpen(true);
  };

  // Detección de animales demo cargados
  const demoAnimals = cattle.filter(isDemoAnimal);
  const demoCount = demoAnimals.length;

  const handleDeleteDemoDirect = async () => {
    if (demoCount === 0) return;
    if (window.confirm(`¿Estás seguro de que deseas eliminar los ${demoCount} animales de demostración/ejemplo?\n\nTus animales reales registrados permanecerán 100% seguros e intactos.`)) {
      try {
        const result = await deleteDemoData(userId);
        await cloudPushData(userId).catch(() => null);
        showToast(result.message, 'warning');
      } catch (err) {
        alert('Error al eliminar demo: ' + err.message);
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col transition-colors duration-200">
      
      {/* Notificación de Actualización PWA / Versión */}
      <UpdateNotificationBanner />

      {/* Toast Notification Flotante de Máxima Prioridad */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] max-w-md w-[92%] sm:w-auto animate-fade-in shadow-2xl pointer-events-auto">
          <div className={`px-4 py-3 rounded-2xl text-white flex items-center gap-3 text-xs sm:text-sm font-black border backdrop-blur-md shadow-2xl ${
            (typeof toastMessage === 'object' && (toastMessage.type === 'danger' || toastMessage.type === 'error'))
              ? 'bg-rose-600/95 border-rose-400 text-white shadow-rose-950/40'
              : (typeof toastMessage === 'object' && toastMessage.type === 'warning')
                ? 'bg-amber-600/95 border-amber-400 text-white shadow-amber-950/40'
                : 'bg-emerald-600/95 border-emerald-400 text-white shadow-emerald-950/40'
          }`}>
            {(typeof toastMessage === 'object' && (toastMessage.type === 'danger' || toastMessage.type === 'error')) ? (
              <Trash2 className="w-5 h-5 flex-shrink-0" />
            ) : (typeof toastMessage === 'object' && toastMessage.type === 'warning') ? (
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-100" />
            )}
            <span className="flex-1 font-bold leading-tight">
              {typeof toastMessage === 'string' ? toastMessage : toastMessage.text}
            </span>
            <button 
              onClick={() => setToastMessage(null)}
              className="p-1 hover:bg-white/20 rounded-lg transition shrink-0 cursor-pointer ml-1"
              title="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Navegación Superior y Móvil */}
      <Navbar
        currentView={currentView}
        setCurrentView={setCurrentView}
        onOpenNewAnimal={handleOpenNew}
        onOpenExportImport={() => setIsExportModalOpen(true)}
        onOpenWhatsAppReport={() => setIsWhatsAppModalOpen(true)}
        onOpenWorkers={() => setIsWorkersModalOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        onManualSync={handleManualSync}
        isSyncing={isSyncing}
        isOnline={isOnline}
        activeCattleCount={activeCattleCount}
      />

      {/* Banner Informativo de Modo Demostración Activo */}
      {demoCount > 0 && (
        <div className="max-w-[1600px] w-full mx-auto px-3 sm:px-5 lg:px-6 pt-3">
          <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 via-amber-100/60 to-orange-50 dark:from-amber-950/70 dark:via-amber-900/50 dark:to-orange-950/50 border border-amber-300 dark:border-amber-700/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm font-extrabold text-amber-950 dark:text-amber-200">
                    Modo Demostración Activo
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 border border-amber-400/50">
                    {demoCount} {demoCount === 1 ? 'animal de prueba' : 'animales de prueba'}
                  </span>
                </div>
                <p className="text-[11px] text-amber-800 dark:text-amber-300 truncate">
                  Tienes datos de ejemplo cargados para probar el sistema. Puedes borrarlos en cualquier momento sin afectar tus datos reales.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
              <button
                onClick={handleDeleteDemoDirect}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                title="Eliminar únicamente los animales y pesajes de demostración"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Eliminar Datos Demo</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Contenedor Principal (con espacio inferior seguro para la barra táctil móvil) */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-5 lg:px-6 pt-4 pb-24 sm:py-8 md:pb-10 space-y-5 sm:space-y-6">
        <Suspense fallback={
          <div className="p-12 flex flex-col items-center justify-center text-slate-400 gap-2">
            <div className="w-7 h-7 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
            <span className="text-xs font-bold">Cargando vista...</span>
          </div>
        }>
        
        {currentView === 'dashboard' && (
          <DashboardView
            cattle={cattle}
            weighings={weighings}
            vaccinations={vaccinations}
            audits={audits}
            calendarNotes={calendarNotes}
            onNavigate={setCurrentView}
            onSelectAnimal={handleSelectAnimal}
            onOpenNewAnimal={handleOpenNew}
            onOpenBatchEntry={() => setIsBatchEntryModalOpen(true)}
            onOpenExportImport={() => setIsExportModalOpen(true)}
            onOpenWhatsAppReport={() => setIsWhatsAppModalOpen(true)}
            onOpenChecklist={() => setIsChecklistOpen(true)}
            onOpenGlossary={() => setIsGlossaryOpen(true)}
            onOpenCalendar={() => setIsCalendarOpen(true)}
            onOpenVaccinationModal={() => setIsVaccinationModalOpen(true)}
            onOpenCensusModal={() => setIsCensusModalOpen(true)}
            onDeleteVaccination={handleDeleteVaccination}
            onCompleteBooster={handleCompleteBooster}
            onOpenPartnershipModal={() => setIsPartnershipModalOpen(true)}
            onOpenAddExpense={() => {
              setEditingExpense(null);
              setIsExpenseModalOpen(true);
            }}
            onOpenAddIncome={() => {
              setEditingIncome(null);
              setIsIncomeModalOpen(true);
            }}
            farmExpenses={farmExpenses}
            farmIncomes={farmIncomes}
            milkRecords={milkRecords}
            milkDeliveries={milkDeliveries}
            milkSettlements={milkSettlements}
            paddocks={paddocks}
            userId={userId}
            onRotateBatch={handleRotateBatch}
            rainfall={rainfall}
            onOpenNewRain={handleOpenNewRain}
            onOpenCalving={handleOpenCalving}
            onOpenBranding={handleOpenBranding}
          />
        )}

        {currentView === 'cattle' && (
          <CattleListView
            cattle={cattle}
            weighings={weighings}
            vaccinations={vaccinations}
            onSelectAnimal={handleSelectAnimal}
            onOpenNew={handleOpenNew}
            onOpenNewAnimal={handleOpenNew}
            onOpenBatchEntry={() => setIsBatchEntryModalOpen(true)}
            onOpenEdit={handleOpenEdit}
            onOpenSell={handleOpenSell}
            onOpenDeath={handleOpenDeath}
            onRevertDeath={handleRevertDeath}
            onDelete={handleDeleteAnimal}
            onDeleteAnimal={handleDeleteAnimal}
            onAddWeight={handleOpenAddWeight}
            onOpenAddWeight={handleOpenAddWeight}
            onOpenExportImport={() => setIsExportModalOpen(true)}
            onOpenWhatsAppReport={() => setIsWhatsAppModalOpen(true)}
            onOpenChecklist={() => setIsChecklistOpen(true)}
            onOpenGlossary={() => setIsGlossaryOpen(true)}
            onOpenPartnershipModal={() => setIsPartnershipModalOpen(true)}
            onOpenVaccinationModal={() => setIsVaccinationModalOpen(true)}
            onOpenCensusModal={() => setIsCensusModalOpen(true)}
            onOpenCalving={handleOpenCalving}
            onOpenBranding={handleOpenBranding}
          />
        )}

        {currentView === 'paddocks' && (
          <PaddocksView
            paddocks={paddocks}
            cattle={cattle}
            onSavePaddock={handleSavePaddock}
            onDeletePaddock={handleDeletePaddock}
            onRotateBatch={handleRotateBatch}
            isWorker={isWorker}
            userId={userId}
          />
        )}

        {currentView === 'batches' && (
          <BatchAnalyticsView
            cattle={cattle}
            weighings={weighings}
            onSelectAnimal={handleSelectAnimal}
            onOpenBatchEntry={() => setIsBatchEntryModalOpen(true)}
            onOpenNewAnimal={handleOpenNew}
            onOpenExportImport={() => setIsExportModalOpen(true)}
            onOpenWhatsAppReport={() => setIsWhatsAppModalOpen(true)}
          />
        )}

        {currentView === 'weights' && (
          <WeightsView
            cattle={cattle}
            weighings={weighings}
            onSelectAnimal={handleSelectAnimal}
            onAddWeight={handleOpenAddWeight}
            onDeleteWeight={handleDeleteWeight}
            onNavigate={setCurrentView}
            onOpenGlossary={() => setIsGlossaryOpen(true)}
          />
        )}

        {currentView === 'quickWeigh' && (
          <QuickWeighinView
            cattle={cattle}
            weighings={weighings}
            onSaveBatchWeighings={handleSaveBatchWeighings}
            onSaveBatch={handleSaveBatchWeighings}
            onSelectAnimal={handleSelectAnimal}
            onDeleteWeight={handleDeleteWeight}
            onNavigate={setCurrentView}
            currentUser={currentUser}
            onOpenChecklist={() => setIsChecklistOpen(true)}
            onSaveSanitaryTreatment={handleSaveSanitaryTreatment}
          />
        )}

        {currentView === 'palpation' && (
          <QuickPalpationView
            cattle={cattle}
            palpations={palpations}
            onSavePalpation={handleSavePalpation}
            onSaveBatchPalpations={handleSaveBatchPalpations}
            onSelectAnimal={handleSelectAnimal}
            onNavigate={setCurrentView}
            currentUser={currentUser}
          />
        )}

        {currentView === 'females' && (
          <FemalesView
            cattle={cattle}
            weighings={weighings}
            onSelectAnimal={handleSelectAnimal}
            onOpenNewAnimal={handleOpenNew}
            onNavigate={setCurrentView}
            onOpenPalpation={() => setCurrentView('palpation')}
            onOpenCalving={handleOpenCalving}
          />
        )}

        {currentView === 'finances' && (
          <FinancesView
            cattle={cattle}
            weighings={weighings}
            onSelectAnimal={handleSelectAnimal}
            onRevertSale={handleRevertSale}
            onDeleteAnimal={handleDeleteAnimal}
            onOpenPartnershipModal={() => setIsPartnershipModalOpen(true)}
          />
        )}

        {currentView === 'accounting' && (
          <AccountingView
            cattle={cattle}
            weighings={weighings}
            farmExpenses={farmExpenses}
            farmIncomes={farmIncomes}
            milkSettlements={milkSettlements}
            onOpenAddExpense={(preset = null) => {
              if (preset && typeof preset === 'object' && !preset.nativeEvent) {
                setEditingExpense({ ...preset, id: undefined });
              } else {
                setEditingExpense(null);
              }
              setIsExpenseModalOpen(true);
            }}
            onOpenEditExpense={(exp) => {
              setEditingExpense(exp);
              setIsExpenseModalOpen(true);
            }}
            onSaveExpense={handleSaveFarmExpense}
            onDeleteExpense={handleDeleteFarmExpense}
            onOpenAddIncome={() => {
              setEditingIncome(null);
              setIsIncomeModalOpen(true);
            }}
            onOpenEditIncome={(inc) => {
              setEditingIncome(inc);
              setIsIncomeModalOpen(true);
            }}
            onDeleteIncome={handleDeleteFarmIncome}
            onSelectAnimal={handleSelectAnimal}
          />
        )}

        {currentView === 'dairy' && (
          <DairyView
            cattle={cattle}
            milkRecords={milkRecords}
            milkDeliveries={milkDeliveries}
            dailyMilkLogs={dailyMilkLogs}
            milkSettlements={milkSettlements}
            onSaveMilkRecord={handleSaveMilkRecord}
            onSaveBatchMilkRecords={handleSaveBatchMilkRecords}
            onDeleteMilkRecord={handleDeleteMilkRecord}
            onSaveMilkDelivery={handleSaveMilkDelivery}
            onDeleteMilkDelivery={handleDeleteMilkDelivery}
            onSaveDailyMilkLog={handleSaveDailyMilkLog}
            onDeleteDailyMilkLog={handleDeleteDailyMilkLog}
            onSaveMilkSettlement={handleSaveMilkSettlement}
            onDeleteMilkSettlement={handleDeleteMilkSettlement}
            onSelectAnimal={handleSelectAnimal}
            onOpenNewAnimal={handleOpenNew}
            farmName={currentUser?.farmName || 'Mi Finca Ganadera'}
            currentUser={currentUser}
          />
        )}

        {currentView === 'rainfall' && (
          <RainfallView
            rainfall={rainfall}
            onOpenNewRain={handleOpenNewRain}
            onEditRain={handleEditRain}
            onDeleteRain={handleDeleteRainfall}
            onNavigate={setCurrentView}
            showToast={showToast}
            currentUser={currentUser}
          />
        )}

        {currentView === 'superadmin' && (
          <SuperAdminView
            currentUser={currentUser}
            onNavigate={setCurrentView}
            showToast={showToast}
          />
        )}

        </Suspense>
      </main>

      {/* Barra de Navegación Inferior Táctil (Solo Móvil) */}
      <MobileBottomNav
        currentView={currentView}
        setCurrentView={setCurrentView}
        onOpenNewAnimal={handleOpenNew}
        onOpenBatchEntry={() => setIsBatchEntryModalOpen(true)}
        onOpenCalving={handleOpenCalving}
        onOpenAddExpense={() => {
          setEditingExpense(null);
          setIsExpenseModalOpen(true);
        }}
        onOpenAddIncome={() => {
          setEditingIncome(null);
          setIsIncomeModalOpen(true);
        }}
      />

      {/* MODALES (Se montan bajo demanda al abrirse para no ejecutar cálculos ocultos en cada render) */}
      <Suspense fallback={null}>

      {/* 1. Modal Base de Ficha Técnica / Detalle del Bovino */}
      {isDetailModalOpen && (
        <CattleDetailModal
          isOpen={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          animal={cattle.find(c => String(c.id) === String(selectedAnimal?.id)) || selectedAnimal}
          cattleList={cattle}
          weighings={weighings}
          vaccinations={vaccinations}
          milkRecords={milkRecords}
          onOpenEdit={handleOpenEdit}
          onOpenSell={handleOpenSell}
          onOpenAddWeight={handleOpenAddWeight}
          onOpenDeath={handleOpenDeath}
          onRevertDeath={handleRevertDeath}
          onDelete={handleDeleteAnimal}
          onDeleteWeight={handleDeleteWeight}
          onSelectAnimal={handleSelectAnimal}
          onOpenGlossary={() => setIsGlossaryOpen(true)}
          onOpenCalving={handleOpenCalving}
          onOpenBranding={handleOpenBranding}
          zIndex="z-50"
        />
      )}

      {/* 2. Modales de Acción y Formularios (Con zIndex z-[80] para superponerse siempre por encima de Ficha Técnica) */}
      {isCalvingModalOpen && (
        <CalvingRecordModal
          isOpen={isCalvingModalOpen}
          onClose={() => {
            setIsCalvingModalOpen(false);
            setCalvingMotherAnimal(null);
          }}
          onSave={handleSaveCalving}
          mother={calvingMotherAnimal}
          cattleList={cattle}
          paddocks={paddocks}
          zIndex="z-[80]"
        />
      )}

      {isBrandingModalOpen && (
        <BrandingRecordModal
          isOpen={isBrandingModalOpen}
          onClose={() => {
            setIsBrandingModalOpen(false);
            setBrandingAnimal(null);
          }}
          onSave={handleSaveBranding}
          animal={brandingAnimal}
          cattleList={cattle}
          paddocks={paddocks}
          zIndex="z-[80]"
        />
      )}

      {isFormModalOpen && (
        <CattleFormModal
          isOpen={isFormModalOpen}
          onClose={() => {
            setIsFormModalOpen(false);
            setEditingAnimal(null);
          }}
          onSave={handleSaveAnimal}
          animal={editingAnimal}
          cattleList={cattle}
          zIndex="z-[80]"
        />
      )}

      {isSellModalOpen && (
        <SellModal
          isOpen={isSellModalOpen}
          onClose={() => {
            setIsSellModalOpen(false);
            setSellingAnimal(null);
          }}
          animal={sellingAnimal}
          onConfirmSale={handleConfirmSale}
          zIndex="z-[80]"
        />
      )}

      {isDeathModalOpen && (
        <DeathModal
          isOpen={isDeathModalOpen}
          onClose={() => {
            setIsDeathModalOpen(false);
            setDeathAnimal(null);
          }}
          animal={deathAnimal}
          onConfirmDeath={handleConfirmDeath}
          zIndex="z-[80]"
        />
      )}

      {isWeightModalOpen && (
        <WeightLogModal
          isOpen={isWeightModalOpen}
          onClose={() => {
            setIsWeightModalOpen(false);
            setWeighingAnimal(null);
          }}
          animal={weighingAnimal}
          weighings={weighings}
          onSaveWeight={handleSaveWeight}
          zIndex="z-[80]"
        />
      )}

      {isBatchEntryModalOpen && (
        <BatchEntryModal
          isOpen={isBatchEntryModalOpen}
          onClose={() => setIsBatchEntryModalOpen(false)}
          onSaveBatch={handleSaveBatchCattle}
          cattleList={cattle}
          zIndex="z-[60]"
        />
      )}

      {isPartnershipModalOpen && (
        <PartnershipSettlementModal
          isOpen={isPartnershipModalOpen}
          onClose={() => setIsPartnershipModalOpen(false)}
          cattle={cattle}
          weighings={weighings}
          onConfirmBatchSale={handleConfirmBatchSale}
          zIndex="z-[60]"
        />
      )}

      {isGlossaryOpen && (
        <GlossaryModal
          isOpen={isGlossaryOpen}
          onClose={() => setIsGlossaryOpen(false)}
          zIndex="z-[80]"
        />
      )}

      {isProfileModalOpen && (
        <ProfileModal
          isOpen={isProfileModalOpen}
          onClose={() => setIsProfileModalOpen(false)}
          onOpenWorkers={() => setIsWorkersModalOpen(true)}
          activeCattleCount={activeCattleCount}
          zIndex="z-[60]"
        />
      )}

      {isWorkersModalOpen && (
        <WorkersManagementModal
          isOpen={isWorkersModalOpen}
          onClose={() => setIsWorkersModalOpen(false)}
          zIndex="z-[60]"
        />
      )}

      {isExportModalOpen && (
        <ExportImportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          onDataChanged={() => {}}
          zIndex="z-[60]"
        />
      )}

      {isWhatsAppModalOpen && (
        <WhatsAppReportModal
          isOpen={isWhatsAppModalOpen}
          onClose={() => setIsWhatsAppModalOpen(false)}
          cattle={cattle}
          weighings={weighings}
          farmName={currentUser?.farmName || 'INVENTARIO BOVINO APP'}
          zIndex="z-[60]"
        />
      )}

      {isCalendarOpen && (
        <FarmCalendarModal
          isOpen={isCalendarOpen}
          onClose={() => setIsCalendarOpen(false)}
          cattle={cattle}
          weighings={weighings}
          vaccinations={vaccinations}
          notes={calendarNotes}
          onSaveNote={handleSaveCalendarNote}
          onToggleNote={handleToggleCalendarNote}
          onDeleteNote={handleDeleteCalendarNote}
          onOpenVaccinationModal={() => setIsVaccinationModalOpen(true)}
          zIndex="z-[60]"
        />
      )}

      {/* 3. Modales del Plan Sanitario y Vacunación Oficial FEDEGAN-ICA */}
      {isVaccinationModalOpen && (
        <VaccinationRecordModal
          isOpen={isVaccinationModalOpen}
          onClose={() => setIsVaccinationModalOpen(false)}
          cattle={cattle}
          onSaveVaccination={handleSaveVaccination}
          zIndex="z-[60]"
        />
      )}

      {isCensusModalOpen && (
        <VaccinationCensusModal
          isOpen={isCensusModalOpen}
          onClose={() => setIsCensusModalOpen(false)}
          cattle={cattle}
          vaccinations={vaccinations}
          farmName={currentUser?.farmName || 'Mi Finca Ganadera'}
          farmerName={currentUser?.name || 'Ganadero'}
          onOpenVaccinationModal={() => setIsVaccinationModalOpen(true)}
          zIndex="z-[60]"
        />
      )}

      {/* 4. Modal de Arqueo y Checklist de Inventario en Campo */}
      {isChecklistOpen && (
        <InventoryChecklistModal
          isOpen={isChecklistOpen}
          onClose={() => setIsChecklistOpen(false)}
          cattle={cattle}
          weighings={weighings}
          currentUser={currentUser}
          onSaveSanitaryTreatment={handleSaveSanitaryTreatment}
          onDataChanged={() => {
            markPendingSync(userId, 'audit_' + Date.now());
            cloudPushData(userId);
          }}
          zIndex="z-[60]"
        />
      )}

      {/* 5. Modal de Cambio Obligatorio de Contraseña tras Restablecimiento */}
      {Boolean(currentUser?.mustChangePassword) && (
        <ForcePasswordChangeModal
          isOpen={Boolean(currentUser?.mustChangePassword)}
        />
      )}

      {/* 6. Modales de Contabilidad: Gastos e Ingresos */}
      {isExpenseModalOpen && (
        <ExpenseModal
          isOpen={isExpenseModalOpen}
          onClose={() => {
            setIsExpenseModalOpen(false);
            setEditingExpense(null);
          }}
          onSave={handleSaveFarmExpense}
          expense={editingExpense}
          zIndex="z-[60]"
        />
      )}

      {isIncomeModalOpen && (
        <IncomeModal
          isOpen={isIncomeModalOpen}
          onClose={() => {
            setIsIncomeModalOpen(false);
            setEditingIncome(null);
          }}
          onSave={handleSaveFarmIncome}
          income={editingIncome}
          zIndex="z-[60]"
        />
      )}

      {/* 7. Modal del Pluviómetro Digital & Registro de Lluvias */}
      {isRainfallModalOpen && (
        <RainfallModal
          isOpen={isRainfallModalOpen}
          onClose={() => {
            setIsRainfallModalOpen(false);
            setEditingRainfall(null);
          }}
          onSave={handleSaveRainfall}
          editingRecord={editingRainfall}
          showToast={showToast}
        />
      )}

      </Suspense>
    </div>
  );
}
