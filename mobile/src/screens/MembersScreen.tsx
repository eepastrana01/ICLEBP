import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Modal as RNModal,
  Pressable,
} from 'react-native';
import { Text, TextInput, TouchableRipple, Switch } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS } from '../theme/md3Theme';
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
} from '../components/MD3Components';

interface MembersScreenProps {
  onNavigate: (module: AppModuleId) => void;
}

export default function MembersScreen({ onNavigate }: MembersScreenProps) {
  const queryClient = useQueryClient();
  const { user, showToast } = useAuth();
  const canWrite = canWriteModule(user, 'miembros');

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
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
      setModalOpen(false);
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
      showToast('Miembro eliminado del directorio', 'info');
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
    setModalOpen(true);
  };

  const openEdit = (m: Miembro) => {
    setEditing(m);
    setNombre(m.nombre);
    setFechaNac(m.fecha_nacimiento ? m.fecha_nacimiento.split('T')[0] : '1980-01-01');
    setCongregacion(m.congregacion || '');
    setBautizado(Boolean(m.bautizado));
    setConfirmado(Boolean(m.confirmado));
    setModalOpen(true);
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
        title="Miembros"
        subtitle={`${miembros.length} hermanos registrados`}
        rightActionIcon={canWrite ? 'account-plus' : 'cake-variant'}
        rightActionLabel={canWrite ? 'Nuevo' : 'Cumpleaños'}
        onRightAction={canWrite ? openCreate : () => onNavigate('cumpleaneros')}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={isRefetching || isLoading} onRefresh={() => { refetch(); }} />
        }
      >
        {/* Resumen de Membresía */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statVal}>{miembros.length}</Text>
            <Text style={styles.statLbl}>Total</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statVal, { color: MD3_COLORS.secondary }]}>
              {bautizadosCount}
            </Text>
            <Text style={styles.statLbl}>Bautizados</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statVal, { color: MD3_COLORS.tertiary }]}>
              {confirmadosCount}
            </Text>
            <Text style={styles.statLbl}>Confirmados</Text>
          </View>
        </View>

        {/* Acceso rápido a Cumpleañeros y Bautismos */}
        <View style={styles.shortcutRow}>
          <TouchableRipple
            borderless
            onPress={() => onNavigate('cumpleaneros')}
            style={[styles.shortcutBtn, { backgroundColor: '#FFF1F2', borderColor: '#FECDD3' }]}
          >
            <View style={styles.shortcutInner}>
              <MaterialCommunityIcons name="cake-variant" size={22} color="#BE123C" />
              <Text style={[styles.shortcutText, { color: '#9F1239' }]}>Cumpleañeros</Text>
            </View>
          </TouchableRipple>

          <TouchableRipple
            borderless
            onPress={() => onNavigate('bautismos')}
            style={[styles.shortcutBtn, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}
          >
            <View style={styles.shortcutInner}>
              <MaterialCommunityIcons name="script-text" size={22} color="#1E3A8A" />
              <Text style={[styles.shortcutText, { color: '#1E3A8A' }]}>Fe de Bautismo</Text>
            </View>
          </TouchableRipple>
        </View>

        <TextInput
          mode="outlined"
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por nombre o sector..."
          style={styles.searchInput}
          outlineStyle={{ borderRadius: 16, borderColor: MD3_COLORS.outlineVariant }}
          left={<TextInput.Icon icon="magnify" />}
          right={search ? <TextInput.Icon icon="close" onPress={() => setSearch('')} /> : null}
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon="account-search-outline"
            title="No se encontraron miembros"
            subtitle="Intenta con otro nombre o registra un nuevo miembro."
          />
        ) : (
          filtered.map((m) => {
            const initials = m.nombre
              .split(' ')
              .slice(0, 2)
              .map((w) => w[0] || '')
              .join('')
              .toUpperCase();

            return (
              <View key={m.id} style={styles.memberCard}>
                <View style={styles.memberMain}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials || 'MB'}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName}>{m.nombre}</Text>
                    <Text style={styles.memberMeta}>
                      Nacimiento: {formatReadableDate(m.fecha_nacimiento)}
                    </Text>
                    {m.congregacion ? (
                      <Text style={styles.memberSector}>Sector: {m.congregacion}</Text>
                    ) : null}

                    <View style={styles.badgesRow}>
                      {m.bautizado && (
                        <View style={[styles.badge, { backgroundColor: '#DBEAFE' }]}>
                          <Text style={[styles.badgeTxt, { color: '#1E3A8A' }]}>Bautizado</Text>
                        </View>
                      )}
                      {m.confirmado && (
                        <View style={[styles.badge, { backgroundColor: '#D1FAE5' }]}>
                          <Text style={[styles.badgeTxt, { color: '#065F46' }]}>Confirmado</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>

                {canWrite && (
                  <View style={styles.cardActions}>
                    <ActionButton
                      label="Editar"
                      icon="pencil-outline"
                      variant="tonal"
                      compact
                      onPress={() => openEdit(m)}
                    />
                    <ActionButton
                      label="Eliminar"
                      icon="trash-can-outline"
                      variant="danger"
                      compact
                      onPress={() => setDeleteTarget(m)}
                    />
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Modal Formulario Miembro */}
      <RNModal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editing ? 'Editar Miembro' : 'Registrar Miembro'}
              </Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={12}>
                <MaterialCommunityIcons
                  name="close"
                  size={26}
                  color={MD3_COLORS.onSurfaceVariant}
                />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>Nombre Completo</Text>
              <TextInput
                mode="outlined"
                value={nombre}
                onChangeText={setNombre}
                placeholder="Ej. María Elena Rodríguez"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <DatePickerField
                label="Fecha de Nacimiento"
                value={fechaNac}
                onChange={setFechaNac}
                minYear={1920}
                maxYear={new Date().getFullYear()}
              />

              <Text style={styles.label}>Congregación o Sector</Text>
              <TextInput
                mode="outlined"
                value={congregacion}
                onChangeText={setCongregacion}
                placeholder="Ej. Colonia Unión / Damas / Jóvenes"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Pressable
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
              </Pressable>

              <Pressable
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
              </Pressable>
            </ScrollView>

            <View style={styles.modalFooter}>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Cancelar"
                  variant="tonal"
                  onPress={() => setModalOpen(false)}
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
                      showToast('Escribe el nombre completo del miembro', 'error');
                      return;
                    }
                    saveMutation.mutate();
                  }}
                  fullWidth
                />
              </View>
            </View>
          </View>
        </View>
      </RNModal>

      <ConfirmDialog
        visible={Boolean(deleteTarget)}
        title="Eliminar miembro"
        message={`¿Seguro que deseas retirar a "${deleteTarget?.nombre}" del directorio?`}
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
  content: { padding: 16, paddingBottom: 40 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    paddingVertical: 14,
    alignItems: 'center',
  },
  statVal: { fontSize: 22, fontWeight: '900', color: MD3_COLORS.onSurface },
  statLbl: { fontSize: 12, fontWeight: '700', color: MD3_COLORS.onSurfaceVariant, marginTop: 2 },
  shortcutRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  shortcutBtn: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  shortcutInner: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  shortcutText: { fontSize: 14, fontWeight: '800' },
  searchInput: { backgroundColor: '#FFFFFF', marginBottom: 14, fontSize: 16 },
  memberCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 16,
    marginBottom: 10,
  },
  memberMain: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: MD3_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  memberName: { fontSize: 17, fontWeight: '800', color: MD3_COLORS.onSurface },
  memberMeta: { fontSize: 14, color: MD3_COLORS.onSurfaceVariant, marginTop: 3 },
  memberSector: { fontSize: 13, fontWeight: '700', color: MD3_COLORS.textMuted, marginTop: 2 },
  badgesRow: { flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeTxt: { fontSize: 12, fontWeight: '800' },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 21, fontWeight: '900', color: MD3_COLORS.onSurface },
  label: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.onSurface, marginBottom: 6 },
  input: { backgroundColor: '#F8FAFC', fontSize: 16, marginBottom: 14 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 12,
  },
  switchTitle: { fontSize: 16, fontWeight: '800', color: MD3_COLORS.onSurface },
  switchSub: { fontSize: 13, color: MD3_COLORS.onSurfaceVariant, marginTop: 2 },
  modalFooter: { flexDirection: 'row', gap: 10, marginTop: 8 },
});
