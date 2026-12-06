import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS } from '../theme/md3Theme';
import type { ProfileData } from '../types/models';
import {
  ScreenHeader,
  ActionButton,
  ConfirmDialog,
} from '../components/MD3Components';

export default function ProfileScreen({ onBack }: { onBack?: () => void }) {
  const queryClient = useQueryClient();
  const { user, logout, mergeUser, showToast } = useAuth();

  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const { data: profile } = useQuery<ProfileData>({
    queryKey: ['perfil'],
    queryFn: async () => (await api.get('/usuarios/perfil')).data,
  });

  useEffect(() => {
    if (profile) {
      setCorreo(profile.correo || '');
      setTelefono(profile.telefono || '');
      setDireccion(profile.direccion || '');
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      const payload: any = {
        correo: correo.trim() || null,
        telefono: telefono.trim() || null,
        direccion: direccion.trim() || null,
      };
      if (password.trim()) {
        payload.password = password.trim();
      }
      return api.put('/usuarios/perfil', payload);
    },
    onSuccess: async (res) => {
      queryClient.invalidateQueries({ queryKey: ['perfil'] });
      if (res.data?.user) {
        await mergeUser(res.data.user, res.data?.token);
      }
      setPassword('');
      showToast('Tus datos fueron guardados correctamente', 'success');
    },
    onError: (err: any) =>
      showToast(err.response?.data?.error || 'No se pudo actualizar tu perfil', 'error'),
  });

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Mi Perfil"
        subtitle="Datos personales y seguridad"
        onBack={onBack}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.userHero}>
          <View style={styles.avatar}>
            <Text style={styles.avatarTxt}>
              {(user?.username || 'US').substring(0, 2).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{user?.nombre_completo || user?.username}</Text>
            <Text style={styles.userMeta}>
              Usuario: @{user?.username} • Rol: {(user?.rol || '').toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Datos de Contacto</Text>

          <Text style={styles.label}>Teléfono Celular</Text>
          <TextInput
            mode="outlined"
            value={telefono}
            onChangeText={setTelefono}
            keyboardType="phone-pad"
            placeholder="Ej. +504 9988-7766"
            style={styles.input}
            outlineStyle={{ borderRadius: 16 }}
            left={<TextInput.Icon icon="phone-outline" />}
          />

          <Text style={styles.label}>Correo Electrónico</Text>
          <TextInput
            mode="outlined"
            value={correo}
            onChangeText={setCorreo}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="correo@ejemplo.com"
            style={styles.input}
            outlineStyle={{ borderRadius: 16 }}
            left={<TextInput.Icon icon="email-outline" />}
          />

          <Text style={styles.label}>Dirección o Colonia</Text>
          <TextInput
            mode="outlined"
            value={direccion}
            onChangeText={setDireccion}
            placeholder="Colonia Unión, San Pedro Sula"
            style={styles.input}
            outlineStyle={{ borderRadius: 16 }}
            left={<TextInput.Icon icon="map-marker-outline" />}
          />

          <Text style={[styles.sectionTitle, { marginTop: 10 }]}>
            Cambiar Contraseña (Opcional)
          </Text>
          <TextInput
            mode="outlined"
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPass}
            autoCapitalize="none"
            placeholder="Dejar en blanco si no deseas cambiarla"
            style={styles.input}
            outlineStyle={{ borderRadius: 16 }}
            left={<TextInput.Icon icon="lock-outline" />}
            right={
              <TextInput.Icon
                icon={showPass ? 'eye-off-outline' : 'eye-outline'}
                onPress={() => setShowPass((v) => !v)}
              />
            }
          />

          <ActionButton
            label="Guardar Cambios"
            icon="content-save-outline"
            loading={updateMutation.isPending}
            onPress={() => updateMutation.mutate()}
            fullWidth
          />
        </View>

        <View style={styles.logoutBox}>
          <Text style={styles.logoutHint}>
            Solo cierra sesión si vas a prestar este teléfono a otra persona.
          </Text>
          <ActionButton
            label="Cerrar Sesión en este Teléfono"
            icon="logout"
            variant="danger"
            onPress={() => setConfirmLogout(true)}
            fullWidth
          />
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={confirmLogout}
        title="Cerrar sesión"
        message="¿Seguro que deseas salir de tu cuenta en este teléfono?"
        confirmLabel="Sí, salir"
        danger
        onCancel={() => setConfirmLogout(false)}
        onConfirm={logout}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: MD3_COLORS.background },
  content: { padding: 16, paddingBottom: 40 },
  userHero: {
    backgroundColor: MD3_COLORS.primary,
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTxt: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  userName: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  userMeta: { color: '#CBD5E1', fontSize: 13, fontWeight: '700', marginTop: 3 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1.2,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 20,
    marginBottom: 18,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    marginBottom: 12,
  },
  label: { fontSize: 14, fontWeight: '800', color: MD3_COLORS.onSurface, marginBottom: 6 },
  input: { backgroundColor: '#F8FAFC', fontSize: 16, marginBottom: 14 },
  logoutBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#FECDD3',
    padding: 18,
    gap: 10,
  },
  logoutHint: { fontSize: 14, color: MD3_COLORS.onSurfaceVariant, lineHeight: 20 },
});
