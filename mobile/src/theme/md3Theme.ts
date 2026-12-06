import { MD3LightTheme, configureFonts } from 'react-native-paper';

export const MD3_COLORS = {
  primary: '#0F172A',          // Slate 900 institucional de máximo contraste
  onPrimary: '#FFFFFF',
  primaryContainer: '#E2E8F0', // Indicador tonal suave MD3
  onPrimaryContainer: '#0F172A',

  secondary: '#1E3A8A',        // Azul Luterano
  onSecondary: '#FFFFFF',
  secondaryContainer: '#DBEAFE',
  onSecondaryContainer: '#1E3A8A',

  tertiary: '#047857',         // Esmeralda Pastoral
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#D1FAE5',
  onTertiaryContainer: '#064E3B',

  error: '#BE123C',
  onError: '#FFFFFF',
  errorContainer: '#FFE4E6',
  onErrorContainer: '#881337',

  warning: '#B45309',
  warningContainer: '#FEF3C7',
  onWarningContainer: '#78350F',

  background: '#F4F6F8',
  onBackground: '#0F172A',
  surface: '#FFFFFF',
  onSurface: '#0F172A',
  surfaceVariant: '#F1F5F9',
  onSurfaceVariant: '#475569',
  outline: '#94A3B8',
  outlineVariant: '#CBD5E1',
  textMuted: '#64748B',
};

export const CATEGORY_META: Record<
  string,
  { label: string; icon: string; dot: string; bg: string; text: string }
> = {
  culto: {
    label: 'Culto',
    icon: 'church',
    dot: '#1E3A8A',
    bg: '#EFF6FF',
    text: '#1E3A8A',
  },
  reunion: {
    label: 'Reunión',
    icon: 'account-group',
    dot: '#4338CA',
    bg: '#EEF2FF',
    text: '#3730A3',
  },
  celebracion: {
    label: 'Celebración',
    icon: 'party-popper',
    dot: '#BE185D',
    bg: '#FDF2F8',
    text: '#9D174D',
  },
  recaudacion: {
    label: 'Recaudación',
    icon: 'ticket-percent',
    dot: '#047857',
    bg: '#ECFDF5',
    text: '#065F46',
  },
  mantenimiento: {
    label: 'Mantenimiento',
    icon: 'wrench',
    dot: '#B45309',
    bg: '#FFFBEB',
    text: '#92400E',
  },
  otro: {
    label: 'General',
    icon: 'tag-outline',
    dot: '#475569',
    bg: '#F1F5F9',
    text: '#334155',
  },
};

export const appMD3Theme = {
  ...MD3LightTheme,
  roundness: 4,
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
    outlineVariant: MD3_COLORS.outlineVariant,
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
