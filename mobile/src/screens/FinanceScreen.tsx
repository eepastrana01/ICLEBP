import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Modal as RNModal,
  Pressable,
} from 'react-native';
import { Text, TextInput, TouchableRipple } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS } from '../theme/md3Theme';
import {
  canWriteModule,
  parseLocalDate,
  toIsoDateString,
  formatShortDate,
  formatLempira,
  type FinanzasDatosResponse,
  type FinanzaTransaccion,
  type FinanzaTalonario,
} from '../types/models';
import {
  ScreenHeader,
  ActionButton,
  DatePickerField,
  ConfirmDialog,
  EmptyState,
} from '../components/MD3Components';

const OFFICIAL_INGRESO_CATS = [
  'Misa Dominical',
  'Escuela Dominical',
  'Culto de Jóvenes',
  'Culto de Damas',
  'Culto de Caballeros',
];

export default function FinanceScreen({ onBack }: { onBack?: () => void }) {
  const queryClient = useQueryClient();
  const { user, showToast } = useAuth();
  const isAdmin = user?.rol === 'admin';
  const canWrite = canWriteModule(user, 'finanzas');

  const [tab, setTab] = useState<'ingreso' | 'egreso' | 'talonarios'>('ingreso');
  const [search, setSearch] = useState('');

  // Modal Transacción
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<FinanzaTransaccion | null>(null);
  const [txTipo, setTxTipo] = useState<'ingreso' | 'egreso'>('ingreso');
  const [txFecha, setTxFecha] = useState(toIsoDateString());
  const [txCategoria, setTxCategoria] = useState('Misa Dominical');
  const [txCustomCat, setTxCustomCat] = useState('');
  const [txMonto, setTxMonto] = useState('');
  const [txRecibo, setTxRecibo] = useState('');
  const [txDescripcion, setTxDescripcion] = useState('');
  const [txAsistentes, setTxAsistentes] = useState('');
  const [txComulgantes, setTxComulgantes] = useState('');
  const [txRecibidoPor, setTxRecibidoPor] = useState('');
  const [deleteTx, setDeleteTx] = useState<FinanzaTransaccion | null>(null);

  // Modal Talonario (Admin)
  const [talModalOpen, setTalModalOpen] = useState(false);
  const [talNombre, setTalNombre] = useState('');
  const [talInicio, setTalInicio] = useState('1');
  const [talFin, setTalFin] = useState('100');
  const [talTipo, setTalTipo] = useState<'ingreso' | 'egreso'>('ingreso');
  const [newCatName, setNewCatName] = useState('');
  const [deleteTal, setDeleteTal] = useState<FinanzaTalonario | null>(null);

  const { data, isLoading, refetch, isRefetching } = useQuery<FinanzasDatosResponse>({
    queryKey: ['finanzas'],
    queryFn: async () => (await api.get('/finanzas/datos')).data,
  });

  const transacciones = data?.transacciones || [];
  const talonarios = data?.talonarios || [];
  const categoriasDb = data?.categorias || [];

  const summary = useMemo(() => {
    const now = new Date();
    const cm = now.getMonth();
    const cy = now.getFullYear();
    let saldo = 0;
    let ingMes = 0;
    let egMes = 0;

    transacciones.forEach((tx) => {
      const d = parseLocalDate(tx.fecha);
      const isMonth = d.getMonth() === cm && d.getFullYear() === cy;
      if (tx.tipo === 'ingreso') {
        saldo += tx.monto;
        if (isMonth) ingMes += tx.monto;
      } else {
        saldo -= tx.monto;
        if (isMonth) egMes += tx.monto;
      }
    });

    return { saldo, ingMes, egMes };
  }, [transacciones]);

  const openNewTx = (tipo: 'ingreso' | 'egreso') => {
    setEditingTx(null);
    setTxTipo(tipo);
    setTxFecha(toIsoDateString());
    const activeTal = talonarios.find((t) => t.activo && t.tipo === tipo);
    setTxRecibo(activeTal ? String(activeTal.actual) : '');
    setTxCategoria(
      tipo === 'ingreso'
        ? 'Misa Dominical'
        : categoriasDb[0]?.nombre || 'Gastos Operativos'
    );
    setTxCustomCat('');
    setTxMonto('');
    setTxDescripcion('');
    setTxAsistentes('');
    setTxComulgantes('');
    setTxRecibidoPor(user?.nombre_completo || '');
    setTxModalOpen(true);
  };

  const openEditTx = (tx: FinanzaTransaccion) => {
    setEditingTx(tx);
    setTxTipo(tx.tipo);
    setTxFecha(tx.fecha.split('T')[0]);
    setTxCategoria(tx.categoria);
    setTxCustomCat('');
    setTxMonto(String(tx.monto));
    setTxRecibo(tx.recibo_no || '');
    setTxDescripcion(tx.descripcion || '');
    setTxAsistentes(tx.asistentes ? String(tx.asistentes) : '');
    setTxComulgantes(tx.comulgantes ? String(tx.comulgantes) : '');
    setTxRecibidoPor(tx.recibido_por || '');
    setTxModalOpen(true);
  };

  const saveTxMutation = useMutation({
    mutationFn: async () => {
      const finalCat = txCustomCat.trim() || txCategoria.trim();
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
      setTxModalOpen(false);
      showToast(
        editingTx ? 'Movimiento actualizado' : 'Comprobante registrado',
        'success'
      );
    },
    onError: (err: any) =>
      showToast(err.response?.data?.error || 'Error al guardar transacción', 'error'),
  });

  const deleteTxMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/finanzas/transacciones/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finanzas'] });
      setDeleteTx(null);
      showToast('Transacción eliminada', 'info');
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
      setTalModalOpen(false);
      setTalNombre('');
      showToast('Talonario creado', 'success');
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['finanzas'] });
      setNewCatName('');
      showToast('Categoría agregada', 'success');
    },
    onError: (err: any) =>
      showToast(err.response?.data?.error || 'No se pudo agregar categoría', 'error'),
  });

  const deleteCatMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/finanzas/categorias/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finanzas'] }),
  });

  const filteredTx = useMemo(() => {
    if (tab === 'talonarios') return [];
    const q = search.trim().toLowerCase();
    return transacciones.filter((tx) => {
      if (tx.tipo !== tab) return false;
      if (
        q &&
        !tx.categoria.toLowerCase().includes(q) &&
        !(tx.descripcion || '').toLowerCase().includes(q) &&
        !(tx.recibo_no || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [transacciones, tab, search]);

  const categoryChoices = useMemo(() => {
    const dbNames = categoriasDb.map((c) => c.nombre);
    const base =
      txTipo === 'ingreso'
        ? [...OFFICIAL_INGRESO_CATS, ...dbNames]
        : dbNames.length > 0
        ? dbNames
        : ['Servicios Públicos', 'Mantenimiento', 'Ayuda Social', 'Papelería', 'Otros'];
    return Array.from(new Set(base));
  }, [txTipo, categoriasDb]);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Finanzas"
        subtitle="Tesorería e ingresos congregacionales"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={isRefetching || isLoading} onRefresh={() => { refetch(); }} />
        }
      >
        {/* Tarjeta de Balance Principal */}
        <View style={styles.balanceCard}>
          <Text style={styles.balanceSub}>SALDO ACTUAL EN TESORERÍA</Text>
          <Text style={styles.balanceVal}>{formatLempira(summary.saldo)}</Text>

          <View style={styles.monthSplit}>
            <View style={styles.splitBox}>
              <Text style={styles.splitLbl}>Ingresos (Mes)</Text>
              <Text style={[styles.splitVal, { color: '#6EE7B7' }]}>
                +{formatLempira(summary.ingMes)}
              </Text>
            </View>
            <View style={styles.splitBox}>
              <Text style={styles.splitLbl}>Egresos (Mes)</Text>
              <Text style={[styles.splitVal, { color: '#FDA4AF' }]}>
                -{formatLempira(summary.egMes)}
              </Text>
            </View>
          </View>
        </View>

        {/* Botones Grandes de Registro Rápido */}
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

        {/* Pestañas Segmentadas */}
        <View style={styles.segmented}>
          <TouchableRipple
            borderless
            onPress={() => setTab('ingreso')}
            style={[styles.segBtn, tab === 'ingreso' && styles.segBtnActive]}
          >
            <Text style={[styles.segTxt, tab === 'ingreso' && styles.segTxtActive]}>
              Ingresos
            </Text>
          </TouchableRipple>
          <TouchableRipple
            borderless
            onPress={() => setTab('egreso')}
            style={[styles.segBtn, tab === 'egreso' && styles.segBtnActive]}
          >
            <Text style={[styles.segTxt, tab === 'egreso' && styles.segTxtActive]}>
              Egresos
            </Text>
          </TouchableRipple>
          {isAdmin && (
            <TouchableRipple
              borderless
              onPress={() => setTab('talonarios')}
              style={[styles.segBtn, tab === 'talonarios' && styles.segBtnActive]}
            >
              <Text style={[styles.segTxt, tab === 'talonarios' && styles.segTxtActive]}>
                Ajustes
              </Text>
            </TouchableRipple>
          )}
        </View>

        {tab !== 'talonarios' ? (
          <>
            <TextInput
              mode="outlined"
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar por concepto o N° recibo..."
              style={styles.search}
              outlineStyle={{ borderRadius: 16, borderColor: MD3_COLORS.outlineVariant }}
              left={<TextInput.Icon icon="magnify" />}
              right={search ? <TextInput.Icon icon="close" onPress={() => setSearch('')} /> : null}
            />

            {filteredTx.length === 0 ? (
              <EmptyState
                icon="receipt-text-outline"
                title={`Sin ${tab === 'ingreso' ? 'ingresos' : 'egresos'} registrados`}
                subtitle="Los comprobantes aparecerán ordenados por fecha aquí."
              />
            ) : (
              filteredTx.map((tx) => {
                const isIngreso = tx.tipo === 'ingreso';
                return (
                  <View key={tx.id} style={styles.txCard}>
                    <View style={styles.txRow}>
                      <View
                        style={[
                          styles.txIcon,
                          {
                            backgroundColor: isIngreso ? '#D1FAE5' : '#FFE4E6',
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={isIngreso ? 'arrow-down-bold' : 'arrow-up-bold'}
                          size={22}
                          color={isIngreso ? '#047857' : '#BE123C'}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.txCategory}>{tx.categoria}</Text>
                        <Text style={styles.txMeta}>
                          {formatShortDate(tx.fecha)}
                          {tx.recibo_no ? ` • Recibo #${tx.recibo_no}` : ''}
                        </Text>
                        {tx.descripcion ? (
                          <Text style={styles.txDesc}>{tx.descripcion}</Text>
                        ) : null}
                        {isIngreso && tx.asistentes > 0 ? (
                          <Text style={styles.txStats}>
                            Asistentes: {tx.asistentes} • Comulgantes: {tx.comulgantes}
                          </Text>
                        ) : null}
                      </View>
                      <Text
                        style={[
                          styles.txAmount,
                          { color: isIngreso ? '#047857' : '#BE123C' },
                        ]}
                      >
                        {isIngreso ? '+' : '-'}
                        {formatLempira(tx.monto)}
                      </Text>
                    </View>

                    {canWrite && (
                      <View style={styles.txActions}>
                        <ActionButton
                          label="Editar"
                          icon="pencil-outline"
                          variant="tonal"
                          compact
                          onPress={() => openEditTx(tx)}
                        />
                        <ActionButton
                          label="Eliminar"
                          icon="trash-can-outline"
                          variant="danger"
                          compact
                          onPress={() => setDeleteTx(tx)}
                        />
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </>
        ) : (
          /* Pestaña de Talonarios y Categorías (Admin) */
          <View>
            <View style={styles.sectionBox}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Talonarios de Recibos</Text>
                <ActionButton
                  label="Nuevo"
                  icon="plus"
                  compact
                  onPress={() => setTalModalOpen(true)}
                />
              </View>
              {talonarios.map((tal) => (
                <View key={tal.id} style={styles.talItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.talName}>
                      {tal.nombre} ({tal.tipo.toUpperCase()})
                    </Text>
                    <Text style={styles.talRange}>
                      Del {tal.rango_inicio} al {tal.rango_fin} • Actual: #{tal.actual}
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
                  <TouchableRipple
                    onPress={() => setDeleteTal(tal)}
                    style={{ padding: 8 }}
                  >
                    <MaterialCommunityIcons
                      name="trash-can-outline"
                      size={22}
                      color={MD3_COLORS.error}
                    />
                  </TouchableRipple>
                </View>
              ))}
            </View>

            <View style={styles.sectionBox}>
              <Text style={styles.sectionTitle}>Categorías Financieras</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginVertical: 10 }}>
                <TextInput
                  mode="outlined"
                  value={newCatName}
                  onChangeText={setNewCatName}
                  placeholder="Nueva categoría..."
                  style={{ flex: 1, backgroundColor: '#F8FAFC' }}
                  outlineStyle={{ borderRadius: 14 }}
                />
                <ActionButton
                  label="Agregar"
                  onPress={() => newCatName.trim() && addCatMutation.mutate(newCatName.trim())}
                />
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {categoriasDb.map((cat) => (
                  <View key={cat.id} style={styles.catTagItem}>
                    <Text style={{ fontWeight: '700', fontSize: 14 }}>{cat.nombre}</Text>
                    <Pressable onPress={() => deleteCatMutation.mutate(cat.id)} hitSlop={8}>
                      <MaterialCommunityIcons
                        name="close-circle"
                        size={18}
                        color={MD3_COLORS.error}
                      />
                    </Pressable>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Modal Crear / Editar Transacción */}
      <RNModal
        visible={txModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setTxModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingTx
                  ? 'Editar Comprobante'
                  : txTipo === 'ingreso'
                  ? 'Registrar Ingreso'
                  : 'Registrar Egreso'}
              </Text>
              <Pressable onPress={() => setTxModalOpen(false)} hitSlop={12}>
                <MaterialCommunityIcons
                  name="close"
                  size={26}
                  color={MD3_COLORS.onSurfaceVariant}
                />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <DatePickerField
                label="Fecha del Comprobante"
                value={txFecha}
                onChange={setTxFecha}
              />

              <Text style={styles.label}>Monto en Lempiras (L.)</Text>
              <TextInput
                mode="outlined"
                value={txMonto}
                onChangeText={setTxMonto}
                keyboardType="decimal-pad"
                placeholder="0.00"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.label}>N° de Recibo / Talonario</Text>
              <TextInput
                mode="outlined"
                value={txRecibo}
                onChangeText={setTxRecibo}
                keyboardType="number-pad"
                placeholder="Ej. 104"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.label}>Categoría</Text>
              <View style={styles.catChipsWrap}>
                {categoryChoices.map((c) => {
                  const active = txCategoria === c && !txCustomCat;
                  return (
                    <TouchableRipple
                      key={c}
                      borderless
                      onPress={() => {
                        setTxCategoria(c);
                        setTxCustomCat('');
                      }}
                      style={[styles.catChoice, active && styles.catChoiceActive]}
                    >
                      <Text style={[styles.catChoiceTxt, active && { color: '#FFFFFF' }]}>
                        {c}
                      </Text>
                    </TouchableRipple>
                  );
                })}
              </View>

              <TextInput
                mode="outlined"
                value={txCustomCat}
                onChangeText={setTxCustomCat}
                placeholder="O escribe otra categoría..."
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              {txTipo === 'ingreso' && (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Asistentes</Text>
                    <TextInput
                      mode="outlined"
                      value={txAsistentes}
                      onChangeText={setTxAsistentes}
                      keyboardType="number-pad"
                      placeholder="0"
                      style={styles.input}
                      outlineStyle={{ borderRadius: 16 }}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Comulgantes</Text>
                    <TextInput
                      mode="outlined"
                      value={txComulgantes}
                      onChangeText={setTxComulgantes}
                      keyboardType="number-pad"
                      placeholder="0"
                      style={styles.input}
                      outlineStyle={{ borderRadius: 16 }}
                    />
                  </View>
                </View>
              )}

              <Text style={styles.label}>Descripción o Detalle (Opcional)</Text>
              <TextInput
                mode="outlined"
                value={txDescripcion}
                onChangeText={setTxDescripcion}
                placeholder="Detalle del comprobante..."
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.label}>Recibido / Autorizado por</Text>
              <TextInput
                mode="outlined"
                value={txRecibidoPor}
                onChangeText={setTxRecibidoPor}
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Cancelar"
                  variant="tonal"
                  onPress={() => setTxModalOpen(false)}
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
                      showToast('Ingresa un monto mayor a cero', 'error');
                      return;
                    }
                    saveTxMutation.mutate();
                  }}
                  fullWidth
                />
              </View>
            </View>
          </View>
        </View>
      </RNModal>

      {/* Modal Nuevo Talonario */}
      <RNModal
        visible={talModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTalModalOpen(false)}
      >
        <View style={[styles.modalBackdrop, { justifyContent: 'center', padding: 18 }]}>
          <View style={[styles.modalSheet, { borderRadius: 26 }]}>
            <Text style={[styles.modalTitle, { marginBottom: 14 }]}>Nuevo Talonario</Text>

            <Text style={styles.label}>Nombre del Talonario</Text>
            <TextInput
              mode="outlined"
              value={talNombre}
              onChangeText={setTalNombre}
              placeholder="Ej. Talonario Ingresos #2"
              style={styles.input}
              outlineStyle={{ borderRadius: 16 }}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
              {(['ingreso', 'egreso'] as const).map((tp) => (
                <TouchableRipple
                  key={tp}
                  borderless
                  onPress={() => setTalTipo(tp)}
                  style={[
                    styles.catChoice,
                    { flex: 1, alignItems: 'center' },
                    talTipo === tp && styles.catChoiceActive,
                  ]}
                >
                  <Text style={[styles.catChoiceTxt, talTipo === tp && { color: '#FFFFFF' }]}>
                    {tp === 'ingreso' ? 'Ingresos' : 'Egresos'}
                  </Text>
                </TouchableRipple>
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Desde N°</Text>
                <TextInput
                  mode="outlined"
                  value={talInicio}
                  onChangeText={setTalInicio}
                  keyboardType="number-pad"
                  style={styles.input}
                  outlineStyle={{ borderRadius: 16 }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Hasta N°</Text>
                <TextInput
                  mode="outlined"
                  value={talFin}
                  onChangeText={setTalFin}
                  keyboardType="number-pad"
                  style={styles.input}
                  outlineStyle={{ borderRadius: 16 }}
                />
              </View>
            </View>

            <View style={styles.modalFooter}>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Cancelar"
                  variant="tonal"
                  onPress={() => setTalModalOpen(false)}
                  fullWidth
                />
              </View>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Crear"
                  loading={createTalMutation.isPending}
                  onPress={() => talNombre.trim() && createTalMutation.mutate()}
                  fullWidth
                />
              </View>
            </View>
          </View>
        </View>
      </RNModal>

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
        message={`¿Seguro que deseas eliminar "${deleteTal?.nombre}"?`}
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
  content: { padding: 16, paddingBottom: 40 },
  balanceCard: {
    backgroundColor: MD3_COLORS.primary,
    borderRadius: 24,
    padding: 20,
    marginBottom: 14,
  },
  balanceSub: { color: '#94A3B8', fontSize: 12, fontWeight: '800', letterSpacing: 0.8 },
  balanceVal: { color: '#FFFFFF', fontSize: 30, fontWeight: '900', marginTop: 4 },
  monthSplit: { flexDirection: 'row', gap: 10, marginTop: 16 },
  splitBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: 14,
    padding: 12,
  },
  splitLbl: { color: '#CBD5E1', fontSize: 12, fontWeight: '700' },
  splitVal: { fontSize: 16, fontWeight: '900', marginTop: 3 },
  quickActionRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 16,
    padding: 4,
    marginBottom: 14,
  },
  segBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segBtnActive: { backgroundColor: '#FFFFFF', elevation: 1 },
  segTxt: { fontSize: 14, fontWeight: '700', color: MD3_COLORS.onSurfaceVariant },
  segTxtActive: { fontWeight: '800', color: MD3_COLORS.onSurface },
  search: { backgroundColor: '#FFFFFF', marginBottom: 14, fontSize: 16 },
  txCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 16,
    marginBottom: 10,
  },
  txRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  txIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txCategory: { fontSize: 16, fontWeight: '800', color: MD3_COLORS.onSurface },
  txMeta: { fontSize: 13, fontWeight: '700', color: MD3_COLORS.onSurfaceVariant, marginTop: 2 },
  txDesc: { fontSize: 14, color: MD3_COLORS.textMuted, marginTop: 3 },
  txStats: { fontSize: 12, fontWeight: '700', color: MD3_COLORS.secondary, marginTop: 4 },
  txAmount: { fontSize: 17, fontWeight: '900' },
  txActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  sectionBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 16,
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 17, fontWeight: '900', color: MD3_COLORS.onSurface },
  talItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  talName: { fontSize: 15, fontWeight: '800', color: MD3_COLORS.onSurface },
  talRange: { fontSize: 13, color: MD3_COLORS.onSurfaceVariant, marginTop: 2 },
  activeBadge: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  activeBadgeTxt: { fontSize: 11, fontWeight: '900', color: '#065F46' },
  catTagItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    maxHeight: '92%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 20, fontWeight: '900', color: MD3_COLORS.onSurface },
  label: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.onSurface, marginBottom: 6 },
  input: { backgroundColor: '#F8FAFC', fontSize: 16, marginBottom: 14 },
  catChipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  catChoice: {
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
  },
  catChoiceActive: { backgroundColor: MD3_COLORS.primary, borderColor: MD3_COLORS.primary },
  catChoiceTxt: { fontSize: 14, fontWeight: '700', color: MD3_COLORS.onSurface },
  modalFooter: { flexDirection: 'row', gap: 10, marginTop: 8 },
});
