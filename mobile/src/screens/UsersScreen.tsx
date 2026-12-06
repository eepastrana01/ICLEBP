import React, { useState, useMemo } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Modal as RNModal,
  Pressable,
  Share,
} from 'react-native';
import { Text, TextInput, TouchableRipple, Switch } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS } from '../theme/md3Theme';
import type { Usuario, PermisosModulos, NivelPermiso } from '../types/models';
import {
  ScreenHeader,
  ActionButton,
  ConfirmDialog,
  EmptyState,
} from '../components/MD3Components';

const ROL_PRESETS: Record<string, { label: string; permisos: PermisosModulos }> = {
  admin: {
    label: 'Administrador (Control Total)',
    permisos: {
      finanzas: 'admin',
      agenda: 'admin',
      miembros: 'admin',
      equipo: 'admin',
      eventos: 'admin',
      usuarios: 'admin',
    },
  },
  pastor: {
    label: 'Pastor / Dirección',
    permisos: {
      finanzas: 'lectura',
      agenda: 'escritura',
      miembros: 'lectura',
      equipo: 'lectura',
      eventos: 'lectura',
      usuarios: 'ninguno',
    },
  },
  secretaria: {
    label: 'Secretaría',
    permisos: {
      finanzas: 'ninguno',
      agenda: 'escritura',
      miembros: 'escritura',
      equipo: 'escritura',
      eventos: 'escritura',
      usuarios: 'lectura',
    },
  },
  tesorera: {
    label: 'Tesorería',
    permisos: {
      finanzas: 'escritura',
      agenda: 'lectura',
      miembros: 'lectura',
      equipo: 'lectura',
      eventos: 'escritura',
      usuarios: 'ninguno',
    },
  },
  fiscal: {
    label: 'Fiscal / Auditoría',
    permisos: {
      finanzas: 'lectura',
      agenda: 'lectura',
      miembros: 'lectura',
      equipo: 'lectura',
      eventos: 'lectura',
      usuarios: 'ninguno',
    },
  },
  lider: {
    label: 'Líder de Ministerio',
    permisos: {
      finanzas: 'ninguno',
      agenda: 'escritura',
      miembros: 'lectura',
      equipo: 'lectura',
      eventos: 'escritura',
      usuarios: 'ninguno',
    },
  },
  invitado: {
    label: 'Invitado (Solo Lectura)',
    permisos: {
      finanzas: 'ninguno',
      agenda: 'lectura',
      miembros: 'lectura',
      equipo: 'lectura',
      eventos: 'ninguno',
      usuarios: 'ninguno',
    },
  },
};

const MOD_KEYS: Array<{ key: keyof PermisosModulos; label: string }> = [
  { key: 'agenda', label: 'Agenda Pastoral' },
  { key: 'miembros', label: 'Miembros & Cumpleaños' },
  { key: 'finanzas', label: 'Finanzas' },
  { key: 'eventos', label: 'Rifas y Eventos' },
  { key: 'equipo', label: 'Equipo Pastoral' },
];

