import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Pressable,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS, SOFT_SHADOW } from '../theme/md3Theme';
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
  FluidInput,
  FluidSegmentedControl,
  SmoothSheet,
  SpringPressable,
  SkeletonList,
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

  const [txSheetOpen, setTxSheetOpen] = useState(false);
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

  const [talSheetOpen, setTalSheetOpen] = useState(false);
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
    setTxSheetOpen(true);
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
    setTxSheetOpen(true);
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
      setTxSheetOpen(false);
      showToast(
        editingTx ? 'Comprobante actualizado' : 'Comprobante registrado',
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
      setTalSheetOpen(false);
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

  const tabOptions = useMemo(() => {
    const base: Array<{ key: 'ingreso' | 'egreso' | 'talonarios'; label: string }> = [
      { key: 'ingreso', label: 'Ingresos' },
      { key: 'egreso', label: 'Egresos' },
    ];
    if (isAdmin) base.push({ key: 'talonarios', label: 'Ajustes' });
    return base;
  }, [isAdmin]);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Finanzas"
        subtitle="Tesorería e ingresos congregacionales"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
            }}
            tintColor={MD3_COLORS.secondary}
          />
        }
      >
        <LinearGradient
          colors={['#0B1120', '#172554', '#1E3A8A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.balanceCard}
        >
          <Text style={styles.balanceSub}>SALDO ACTUAL EN TESORERÍA</Text>
          <Text style={styles.balanceVal}>{formatLempira(summary.saldo)}</Text>

          <View style={styles.monthSplit}>
            <View style={styles.splitBox}>
              <Text style={styles.splitLbl}>Ingresos del Mes</Text>
              <Text style={[styles.splitVal, { color: '#6EE7B7' }]}>
                +{formatLempira(summary.ingMes)}
              </Text>
            </View>
            <View style={styles.splitBox}>
              <Text style={styles.splitLbl}>Egresos del Mes</Text>
              <Text style={[styles.splitVal, { color: '#FDA4AF' }]}>
                -{formatLempira(summary.egMes)}
              </Text>
            </View>
          </View>
        </LinearGradient>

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

        <View style={{ marginBottom: 14 }}>
          <FluidSegmentedControl
            value={tab}
            onChange={setTab}
            options={tabOptions}
          />
        </View>

        {tab !== 'talonarios' ? (
          <>
            <FluidInput
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar concepto o N° recibo..."
              icon="magnify"
              rightIcon={search ? 'close-circle' : undefined}
              onRightPress={() => setSearch('')}
              compact
            />

            {isLoading ? (
              <SkeletonList count={4} />
            ) : filteredTx.length === 0 ? (
              <EmptyState
                icon="receipt-text-outline"
                title={`Sin ${tab === 'ingreso' ? 'ingresos' : 'egresos'} registrados`}
                subtitle="Los comprobantes aparecerán ordenados por fecha aquí."
              />
            ) : (
              filteredTx.map((tx, idx) => {
                const isIngreso = tx.tipo === 'ingreso';
                return (
                  <Animated.View
                    key={tx.id}
                    entering={FadeInDown.duration(260).delay(Math.min(idx, 6) * 32)}
                    layout={LinearTransition.springify().damping(20)}
                    style={[styles.txCard, SOFT_SHADOW]}
                  >
                    <View style={styles.txRow}>
                      <View
                        style={[
                          styles.txIcon,
                          {
                            backgroundColor: isIngreso ? '#ECFDF5' : '#FFF1F2',
                          },
                        ]}
                      >
                        <MaterialCommunityIcons
                          name={isIngreso ? 'arrow-down-left' : 'arrow-top-right'}
                          size={22}
                          color={isIngreso ? '#059669' : '#E11D48'}
                        />
                      </View>
                      <SpringPressable
                        onPress={canWrite ? () => openEditTx(tx) : undefined}
                        style={{ flex: 1 }}
                      >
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
                      </SpringPressable>

                      <View style={{ alignItems: 'flex-end', gap: 8 }}>
                        <Text
                          style={[
                            styles.txAmount,
                            { color: isIngreso ? '#059669' : '#E11D48' },
                          ]}
                        >
                          {isIngreso ? '+' : '-'}
                          {formatLempira(tx.monto)}
                        </Text>

                        {canWrite && (
                          <View style={{ flexDirection: 'row', gap: 6 }}>
                            <SpringPressable
                              haptic
                              onPress={() => openEditTx(tx)}
                              style={styles.miniAction}
                            >
                              <MaterialCommunityIcons
                                name="pencil-outline"
                                size={16}
                                color="#475569"
                              />
                            </SpringPressable>
                            <SpringPressable
                              haptic
                              onPress={() => setDeleteTx(tx)}
                              style={[styles.miniAction, { backgroundColor: '#FFF1F2' }]}
                            >
                              <MaterialCommunityIcons
                                name="trash-can-outline"
                                size={16}
                                color={MD3_COLORS.error}
                              />
                            </SpringPressable>
                          </View>
                        )}
                      </View>
                    </View>
                  </Animated.View>
                );
              })
            )}
          </>
        ) : (
          <View>
            <View style={[styles.sectionBox, SOFT_SHADOW]}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Talonarios Oficiales</Text>
                <ActionButton
                  label="Nuevo"
                  icon="plus"
                  compact
                  onPress={() => setTalSheetOpen(true)}
                />
              </View>
              {talonarios.map((tal, idx) => (
                <View
                  key={tal.id}
                  style={[styles.talItem, idx > 0 && styles.talDivider]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.talName}>
                      {tal.nombre} ({tal.tipo.toUpperCase()})
                    </Text>
                    <Text style={styles.talRange}>
                      Rango {tal.rango_inicio}–{tal.rango_fin} • Actual: #{tal.actual}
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
                  <SpringPressable
                    haptic
                    onPress={() => setDeleteTal(tal)}
                    style={[styles.miniAction, { backgroundColor: '#FFF1F2' }]}
                  >
                    <MaterialCommunityIcons
                      name="trash-can-outline"
                      size={18}
                      color={MD3_COLORS.error}
                    />
                  </SpringPressable>
                </View>
              ))}
            </View>

            <View style={[styles.sectionBox, SOFT_SHADOW]}>
              <Text style={[styles.sectionTitle, { marginBottom: 10 }]}>
                Categorías Personalizadas
              </Text>
              <FluidInput
                value={newCatName}
                onChangeText={setNewCatName}
                placeholder="Nombre de nueva categoría..."
                icon="tag-plus-outline"
                compact
              />
              <ActionButton
                label="Agregar Categoría"
                icon="plus"
                variant="secondary"
                compact
                fullWidth
                onPress={() => newCatName.trim() && addCatMutation.mutate(newCatName.trim())}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                {categoriasDb.map((cat) => (
                  <View key={cat.id} style={styles.catTagItem}>
                    <Text style={{ fontWeight: '700', fontSize: 13.5, color: MD3_COLORS.onSurface }}>
                      {cat.nombre}
                    </Text>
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

      {/* SmoothSheet Transacción */}
      <SmoothSheet
        visible={txSheetOpen}
        onClose={() => setTxSheetOpen(false)}
        title={
          editingTx
            ? 'Editar Comprobante'
            : txTipo === 'ingreso'
            ? 'Registrar Ingreso'
            : 'Registrar Egreso'
        }
        subtitle="Movimiento oficial de tesorería"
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
                  saveTxMutation.mutate();
                }}
                fullWidth
              />
            </View>
          </View>
        }
      >
        <DatePickerField
          label="Fecha del Comprobante"
          value={txFecha}
          onChange={setTxFecha}
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1.2 }}>
            <FluidInput
              label="Monto (L.)"
              value={txMonto}
              onChangeText={setTxMonto}
              keyboardType="decimal-pad"
              placeholder="0.00"
              icon="cash"
            />
          </View>
          <View style={{ flex: 1 }}>
            <FluidInput
              label="N° Recibo"
              value={txRecibo}
              onChangeText={setTxRecibo}
              keyboardType="number-pad"
              placeholder="Ej. 104"
              icon="receipt-text-outline"
            />
          </View>
        </View>

        <Text style={styles.label}>Categoría</Text>
        <View style={styles.catChipsWrap}>
          {categoryChoices.map((c) => {
            const active = txCategoria === c && !txCustomCat;
            return (
              <SpringPressable
                key={c}
                haptic
                onPress={() => {
                  setTxCategoria(c);
                  setTxCustomCat('');
                }}
                style={[styles.catChoice, active && styles.catChoiceActive]}
              >
                <Text style={[styles.catChoiceTxt, active && { color: '#FFFFFF' }]}>
                  {c}
                </Text>
              </SpringPressable>
            );
          })}
        </View>

        <FluidInput
          value={txCustomCat}
          onChangeText={setTxCustomCat}
          placeholder="O escribe otra categoría..."
          icon="tag-outline"
        />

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
              />
            </View>
          </View>
        )}

        <FluidInput
          label="Descripción o Detalle (Opcional)"
          value={txDescripcion}
          onChangeText={setTxDescripcion}
          placeholder="Detalle del comprobante..."
          icon="text-short"
        />

        <FluidInput
          label="Recibido / Autorizado por"
          value={txRecibidoPor}
          onChangeText={setTxRecibidoPor}
          icon="account-check-outline"
        />
      </SmoothSheet>

      {/* SmoothSheet Talonario */}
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
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 40 },
  balanceCard: {
    borderRadius: 28,
    padding: 22,
    marginBottom: 14,
  },
  balanceSub: { color: '#93C5FD', fontSize: 11.5, fontWeight: '800', letterSpacing: 1 },
  balanceVal: { color: '#FFFFFF', fontSize: 32, fontWeight: '900', marginTop: 4, letterSpacing: -0.6 },
  monthSplit: { flexDirection: 'row', gap: 10, marginTop: 16 },
  splitBox: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: 16,
    padding: 12,
  },
  splitLbl: { color: '#CBD5E1', fontSize: 11.5, fontWeight: '600' },
  splitVal: { fontSize: 15, fontWeight: '800', marginTop: 3 },
  quickActionRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  txCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    padding: 16,
    marginBottom: 11,
  },
  txRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  txIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txCategory: { fontSize: 16, fontWeight: '800', color: MD3_COLORS.onSurface },
  txMeta: { fontSize: 12.5, fontWeight: '700', color: MD3_COLORS.textMuted, marginTop: 2 },
  txDesc: { fontSize: 13.5, color: MD3_COLORS.onSurfaceVariant, marginTop: 3 },
  txStats: { fontSize: 12, fontWeight: '700', color: MD3_COLORS.secondary, marginTop: 4 },
  txAmount: { fontSize: 16.5, fontWeight: '900' },
  miniAction: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    padding: 18,
    marginBottom: 14,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 17, fontWeight: '900', color: MD3_COLORS.onSurface },
  talItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  talDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,23,42,0.045)',
  },
  talName: { fontSize: 15, fontWeight: '800', color: MD3_COLORS.onSurface },
  talRange: { fontSize: 12.5, color: MD3_COLORS.textMuted, marginTop: 2 },
  activeBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9,
  },
  activeBadgeTxt: { fontSize: 11, fontWeight: '900', color: '#059669' },
  catTagItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F4F6FA',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  label: { fontSize: 13.5, fontWeight: '800', color: '#334155', marginBottom: 8, marginLeft: 2 },
  catChipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  catChoice: {
    paddingHorizontal: 13,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#F4F6FA',
    justifyContent: 'center',
  },
  catChoiceActive: { backgroundColor: MD3_COLORS.primary },
  catChoiceTxt: { fontSize: 13.5, fontWeight: '700', color: MD3_COLORS.onSurface },
});
