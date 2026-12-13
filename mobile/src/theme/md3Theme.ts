import { MD3LightTheme, configureFonts } from 'react-native-paper';
import { Platform } from 'react-native';

export const MD3_COLORS = {
  // Institucional profundo y refinado
  primary: '#0F172A',
  primarySoft: '#1E293B',
  onPrimary: '#FFFFFF',
  primaryContainer: '#E8EEF7',
  onPrimaryContainer: '#0F172A',

  // Acento Real / Índigo Luterano
  secondary: '#1D4ED8',
  secondaryDeep: '#1E3A8A',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#EFF6FF',
  onSecondaryContainer: '#1E3A8A',

  // Esmeralda Sedoso
  tertiary: '#059669',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#ECFDF5',
  onTertiaryContainer: '#065F46',

  // Coral / Carmesí Suave
  error: '#E11D48',
  onError: '#FFFFFF',
  errorContainer: '#FFF1F2',
  onErrorContainer: '#9F1239',

  // Ámbar Cálido
  warning: '#D97706',
  warningContainer: '#FFFBEB',
  onWarningContainer: '#92400E',

  // Superficies orgánicas de contraste suave (cero bordes duros)
  background: '#F3F5F9',
  onBackground: '#0F172A',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  onSurface: '#0F172A',
  surfaceVariant: '#EEF2F7',
  inputFill: '#F4F6FA',
  onSurfaceVariant: '#475569',
  outline: '#94A3B8',
  outlineVariant: 'rgba(15, 23, 42, 0.06)',
  hairline: 'rgba(15, 23, 42, 0.055)',
  textMuted: '#64748B',
};

export const SOFT_SHADOW = Platform.select({
  ios: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
  },
  android: {
    elevation: 2,
    shadowColor: '#0F172A',
  },
  default: {},
});

export const FLOATING_SHADOW = Platform.select({
  ios: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
  },
  android: {
    elevation: 8,
    shadowColor: '#0F172A',
  },
  default: {},
});

export const SPRING_SNAPPY = {
  damping: 19,
  stiffness: 340,
  mass: 0.55,
};

export const SPRING_SILKY = {
  damping: 23,
  stiffness: 230,
  mass: 0.75,
};

export const CATEGORY_META: Record<
  string,
  { label: string; icon: string; dot: string; bg: string; text: string }
> = {
  culto: {
    label: 'Culto',
    icon: 'church',
    dot: '#2563EB',
    bg: '#EFF6FF',
    text: '#1E40AF',
  },
  reunion: {
    label: 'Reunión',
    icon: 'account-group-outline',
    dot: '#4F46E5',
    bg: '#EEF2FF',
    text: '#3730A3',
  },
  celebracion: {
    label: 'Celebración',
    icon: 'party-popper',
    dot: '#E11D48',
    bg: '#FFF1F2',
    text: '#9F1239',
  },
  recaudacion: {
    label: 'Recaudación',
    icon: 'ticket-percent-outline',
    dot: '#059669',
    bg: '#ECFDF5',
    text: '#065F46',
  },
  mantenimiento: {
    label: 'Mantenimiento',
    icon: 'wrench-outline',
    dot: '#D97706',
    bg: '#FFFBEB',
    text: '#92400E',
  },
  otro: {
    label: 'General',
    icon: 'bookmark-outline',
    dot: '#475569',
    bg: '#F1F5F9',
    text: '#334155',
  },
};

export const appMD3Theme = {
  ...MD3LightTheme,
  roundness: 5,
  colors: {
    ...MD3LightTheme.colors,
    primary: MD3_COLORS.primary,
    onPrimary: MD3_COLORS.onPrimary,
    primaryContainer: MD3_COLORS.primaryContainer,
    onPrimaryContainer: MD3_COLORS.onPrimaryContainer,
    secondary: MD3_COLORS.secondary,
    onSecondary: MD3_COLORS.onSecondary,
    secondaryContainer: MD3_COLORS.secondaryContainer,
    onSecondaryContainer: MD3_COLORS.onSecondaryContainer,
    tertiary: MD3_COLORS.tertiary,
    onTertiary: MD3_COLORS.onTertiary,
    tertiaryContainer: MD3_COLORS.tertiaryContainer,
    onTertiaryContainer: MD3_COLORS.onTertiaryContainer,
    error: MD3_COLORS.error,
    onError: MD3_COLORS.onError,
    errorContainer: MD3_COLORS.errorContainer,
    onErrorContainer: MD3_COLORS.onErrorContainer,
    background: MD3_COLORS.background,
    onBackground: MD3_COLORS.onBackground,
    surface: MD3_COLORS.surface,
    onSurface: MD3_COLORS.onSurface,
    surfaceVariant: MD3_COLORS.surfaceVariant,
    onSurfaceVariant: MD3_COLORS.onSurfaceVariant,
    outline: MD3_COLORS.outline,
    outlineVariant: '#E2E8F0',
    elevation: {
      level0: 'transparent',
      level1: '#FFFFFF',
      level2: '#F8FAFC',
      level3: '#F1F5F9',
      level4: '#E2E8F0',
      level5: '#CBD5E1',
    },
  },
  fonts: configureFonts({ config: {} }),
};