export default function UsersScreen({ onBack }: { onBack: () => void }) {
  const queryClient = useQueryClient();
  const { showToast } = useAuth();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Usuario | null>(null);

  const [username, setUsername] = useState('');
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState('lider');
  const [permisos, setPermisos] = useState<PermisosModulos>(ROL_PRESETS.lider.permisos);
  const [activo, setActivo] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState<Usuario | null>(null);

  const {
    data: usuarios = [],
    isLoading,
    refetch,
    isRefetching,
  } = useQuery<Usuario[]>({
    queryKey: ['usuarios'],
    queryFn: async () => (await api.get('/usuarios')).data,
  });

  const openCreate = () => {
    setEditing(null);
    setUsername('');
    setNombreCompleto('');
    setPassword('');
    setRol('lider');
    setPermisos({ ...ROL_PRESETS.lider.permisos });
    setActivo(true);
    setModalOpen(true);
  };

  const openEdit = (u: Usuario) => {
    setEditing(u);
    setUsername(u.username);
    setNombreCompleto(u.nombre_completo || '');
    setPassword('');
    setRol(u.rol || 'lider');
    setPermisos({ ...(u.permisos || ROL_PRESETS[u.rol]?.permisos || {}) });
    setActivo(u.activo !== false);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        const body: any = {
          username: username.trim(),
          nombre_completo: nombreCompleto.trim() || null,
          rol,
          permisos,
          activo,
        };
        if (password.trim()) body.password = password.trim();
        return api.put(`/usuarios/${editing.id}/editar`, body);
      }
      return api.post('/usuarios', {
        username: username.trim(),
        nombre_completo: nombreCompleto.trim() || null,
        password: password.trim(),
        rol,
        permisos,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] });
      setModalOpen(false);
      showToast(editing ? 'Usuario actualizado' : 'Usuario creado', 'success');
    },
    onError: (err: any) =>
      showToast(err.response?.data?.error || 'Error al guardar usuario', 'error'),
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (u: Usuario) =>
      api.put(`/usuarios/${u.id}/estado`, { activo: !u.activo }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] });
      showToast('Estado de cuenta actualizado', 'info');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.delete(`/usuarios/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['usuarios'] });
      setDeleteTarget(null);
      showToast('Usuario eliminado', 'info');
    },
  });

  const shareCredentials = (u: Usuario) => {
    const msg = `Acceso a Planner Pastoral ICLEB\n\nUsuario: ${u.username}\nContraseña: ${
      u.password_plain || '(Solicitar al administrador)'
    }\n\nDescarga la App Android desde: https://iclebp.vercel.app`;
    Share.share({ message: msg });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return usuarios;
    return usuarios.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        (u.nombre_completo || '').toLowerCase().includes(q) ||
        u.rol.toLowerCase().includes(q)
    );
  }, [usuarios, search]);

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Usuarios y Permisos"
        subtitle={`${usuarios.length} cuentas registradas`}
        onBack={onBack}
        rightActionIcon="account-plus"
        rightActionLabel="Nuevo"
        onRightAction={openCreate}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={isRefetching || isLoading} onRefresh={() => { refetch(); }} />
        }
      >
        <TextInput
          mode="outlined"
          value={search}
          onChangeText={setSearch}
          placeholder="Buscar por usuario o nombre..."
          style={styles.search}
          outlineStyle={{ borderRadius: 16, borderColor: MD3_COLORS.outlineVariant }}
          left={<TextInput.Icon icon="magnify" />}
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon="account-key-outline"
            title="Sin usuarios"
            subtitle="No se encontraron usuarios con ese criterio."
          />
        ) : (
          filtered.map((u) => (
            <View key={u.id} style={[styles.card, !u.activo && { opacity: 0.65 }]}>
              <View style={styles.topRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarTxt}>
                    {u.username.substring(0, 2).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{u.nombre_completo || u.username}</Text>
                  <Text style={styles.uname}>@{u.username} • Rol: {u.rol.toUpperCase()}</Text>
                  {u.password_plain ? (
                    <Text style={styles.passHint}>Clave: {u.password_plain}</Text>
                  ) : null}
                </View>
                <Switch
                  value={u.activo}
                  onValueChange={() => toggleStatusMutation.mutate(u)}
                />
              </View>

              <View style={styles.actions}>
                <ActionButton
                  label="Enviar Acceso"
                  icon="share-variant"
                  variant="secondary"
                  compact
                  onPress={() => shareCredentials(u)}
                />
                <ActionButton
                  label="Editar"
                  icon="pencil-outline"
                  variant="tonal"
                  compact
                  onPress={() => openEdit(u)}
                />
                <ActionButton
                  label=""
                  icon="trash-can-outline"
                  variant="danger"
                  compact
                  onPress={() => setDeleteTarget(u)}
                />
              </View>
            </View>
          ))
        )}
      </ScrollView>

      <RNModal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editing ? 'Editar Usuario' : 'Crear Nuevo Usuario'}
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
                value={nombreCompleto}
                onChangeText={setNombreCompleto}
                placeholder="Ej. Hna. Rosa Martínez"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.label}>Usuario para Iniciar Sesión</Text>
              <TextInput
                mode="outlined"
                value={username}
                onChangeText={setUsername}
                autoCapitalize="none"
                placeholder="Ej. rmartinez"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.label}>
                {editing ? 'Nueva Contraseña (dejar vacío para mantener)' : 'Contraseña'}
              </Text>
              <TextInput
                mode="outlined"
                value={password}
                onChangeText={setPassword}
                autoCapitalize="none"
                placeholder="Mínimo 4 caracteres"
                style={styles.input}
                outlineStyle={{ borderRadius: 16 }}
              />

              <Text style={styles.label}>Perfil de Rol</Text>
              <View style={styles.rolesWrap}>
                {Object.entries(ROL_PRESETS).map(([key, preset]) => {
                  const active = rol === key;
                  return (
                    <TouchableRipple
                      key={key}
                      borderless
                      onPress={() => {
                        setRol(key);
                        setPermisos({ ...preset.permisos });
                      }}
                      style={[styles.roleChip, active && styles.roleChipActive]}
                    >
                      <Text style={[styles.roleChipTxt, active && { color: '#FFFFFF' }]}>
                        {preset.label}
                      </Text>
                    </TouchableRipple>
                  );
                })}
              </View>

              {rol !== 'admin' && (
                <>
                  <Text style={[styles.label, { marginTop: 10 }]}>
                    Permisos por Módulo
                  </Text>
                  {MOD_KEYS.map((mk) => {
                    const current = (permisos[mk.key] || 'lectura') as NivelPermiso;
                    return (
                      <View key={mk.key} style={styles.permRow}>
                        <Text style={styles.permModTitle}>{mk.label}</Text>
                        <View style={styles.permOptions}>
                          {(['ninguno', 'lectura', 'escritura'] as const).map((lvl) => {
                            const sel = current === lvl || (lvl === 'escritura' && current === 'admin');
                            return (
                              <TouchableRipple
                                key={lvl}
                                borderless
                                onPress={() =>
                                  setPermisos((prev) => ({ ...prev, [mk.key]: lvl }))
                                }
                                style={[
                                  styles.permBtn,
                                  sel && styles.permBtnActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.permBtnTxt,
                                    sel && { color: '#FFFFFF' },
                                  ]}
                                >
                                  {lvl === 'ninguno'
                                    ? 'Oculto'
                                    : lvl === 'lectura'
                                    ? 'Ver'
                                    : 'Editar'}
                                </Text>
                              </TouchableRipple>
                            );
                          })}
                        </View>
                      </View>
                    );
                  })}
                </>
              )}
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
                    if (username.trim().length < 3) {
                      showToast('El usuario debe tener al menos 3 letras', 'error');
                      return;
                    }
                    if (!editing && password.trim().length < 4) {
                      showToast('La contraseña debe tener al menos 4 caracteres', 'error');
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
        title="Eliminar usuario"
        message={`¿Seguro que deseas eliminar la cuenta "@${deleteTarget?.username}"?`}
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
  search: { backgroundColor: '#FFFFFF', marginBottom: 14, fontSize: 16 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 16,
    marginBottom: 12,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: MD3_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTxt: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  name: { fontSize: 17, fontWeight: '800', color: MD3_COLORS.onSurface },
  uname: { fontSize: 13, fontWeight: '700', color: MD3_COLORS.onSurfaceVariant, marginTop: 2 },
  passHint: { fontSize: 13, fontWeight: '700', color: MD3_COLORS.secondary, marginTop: 3 },
  actions: {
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
  rolesWrap: { gap: 8, marginBottom: 12 },
  roleChip: {
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
  },
  roleChipActive: { backgroundColor: MD3_COLORS.primary, borderColor: MD3_COLORS.primary },
  roleChipTxt: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.onSurface },
  permRow: {
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  permModTitle: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.onSurface, marginBottom: 8 },
  permOptions: { flexDirection: 'row', gap: 8 },
  permBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permBtnActive: { backgroundColor: MD3_COLORS.secondary, borderColor: MD3_COLORS.secondary },
  permBtnTxt: { fontSize: 13, fontWeight: '800', color: MD3_COLORS.onSurface },
  modalFooter: { flexDirection: 'row', gap: 10, marginTop: 10 },
});
