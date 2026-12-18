import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  ScrollView,
  RefreshControl,
  Pressable,
  Share,
  Platform,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS, SOFT_SHADOW } from '../theme/md3Theme';
import {
  MONTH_NAMES,
  canWriteModule,
  parseLocalDate,
  toIsoDateString,
  formatShortDate,
  formatReadableDate,
  formatLempira,
  type FinanzasDatosResponse,
  type FinanzaTransaccion,
  type FinanzaTalonario,
  type FinanzaCategoria,
} from '../types/models';
import {
  ScreenHeader,
  ActionButton,
  DatePickerField,
  ConfirmDialog,
  EmptyState,
  FluidInput,
  FluidSegmentedControl,
  FluidProgressBar,
  SmoothSheet,
  SkeletonList,
} from '../components/MD3Components';
import { shareFinanceReportPdf } from '../lib/pdfGenerator';

// Las 5 fuentes oficiales del talonario físico de Comprobante de Ingresos ICLEBP
const OFFICIAL_INGRESO_SOURCES: Array<{
  label: string;
  short: string;
  icon: string;
}> = [
  { label: 'Misa Dominical', short: 'Misa Dom.', icon: 'church-outline' },
  { label: 'Escuela Dominical', short: 'Esc. Dominical', icon: 'book-open-page-variant-outline' },
  { label: 'Culto de Jóvenes', short: 'Jóvenes', icon: 'account-star-outline' },
  { label: 'Culto de Damas', short: 'Damas', icon: 'flower-tulip-outline' },
  { label: 'Culto de Caballeros', short: 'Caballeros', icon: 'shield-account-outline' },
];

const DEFAULT_EXPENSE_FALLBACKS = [
  'Servicios Públicos',
  'Mantenimiento',
  'Ayuda Social',
  'Papelería',
  'Otros',
];

const BREAKDOWN_COLORS = ['#2563EB', '#059669', '#7C3AED', '#D97706', '#0284C7'];

function formatReceiptCode(val?: string | null): string {
  if (!val) return '';
  const trimmed = String(val).trim();
  if (!trimmed) return '';
  return /^\d+$/.test(trimmed) ? `N° ${trimmed.padStart(6, '0')}` : trimmed;
}

// ==================== MEMOIZED UNIFORM TRANSACTION CARD ====================
const FinanceTxCard = React.memo(function FinanceTxCard({
  tx,
  onSelect,
}: {
  tx: FinanzaTransaccion;
  onSelect: (tx: FinanzaTransaccion) => void;
}) {
  const isIngreso = tx.tipo === 'ingreso';
  const receiptBadge = formatReceiptCode(tx.recibo_no);

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onSelect(tx);
      }}
      style={({ pressed }) => [
        styles.txCard,
        SOFT_SHADOW,
        pressed && { opacity: 0.84, transform: [{ scale: 0.99 }] },
      ]}
    >
      <View
        style={[
          styles.txAccentStripe,
          { backgroundColor: isIngreso ? '#10B981' : '#F43F5E' },
        ]}
      />

      <View style={styles.txCardBody}>
        <View
          style={[
            styles.txIconBox,
            { backgroundColor: isIngreso ? '#ECFDF5' : '#FFF1F2' },
          ]}
        >
          <MaterialCommunityIcons
            name={isIngreso ? 'arrow-bottom-left-thick' : 'arrow-top-right-thick'}
            size={20}
            color={isIngreso ? '#059669' : '#E11D48'}
          />
        </View>

        <View style={styles.txInfoCol}>
          <View style={styles.txTopLine}>
            <Text style={styles.txCategoryText} numberOfLines={1}>
              {tx.categoria}
            </Text>
            <Text
              style={[
                styles.txAmountText,
                { color: isIngreso ? '#059669' : '#E11D48' },
              ]}
            >
              {isIngreso ? '+' : '-'}
              {formatLempira(tx.monto)}
            </Text>
          </View>

          <View style={styles.txBottomLine}>
            <Text style={styles.txDateText}>{formatShortDate(tx.fecha)}</Text>

            {receiptBadge ? (
              <View style={styles.receiptMiniPill}>
                <Text style={styles.receiptMiniText}>{receiptBadge}</Text>
              </View>
            ) : null}

            {isIngreso && tx.asistentes > 0 ? (
              <View style={styles.attendMiniPill}>
                <MaterialCommunityIcons
                  name="account-group-outline"
                  size={12}
                  color="#1D4ED8"
                />
                <Text style={styles.attendMiniText}>{tx.asistentes}</Text>
              </View>
            ) : tx.descripcion ? (
              <Text style={styles.txDescSnippet} numberOfLines={1}>
                • {tx.descripcion}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
});

