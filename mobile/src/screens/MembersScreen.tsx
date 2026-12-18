import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  FlatList,
  RefreshControl,
  Platform,
} from 'react-native';
import { Text, Switch } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS, SOFT_SHADOW } from '../theme/md3Theme';
import {
  canWriteModule,
  formatReadableDate,
  toIsoDateString,
  type Miembro,
  type AppModuleId,
} from '../types/models';
import {
  ScreenHeader,
  ActionButton,
  DatePickerField,
  ConfirmDialog,
  EmptyState,
  FluidInput,
  SmoothSheet,
  SpringPressable,
  SkeletonList,
} from '../components/MD3Components';

interface MembersScreenProps {
  onNavigate: (module: AppModuleId) => void;
}

export default function MembersScreen({ onNavigate }: MembersScreenProps) {
  const queryClient = useQueryClient();
  const { user, showToast } = useAuth();
  const canWrite = canWriteModule(user, 'miembros');

  const [search, setSearch] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Miembro | null>(null);

  const [nombre, setNombre] = useState('');
  const [fechaNac, setFechaNac] = useState('1980-01-01');
  const [congregacion, setCongregacion] = useState('Colonia Unión');
  const [bautizado, setBautizado] = useState(true);
  const [confirmado, setConfirmado] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Miembro | null>(null);

  const {
    data: miembros = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<Miembro[]>({
    queryKey: ['miembros'],
    queryFn: async () => (await api.get('/miembros')).data,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        nombre: nombre.trim(),
        fecha_nacimiento: fechaNac,
        congregacion: congregacion.trim(),
        bautizado,
        confirmado,
      };
      if (editing) {
        return api.put(`/miembros/${editing.id}`, payload);
      }
      return api.post('/miembros', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['miembros'] });
      setSheetOpen(false);
      showToast(editing ? 'Miembro actualizado' : 'Miembro registrado', 'success');
    },
    onError: (err: any) =>
      showToast(err.response?.data?.error || 'Error al guardar miembro', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/miembros/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['miembros'] });
      setDeleteTarget(null);
      showToast('Miembro retirado del directorio', 'info');
    },
    onError: () => showToast('No se pudo eliminar el miembro', 'error'),
  });

  const openCreate = () => {
    setEditing(null);
    setNombre('');
    setFechaNac(toIsoDateString());
    setCongregacion('Colonia Unión');
    setBautizado(true);
    setConfirmado(false);
    setSheetOpen(true);
  };

  const openEdit = (m: Miembro) => {
    setEditing(m);
    setNombre(m.nombre);
    setFechaNac(m.fecha_nacimiento ? m.fecha_nacimiento.split('T')[0] : '1980-01-01');
    setCongregacion(m.congregacion || '');
    setBautizado(Boolean(m.bautizado));
    setConfirmado(Boolean(m.confirmado));
    setSheetOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return miembros;
    return miembros.filter(
      (m) =>
        m.nombre.toLowerCase().includes(q) ||
        (m.congregacion || '').toLowerCase().includes(q)
    );
  }, [miembros, search]);

  const bautizadosCount = useMemo(() => miembros.filter((m) => m.bautizado).length, [miembros]);
  const confirmadosCount = useMemo(() => miembros.filter((m) => m.confirmado).length, [miembros]);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Comunidad"
        subtitle={`${miembros.length} miembros en el directorio`}
        rightActionIcon={canWrite ? 'account-plus-outline' : 'cake-variant-outline'}
        rightActionLabel={canWrite ? 'Nuevo' : 'Cumpleaños'}
        onRightAction={canWrite ? openCreate : () => onNavigate('cumpleaneros')}
      />

      <FlatList
        data={isLoading ? [] : filtered}
        keyExtractor={(item) => String(item.id)}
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
        ListHeaderComponent={
          <View>
            {/* Sub-navegación rápida de Comunidad */}
            <View style={styles.subNavRow}>
              <SpringPressable
                haptic
                onPress={() => onNavigate('cumpleaneros')}
                style={[styles.subNavCard, SOFT_SHADOW]}
              >
                <View style={[styles.subNavIcon, { backgroundColor: '#FFF1F2' }]}>
                  <MaterialCommunityIcons name="cake-variant" size={20} color="#E11D48" />
                </View>
                <Text style={styles.subNavTitle}>Cumpleaños</Text>
              </SpringPressable>

              <SpringPressable
                haptic
                onPress={() => onNavigate('bautismos')}
                style={[styles.subNavCard, SOFT_SHADOW]}
              >
                <View style={[styles.subNavIcon, { backgroundColor: '#EFF6FF' }]}>
                  <MaterialCommunityIcons name="script-text" size={20} color="#1D4ED8" />
                </View>
                <Text style={styles.subNavTitle}>Bautismos</Text>
              </SpringPressable>

              <SpringPressable
                haptic
                onPress={() => onNavigate('equipo')}
                style={[styles.subNavCard, SOFT_SHADOW]}
              >
                <View style={[styles.subNavIcon, { backgroundColor: '#F5F3FF' }]}>
                  <MaterialCommunityIcons name="shield-account" size={20} color="#7C3AED" />
                </View>
                <Text style={styles.subNavTitle}>Equipo</Text>
              </SpringPressable>
            </View>

            {/* Estadísticas limpias */}
            <View style={[styles.statsBar, SOFT_SHADOW]}>
              <View style={styles.statCol}>
                <Text style={styles.statVal}>{miembros.length}</Text>
                <Text style={styles.statLbl}>Total</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCol}>
                <Text style={[styles.statVal, { color: MD3_COLORS.secondary }]}>
                  {bautizadosCount}
                </Text>
                <Text style={styles.statLbl}>Bautizados</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statCol}>
                <Text style={[styles.statVal, { color: MD3_COLORS.tertiary }]}>
                  {confirmadosCount}
                </Text>
                <Text style={styles.statLbl}>Confirmados</Text>
              </View>
            </View>

            <FluidInput
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar miembro o sector..."
              icon="magnify"
              rightIcon={search ? 'close-circle' : undefined}
              onRightPress={() => setSearch('')}
            />

            {isLoading && <SkeletonList count={4} />}
          </View>
        }
        ListEmptyComponent={
          !isLoading ? (
            <EmptyState
              icon="account-search-outline"
              title="Sin resultados"
              subtitle="Intenta buscar con otro nombre o registra un nuevo miembro."
            />
          ) : undefined
        }
        renderItem={({ item: m }) => {
          const initials = m.nombre
            .split(' ')
            .slice(0, 2)
            .map((w) => w[0] || '')
            .join('')
            .toUpperCase();

          return (
            <View>
              <SpringPressable
                onPress={canWrite ? () => openEdit(m) : undefined}
                scaleDown={0.984}
                style={[styles.memberCard, SOFT_SHADOW]}
              >
                <View style={styles.memberMain}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials || 'MB'}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.memberName}>{m.nombre}</Text>
                    <Text style={styles.memberMeta}>
                      {formatReadableDate(m.fecha_nacimiento)}
                      {m.congregacion ? ` • ${m.congregacion}` : ''}
                    </Text>

                    <View style={styles.badgesRow}>
                      {m.bautizado && (
                        <View style={[styles.badge, { backgroundColor: '#EFF6FF' }]}>
                          <Text style={[styles.badgeTxt, { color: '#1D4ED8' }]}>
                            Bautizado
                          </Text>
                        </View>
                      )}
                      {m.confirmado && (
                        <View style={[styles.badge, { backgroundColor: '#ECFDF5' }]}>
                          <Text style={[styles.badgeTxt, { color: '#059669' }]}>
                            Confirmado
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {canWrite && (
                    <View style={{ gap: 6 }}>
                      <SpringPressable
                        haptic
                        onPress={() => openEdit(m)}
                        style={styles.miniAction}
                      >
                        <MaterialCommunityIcons
                          name="pencil-outline"
                          size={18}
                          color="#475569"
                        />
                      </SpringPressable>
                      <SpringPressable
                        haptic
                        onPress={() => setDeleteTarget(m)}
                        style={[styles.miniAction, { backgroundColor: '#FFF1F2' }]}
                      >
                        <MaterialCommunityIcons
                          name="trash-can-outline"
                          size={18}
                          color={MD3_COLORS.error}
                        />
                      </SpringPressable>
                    </View>
                  )}
                </View>
              </SpringPressable>
            </View>
          );
        }}
      />

      <SmoothSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? 'Editar Miembro' : 'Nuevo Miembro'}
        subtitle="Expediente del directorio congregacional"
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Cancelar"
                variant="tonal"
                onPress={() => setSheetOpen(false)}
                fullWidth
              />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Guardar"
                icon="check"
                loading={saveMutation.isPending}
                onPress={() => {
                  if (!nombre.trim()) {
                    showToast('Ingresa el nombre completo del miembro', 'error');
                    return;
                  }
                  saveMutation.mutate();
                }}
                fullWidth
              />
            </View>
          </View>
        }
      >
        <FluidInput
          label="Nombre Completo"
          value={nombre}
          onChangeText={setNombre}
          placeholder="Ej. María Elena Rodríguez"
          icon="account-outline"
        />

        <DatePickerField
          label="Fecha de Nacimiento"
          value={fechaNac}
          onChange={setFechaNac}
          minYear={1920}
          maxYear={new Date().getFullYear()}
        />

        <FluidInput
          label="Congregación o Sector"
          value={congregacion}
          onChangeText={setCongregacion}
          placeholder="Ej. Colonia Unión / Damas / Jóvenes"
          icon="map-marker-outline"
        />

        <SpringPressable
          haptic
          onPress={() => setBautizado((v) => !v)}
          style={styles.switchRow}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Miembro Bautizado</Text>
            <Text style={styles.switchSub}>Ha recibido el Santo Bautismo</Text>
          </View>
          <Switch
            value={bautizado}
            onValueChange={setBautizado}
            color={MD3_COLORS.secondary}
          />
        </SpringPressable>

        <SpringPressable
          haptic
          onPress={() => setConfirmado((v) => !v)}
          style={styles.switchRow}
        >
          <View style={{ flex: 1 }}>
            <Text style={styles.switchTitle}>Miembro Confirmado</Text>
            <Text style={styles.switchSub}>Confirmó su fe en la congregación</Text>
          </View>
          <Switch
            value={confirmado}
            onValueChange={setConfirmado}
            color={MD3_COLORS.tertiary}
          />
        </SpringPressable>
      </SmoothSheet>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Eliminar miembro"
        message={`¿Deseas retirar a "${deleteTarget?.nombre}" del directorio?`}
        confirmLabel="Eliminar"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 120 },
  subNavRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  subNavCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  subNavIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  subNavTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  statsBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    paddingVertical: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  statCol: { flex: 1, alignItems: 'center' },
  statDivider: { width: 1, backgroundColor: 'rgba(15,23,42,0.06)' },
  statVal: { fontSize: 21, fontWeight: '900', color: MD3_COLORS.onSurface },
  statLbl: { fontSize: 12, fontWeight: '700', color: MD3_COLORS.textMuted, marginTop: 2 },
  memberCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    padding: 16,
    marginBottom: 11,
  },
  memberMain: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 17,
    backgroundColor: MD3_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  memberName: { fontSize: 16.5, fontWeight: '800', color: MD3_COLORS.onSurface },
  memberMeta: { fontSize: 13, fontWeight: '600', color: MD3_COLORS.textMuted, marginTop: 2 },
  badgesRow: { flexDirection: 'row', gap: 6, marginTop: 7, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8 },
  badgeTxt: { fontSize: 11.5, fontWeight: '800' },
  miniAction: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F4F6FA',
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
  },
  switchTitle: { fontSize: 15.5, fontWeight: '800', color: MD3_COLORS.onSurface },
  switchSub: { fontSize: 12.5, color: MD3_COLORS.textMuted, marginTop: 2 },
});
