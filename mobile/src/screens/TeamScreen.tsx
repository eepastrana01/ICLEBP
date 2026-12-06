import React, { useState } from 'react';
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
import { canWriteModule, type MiembroEquipo } from '../types/models';
import { ScreenHeader, ActionButton } from '../components/MD3Components';

const NIVELES_META: Record<
  number,
  { titulo: string; subtitulo: string; icon: string; color: string; bg: string }
> = {
  1: {
    titulo: 'Liderazgo Pastoral',
    subtitulo: 'Pastores principales y dirección espiritual',
    icon: 'star-circle',
    color: '#B45309',
    bg: '#FEF3C7',
  },
  2: {
    titulo: 'Presidencia de Congregación',
    subtitulo: 'Presidencia y enlace congregacional',
    icon: 'shield-check',
    color: '#1E3A8A',
    bg: '#DBEAFE',
  },
  3: {
    titulo: 'Directiva Oficial',
    subtitulo: 'Administración, secretaría, tesorería y fiscalía',
    icon: 'briefcase-outline',
    color: '#0F172A',
    bg: '#E2E8F0',
  },
  4: {
    titulo: 'Coordinadores de Ministerios',
    subtitulo: 'Líderes de grupos y ministerios congregacionales',
    icon: 'account-group',
    color: '#047857',
    bg: '#D1FAE5',
  },
  5: {
    titulo: 'Cuerpo de Vocales',
    subtitulo: 'Vocales y apoyo al consejo pastoral',
    icon: 'microphone-outline',
    color: '#0369A1',
    bg: '#E0F2FE',
  },
  6: {
    titulo: 'Soporte y Logística',
    subtitulo: 'Infraestructura técnica, tecnología y operaciones',
    icon: 'wrench-outline',
    color: '#6D28D9',
    bg: '#EDE9FE',
  },
};

export default function TeamScreen({ onBack }: { onBack: () => void }) {
  const queryClient = useQueryClient();
  const { user, showToast } = useAuth();
  const canWrite = canWriteModule(user, 'equipo');

  const [editing, setEditing] = useState<MiembroEquipo | null>(null);
  const [nombre, setNombre] = useState('');
  const [cargo, setCargo] = useState('');

  const {
    data: equipo = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<MiembroEquipo[]>({
    queryKey: ['equipo'],
    queryFn: async () => (await api.get('/equipo')).data,
  });

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!editing) return;
      return api.put(`/equipo/${editing.id}`, {
        nombre: nombre.trim() || 'Por asignar',
        cargo: cargo.trim() || editing.cargo,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['equipo'] });
      setEditing(null);
      showToast('Cargo actualizado correctamente', 'success');
    },
    onError: (err: any) =>
      showToast(err.response?.data?.error || 'Error al actualizar cargo', 'error'),
  });

  const openEdit = (item: MiembroEquipo) => {
    setEditing(item);
    setNombre(item.nombre === 'Por asignar' ? '' : item.nombre);
    setCargo(item.cargo || '');
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Equipo Pastoral"
        subtitle="Estructura ministerial y directiva"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={isRefetching || isLoading} onRefresh={() => { refetch(); }} />
        }
      >
        {[1, 2, 3, 4, 5, 6].map((nivel) => {
          const items = equipo.filter((x) => x.nivel === nivel);
          if (items.length === 0) return null;
          const meta = NIVELES_META[nivel];

          return (
            <View key={nivel} style={styles.levelBlock}>
              <View style={styles.levelHeader}>
                <View style={[styles.levelIcon, { backgroundColor: meta.bg }]}>
                  <MaterialCommunityIcons
                    name={meta.icon as any}
                    size={24}
                    color={meta.color}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.levelTitle}>{meta.titulo}</Text>
                  <Text style={styles.levelSub}>{meta.subtitulo}</Text>
                </View>
              </View>

              {items.map((item) => {
                const unassigned = item.nombre === 'Por asignar';
                return (
                  <View key={item.id} style={styles.card}>
                    <View style={styles.cardInner}>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.roleBadge, { color: meta.color }]}>
                          {item.cargo}
                        </Text>
                        <Text
                          style={[
                            styles.personName,
                            unassigned && { color: MD3_COLORS.textMuted, fontStyle: 'italic' },
                          ]}
                        >
                          {item.nombre}
                        </Text>
                      </View>

                      {canWrite && (
                        <TouchableRipple
                          borderless
                          onPress={() => openEdit(item)}
                          style={styles.editBtn}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                            <MaterialCommunityIcons
                              name="pencil-outline"
                              size={18}
                              color={MD3_COLORS.onSurface}
                            />
                            <Text style={styles.editTxt}>Asignar</Text>
                          </View>
                        </TouchableRipple>
                      )}
                    </View>
                  </View>
                );
              })}
            </View>
          );
        })}
      </ScrollView>

      <RNModal
        visible={Boolean(editing)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditing(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Asignar Cargo Ministerial</Text>
              <Pressable onPress={() => setEditing(null)} hitSlop={12}>
                <MaterialCommunityIcons
                  name="close"
                  size={26}
                  color={MD3_COLORS.onSurfaceVariant}
                />
              </Pressable>
            </View>

            <Text style={styles.label}>Título del Cargo</Text>
            <TextInput
              mode="outlined"
              value={cargo}
              onChangeText={setCargo}
              style={styles.input}
              outlineStyle={{ borderRadius: 16 }}
            />

            <Text style={styles.label}>Persona Asignada (vacío = Por asignar)</Text>
            <TextInput
              mode="outlined"
              value={nombre}
              onChangeText={setNombre}
              placeholder="Nombre completo del hermano(a)"
              style={styles.input}
              outlineStyle={{ borderRadius: 16 }}
            />

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Cancelar"
                  variant="tonal"
                  onPress={() => setEditing(null)}
                  fullWidth
                />
              </View>
              <View style={{ flex: 1 }}>
                <ActionButton
                  label="Guardar"
                  icon="check"
                  loading={updateMutation.isPending}
                  onPress={() => updateMutation.mutate()}
                  fullWidth
                />
              </View>
            </View>
          </View>
        </View>
      </RNModal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  levelBlock: { marginBottom: 22 },
  levelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  levelIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelTitle: { fontSize: 18, fontWeight: '900', color: MD3_COLORS.onSurface },
  levelSub: { fontSize: 13, color: MD3_COLORS.onSurfaceVariant },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 16,
    marginBottom: 8,
  },
  cardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  roleBadge: {
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  personName: { fontSize: 17, fontWeight: '800', color: MD3_COLORS.onSurface },
  editBtn: {
    backgroundColor: MD3_COLORS.surfaceVariant,
    paddingHorizontal: 14,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
  },
  editTxt: { fontSize: 13, fontWeight: '800', color: MD3_COLORS.onSurface },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 26,
    padding: 22,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 19, fontWeight: '900', color: MD3_COLORS.onSurface },
  label: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.onSurface, marginBottom: 6 },
  input: { backgroundColor: '#F8FAFC', fontSize: 16, marginBottom: 14 },
});
