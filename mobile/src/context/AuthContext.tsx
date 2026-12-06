import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Snackbar } from 'react-native-paper';
import api, {
  STORAGE_KEYS,
  DEFAULT_API_URL,
  setAuthTokenMemory,
  setBaseUrlMemory,
  registerUnauthorizedHandler,
} from '../lib/api';
import type { AuthUser } from '../types/models';
import { MD3_COLORS } from '../theme/md3Theme';

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  initializing: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  mergeUser: (partial: Partial<AuthUser>, newToken?: string) => Promise<void>;
  showToast: (message: string, type?: 'info' | 'success' | 'error') => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);

  const [toast, setToast] = useState<{
    visible: boolean;
    message: string;
    type: 'info' | 'success' | 'error';
  }>({
    visible: false,
    message: '',
    type: 'info',
  });

  const showToast = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    setToast({ visible: true, message, type });
  }, []);

  const logout = useCallback(async () => {
    setAuthTokenMemory(null);
    setToken(null);
    setUser(null);
    await AsyncStorage.multiRemove([STORAGE_KEYS.TOKEN, STORAGE_KEYS.USER]);
  }, []);

  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setToken(null);
      setUser(null);
      showToast('Tu sesión expiró. Ingresa nuevamente.', 'error');
    });

    (async () => {
      try {
        const [storedToken, storedUser, customUrl] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.TOKEN),
          AsyncStorage.getItem(STORAGE_KEYS.USER),
          AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_API_URL),
        ]);

        if (customUrl && customUrl.trim()) {
          setBaseUrlMemory(customUrl.trim());
        } else {
          setBaseUrlMemory(DEFAULT_API_URL);
        }

        if (storedToken && storedUser) {
          const parsedUser = JSON.parse(storedUser) as AuthUser;
          setAuthTokenMemory(storedToken);
          setToken(storedToken);
          setUser(parsedUser);
        }
      } catch {
        setAuthTokenMemory(null);
      } finally {
        setInitializing(false);
      }
    })();
  }, [showToast]);

  const login = useCallback(async (username: string, password: string) => {
    const res = await api.post('/login', {
      username: username.trim(),
      password,
      remember_device: true,
    });

    const {
      token: newToken,
      username: uname,
      nombre_completo,
      rol,
      permisos,
    } = res.data;

    const authUser: AuthUser = {
      username: uname,
      nombre_completo: nombre_completo || uname,
      rol,
      permisos: permisos || {},
    };

    setAuthTokenMemory(newToken);
    setToken(newToken);
    setUser(authUser);

    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.TOKEN, newToken),
      AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(authUser)),
      AsyncStorage.setItem(STORAGE_KEYS.SAVED_USERNAME, username.trim()),
    ]);
  }, []);

  const mergeUser = useCallback(
    async (partial: Partial<AuthUser>, newToken?: string) => {
      setUser((prev) => {
        if (!prev) return prev;
        const next: AuthUser = {
          ...prev,
          ...partial,
          permisos: partial.permisos ?? prev.permisos,
          nombre_completo: partial.nombre_completo ?? prev.nombre_completo,
        };
        AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(next));
        return next;
      });
      if (newToken) {
        setAuthTokenMemory(newToken);
        setToken(newToken);
        await AsyncStorage.setItem(STORAGE_KEYS.TOKEN, newToken);
      }
    },
    []
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        initializing,
        login,
        logout,
        mergeUser,
        showToast,
      }}
    >
      {children}
      <Snackbar
        visible={toast.visible}
        onDismiss={() => setToast((t) => ({ ...t, visible: false }))}
        duration={3200}
        style={{
          backgroundColor:
            toast.type === 'error'
              ? MD3_COLORS.error
              : toast.type === 'success'
              ? MD3_COLORS.tertiary
              : MD3_COLORS.primary,
          borderRadius: 16,
          marginBottom: 16,
        }}
        action={{
          label: 'OK',
          labelStyle: { color: '#FFFFFF', fontWeight: '800', fontSize: 14 },
          onPress: () => setToast((t) => ({ ...t, visible: false })),
        }}
      >
        {toast.message}
      </Snackbar>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
