import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Pressable,
} from 'react-native';
import { Text } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import {
  STORAGE_KEYS,
  DEFAULT_API_URL,
  getBaseUrlMemory,
  setBaseUrlMemory,
} from '../lib/api';
import { MD3_COLORS, FLOATING_SHADOW } from '../theme/md3Theme';
import { ActionButton, FluidInput } from '../components/MD3Components';

export default function LoginScreen() {
  const { login, showToast } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [apiUrl, setApiUrl] = useState(getBaseUrlMemory() || DEFAULT_API_URL);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEYS.SAVED_USERNAME).then((saved) => {
      if (saved) setUsername(saved);
    });
  }, []);

  const handleLogin = async () => {
    setErrorMsg('');
    if (!username.trim() || !password.trim()) {
      setErrorMsg('Por favor ingresa tu usuario y tu contraseña.');
      return;
    }

    setLoading(true);
    try {
      if (apiUrl.trim() && apiUrl.trim() !== getBaseUrlMemory()) {
        const cleanUrl = apiUrl.trim().replace(/\/+$/, '');
        setBaseUrlMemory(cleanUrl);
        await AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_API_URL, cleanUrl);
      }
      await login(username, password);
      showToast('Bienvenido a Planner Pastoral', 'success');
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        'No se pudo iniciar sesión. Revisa tus credenciales o tu conexión.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleResetServer = async () => {
    setApiUrl(DEFAULT_API_URL);
    setBaseUrlMemory(DEFAULT_API_URL);
    await AsyncStorage.removeItem(STORAGE_KEYS.CUSTOM_API_URL);
    showToast('Servidor oficial restaurado', 'info');
  };

  return (
    <LinearGradient
      colors={['#0B1120', '#172554', '#F3F5F9', '#F3F5F9']}
      locations={[0, 0.34, 0.34, 1]}
      style={{ flex: 1 }}
    >
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Atmospheric Hero Branding */}
            <Animated.View
              entering={FadeInUp.duration(420)}
              style={styles.heroHeader}
            >
              <View style={styles.logoMedallion}>
                <Image
                  source={require('../../assets/logo.png')}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.heroTitle}>Planner Pastoral</Text>
              <Text style={styles.heroSub}>
                Iglesia Cristiana Luterana El Buen Pastor
              </Text>
            </Animated.View>

            {/* Floating Sculpted Login Card */}
            <Animated.View
              entering={FadeInDown.duration(420).delay(90)}
              style={[styles.card, FLOATING_SHADOW]}
            >
              <Text style={styles.welcomeHeading}>Bienvenido</Text>
              <Text style={styles.welcomeHint}>
                Ingresa una sola vez para mantener tu cuenta activa en este dispositivo.
              </Text>

              {errorMsg ? (
                <Animated.View
                  entering={FadeInDown.duration(220)}
                  style={styles.errorBanner}
                >
                  <MaterialCommunityIcons
                    name="alert-circle-outline"
                    size={21}
                    color={MD3_COLORS.error}
                  />
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </Animated.View>
              ) : null}

              <FluidInput
                label="Usuario"
                value={username}
                onChangeText={setUsername}
                placeholder="Ej. epastrana01"
                autoCapitalize="none"
                icon="account-outline"
              />

              <FluidInput
                label="Contraseña"
                value={password}
                onChangeText={setPassword}
                placeholder="Escribe tu contraseña"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                icon="lock-outline"
                rightIcon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                onRightPress={() => setShowPassword((v) => !v)}
              />

              <View style={styles.trustPill}>
                <MaterialCommunityIcons
                  name="shield-check"
                  size={19}
                  color={MD3_COLORS.tertiary}
                />
                <Text style={styles.trustPillText}>
                  Sesión recordada automáticamente y sincronizada en la nube
                </Text>
              </View>

              <ActionButton
                label={loading ? 'Verificando acceso...' : 'Entrar a la Aplicación'}
                icon="arrow-right-circle-outline"
                onPress={handleLogin}
                loading={loading}
                fullWidth
              />

              <Pressable
                onPress={() => setShowAdvanced((v) => !v)}
                style={styles.advancedToggle}
              >
                <Text style={styles.advancedToggleText}>
                  {showAdvanced ? 'Ocultar servidor' : 'Conexión avanzada'}
                </Text>
              </Pressable>

              {showAdvanced && (
                <View style={styles.advancedBox}>
                  <FluidInput
                    label="Servidor API"
                    value={apiUrl}
                    onChangeText={setApiUrl}
                    autoCapitalize="none"
                    icon="server-network"
                    compact
                  />
                  <ActionButton
                    label="Restaurar servidor oficial"
                    variant="tonal"
                    compact
                    onPress={handleResetServer}
                    fullWidth
                  />
                </View>
              )}
            </Animated.View>

            <Text style={styles.footerCredit}>
              ICLEBP • Colonia Unión, San Pedro Sula
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 28,
  },
  heroHeader: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoMedallion: {
    width: 88,
    height: 88,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    padding: 10,
    marginBottom: 14,
  },
  heroTitle: {
    fontSize: 27,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  heroSub: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#CBD5E1',
    marginTop: 4,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 30,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.05)',
  },
  welcomeHeading: {
    fontSize: 22,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
  },
  welcomeHint: {
    fontSize: 14,
    color: MD3_COLORS.textMuted,
    lineHeight: 20,
    marginTop: 4,
    marginBottom: 18,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFF1F2',
    borderRadius: 16,
    padding: 13,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(225,29,72,0.18)',
  },
  errorText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: '#9F1239',
    lineHeight: 19,
  },
  trustPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 15,
    marginBottom: 16,
  },
  trustPillText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#065F46',
    lineHeight: 17,
  },
  advancedToggle: {
    marginTop: 16,
    alignItems: 'center',
    paddingVertical: 4,
  },
  advancedToggleText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#94A3B8',
  },
  advancedBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,23,42,0.06)',
  },
  footerCredit: {
    textAlign: 'center',
    marginTop: 22,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },
});
