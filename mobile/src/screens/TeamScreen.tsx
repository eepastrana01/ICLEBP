import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS, SOFT_SHADOW } from '../theme/md3Theme';
import { canWriteModule, type MiembroEquipo } from '../types/models';
import {
  ScreenHeader,
  ActionButton,
  FluidInput,
  SmoothSheet,
  SpringPressable,
  SkeletonList,
} from '../components/MD3Components';

const NIVELES_META: Record<
  number,
  { titulo: string; subtitulo: string; icon: string; color: string; bg: string }
> = {
  1: {
    titulo: 'Liderazgo Pastoral',
    subtitulo: 'Pastores principales y dirección espiritual',
    icon: 'star-circle',
    color: '#D97706',
    bg: '#FFFBEB',
  },
  2: {
    titulo: 'Presidencia de Congregación',
    subtitulo: 'Presidencia y enlace congregacional',
    icon: 'shield-check',
    color: '#1D4ED8',
    bg: '#EFF6FF',
  },
  3: {
    titulo: 'Directiva Oficial',
    subtitulo: 'Administración, secretaría, tesorería y fiscalía',
    icon: 'briefcase-outline',
    color: '#0F172A',
    bg: '#F1F5F9',
  },
  4: {
    titulo: 'Coordinadores de Ministerios',
    subtitulo: 'Líderes de grupos y ministerios congregacionales',
    icon: 'account-group-outline',
    color: '#059669',
    bg: '#ECFDF5',
  },
  5: {
    titulo: 'Cuerpo de Vocales',
    subtitulo: 'Vocales y apoyo al consejo pastoral',
    icon: 'microphone-outline',
    color: '#0284C7',
    bg: '#F0F9FF',
  },
  6: {
    titulo: 'Soporte y Logística',
    subtitulo: 'Infraestructura técnica, tecnología y operaciones',
    icon: 'wrench-outline',
    color: '#7C3AED',
    bg: '#F5F3FF',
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
        {isLoading ? (
          <SkeletonList count={4} />
        ) : (
          [1, 2, 3, 4, 5, 6].map((nivel, idx) => {
            const items = equipo.filter((x) => x.nivel === nivel);
            if (items.length === 0) return null;
            const meta = NIVELES_META[nivel];

            return (
              <Animated.View
                key={nivel}
                entering={FadeInDown.duration(280).delay(idx * 45)}
                style={styles.levelBlock}
              >
                <View style={styles.levelHeader}>
                  <View style={[styles.levelIcon, { backgroundColor: meta.bg }]}>
                    <MaterialCommunityIcons
                      name={meta.icon as any}
                      size={22}
                      color={meta.color}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.levelTitle}>{meta.titulo}</Text>
                    <Text style={styles.levelSub}>{meta.subtitulo}</Text>
                  </View>
                </View>

                <View style={[styles.groupCard, SOFT_SHADOW]}>
                  {items.map((item, i) => {
                    const unassigned = item.nombre === 'Por asignar';
                    return (
                      <SpringPressable
                        key={item.id}
                        haptic={canWrite}
                        disabled={!canWrite}
                        onPress={() => openEdit(item)}
                      >
                        <View
                          style={[
                            styles.rowItem,
                            i > 0 && styles.rowDivider,
                          ]}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.roleBadge, { color: meta.color }]}>
                              {item.cargo}
                            </Text>
                            <Text
                              style={[
                                styles.personName,
                                unassigned && { color: '#94A3B8', fontStyle: 'italic' },
                              ]}
                            >
                              {item.nombre}
                            </Text>
                          </View>

                          {canWrite && (
                            <View style={styles.editPill}>
                              <MaterialCommunityIcons
                                name="pencil-outline"
                                size={16}
                                color={MD3_COLORS.onSurface}
                              />
                              <Text style={styles.editTxt}>Asignar</Text>
                            </View>
                          )}
                        </View>
                      </SpringPressable>
                    );
                  })}
                </View>
              </Animated.View>
            );
          })
        )}
      </ScrollView>

      <SmoothSheet
        visible={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Asignar Cargo Ministerial"
        subtitle="Directiva y liderazgo de ICLEBP"
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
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
        }
      >
        <FluidInput
          label="Título del Cargo"
          value={cargo}
          onChangeText={setCargo}
          icon="badge-account-outline"
        />

        <FluidInput
          label="Persona Asignada (vacío = Por asignar)"
          value={nombre}
          onChangeText={setNombre}
          placeholder="Nombre completo del hermano(a)"
          icon="account-outline"
        />
      </SmoothSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 40 },
  levelBlock: { marginBottom: 22 },
  levelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  levelIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelTitle: { fontSize: 17.5, fontWeight: '900', color: MD3_COLORS.onSurface },
  levelSub: { fontSize: 12.5, color: MD3_COLORS.textMuted },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
    overflow: 'hidden',
  },
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    gap: 12,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,23,42,0.045)',
  },
  roleBadge: {
    fontSize: 11.5,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  personName: { fontSize: 16.5, fontWeight: '800', color: MD3_COLORS.onSurface },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F4F6FA',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  editTxt: { fontSize: 12.5, fontWeight: '800', color: MD3_COLORS.onSurface },
});
