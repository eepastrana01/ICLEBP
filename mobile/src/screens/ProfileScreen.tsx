import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text } from 'react-native-paper';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import api from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MD3_COLORS } from '../theme/md3Theme';
import type { ProfileData } from '../types/models';
import {
  ScreenHeader,
  ActionButton,
  ConfirmDialog,
  FluidCard,
  FluidInput,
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
        subtitle="Cuenta personal y seguridad"
        onBack={onBack}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient
          colors={['#0B1120', '#172554', '#1E3A8A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.userHero}
        >
          <View style={styles.avatar}>
            <Text style={styles.avatarTxt}>
              {(user?.username || 'US').substring(0, 2).toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.userName}>{user?.nombre_completo || user?.username}</Text>
            <Text style={styles.userMeta}>
              @{user?.username} • Rol: {(user?.rol || '').toUpperCase()}
            </Text>
          </View>
        </LinearGradient>

        <FluidCard delay={60} style={{ marginBottom: 16 }}>
          <Text style={styles.sectionTitle}>Datos de Contacto</Text>

          <FluidInput
            label="Teléfono Celular"
            value={telefono}
            onChangeText={setTelefono}
            keyboardType="phone-pad"
            placeholder="Ej. +504 9988-7766"
            icon="phone-outline"
          />

          <FluidInput
            label="Correo Electrónico"
            value={correo}
            onChangeText={setCorreo}
            keyboardType="email-address"
            autoCapitalize="none"
            placeholder="correo@ejemplo.com"
            icon="email-outline"
          />

          <FluidInput
            label="Dirección o Colonia"
            value={direccion}
            onChangeText={setDireccion}
            placeholder="Colonia Unión, San Pedro Sula"
            icon="map-marker-outline"
          />

          <Text style={[styles.sectionTitle, { marginTop: 6 }]}>
            Cambiar Contraseña (Opcional)
          </Text>
          <FluidInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPass}
            autoCapitalize="none"
            placeholder="Dejar vacío para mantener la actual"
            icon="lock-outline"
            rightIcon={showPass ? 'eye-off-outline' : 'eye-outline'}
            onRightPress={() => setShowPass((v) => !v)}
          />

          <ActionButton
            label="Guardar Cambios"
            icon="content-save-outline"
            loading={updateMutation.isPending}
            onPress={() => updateMutation.mutate()}
            fullWidth
          />
        </FluidCard>

        <FluidCard delay={120}>
          <Text style={styles.logoutHint}>
            Tu sesión permanece guardada en este teléfono. Solo necesitas salir si deseas cambiar de cuenta.
          </Text>
          <ActionButton
            label="Cerrar Sesión en este Dispositivo"
            icon="logout"
            variant="danger"
            onPress={() => setConfirmLogout(true)}
            fullWidth
          />
        </FluidCard>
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
  content: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 40 },
  userHero: {
    borderRadius: 28,
    padding: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    marginBottom: 16,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTxt: { color: '#FFFFFF', fontSize: 21, fontWeight: '900' },
  userName: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  userMeta: { color: '#CBD5E1', fontSize: 13, fontWeight: '700', marginTop: 3 },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    marginBottom: 12,
  },
  logoutHint: {
    fontSize: 13.5,
    color: MD3_COLORS.textMuted,
    lineHeight: 20,
    marginBottom: 14,
  },
});