export default function FinanceScreen({ onBack }: { onBack?: () => void }) {
  const queryClient = useQueryClient();
  const { user, showToast } = useAuth();
  const isAdmin = user?.rol === 'admin';
  const canWrite = canWriteModule(user, 'finanzas');

  const now = useMemo(() => new Date(), []);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number | 'all'>('all');
  const [tab, setTab] = useState<'ingreso' | 'egreso' | 'ajustes'>('ingreso');
  const [settingsSubTab, setSettingsSubTab] = useState<'talonarios' | 'categorias'>('talonarios');

  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Selected Voucher Detail Sheet
  const [detailTx, setDetailTx] = useState<FinanzaTransaccion | null>(null);

  // Create / Edit Transaction Sheet
  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [catPickerOpen, setCatPickerOpen] = useState(false);
  const [catPickerSearch, setCatPickerSearch] = useState('');

  const [editingTx, setEditingTx] = useState<FinanzaTransaccion | null>(null);
  const [txTipo, setTxTipo] = useState<'ingreso' | 'egreso'>('ingreso');
  const [txFecha, setTxFecha] = useState(toIsoDateString());
  const [txCategoria, setTxCategoria] = useState('Misa Dominical');
  const [isOtherIngresoSource, setIsOtherIngresoSource] = useState(false);
  const [txCustomCat, setTxCustomCat] = useState('');
  const [txMonto, setTxMonto] = useState('');
  const [txRecibo, setTxRecibo] = useState('');
  const [txDescripcion, setTxDescripcion] = useState('');
  const [txAsistentes, setTxAsistentes] = useState('');
  const [txComulgantes, setTxComulgantes] = useState('');
  const [txRecibidoPor, setTxRecibidoPor] = useState('');
  const [deleteTx, setDeleteTx] = useState<FinanzaTransaccion | null>(null);

  // Talonarios & Categories Management
  const [talSheetOpen, setTalSheetOpen] = useState(false);
  const [talNombre, setTalNombre] = useState('');
  const [talInicio, setTalInicio] = useState('1');
  const [talFin, setTalFin] = useState('100');
  const [talTipo, setTalTipo] = useState<'ingreso' | 'egreso'>('ingreso');
  const [deleteTal, setDeleteTal] = useState<FinanzaTalonario | null>(null);

  const [catManageSearch, setCatManageSearch] = useState('');
  const [newCatName, setNewCatName] = useState('');
  const [editingCat, setEditingCat] = useState<FinanzaCategoria | null>(null);
  const [editingCatText, setEditingCatText] = useState('');

  const { data, isLoading, refetch, isRefetching } = useQuery<FinanzasDatosResponse>({
    queryKey: ['finanzas'],
    queryFn: async () => (await api.get('/finanzas/datos')).data,
  });

  const transacciones = data?.transacciones || [];
  const talonarios = data?.talonarios || [];
  const categoriasDb = data?.categorias || [];

  // Smart next receipt calculator (matches web FinanceDashboard logic)
  const getSiguienteRecibo = useCallback(
    (tipo: 'ingreso' | 'egreso') => {
      const nums = transacciones
        .filter(
          (t) =>
            t.tipo === tipo &&
            t.recibo_no &&
            !isNaN(parseInt(String(t.recibo_no), 10))
        )
        .map((t) => parseInt(String(t.recibo_no), 10));
      const maxNo = nums.length > 0 ? Math.max(...nums) : 0;
      const sig = maxNo > 0 ? maxNo + 1 : 1;
      const talActivo = talonarios.find((t) => t.tipo === tipo && t.activo);
      if (talActivo) {
        return String(
          Math.max(talActivo.actual || talActivo.rango_inicio || 1, sig)
        );
      }
      return String(sig);
    },
    [transacciones, talonarios]
  );

  const activeTalonarioForTab = useMemo(() => {
    const targetType = tab === 'egreso' ? 'egreso' : 'ingreso';
    return talonarios.find((t) => t.activo && t.tipo === targetType) || null;
  }, [talonarios, tab]);

  const activeTalonarioForForm = useMemo(
    () => talonarios.find((t) => t.activo && t.tipo === txTipo) || null,
    [talonarios, txTipo]
  );

  // Pre-compute global balance + selected period analytics
  const analytics = useMemo(() => {
    let saldoGlobal = 0;
    let ingPeriodo = 0;
    let egPeriodo = 0;
    let asistPeriodo = 0;
    let comulgPeriodo = 0;
    const periodTxs: FinanzaTransaccion[] = [];
    const catTotals: Record<string, number> = {};
    const activeTypeForBreakdown = tab === 'egreso' ? 'egreso' : 'ingreso';

    for (const tx of transacciones) {
      if (tx.tipo === 'ingreso') saldoGlobal += tx.monto;
      else saldoGlobal -= tx.monto;

      const d = parseLocalDate(tx.fecha);
      const matchYear = d.getFullYear() === selectedYear;
      const matchMonth =
        selectedMonth === 'all' || d.getMonth() === selectedMonth;

      if (matchYear && matchMonth) {
        periodTxs.push(tx);
        if (tx.tipo === 'ingreso') {
          ingPeriodo += tx.monto;
          asistPeriodo += tx.asistentes || 0;
          comulgPeriodo += tx.comulgantes || 0;
        } else {
          egPeriodo += tx.monto;
        }

        if (tx.tipo === activeTypeForBreakdown) {
          catTotals[tx.categoria] = (catTotals[tx.categoria] || 0) + tx.monto;
        }
      }
    }

    const totalForPct = Object.values(catTotals).reduce((s, v) => s + v, 0);
    const categoryBreakdown = Object.entries(catTotals)
      .map(([name, amount]) => ({
        name,
        amount,
        pct: totalForPct > 0 ? Math.round((amount / totalForPct) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    return {
      saldoGlobal,
      ingPeriodo,
      egPeriodo,
      netoPeriodo: ingPeriodo - egPeriodo,
      asistPeriodo,
      comulgPeriodo,
      periodTxs,
      categoryBreakdown,
    };
  }, [transacciones, selectedYear, selectedMonth, tab]);

  // Dynamic single-line horizontal category filter pills (only categories present in current tab & period!)
  const activeTabCategoryPills = useMemo(() => {
    if (tab === 'ajustes') return [];
    const counts: Record<string, number> = {};
    let total = 0;
    for (const tx of analytics.periodTxs) {
      if (tx.tipo !== tab) continue;
      total++;
      counts[tx.categoria] = (counts[tx.categoria] || 0) + 1;
    }
    const entries = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ key: name, label: name, count }));

    return [{ key: 'ALL', label: 'Todas', count: total }, ...entries];
  }, [analytics.periodTxs, tab]);

  // Filtered transactions for virtualized FlatList
  const filteredTx = useMemo(() => {
    if (tab === 'ajustes') return [];
    const q = search.trim().toLowerCase();
    return analytics.periodTxs.filter((tx) => {
      if (tx.tipo !== tab) return false;
      if (
        selectedCategoryFilter !== 'ALL' &&
        tx.categoria !== selectedCategoryFilter
      ) {
        return false;
      }
      if (
        q &&
        !tx.categoria.toLowerCase().includes(q) &&
        !(tx.descripcion || '').toLowerCase().includes(q) &&
        !String(tx.recibo_no || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [analytics.periodTxs, tab, selectedCategoryFilter, search]);

  // Clean expense category catalog + top 3 most used expense categories for 1-tap quick chips
  const { allExpenseCategories, topRecentExpenseCategories } = useMemo(() => {
    const officialSet = new Set(OFFICIAL_INGRESO_SOURCES.map((o) => o.label));
    const dbNames = categoriasDb
      .map((c) => c.nombre)
      .filter((n) => !officialSet.has(n));
    const baseList =
      dbNames.length > 0
        ? Array.from(new Set(dbNames))
        : DEFAULT_EXPENSE_FALLBACKS;

    const usageCount: Record<string, number> = {};
    for (const tx of transacciones) {
      if (tx.tipo === 'egreso') {
        usageCount[tx.categoria] = (usageCount[tx.categoria] || 0) + 1;
      }
    }
    const topRecent = [...baseList]
      .sort((a, b) => (usageCount[b] || 0) - (usageCount[a] || 0))
      .slice(0, 3);

    return {
      allExpenseCategories: baseList,
      topRecentExpenseCategories: topRecent,
    };
  }, [categoriasDb, transacciones]);

  const filteredPickerCategories = useMemo(() => {
    const q = catPickerSearch.trim().toLowerCase();
    if (!q) return allExpenseCategories;
    return allExpenseCategories.filter((c) => c.toLowerCase().includes(q));
  }, [allExpenseCategories, catPickerSearch]);

  const filteredManageCategories = useMemo(() => {
    const q = catManageSearch.trim().toLowerCase();
    if (!q) return categoriasDb;
    return categoriasDb.filter((c) => c.nombre.toLowerCase().includes(q));
  }, [categoriasDb, catManageSearch]);

  // Open new transaction form
  const openNewTx = useCallback(
    (tipo: 'ingreso' | 'egreso', template?: FinanzaTransaccion) => {
      setEditingTx(null);
      setTxTipo(tipo);
      setTxFecha(toIsoDateString());
      setTxRecibo(getSiguienteRecibo(tipo));

      if (template) {
        const isOfficial = OFFICIAL_INGRESO_SOURCES.some(
          (o) => o.label === template.categoria
        );
        if (tipo === 'ingreso' && !isOfficial) {
          setIsOtherIngresoSource(true);
          setTxCustomCat(template.categoria);
          setTxCategoria('Misa Dominical');
        } else {
          setIsOtherIngresoSource(false);
          setTxCustomCat('');
          setTxCategoria(template.categoria);
        }
        setTxMonto(String(template.monto));
        setTxDescripcion(template.descripcion || '');
        setTxAsistentes(template.asistentes ? String(template.asistentes) : '');
        setTxComulgantes(template.comulgantes ? String(template.comulgantes) : '');
        setTxRecibidoPor(
          template.recibido_por || (tipo === 'ingreso' ? 'Dilcia Sáenz' : '')
        );
      } else {
        setIsOtherIngresoSource(false);
        setTxCustomCat('');
        setTxCategoria(
          tipo === 'ingreso'
            ? 'Misa Dominical'
            : topRecentExpenseCategories[0] || 'Servicios Públicos'
        );
        setTxMonto('');
        setTxDescripcion('');
        setTxAsistentes('');
        setTxComulgantes('');
        setTxRecibidoPor(
          tipo === 'ingreso' ? 'Dilcia Sáenz' : user?.nombre_completo || ''
        );
      }

      setDetailTx(null);
      setTxSheetOpen(true);
    },
    [getSiguienteRecibo, topRecentExpenseCategories, user]
  );

  const openEditTx = useCallback((tx: FinanzaTransaccion) => {
    setDetailTx(null);
    setEditingTx(tx);
    setTxTipo(tx.tipo);
    setTxFecha(tx.fecha.split('T')[0]);

    const isOfficial = OFFICIAL_INGRESO_SOURCES.some(
      (o) => o.label === tx.categoria
    );
    if (tx.tipo === 'ingreso' && !isOfficial) {
      setIsOtherIngresoSource(true);
      setTxCustomCat(tx.categoria);
      setTxCategoria('Misa Dominical');
    } else {
      setIsOtherIngresoSource(false);
      setTxCustomCat('');
      setTxCategoria(tx.categoria);
    }

    setTxMonto(String(tx.monto));
    setTxRecibo(tx.recibo_no || '');
    setTxDescripcion(tx.descripcion || '');
    setTxAsistentes(tx.asistentes ? String(tx.asistentes) : '');
    setTxComulgantes(tx.comulgantes ? String(tx.comulgantes) : '');
    setTxRecibidoPor(tx.recibido_por || '');
    setTxSheetOpen(true);
  }, []);

  const addQuickAmount = (delta: number) => {
    Haptics.selectionAsync().catch(() => {});
    const curr = parseFloat(txMonto) || 0;
    setTxMonto(String(curr + delta));
  };

  // Share single digital receipt voucher via WhatsApp / system share
  const shareVoucher = (tx: FinanzaTransaccion) => {
    const isIng = tx.tipo === 'ingreso';
    const code = formatReceiptCode(tx.recibo_no) || 'Sin numeración';
    const lines = [
      `COMPROBANTE DE ${isIng ? 'INGRESO' : 'EGRESO'} • ICLEBP`,
      `Iglesia Cristiana Luterana El Buen Pastor`,
      `--------------------------------`,
      `Recibo: ${code}`,
      `Fecha: ${formatReadableDate(tx.fecha)}`,
      `Concepto: ${tx.categoria}`,
      `Monto: ${formatLempira(tx.monto)}`,
    ];
    if (tx.descripcion) lines.push(`Detalle: ${tx.descripcion}`);
    if (isIng && tx.asistentes > 0) {
      lines.push(
        `Asistencia: ${tx.asistentes} personas • Comulgantes: ${tx.comulgantes}`
      );
    }
    if (tx.recibido_por) {
      lines.push(
        `${isIng ? 'Recibido por' : 'Autorizado por'}: ${tx.recibido_por}`
      );
    }
    Share.share({ message: lines.join('\n') });
  };

  // Export official Financial PDF Statement
  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const periodLabel =
        selectedMonth === 'all'
          ? `Año Completo ${selectedYear}`
          : `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;

      await shareFinanceReportPdf({
        periodLabel,
        saldoGlobal: analytics.saldoGlobal,
        ingresosPeriodo: analytics.ingPeriodo,
        egresosPeriodo: analytics.egPeriodo,
        asistentesPeriodo: analytics.asistPeriodo,
        comulgantesPeriodo: analytics.comulgPeriodo,
        categorySummary: analytics.categoryBreakdown,
        transacciones: analytics.periodTxs,
      });
    } catch {
      showToast('No se pudo generar el informe PDF', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  const saveTxMutation = useMutation({
    mutationFn: async () => {
      const finalCat =
        txTipo === 'ingreso' && isOtherIngresoSource
          ? txCustomCat.trim() || 'Otros Ingresos'
          : txCategoria.trim();
      const parsedMonto = parseFloat(txMonto);
      const payload = {
        fecha: txFecha,
        tipo: txTipo,
        categoria: finalCat,
        descripcion: txDescripcion.trim() || null,
        monto: parsedMonto,
        recibo_no: txRecibo.trim() || null,
        asistentes: parseInt(txAsistentes || '0', 10) || 0,
        comulgantes: parseInt(txComulgantes || '0', 10) || 0,
        recibido_por: txRecibidoPor.trim() || null,
      };
      if (editingTx) {
        return api.put(`/finanzas/transacciones/${editingTx.id}`, payload);
      }
      return api.post('/finanzas/transacciones', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finanzas'] });
      setTxSheetOpen(false);
      showToast(
        editingTx ? 'Comprobante actualizado' : 'Comprobante registrado con éxito',
        'success'
      );
    },
    onError: (err: any) =>
      showToast(
        err.response?.data?.error || 'Error al guardar transacción',
        'error'
      ),
  });

  const deleteTxMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/finanzas/transacciones/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finanzas'] });
      setDeleteTx(null);
      setDetailTx(null);
      showToast('Comprobante eliminado', 'info');
    },
    onError: () => showToast('No se pudo eliminar la transacción', 'error'),
  });

  const createTalMutation = useMutation({
    mutationFn: async () => {
      const ini = parseInt(talInicio, 10);
      const fin = parseInt(talFin, 10);
      return api.post('/finanzas/talonarios', {
        nombre: talNombre.trim(),
        inicio: ini,
        fin,
        actual: ini,
        tipo: talTipo,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finanzas'] });
      setTalSheetOpen(false);
      setTalNombre('');
      showToast('Talonario oficial creado', 'success');
    },
    onError: (err: any) =>
      showToast(err.response?.data?.error || 'Error al crear talonario', 'error'),
  });

  const activateTalMutation = useMutation({
    mutationFn: (tal: FinanzaTalonario) =>
      api.put(`/finanzas/talonarios/${tal.id}`, { activo: true, tipo: tal.tipo }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finanzas'] });
      showToast('Talonario activado', 'success');
    },
  });

  const deleteTalMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/finanzas/talonarios/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finanzas'] });
      setDeleteTal(null);
      showToast('Talonario eliminado', 'info');
    },
  });

  const addCatMutation = useMutation({
    mutationFn: (nombre: string) => api.post('/finanzas/categorias', { nombre }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['finanzas'] });
      setNewCatName('');
      if (catPickerOpen && res?.data?.nombre) {
        setTxCategoria(res.data.nombre);
        setCatPickerOpen(false);
        setCatPickerSearch('');
      }
      showToast('Categoría guardada', 'success');
    },
    onError: (err: any) =>
      showToast(err.response?.data?.error || 'No se pudo agregar categoría', 'error'),
  });

  const updateCatMutation = useMutation({
    mutationFn: ({ id, nombre }: { id: number; nombre: string }) =>
      api.put(`/finanzas/categorias/${id}`, { nombre }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finanzas'] });
      setEditingCat(null);
      showToast('Categoría renombrada', 'success');
    },
  });

  const deleteCatMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/finanzas/categorias/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finanzas'] });
      showToast('Categoría eliminada', 'info');
    },
  });

  const tabOptions = useMemo(() => {
    const base: Array<{ key: 'ingreso' | 'egreso' | 'ajustes'; label: string }> = [
      { key: 'ingreso', label: 'Ingresos' },
      { key: 'egreso', label: 'Egresos' },
    ];
    if (isAdmin) base.push({ key: 'ajustes', label: 'Ajustes' });
    return base;
  }, [isAdmin]);

  const periodTitle =
    selectedMonth === 'all'
      ? `Año ${selectedYear}`
      : `${MONTH_NAMES[selectedMonth]} ${selectedYear}`;

  const renderHeader = () => (
    <View>
      {/* Period Bar: Year Stepper + Horizontal Month Strip */}
      <View style={styles.periodTopRow}>
        <View style={[styles.yearStepper, SOFT_SHADOW]}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSelectedYear((y) => y - 1);
            }}
            style={({ pressed }) => [
              styles.yearStepBtn,
              pressed && styles.pressedScale,
            ]}
          >
            <MaterialCommunityIcons
              name="chevron-left"
              size={20}
              color={MD3_COLORS.onSurface}
            />
          </Pressable>
          <Text style={styles.yearStepText}>{selectedYear}</Text>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSelectedYear((y) => y + 1);
            }}
            style={({ pressed }) => [
              styles.yearStepBtn,
              pressed && styles.pressedScale,
            ]}
          >
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color={MD3_COLORS.onSurface}
            />
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.monthStrip}
        >
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSelectedMonth('all');
            }}
            style={[
              styles.monthPill,
              selectedMonth === 'all' && styles.monthPillActive,
            ]}
          >
            <Text
              style={[
                styles.monthPillTxt,
                selectedMonth === 'all' && styles.monthPillTxtActive,
              ]}
            >
              Todo el año
            </Text>
          </Pressable>

          {MONTH_NAMES.map((mName, idx) => {
            const active = selectedMonth === idx;
            return (
              <Pressable
                key={mName}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setSelectedMonth(idx);
                }}
                style={[styles.monthPill, active && styles.monthPillActive]}
              >
                <Text
                  style={[
                    styles.monthPillTxt,
                    active && styles.monthPillTxtActive,
                  ]}
                >
                  {mName.substring(0, 3)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Atmospheric Treasury Hero Card */}
      <LinearGradient
        colors={['#0B1120', '#172554', '#1E3A8A']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.heroCard}
      >
        <View style={styles.heroTopRow}>
          <Text style={styles.heroEyebrow}>SALDO GLOBAL EN CAJA</Text>
          <View
            style={[
              styles.netoPill,
              {
                backgroundColor:
                  analytics.netoPeriodo >= 0
                    ? 'rgba(16, 185, 129, 0.2)'
                    : 'rgba(244, 63, 94, 0.22)',
              },
            ]}
          >
            <Text
              style={[
                styles.netoPillText,
                {
                  color:
                    analytics.netoPeriodo >= 0 ? '#A7F3D0' : '#FECDD3',
                },
              ]}
            >
              {analytics.netoPeriodo >= 0 ? 'Superávit' : 'Déficit'}{' '}
              {formatLempira(Math.abs(analytics.netoPeriodo))}
            </Text>
          </View>
        </View>

        <Text style={styles.heroBalance}>
          {formatLempira(analytics.saldoGlobal)}
        </Text>

        <View style={styles.heroKpiRow}>
          <View style={styles.heroKpiBox}>
            <Text style={styles.heroKpiLabel}>Ingresos ({periodTitle})</Text>
            <Text style={[styles.heroKpiValue, { color: '#6EE7B7' }]}>
              +{formatLempira(analytics.ingPeriodo)}
            </Text>
            {analytics.asistPeriodo > 0 && (
              <Text style={styles.heroKpiMeta}>
                {analytics.asistPeriodo} asist. • {analytics.comulgPeriodo} comulg.
              </Text>
            )}
          </View>

          <View style={styles.heroKpiBox}>
            <Text style={styles.heroKpiLabel}>Egresos ({periodTitle})</Text>
            <Text style={[styles.heroKpiValue, { color: '#FDA4AF' }]}>
              -{formatLempira(analytics.egPeriodo)}
            </Text>
            <Text style={styles.heroKpiMeta}>
              {analytics.periodTxs.length} comprobantes
            </Text>
          </View>
        </View>

        {activeTalonarioForTab && (
          <View style={styles.heroTalonarioFooter}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
              <MaterialCommunityIcons
                name="notebook-check-outline"
                size={15}
                color="#93C5FD"
              />
              <Text style={styles.heroTalText} numberOfLines={1}>
                {activeTalonarioForTab.nombre} ({activeTalonarioForTab.rango_inicio}–
                {activeTalonarioForTab.rango_fin})
              </Text>
            </View>
            <Text style={styles.heroTalNext}>
              Próximo: {formatReceiptCode(String(activeTalonarioForTab.actual))}
            </Text>
          </View>
        )}
      </LinearGradient>

      {/* Primary Action Buttons */}
      {canWrite && (
        <View style={styles.quickActionRow}>
          <View style={{ flex: 1 }}>
            <ActionButton
              label="Nuevo Ingreso"
              icon="plus-circle-outline"
              variant="primary"
              onPress={() => openNewTx('ingreso')}
              fullWidth
            />
          </View>
          <View style={{ flex: 1 }}>
            <ActionButton
              label="Nuevo Egreso"
              icon="minus-circle-outline"
              variant="danger"
              onPress={() => openNewTx('egreso')}
              fullWidth
            />
          </View>
        </View>
      )}

      {/* Main Segmented Control */}
      <View style={{ marginBottom: 12 }}>
        <FluidSegmentedControl
          value={tab}
          onChange={(next) => {
            setTab(next);
            setSelectedCategoryFilter('ALL');
          }}
          options={tabOptions}
        />
      </View>

      {tab !== 'ajustes' && (
        <>
          {/* Collapsible Category Analytics Accordion (Clean & Optional) */}
          {analytics.categoryBreakdown.length > 0 && (
            <View style={[styles.breakdownCard, SOFT_SHADOW]}>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setShowBreakdown((v) => !v);
                }}
                style={styles.breakdownHeader}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={styles.breakdownIconWrap}>
                    <MaterialCommunityIcons
                      name="chart-pie"
                      size={17}
                      color={MD3_COLORS.secondary}
                    />
                  </View>
                  <View>
                    <Text style={styles.breakdownTitle}>
                      Distribución por Concepto ({tab === 'ingreso' ? 'Ingresos' : 'Egresos'})
                    </Text>
                    <Text style={styles.breakdownSub}>
                      {showBreakdown
                        ? 'Toca para contraer el resumen'
                        : `Principal: ${analytics.categoryBreakdown[0].name} (${analytics.categoryBreakdown[0].pct}%)`}
                    </Text>
                  </View>
                </View>
                <MaterialCommunityIcons
                  name={showBreakdown ? 'chevron-up' : 'chevron-down'}
                  size={21}
                  color={MD3_COLORS.textMuted}
                />
              </Pressable>

              {showBreakdown && (
                <View style={styles.breakdownBody}>
                  {analytics.categoryBreakdown.slice(0, 5).map((item, idx) => (
                    <Pressable
                      key={item.name}
                      onPress={() =>
                        setSelectedCategoryFilter((prev) =>
                          prev === item.name ? 'ALL' : item.name
                        )
                      }
                      style={styles.breakdownRow}
                    >
                      <View style={styles.breakdownRowTop}>
                        <Text style={styles.breakdownCatName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={styles.breakdownCatAmt}>
                          {formatLempira(item.amount)} ({item.pct}%)
                        </Text>
                      </View>
                      <FluidProgressBar
                        progress={item.pct}
                        color={BREAKDOWN_COLORS[idx % BREAKDOWN_COLORS.length]}
                        height={6}
                      />
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Search Input */}
          <FluidInput
            value={search}
            onChangeText={setSearch}
            placeholder="Buscar concepto, detalle o N° recibo..."
            icon="magnify"
            rightIcon={search ? 'close-circle' : undefined}
            onRightPress={() => setSearch('')}
            compact
          />

          {/* Single-Line Horizontal Category Filter Pills (Never Crowded!) */}
          {activeTabCategoryPills.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catFilterStrip}
            >
              {activeTabCategoryPills.map((pill) => {
                const active = selectedCategoryFilter === pill.key;
                return (
                  <Pressable
                    key={pill.key}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setSelectedCategoryFilter(pill.key);
                    }}
                    style={[
                      styles.catFilterPill,
                      active && styles.catFilterPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.catFilterText,
                        active && styles.catFilterTextActive,
                      ]}
                    >
                      {pill.label}
                    </Text>
                    <View
                      style={[
                        styles.catFilterBadge,
                        active && styles.catFilterBadgeActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.catFilterBadgeTxt,
                          active && { color: MD3_COLORS.primary },
                        ]}
                      >
                        {pill.count}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}

          {isLoading && <SkeletonList count={4} />}
        </>
      )}

      {/* Organized Settings Sub-Panels (Separated Talonarios vs Categorías) */}
      {tab === 'ajustes' && (
        <View>
          <View style={{ marginBottom: 14 }}>
            <FluidSegmentedControl
              value={settingsSubTab}
              onChange={setSettingsSubTab}
              options={[
                {
                  key: 'talonarios',
                  label: `Talonarios (${talonarios.length})`,
                  icon: 'notebook-outline',
                },
                {
                  key: 'categorias',
                  label: `Categorías (${categoriasDb.length})`,
                  icon: 'tag-multiple-outline',
                },
              ]}
            />
          </View>

          {settingsSubTab === 'talonarios' ? (
            <View style={[styles.sectionBox, SOFT_SHADOW]}>
              <View style={styles.sectionHeaderRow}>
                <View>
                  <Text style={styles.sectionTitle}>Talonarios Correlativos</Text>
                  <Text style={styles.sectionSubtitle}>
                    Control de numeración oficial de comprobantes
                  </Text>
                </View>
                <ActionButton
                  label="Nuevo"
                  icon="plus"
                  compact
                  onPress={() => setTalSheetOpen(true)}
                />
              </View>

              {talonarios.length === 0 ? (
                <Text style={styles.emptyHintText}>
                  No hay talonarios configurados todavía.
                </Text>
              ) : (
                talonarios.map((tal, idx) => {
                  const totalRng = Math.max(1, tal.rango_fin - tal.rango_inicio + 1);
                  const used = Math.max(0, (tal.actual || tal.rango_inicio) - tal.rango_inicio);
                  const pct = Math.min(100, Math.round((used / totalRng) * 100));

                  return (
                    <View
                      key={tal.id}
                      style={[styles.talCardItem, idx > 0 && styles.talDivider]}
                    >
                      <View style={styles.talTopRow}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={styles.talName} numberOfLines={1}>
                              {tal.nombre}
                            </Text>
                            <View
                              style={[
                                styles.talTypeTag,
                                {
                                  backgroundColor:
                                    tal.tipo === 'ingreso' ? '#ECFDF5' : '#FFF1F2',
                                },
                              ]}
                            >
                              <Text
                                style={{
                                  fontSize: 10,
                                  fontWeight: '900',
                                  color:
                                    tal.tipo === 'ingreso' ? '#059669' : '#E11D48',
                                }}
                              >
                                {tal.tipo.toUpperCase()}
                              </Text>
                            </View>
                          </View>
                          <Text style={styles.talRange}>
                            Rango {tal.rango_inicio} – {tal.rango_fin} • Próximo:{' '}
                            {formatReceiptCode(String(tal.actual))}
                          </Text>
                        </View>

                        {tal.activo ? (
                          <View style={styles.activeBadge}>
                            <Text style={styles.activeBadgeTxt}>ACTIVO</Text>
                          </View>
                        ) : (
                          <ActionButton
                            label="Activar"
                            variant="tonal"
                            compact
                            onPress={() => activateTalMutation.mutate(tal)}
                          />
                        )}

                        <Pressable
                          onPress={() => setDeleteTal(tal)}
                          style={styles.iconDeleteBtn}
                        >
                          <MaterialCommunityIcons
                            name="trash-can-outline"
                            size={18}
                            color={MD3_COLORS.error}
                          />
                        </Pressable>
                      </View>

                      <View style={{ marginTop: 8 }}>
                        <FluidProgressBar
                          progress={pct}
                          color={tal.activo ? '#10B981' : '#94A3B8'}
                          height={5}
                        />
                        <Text style={styles.talUsageCaption}>
                          {used} de {totalRng} recibos utilizados ({pct}%)
                        </Text>
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          ) : (
            <View style={[styles.sectionBox, SOFT_SHADOW]}>
              <Text style={styles.sectionTitle}>Catálogo de Categorías de Egreso</Text>
              <Text style={[styles.sectionSubtitle, { marginBottom: 12 }]}>
                Organizadas en lista limpia con búsqueda y edición rápida
              </Text>

              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
                <View style={{ flex: 1 }}>
                  <FluidInput
                    value={newCatName}
                    onChangeText={setNewCatName}
                    placeholder="Nueva categoría (ej. Energía)..."
                    icon="tag-plus-outline"
                    compact
                  />
                </View>
                <ActionButton
                  label="Crear"
                  icon="plus"
                  variant="secondary"
                  compact
                  onPress={() =>
                    newCatName.trim() && addCatMutation.mutate(newCatName.trim())
                  }
                />
              </View>

              {categoriasDb.length > 5 && (
                <FluidInput
                  value={catManageSearch}
                  onChangeText={setCatManageSearch}
                  placeholder="Filtrar categorías existentes..."
                  icon="magnify"
                  rightIcon={catManageSearch ? 'close-circle' : undefined}
                  onRightPress={() => setCatManageSearch('')}
                  compact
                />
              )}

              <View style={styles.cleanCatList}>
                {filteredManageCategories.map((cat, idx) => (
                  <View
                    key={cat.id}
                    style={[
                      styles.cleanCatRow,
                      idx > 0 && styles.talDivider,
                    ]}
                  >
                    <View style={styles.cleanCatDot} />
                    <Text style={styles.cleanCatName} numberOfLines={1}>
                      {cat.nombre}
                    </Text>

                    <Pressable
                      onPress={() => {
                        setEditingCat(cat);
                        setEditingCatText(cat.nombre);
                      }}
                      style={styles.iconEditBtn}
                    >
                      <MaterialCommunityIcons
                        name="pencil-outline"
                        size={17}
                        color="#475569"
                      />
                    </Pressable>

                    <Pressable
                      onPress={() => deleteCatMutation.mutate(cat.id)}
                      style={styles.iconDeleteBtn}
                    >
                      <MaterialCommunityIcons
                        name="trash-can-outline"
                        size={17}
                        color={MD3_COLORS.error}
                      />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          )}
        </View>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Finanzas"
        subtitle={`Tesorería • ${periodTitle}`}
        onBack={onBack}
        rightActionIcon="file-pdf-box"
        rightActionLabel={exportingPdf ? '...' : 'Informe'}
        onRightAction={handleExportPdf}
      />

      <FlatList
        data={tab === 'ajustes' || isLoading ? [] : filteredTx}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => (
          <FinanceTxCard tx={item} onSelect={setDetailTx} />
        )}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        removeClippedSubviews={Platform.OS === 'android'}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
            }}
            tintColor={MD3_COLORS.secondary}
          />
        }
        ListHeaderComponent={renderHeader()}
        ListEmptyComponent={
          tab !== 'ajustes' && !isLoading ? (
            <EmptyState
              icon="receipt-text-outline"
              title={`Sin ${tab === 'ingreso' ? 'ingresos' : 'egresos'} en esta vista`}
              subtitle={
                selectedCategoryFilter !== 'ALL'
                  ? `No hay comprobantes en "${selectedCategoryFilter}" durante ${periodTitle}.`
                  : `No encontramos comprobantes registrados para ${periodTitle}.`
              }
            />
          ) : undefined
        }
      />

      {/* ==================== VOUCHER DETAIL & QUICK ACTIONS SHEET ==================== */}
      <SmoothSheet
        visible={Boolean(detailTx)}
        onClose={() => setDetailTx(null)}
        title={
          detailTx?.tipo === 'ingreso'
            ? 'Comprobante de Ingreso'
            : 'Comprobante de Egreso'
        }
        subtitle={
          detailTx?.recibo_no
            ? `Documento oficial ${formatReceiptCode(detailTx.recibo_no)}`
            : 'Movimiento registrado en tesorería'
        }
      >
        {detailTx && (
          <View>
            <View
              style={[
                styles.voucherBanner,
                {
                  backgroundColor:
                    detailTx.tipo === 'ingreso' ? '#ECFDF5' : '#FFF1F2',
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '800',
                  color: detailTx.tipo === 'ingreso' ? '#059669' : '#E11D48',
                  textTransform: 'uppercase',
                }}
              >
                {detailTx.categoria}
              </Text>
              <Text
                style={{
                  fontSize: 28,
                  fontWeight: '900',
                  color: detailTx.tipo === 'ingreso' ? '#047857' : '#BE123C',
                  marginTop: 4,
                }}
              >
                {detailTx.tipo === 'ingreso' ? '+' : '-'}
                {formatLempira(detailTx.monto)}
              </Text>
              <Text style={{ fontSize: 13, color: '#475569', marginTop: 4, fontWeight: '600' }}>
                {formatReadableDate(detailTx.fecha)}
              </Text>
            </View>

            <View style={styles.voucherMetaBox}>
              {detailTx.recibo_no ? (
                <View style={styles.voucherMetaRow}>
                  <Text style={styles.voucherMetaLbl}>N° de Recibo</Text>
                  <Text style={styles.voucherMetaVal}>
                    {formatReceiptCode(detailTx.recibo_no)}
                  </Text>
                </View>
              ) : null}

              {detailTx.recibido_por ? (
                <View style={styles.voucherMetaRow}>
                  <Text style={styles.voucherMetaLbl}>
                    {detailTx.tipo === 'ingreso' ? 'Recibido por' : 'Autorizado por'}
                  </Text>
                  <Text style={styles.voucherMetaVal}>{detailTx.recibido_por}</Text>
                </View>
              ) : null}

              {detailTx.tipo === 'ingreso' && detailTx.asistentes > 0 ? (
                <View style={styles.voucherMetaRow}>
                  <Text style={styles.voucherMetaLbl}>Asistencia / Santa Cena</Text>
                  <Text style={styles.voucherMetaVal}>
                    {detailTx.asistentes} asist. • {detailTx.comulgantes} comulg.
                  </Text>
                </View>
              ) : null}

              {detailTx.descripcion ? (
                <View style={styles.voucherMetaRow}>
                  <Text style={styles.voucherMetaLbl}>Observaciones</Text>
                  <Text style={styles.voucherMetaVal}>{detailTx.descripcion}</Text>
                </View>
              ) : null}
            </View>

            <View style={{ gap: 10, marginTop: 14 }}>
              <ActionButton
                label="Compartir Comprobante (WhatsApp)"
                icon="share-variant-outline"
                variant="whatsapp"
                fullWidth
                onPress={() => shareVoucher(detailTx)}
              />

              {canWrite && (
                <>
                  <ActionButton
                    label="Usar como Plantilla (Nuevo Recibo)"
                    icon="content-copy"
                    variant="secondary"
                    fullWidth
                    onPress={() => openNewTx(detailTx.tipo, detailTx)}
                  />

                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <ActionButton
                        label="Editar"
                        icon="pencil-outline"
                        variant="tonal"
                        fullWidth
                        onPress={() => openEditTx(detailTx)}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <ActionButton
                        label="Eliminar"
                        icon="trash-can-outline"
                        variant="danger"
                        fullWidth
                        onPress={() => setDeleteTx(detailTx)}
                      />
                    </View>
                  </View>
                </>
              )}
            </View>
          </View>
        )}
      </SmoothSheet>

      {/* ==================== CREATE / EDIT TRANSACTION SHEET (CLEAN & UNCROWDED) ==================== */}
      <SmoothSheet
        visible={txSheetOpen}
        onClose={() => setTxSheetOpen(false)}
        title={
          editingTx
            ? 'Editar Comprobante'
            : txTipo === 'ingreso'
            ? 'Comprobante de Ingreso'
            : 'Comprobante de Egreso'
        }
        subtitle={
          activeTalonarioForForm
            ? `${activeTalonarioForForm.nombre} (Rango ${activeTalonarioForForm.rango_inicio}–${activeTalonarioForForm.rango_fin})`
            : 'Sin talonario activo para este tipo'
        }
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Cancelar"
                variant="tonal"
                onPress={() => setTxSheetOpen(false)}
                fullWidth
              />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Guardar"
                icon="check"
                loading={saveTxMutation.isPending}
                onPress={() => {
                  const m = parseFloat(txMonto);
                  if (!m || m <= 0) {
                    showToast('Ingresa un monto válido mayor a cero', 'error');
                    return;
                  }
                  if (!editingTx && !activeTalonarioForForm) {
                    showToast(
                      'Activa un talonario en la pestaña Ajustes antes de registrar',
                      'error'
                    );
                    return;
                  }
                  if (
                    !editingTx &&
                    activeTalonarioForForm &&
                    txRecibo.trim() &&
                    !isNaN(parseInt(txRecibo, 10))
                  ) {
                    const n = parseInt(txRecibo, 10);
                    if (
                      n < activeTalonarioForForm.rango_inicio ||
                      n > activeTalonarioForForm.rango_fin
                    ) {
                      showToast(
                        `El recibo #${n} está fuera del rango activo (${activeTalonarioForForm.rango_inicio}–${activeTalonarioForForm.rango_fin})`,
                        'error'
                      );
                      return;
                    }
                  }
                  saveTxMutation.mutate();
                }}
                fullWidth
              />
            </View>
          </View>
        }
      >
        {/* 1. COMPACT CATEGORY SELECTOR (NO 30-CHIP WALL!) */}
        {txTipo === 'ingreso' ? (
          <View style={{ marginBottom: 14 }}>
            <Text style={styles.fieldLabel}>Fuente del Ingreso (Según Talonario)</Text>
            <View style={styles.ingresoSourcesGrid}>
              {OFFICIAL_INGRESO_SOURCES.map((src) => {
                const active = !isOtherIngresoSource && txCategoria === src.label;
                return (
                  <Pressable
                    key={src.label}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setIsOtherIngresoSource(false);
                      setTxCategoria(src.label);
                    }}
                    style={[
                      styles.ingresoSourceCell,
                      active && styles.ingresoSourceCellActive,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={src.icon as any}
                      size={18}
                      color={active ? '#FFFFFF' : MD3_COLORS.secondary}
                    />
                    <Text
                      style={[
                        styles.ingresoSourceText,
                        active && { color: '#FFFFFF', fontWeight: '800' },
                      ]}
                      numberOfLines={1}
                    >
                      {src.short}
                    </Text>
                  </Pressable>
                );
              })}

              <Pressable
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setIsOtherIngresoSource(true);
                }}
                style={[
                  styles.ingresoSourceCell,
                  isOtherIngresoSource && styles.ingresoSourceCellActive,
                ]}
              >
                <MaterialCommunityIcons
                  name="plus-circle-outline"
                  size={18}
                  color={isOtherIngresoSource ? '#FFFFFF' : '#059669'}
                />
                <Text
                  style={[
                    styles.ingresoSourceText,
                    isOtherIngresoSource && { color: '#FFFFFF', fontWeight: '800' },
                  ]}
                  numberOfLines={1}
                >
                  Otra fuente
                </Text>
              </Pressable>
            </View>

            {isOtherIngresoSource && (
              <View style={{ marginTop: 10 }}>
                <FluidInput
                  value={txCustomCat}
                  onChangeText={setTxCustomCat}
                  placeholder="Especificar concepto (ej. Ofrenda Especial, Donación)..."
                  icon="tag-edit-outline"
                  compact
                />
              </View>
            )}
          </View>
        ) : (
          <View style={{ marginBottom: 14 }}>
            <Text style={styles.fieldLabel}>Categoría del Gasto</Text>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setCatPickerSearch('');
                setCatPickerOpen(true);
              }}
              style={({ pressed }) => [
                styles.catDropdownBtn,
                pressed && { backgroundColor: '#E8EEF6' },
              ]}
            >
              <View style={styles.catDropdownIcon}>
                <MaterialCommunityIcons
                  name="tag-outline"
                  size={20}
                  color={MD3_COLORS.secondary}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.catDropdownValue} numberOfLines={1}>
                  {txCategoria || 'Seleccionar categoría'}
                </Text>
                <Text style={styles.catDropdownHint}>
                  Toca para buscar entre las {allExpenseCategories.length} categorías
                </Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-down"
                size={21}
                color={MD3_COLORS.textMuted}
              />
            </Pressable>

            {/* At most 3 frequent quick chips for 1-tap speed without crowding */}
            {topRecentExpenseCategories.length > 0 && (
              <View style={styles.recentQuickRow}>
                <Text style={styles.recentQuickLbl}>Frecuentes:</Text>
                {topRecentExpenseCategories.map((cName) => {
                  const active = txCategoria === cName;
                  return (
                    <Pressable
                      key={cName}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setTxCategoria(cName);
                      }}
                      style={[
                        styles.recentQuickChip,
                        active && styles.recentQuickChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.recentQuickTxt,
                          active && { color: '#FFFFFF' },
                        ]}
                        numberOfLines={1}
                      >
                        {cName}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        )}

        {/* 2. AMOUNT + RECEIPT ROW + QUICK AMOUNT CHIPS */}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1.25 }}>
            <FluidInput
              label="Monto (L.)"
              value={txMonto}
              onChangeText={setTxMonto}
              keyboardType="decimal-pad"
              placeholder="0.00"
              icon="cash"
              compact
            />
          </View>
          <View style={{ flex: 1 }}>
            <FluidInput
              label="N° Recibo"
              value={txRecibo}
              onChangeText={setTxRecibo}
              keyboardType="number-pad"
              placeholder="Ej. 105"
              icon="pound"
              compact
            />
          </View>
        </View>

        <View style={styles.quickAmountsRow}>
          {[100, 250, 500, 1000].map((amt) => (
            <Pressable
              key={amt}
              onPress={() => addQuickAmount(amt)}
              style={({ pressed }) => [
                styles.quickAmtChip,
                pressed && styles.pressedScale,
              ]}
            >
              <Text style={styles.quickAmtText}>+L.{amt}</Text>
            </Pressable>
          ))}
          {txMonto ? (
            <Pressable
              onPress={() => setTxMonto('')}
              style={styles.quickAmtClear}
            >
              <Text style={styles.quickAmtClearText}>Limpiar</Text>
            </Pressable>
          ) : null}
        </View>

        {/* 3. DATE PICKER */}
        <DatePickerField
          label="Fecha del Comprobante"
          value={txFecha}
          onChange={setTxFecha}
        />

        {/* 4. PASTORAL ATTENDANCE INTEGRATION (FOR INGRESOS) */}
        {txTipo === 'ingreso' && (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <FluidInput
                label="Asistentes"
                value={txAsistentes}
                onChangeText={setTxAsistentes}
                keyboardType="number-pad"
                placeholder="0"
                icon="account-group-outline"
                compact
              />
            </View>
            <View style={{ flex: 1 }}>
              <FluidInput
                label="Comulgantes"
                value={txComulgantes}
                onChangeText={setTxComulgantes}
                keyboardType="number-pad"
                placeholder="0"
                icon="cup-water"
                compact
              />
            </View>
          </View>
        )}

        {/* 5. DESCRIPTION & RECEIVER */}
        <FluidInput
          label="Descripción o Concepto Detallado (Opcional)"
          value={txDescripcion}
          onChangeText={setTxDescripcion}
          placeholder="Detalle adicional del comprobante..."
          icon="text-short"
          compact
        />

        <FluidInput
          label={txTipo === 'ingreso' ? 'Recibido por (Tesorería)' : 'Autorizado / Pagado a'}
          value={txRecibidoPor}
          onChangeText={setTxRecibidoPor}
          icon="account-check-outline"
          compact
        />
      </SmoothSheet>

      {/* ==================== DEDICATED SEARCHABLE EXPENSE CATEGORY PICKER ==================== */}
      <SmoothSheet
        visible={catPickerOpen}
        onClose={() => setCatPickerOpen(false)}
        title="Seleccionar Categoría"
        subtitle="Busca o elige el concepto del gasto"
      >
        <FluidInput
          value={catPickerSearch}
          onChangeText={setCatPickerSearch}
          placeholder="Escribir para buscar o crear categoría..."
          icon="magnify"
          rightIcon={catPickerSearch ? 'close-circle' : undefined}
          onRightPress={() => setCatPickerSearch('')}
          compact
        />

        {catPickerSearch.trim().length > 1 &&
          !allExpenseCategories.some(
            (c) => c.toLowerCase() === catPickerSearch.trim().toLowerCase()
          ) && (
            <View style={{ marginBottom: 12 }}>
              <ActionButton
                label={
                  isAdmin
                    ? `Guardar y usar "${catPickerSearch.trim()}"`
                    : `Usar "${catPickerSearch.trim()}"`
                }
                icon="plus-circle-outline"
                variant="secondary"
                compact
                fullWidth
                loading={addCatMutation.isPending}
                onPress={() => {
                  const clean = catPickerSearch.trim();
                  if (isAdmin) {
                    addCatMutation.mutate(clean);
                  } else {
                    setTxCategoria(clean);
                    setCatPickerOpen(false);
                    setCatPickerSearch('');
                  }
                }}
              />
            </View>
          )}

        <View style={styles.cleanCatList}>
          {filteredPickerCategories.map((catName, idx) => {
            const selected = txCategoria === catName;
            return (
              <Pressable
                key={catName}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setTxCategoria(catName);
                  setCatPickerOpen(false);
                }}
                style={({ pressed }) => [
                  styles.pickerCatRow,
                  idx > 0 && styles.talDivider,
                  selected && { backgroundColor: '#EFF6FF' },
                  pressed && { backgroundColor: '#F1F5F9' },
                ]}
              >
                <Text
                  style={[
                    styles.pickerCatText,
                    selected && { color: MD3_COLORS.secondary, fontWeight: '900' },
                  ]}
                >
                  {catName}
                </Text>
                {selected && (
                  <MaterialCommunityIcons
                    name="check-circle"
                    size={20}
                    color={MD3_COLORS.secondary}
                  />
                )}
              </Pressable>
            );
          })}
        </View>
      </SmoothSheet>

      {/* ==================== RENAME CATEGORY SHEET ==================== */}
      <SmoothSheet
        visible={Boolean(editingCat)}
        onClose={() => setEditingCat(null)}
        title="Renombrar Categoría"
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Cancelar"
                variant="tonal"
                onPress={() => setEditingCat(null)}
                fullWidth
              />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Guardar"
                icon="check"
                loading={updateCatMutation.isPending}
                onPress={() =>
                  editingCat &&
                  editingCatText.trim() &&
                  updateCatMutation.mutate({
                    id: editingCat.id,
                    nombre: editingCatText.trim(),
                  })
                }
                fullWidth
              />
            </View>
          </View>
        }
      >
        <FluidInput
          label="Nombre de la Categoría"
          value={editingCatText}
          onChangeText={setEditingCatText}
          icon="tag-outline"
        />
      </SmoothSheet>

      {/* ==================== NEW TALONARIO SHEET ==================== */}
      <SmoothSheet
        visible={talSheetOpen}
        onClose={() => setTalSheetOpen(false)}
        title="Nuevo Talonario"
        subtitle="Numeración oficial de recibos"
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Cancelar"
                variant="tonal"
                onPress={() => setTalSheetOpen(false)}
                fullWidth
              />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Crear"
                icon="check"
                loading={createTalMutation.isPending}
                onPress={() => talNombre.trim() && createTalMutation.mutate()}
                fullWidth
              />
            </View>
          </View>
        }
      >
        <FluidInput
          label="Nombre del Talonario"
          value={talNombre}
          onChangeText={setTalNombre}
          placeholder="Ej. Talonario Ingresos #2"
          icon="notebook-outline"
        />

        <View style={{ marginBottom: 14 }}>
          <FluidSegmentedControl
            value={talTipo}
            onChange={setTalTipo}
            options={[
              { key: 'ingreso', label: 'Ingresos' },
              { key: 'egreso', label: 'Egresos' },
            ]}
          />
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <FluidInput
              label="Desde N°"
              value={talInicio}
              onChangeText={setTalInicio}
              keyboardType="number-pad"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FluidInput
              label="Hasta N°"
              value={talFin}
              onChangeText={setTalFin}
              keyboardType="number-pad"
            />
          </View>
        </View>
      </SmoothSheet>

      <ConfirmDialog
        visible={Boolean(deleteTx)}
        title="Eliminar comprobante"
        message="¿Seguro que deseas eliminar esta transacción financiera?"
        confirmLabel="Eliminar"
        danger
        onCancel={() => setDeleteTx(null)}
        onConfirm={() => deleteTx && deleteTxMutation.mutate(deleteTx.id)}
      />

      <ConfirmDialog
        visible={Boolean(deleteTal)}
        title="Eliminar talonario"
        message={`¿Deseas eliminar "${deleteTal?.nombre}"?`}
        confirmLabel="Eliminar"
        danger
        onCancel={() => setDeleteTal(null)}
        onConfirm={() => deleteTal && deleteTalMutation.mutate(deleteTal.id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 60 },
  periodTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  yearStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 3,
    height: 40,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  yearStepBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearStepText: {
    fontSize: 14.5,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    paddingHorizontal: 8,
  },
  monthStrip: {
    gap: 6,
    paddingRight: 4,
  },
  monthPill: {
    height: 38,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthPillActive: {
    backgroundColor: MD3_COLORS.primary,
    borderColor: MD3_COLORS.primary,
  },
  monthPillTxt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: MD3_COLORS.onSurfaceVariant,
  },
  monthPillTxtActive: {
    color: '#FFFFFF',
  },
  heroCard: {
    borderRadius: 24,
    padding: 18,
    marginBottom: 12,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroEyebrow: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  netoPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  netoPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  heroBalance: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    marginTop: 4,
    letterSpacing: -0.5,
  },
  heroKpiRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  heroKpiBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: 15,
    padding: 11,
  },
  heroKpiLabel: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '600',
  },
  heroKpiValue: {
    fontSize: 15,
    fontWeight: '900',
    marginTop: 2,
  },
  heroKpiMeta: {
    color: '#94A3B8',
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 3,
  },
  heroTalonarioFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    gap: 8,
  },
  heroTalText: {
    color: '#CBD5E1',
    fontSize: 11.5,
    fontWeight: '600',
    flex: 1,
  },
  heroTalNext: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '800',
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  breakdownCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    marginBottom: 10,
    overflow: 'hidden',
  },
  breakdownHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  breakdownIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  breakdownTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  breakdownSub: {
    fontSize: 11.5,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    marginTop: 1,
  },
  breakdownBody: {
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,23,42,0.05)',
    gap: 10,
  },
  breakdownRow: {
    gap: 5,
  },
  breakdownRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  breakdownCatName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  breakdownCatAmt: {
    fontSize: 12.5,
    fontWeight: '800',
    color: MD3_COLORS.onSurfaceVariant,
  },
  catFilterStrip: {
    gap: 7,
    paddingBottom: 12,
  },
  catFilterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  catFilterPillActive: {
    backgroundColor: MD3_COLORS.primary,
    borderColor: MD3_COLORS.primary,
  },
  catFilterText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: MD3_COLORS.onSurfaceVariant,
  },
  catFilterTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  catFilterBadge: {
    backgroundColor: '#EEF2F7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 7,
  },
  catFilterBadgeActive: {
    backgroundColor: '#FFFFFF',
  },
  catFilterBadgeTxt: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#475569',
  },
  txCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    marginBottom: 9,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  txAccentStripe: {
    width: 4,
  },
  txCardBody: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 13,
    gap: 11,
  },
  txIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  txInfoCol: {
    flex: 1,
    minWidth: 0,
  },
  txTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  txCategoryText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  txAmountText: {
    fontSize: 15.5,
    fontWeight: '900',
    flexShrink: 0,
  },
  txBottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 4,
  },
  txDateText: {
    fontSize: 12,
    fontWeight: '700',
    color: MD3_COLORS.textMuted,
  },
  receiptMiniPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  receiptMiniText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#475569',
  },
  attendMiniPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  attendMiniText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  txDescSnippet: {
    flex: 1,
    fontSize: 12,
    color: MD3_COLORS.textMuted,
  },
  sectionBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    padding: 16,
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
  },
  sectionSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    marginTop: 2,
  },
  emptyHintText: {
    fontSize: 13.5,
    color: MD3_COLORS.textMuted,
    textAlign: 'center',
    paddingVertical: 16,
  },
  talCardItem: {
    paddingVertical: 12,
  },
  talTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  talDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,23,42,0.05)',
  },
  talName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    flexShrink: 1,
  },
  talTypeTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  talRange: {
    fontSize: 12,
    color: MD3_COLORS.textMuted,
    marginTop: 2,
  },
  talUsageCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: MD3_COLORS.textMuted,
    marginTop: 4,
  },
  activeBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  activeBadgeTxt: {
    fontSize: 10.5,
    fontWeight: '900',
    color: '#059669',
  },
  cleanCatList: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    overflow: 'hidden',
  },
  cleanCatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 13,
    gap: 10,
  },
  cleanCatDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: MD3_COLORS.secondary,
  },
  cleanCatName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  iconEditBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  iconDeleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FFF1F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 8,
    marginLeft: 2,
  },
  ingresoSourcesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  ingresoSourceCell: {
    width: '48%',
    flexGrow: 1,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#F4F6FA',
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.05)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
    gap: 7,
  },
  ingresoSourceCellActive: {
    backgroundColor: MD3_COLORS.primary,
    borderColor: MD3_COLORS.primary,
  },
  ingresoSourceText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  catDropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: MD3_COLORS.inputFill,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(148,163,184,0.18)',
    paddingHorizontal: 13,
    minHeight: 54,
  },
  catDropdownIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  catDropdownValue: {
    fontSize: 15,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  catDropdownHint: {
    fontSize: 11.5,
    color: MD3_COLORS.textMuted,
    marginTop: 1,
  },
  recentQuickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  recentQuickLbl: {
    fontSize: 11.5,
    fontWeight: '700',
    color: MD3_COLORS.textMuted,
    marginRight: 2,
  },
  recentQuickChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: '#F1F5F9',
  },
  recentQuickChipActive: {
    backgroundColor: MD3_COLORS.secondary,
  },
  recentQuickTxt: {
    fontSize: 11.5,
    fontWeight: '700',
    color: MD3_COLORS.onSurfaceVariant,
  },
  quickAmountsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
    marginTop: -2,
  },
  quickAmtChip: {
    flex: 1,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAmtText: {
    fontSize: 12,
    fontWeight: '800',
    color: MD3_COLORS.secondary,
  },
  quickAmtClear: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAmtClearText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
  },
  pickerCatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 14,
  },
  pickerCatText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  voucherBanner: {
    borderRadius: 20,
    padding: 18,
    alignItems: 'center',
    marginBottom: 12,
  },
  voucherMetaBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  voucherMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15,23,42,0.04)',
    gap: 12,
  },
  voucherMetaLbl: {
    fontSize: 12.5,
    fontWeight: '700',
    color: MD3_COLORS.textMuted,
  },
  voucherMetaVal: {
    flex: 1,
    textAlign: 'right',
    fontSize: 13.5,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  pressedScale: {
    opacity: 0.75,
    transform: [{ scale: 0.95 }],
  },
});
