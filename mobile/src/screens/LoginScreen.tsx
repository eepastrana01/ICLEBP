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
import { Text, TextInput } from 'react-native-paper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import {
  STORAGE_KEYS,
  DEFAULT_API_URL,
  getBaseUrlMemory,
  setBaseUrlMemory,
} from '../lib/api';
import { MD3_COLORS } from '../theme/md3Theme';
import { ActionButton } from '../components/MD3Components';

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
      setErrorMsg('Por favor escribe tu usuario y tu contraseña.');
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
        'No se pudo iniciar sesión. Revisa tu usuario, contraseña o conexión a internet.';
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
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <View style={styles.brandWrap}>
              <View style={styles.logoContainer}>
                <Image
                  source={require('../../assets/logo.png')}
                  style={styles.logo}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.appTitle}>Planner Pastoral</Text>
              <Text style={styles.churchSubtitle}>
                Iglesia Cristiana Luterana El Buen Pastor
              </Text>
            </View>

            {errorMsg ? (
              <View style={styles.errorBanner}>
                <MaterialCommunityIcons
                  name="alert-circle"
                  size={22}
                  color={MD3_COLORS.error}
                />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nombre de Usuario</Text>
              <TextInput
                mode="outlined"
                value={username}
                onChangeText={setUsername}
                placeholder="Ej. epastrana01"
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
                contentStyle={styles.inputContent}
                outlineStyle={styles.inputOutline}
                left={<TextInput.Icon icon="account-outline" />}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Contraseña</Text>
              <TextInput
                mode="outlined"
                value={password}
                onChangeText={setPassword}
                placeholder="Escribe tu contraseña"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                style={styles.input}
                contentStyle={styles.inputContent}
                outlineStyle={styles.inputOutline}
                left={<TextInput.Icon icon="lock-outline" />}
                right={
                  <TextInput.Icon
                    icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    onPress={() => setShowPassword((v) => !v)}
                  />
                }
              />
            </View>

            <View style={styles.sessionNotice}>
              <MaterialCommunityIcons
                name="shield-check-outline"
                size={20}
                color={MD3_COLORS.tertiary}
              />
              <Text style={styles.sessionNoticeText}>
                Tu sesión quedará guardada automáticamente en este teléfono.
              </Text>
            </View>

            <View style={{ marginTop: 8 }}>
              <ActionButton
                label={loading ? 'Ingresando...' : 'Iniciar Sesión'}
                icon="login"
                onPress={handleLogin}
                loading={loading}
                fullWidth
              />
            </View>

            <Pressable
              onPress={() => setShowAdvanced((v) => !v)}
              style={styles.advancedToggle}
            >
              <Text style={styles.advancedToggleText}>
                {showAdvanced ? 'Ocultar ajustes de conexión' : 'Ajustes de servidor'}
              </Text>
            </Pressable>

            {showAdvanced && (
              <View style={styles.advancedBox}>
                <Text style={styles.advancedLabel}>URL de la API</Text>
                <TextInput
                  mode="outlined"
                  value={apiUrl}
                  onChangeText={setApiUrl}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, { fontSize: 13 }]}
                  outlineStyle={styles.inputOutline}
                />
                <View style={{ marginTop: 8 }}>
                  <ActionButton
                    label="Usar servidor oficial en la nube"
                    variant="tonal"
                    compact
                    onPress={handleResetServer}
                    fullWidth
                  />
                </View>
              </View>
            )}
          </View>

          <Text style={styles.footerCredit}>
            ICLEBP • San Pedro Sula, Cortés
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: MD3_COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    elevation: 2,
  },
  brandWrap: {
    alignItems: 'center',
    marginBottom: 24,
  },
  logoContainer: {
    width: 96,
    height: 96,
    borderRadius: 24,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: MD3_COLORS.outlineVariant,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  logo: {
    width: '100%',
    height: '100%',
  },
  appTitle: {
    fontSize: 26,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    letterSpacing: -0.4,
  },
  churchSubtitle: {
    fontSize: 14,
    fontWeight: '600',
    color: MD3_COLORS.onSurfaceVariant,
    textAlign: 'center',
    marginTop: 4,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: MD3_COLORS.errorContainer,
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#FDA4AF',
  },
  errorText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: MD3_COLORS.onErrorContainer,
    lineHeight: 20,
  },
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 15,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#F8FAFC',
    fontSize: 17,
  },
  inputContent: {
    fontSize: 17,
    fontWeight: '600',
    paddingVertical: 10,
  },
  inputOutline: {
    borderRadius: 16,
    borderWidth: 1.4,
  },
  sessionNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: MD3_COLORS.tertiaryContainer,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    marginBottom: 12,
  },
  sessionNoticeText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: MD3_COLORS.onTertiaryContainer,
    lineHeight: 18,
  },
  advancedToggle: {
    marginTop: 18,
    alignItems: 'center',
    paddingVertical: 6,
  },
  advancedToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: MD3_COLORS.textMuted,
  },
  advancedBox: {
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: MD3_COLORS.outlineVariant,
  },
  advancedLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: MD3_COLORS.onSurfaceVariant,
    marginBottom: 6,
  },
  footerCredit: {
    textAlign: 'center',
    marginTop: 20,
    fontSize: 13,
    fontWeight: '700',
    color: MD3_COLORS.textMuted,
  },
});
