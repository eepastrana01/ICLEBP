import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal as RNModal,
  TextInput as NativeTextInput,
  KeyboardAvoidingView,
  Platform,
  Dimensions,
  type StyleProp,
  type ViewStyle,
  type KeyboardTypeOptions,
} from 'react-native';
import { Text, ActivityIndicator } from 'react-native-paper';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withRepeat,
  withSequence,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  MD3_COLORS,
  SOFT_SHADOW,
  SPRING_SILKY,
} from '../theme/md3Theme';
import {
  MONTH_NAMES,
  DAY_NAMES_SHORT,
  parseLocalDate,
  formatReadableDate,
  toIsoDateString,
} from '../types/models';

const SCREEN_HEIGHT = Dimensions.get('window').height;

// Keys that belong on the outer Animated.View so Yoga flexbox layouts (rows, grids, percentages)
// work identically to a direct View/Pressable child.
const OUTER_FLEX_KEYS = new Set<keyof ViewStyle>([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'width',
  'minWidth',
  'maxWidth',
  'alignSelf',
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'marginHorizontal',
  'marginVertical',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'zIndex',
]);

function splitOuterAndInnerStyle(style?: StyleProp<ViewStyle>): {
  outerStyle: ViewStyle;
  innerStyle: ViewStyle;
} {
  const flat = (StyleSheet.flatten(style) || {}) as Record<string, any>;
  const outerStyle: Record<string, any> = {};
  const innerStyle: Record<string, any> = {};

  for (const key of Object.keys(flat)) {
    const val = flat[key];
    if (val === undefined) continue;
    if (OUTER_FLEX_KEYS.has(key as keyof ViewStyle)) {
      outerStyle[key] = val;
    } else {
      innerStyle[key] = val;
    }
  }

  // Prevent long text inside flex: 1 items from overflowing horizontal card rows
  if (
    (outerStyle.flex !== undefined || outerStyle.flexGrow !== undefined) &&
    outerStyle.minWidth === undefined
  ) {
    outerStyle.minWidth = 0;
  }

  return {
    outerStyle: outerStyle as ViewStyle,
    innerStyle: innerStyle as ViewStyle,
  };
}

// ==================== 1. FAST UI-THREAD SPRING PRESSABLE ====================
interface SpringPressableProps {
  children: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  scaleDown?: number;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SpringPressable({
  children,
  onPress,
  disabled = false,
  scaleDown = 0.972,
  haptic = false,
  style,
}: SpringPressableProps) {
  const scale = useSharedValue(1);
  const { outerStyle, innerStyle } = useMemo(() => splitOuterAndInnerStyle(style), [style]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const isInteractive = Boolean(onPress) && !disabled;

  if (!onPress) {
    return (
      <View style={[outerStyle, innerStyle, disabled && { opacity: 0.5 }]}>
        {children}
      </View>
    );
  }

  return (
    <Animated.View
      style={[outerStyle, animatedStyle, disabled && { opacity: 0.5 }]}
    >
      <Pressable
        disabled={!isInteractive}
        onPressIn={() => {
          scale.value = withTiming(scaleDown, {
            duration: 70,
            easing: Easing.out(Easing.quad),
          });
        }}
        onPressOut={() => {
          scale.value = withTiming(1, {
            duration: 120,
            easing: Easing.out(Easing.cubic),
          });
        }}
        onPress={() => {
          if (haptic) {
            Haptics.selectionAsync().catch(() => {});
          }
          onPress?.();
        }}
        style={innerStyle}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

// ==================== 2. SOFT SURFACE CARD ====================
export function FluidCard({
  children,
  style,
  onPress,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  delay?: number;
}) {
  const cardContent = (
    <View style={[styles.fluidCard, SOFT_SHADOW, style]}>{children}</View>
  );

  if (onPress) {
    return (
      <SpringPressable onPress={onPress} haptic scaleDown={0.98}>
        {cardContent}
      </SpringPressable>
    );
  }

  return cardContent;
}

// ==================== 3. GLIDING SEGMENTED PILL CONTROL ====================
export function FluidSegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: Array<{ key: T; label: string; icon?: string }>;
  value: T;
  onChange: (val: T) => void;
}) {
  const [containerWidth, setContainerWidth] = useState(0);
  const activeIndex = Math.max(
    0,
    options.findIndex((o) => o.key === value)
  );
  const pad = 4;
  const tabWidth =
    containerWidth > 0 ? (containerWidth - pad * 2) / options.length : 0;

  const translateX = useSharedValue(0);

  useEffect(() => {
    if (tabWidth > 0) {
      translateX.value = withSpring(activeIndex * tabWidth, SPRING_SILKY);
    }
  }, [activeIndex, tabWidth, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    width: tabWidth,
  }));

  return (
    <View
      style={styles.segTrack}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      {tabWidth > 0 && (
        <Animated.View style={[styles.segIndicator, SOFT_SHADOW, indicatorStyle]} />
      )}
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            style={styles.segOption}
            onPress={() => {
              if (opt.key !== value) {
                Haptics.selectionAsync().catch(() => {});
                onChange(opt.key);
              }
            }}
          >
            <View style={styles.segOptionInner}>
              {opt.icon ? (
                <MaterialCommunityIcons
                  name={opt.icon as any}
                  size={16}
                  color={active ? MD3_COLORS.onSurface : MD3_COLORS.textMuted}
                />
              ) : null}
              <Text
                style={[styles.segLabel, active && styles.segLabelActive]}
                numberOfLines={1}
              >
                {opt.label}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// ==================== 4. SCULPTED SOFT INPUT ====================
interface FluidInputProps {
  label?: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  icon?: string;
  rightIcon?: string;
  onRightPress?: () => void;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  multiline?: boolean;
  compact?: boolean;
}

export function FluidInput({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  rightIcon,
  onRightPress,
  secureTextEntry,
  keyboardType,
  autoCapitalize = 'sentences',
  multiline = false,
  compact = false,
}: FluidInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ marginBottom: compact ? 10 : 14 }}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View
        style={[
          styles.inputBox,
          compact && { minHeight: 48 },
          multiline && { minHeight: 84, alignItems: 'flex-start', paddingVertical: 10 },
          focused && styles.inputBoxFocused,
        ]}
      >
        {icon ? (
          <MaterialCommunityIcons
            name={icon as any}
            size={20}
            color={focused ? MD3_COLORS.secondary : MD3_COLORS.outline}
            style={multiline ? { marginTop: 4 } : undefined}
          />
        ) : null}
        <NativeTextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#94A3B8"
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCapitalize !== 'none'}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.nativeInput,
            compact && { fontSize: 15, paddingVertical: 8 },
            multiline && { textAlignVertical: 'top', minHeight: 58 },
          ]}
        />
        {rightIcon ? (
          <Pressable onPress={onRightPress} hitSlop={12}>
            <MaterialCommunityIcons
              name={rightIcon as any}
              size={20}
              color={MD3_COLORS.textMuted}
            />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// ==================== 5. SWIPEABLE SILKY BOTTOM SHEET ====================
interface SmoothSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function SmoothSheet({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: SmoothSheetProps) {
  const [rendered, setRendered] = useState(visible);
  const backdropOpacity = useSharedValue(0);
  const translateY = useSharedValue(SCREEN_HEIGHT * 0.65);

  const finishGestureClose = useCallback(() => {
    setRendered(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (visible) {
      setRendered(true);
      translateY.value = SCREEN_HEIGHT * 0.55;
      backdropOpacity.value = 0;
      const raf = requestAnimationFrame(() => {
        backdropOpacity.value = withTiming(1, { duration: 180 });
        translateY.value = withSpring(0, {
          damping: 28,
          stiffness: 340,
          mass: 0.68,
        });
      });
      return () => cancelAnimationFrame(raf);
    } else if (rendered) {
      backdropOpacity.value = withTiming(0, { duration: 150 });
      translateY.value = withTiming(
        SCREEN_HEIGHT * 0.7,
        { duration: 170, easing: Easing.in(Easing.cubic) }
      );
      const timer = setTimeout(() => setRendered(false), 175);
      return () => clearTimeout(timer);
    }
  }, [visible, rendered, backdropOpacity, translateY]);

  const triggerHapticClose = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-10, 6])
        .onUpdate((e) => {
          if (e.translationY >= 0) {
            translateY.value = e.translationY;
            const progress = Math.min(1, e.translationY / (SCREEN_HEIGHT * 0.42));
            backdropOpacity.value = 1 - progress * 0.85;
          } else {
            // Subtle upward rubber-band
            translateY.value = e.translationY * 0.12;
          }
        })
        .onEnd((e) => {
          const shouldClose = e.translationY > 88 || e.velocityY > 620;
          if (shouldClose) {
            runOnJS(triggerHapticClose)();
            backdropOpacity.value = withTiming(0, { duration: 150 });
            translateY.value = withTiming(
              SCREEN_HEIGHT * 0.75,
              { duration: 165, easing: Easing.out(Easing.cubic) },
              (finished) => {
                if (finished) {
                  runOnJS(finishGestureClose)();
                }
              }
            );
          } else {
            backdropOpacity.value = withTiming(1, { duration: 140 });
            translateY.value = withSpring(0, {
              damping: 26,
              stiffness: 340,
              mass: 0.65,
            });
          }
        }),
    [backdropOpacity, translateY, finishGestureClose, triggerHapticClose]
  );

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  if (!rendered) return null;

  return (
    <RNModal
      visible={rendered}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={styles.sheetRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Animated.View style={[styles.sheetBackdrop, backdropStyle]}>
            <Pressable
              style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
              onPress={onClose}
            />
          </Animated.View>

          <Animated.View style={[styles.sheetContainer, sheetStyle]}>
            <GestureDetector gesture={panGesture}>
              <Animated.View style={styles.sheetDragZone}>
                <View style={styles.sheetHandleWrap}>
                  <View style={styles.sheetHandle} />
                </View>

                <View style={styles.sheetHeader}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.sheetTitle} numberOfLines={1}>
                      {title}
                    </Text>
                    {subtitle ? (
                      <Text style={styles.sheetSub} numberOfLines={1}>
                        {subtitle}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    onPress={onClose}
                    hitSlop={10}
                    style={({ pressed }) => [
                      styles.closeCircle,
                      pressed && { opacity: 0.7, transform: [{ scale: 0.94 }] },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="close"
                      size={20}
                      color={MD3_COLORS.onSurfaceVariant}
                    />
                  </Pressable>
                </View>
              </Animated.View>
            </GestureDetector>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 12 }}
            >
              {children}
            </ScrollView>

            {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </RNModal>
  );
}

// ==================== 6. TOP SCREEN HEADER ====================
interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightActionIcon?: string;
  rightActionLabel?: string;
  onRightAction?: () => void;
}

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  rightActionIcon,
  rightActionLabel,
  onRightAction,
}: ScreenHeaderProps) {
  return (
    <View style={styles.headerContainer}>
      <View style={styles.headerLeft}>
        {onBack && (
          <SpringPressable
            onPress={onBack}
            haptic
            style={styles.backButton}
          >
            <MaterialCommunityIcons
              name="arrow-left"
              size={22}
              color={MD3_COLORS.onSurface}
            />
          </SpringPressable>
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      {onRightAction && (
        <SpringPressable onPress={onRightAction} haptic>
          <LinearGradient
            colors={['#0F172A', '#1E3A8A']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.headerActionBtn}
          >
            {rightActionIcon ? (
              <MaterialCommunityIcons
                name={rightActionIcon as any}
                size={18}
                color="#FFFFFF"
              />
            ) : null}
            {rightActionLabel ? (
              <Text style={styles.headerActionText}>{rightActionLabel}</Text>
            ) : null}
          </LinearGradient>
        </SpringPressable>
      )}
    </View>
  );
}

// ==================== 7. TACTILE SPRING ACTION BUTTON ====================
interface ActionButtonProps {
  label: string;
  icon?: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'tonal' | 'outline' | 'danger' | 'whatsapp';
  loading?: boolean;
  disabled?: boolean;
  compact?: boolean;
  fullWidth?: boolean;
}

export function ActionButton({
  label,
  icon,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  compact = false,
  fullWidth = false,
}: ActionButtonProps) {
  const isGradient =
    variant === 'primary' || variant === 'secondary' || variant === 'whatsapp';

  const palette = {
    primary: {
      grad: ['#0F172A', '#1E293B'] as [string, string],
      bg: MD3_COLORS.primary,
      text: '#FFFFFF',
      border: 'transparent',
    },
    secondary: {
      grad: ['#1E3A8A', '#2563EB'] as [string, string],
      bg: MD3_COLORS.secondary,
      text: '#FFFFFF',
      border: 'transparent',
    },
    whatsapp: {
      grad: ['#15803D', '#16A34A'] as [string, string],
      bg: '#15803D',
      text: '#FFFFFF',
      border: 'transparent',
    },
    tonal: {
      grad: ['#EEF2F7', '#EEF2F7'] as [string, string],
      bg: '#EEF2F7',
      text: MD3_COLORS.onSurface,
      border: 'transparent',
    },
    outline: {
      grad: ['#FFFFFF', '#FFFFFF'] as [string, string],
      bg: '#FFFFFF',
      text: MD3_COLORS.onSurface,
      border: 'rgba(15,23,42,0.12)',
    },
    danger: {
      grad: ['#FFF1F2', '#FFF1F2'] as [string, string],
      bg: '#FFF1F2',
      text: MD3_COLORS.error,
      border: 'rgba(225,29,72,0.16)',
    },
  }[variant];

  const inner = (
    <View style={styles.actionBtnInner}>
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : icon ? (
        <MaterialCommunityIcons
          name={icon as any}
          size={compact ? 18 : 20}
          color={palette.text}
        />
      ) : null}
      {label ? (
        <Text
          style={[
            styles.actionBtnLabel,
            {
              color: palette.text,
              fontSize: compact ? 13.5 : 15,
            },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );

  return (
    <SpringPressable
      onPress={disabled || loading ? undefined : onPress}
      disabled={disabled || loading}
      haptic
      style={{ alignSelf: fullWidth ? 'stretch' : 'auto' }}
    >
      {isGradient ? (
        <LinearGradient
          colors={palette.grad}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.actionBtn,
            {
              minHeight: compact ? 42 : 52,
              paddingHorizontal: compact ? (label ? 14 : 11) : 18,
              borderWidth: 0,
            },
          ]}
        >
          {inner}
        </LinearGradient>
      ) : (
        <View
          style={[
            styles.actionBtn,
            {
              backgroundColor: palette.bg,
              borderColor: palette.border,
              borderWidth: palette.border === 'transparent' ? 0 : 1,
              minHeight: compact ? 42 : 52,
              paddingHorizontal: compact ? (label ? 14 : 11) : 18,
            },
          ]}
        >
          {inner}
        </View>
      )}
    </SpringPressable>
  );
}

// ==================== 8. ANIMATED PROGRESS BAR ====================
export function FluidProgressBar({
  progress,
  color = '#2563EB',
  height = 8,
}: {
  progress: number;
  color?: string;
  height?: number;
}) {
  const clamped = Math.max(0, Math.min(100, progress));
  const widthPct = useSharedValue(clamped);

  useEffect(() => {
    widthPct.value = withTiming(clamped, {
      duration: 280,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, widthPct]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${widthPct.value}%`,
  }));

  return (
    <View style={[styles.progressTrack, { height, borderRadius: height / 2 }]}>
      <Animated.View
        style={[
          { height: '100%', backgroundColor: color, borderRadius: height / 2 },
          fillStyle,
        ]}
      />
    </View>
  );
}

// ==================== 9. BREATHING SHIMMER SKELETON ====================
export function SkeletonList({ count = 3 }: { count?: number }) {
  const pulse = useSharedValue(0.45);

  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(0.92, { duration: 650 }),
        withTiming(0.45, { duration: 650 })
      ),
      -1,
      true
    );
  }, [pulse]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: pulse.value,
  }));

  return (
    <View style={{ gap: 10, marginTop: 4 }}>
      {Array.from({ length: count }).map((_, idx) => (
        <Animated.View key={idx} style={[styles.skeletonCard, animStyle]}>
          <View style={styles.skeletonCircle} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={[styles.skeletonBar, { width: '68%' }]} />
            <View style={[styles.skeletonBar, { width: '42%', height: 11 }]} />
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

// ==================== 10. PRECISION 7-COLUMN SPANISH DATE PICKER ====================
const MONTH_ROWS = [
  [0, 1, 2, 3],
  [4, 5, 6, 7],
  [8, 9, 10, 11],
];

export function DatePickerField({
  label,
  value,
  onChange,
  minYear = 1925,
  maxYear = 2032,
}: {
  label: string;
  value: string;
  onChange: (isoDate: string) => void;
  minYear?: number;
  maxYear?: number;
}) {
  const [open, setOpen] = useState(false);
  const parsed = parseLocalDate(value || undefined);

  const [selYear, setSelYear] = useState(parsed.getFullYear());
  const [selMonth, setSelMonth] = useState(parsed.getMonth());
  const [selDay, setSelDay] = useState(parsed.getDate());
  const [showYearList, setShowYearList] = useState(false);

  const todayIso = useMemo(() => toIsoDateString(), []);

  const openPicker = () => {
    const d = parseLocalDate(value || undefined);
    setSelYear(d.getFullYear());
    setSelMonth(d.getMonth());
    setSelDay(d.getDate());
    setShowYearList(false);
    setOpen(true);
  };

  const daysInMonth = new Date(selYear, selMonth + 1, 0).getDate();
  const firstWeekday = new Date(selYear, selMonth, 1).getDay(); // 0 = Sun .. 6 = Sat
  const validDay = Math.min(selDay, daysInMonth);

  // Build exact 7-column calendar weeks so every row has 7 equal flex cells
  const calendarWeeks = useMemo(() => {
    const slots: Array<number | null> = [];
    for (let i = 0; i < firstWeekday; i++) slots.push(null);
    for (let d = 1; d <= daysInMonth; d++) slots.push(d);
    while (slots.length % 7 !== 0) slots.push(null);

    const weeks: Array<Array<number | null>> = [];
    for (let i = 0; i < slots.length; i += 7) {
      weeks.push(slots.slice(i, i + 7));
    }
    return weeks;
  }, [firstWeekday, daysInMonth]);

  const yearRows = useMemo(() => {
    const list: number[] = [];
    for (let y = maxYear; y >= minYear; y--) list.push(y);
    const rows: number[][] = [];
    for (let i = 0; i < list.length; i += 4) {
      rows.push(list.slice(i, i + 4));
    }
    return rows;
  }, [minYear, maxYear]);

  const handleConfirm = () => {
    const m = String(selMonth + 1).padStart(2, '0');
    const d = String(validDay).padStart(2, '0');
    onChange(`${selYear}-${m}-${d}`);
    setOpen(false);
  };

  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Pressable
        onPress={openPicker}
        style={({ pressed }) => [
          styles.dateButton,
          pressed && { opacity: 0.85, backgroundColor: '#E8EEF6' },
        ]}
      >
        <View style={styles.dateButtonInner}>
          <View style={styles.dateIconWrap}>
            <MaterialCommunityIcons
              name="calendar-month-outline"
              size={21}
              color={MD3_COLORS.secondary}
            />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.dateValueText} numberOfLines={1}>
              {value ? formatReadableDate(value) : 'Seleccionar fecha'}
            </Text>
            <Text style={styles.dateHintText} numberOfLines={1}>
              Toca para elegir día, mes y año
            </Text>
          </View>
          <MaterialCommunityIcons
            name="chevron-down"
            size={21}
            color={MD3_COLORS.textMuted}
          />
        </View>
      </Pressable>

      <SmoothSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={label}
        subtitle={`${validDay} de ${MONTH_NAMES[selMonth].toLowerCase()} de ${selYear}`}
        footer={
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Cancelar"
                variant="tonal"
                onPress={() => setOpen(false)}
                fullWidth
              />
            </View>
            <View style={{ flex: 1 }}>
              <ActionButton
                label="Confirmar"
                icon="check"
                variant="primary"
                onPress={handleConfirm}
                fullWidth
              />
            </View>
          </View>
        }
      >
        {/* Year Stepper Row */}
        <View style={styles.yearRow}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSelYear((y) => Math.max(minYear, y - 1));
            }}
            style={({ pressed }) => [
              styles.yearStepBtn,
              pressed && styles.cellPressed,
            ]}
          >
            <MaterialCommunityIcons
              name="minus"
              size={21}
              color={MD3_COLORS.onSurface}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setShowYearList((v) => !v);
            }}
            style={({ pressed }) => [
              styles.yearCenterChip,
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text style={styles.yearCenterText}>Año {selYear}</Text>
            <MaterialCommunityIcons
              name={showYearList ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={MD3_COLORS.secondary}
            />
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setSelYear((y) => Math.min(maxYear, y + 1));
            }}
            style={({ pressed }) => [
              styles.yearStepBtn,
              pressed && styles.cellPressed,
            ]}
          >
            <MaterialCommunityIcons
              name="plus"
              size={21}
              color={MD3_COLORS.onSurface}
            />
          </Pressable>
        </View>

        {showYearList ? (
          <View style={{ gap: 8, paddingVertical: 4 }}>
            {yearRows.map((row, rIdx) => (
              <View key={rIdx} style={{ flexDirection: 'row', gap: 8 }}>
                {row.map((yr) => {
                  const active = yr === selYear;
                  return (
                    <Pressable
                      key={yr}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setSelYear(yr);
                        setShowYearList(false);
                      }}
                      style={({ pressed }) => [
                        styles.yearGridCell,
                        active && styles.yearGridCellActive,
                        pressed && styles.cellPressed,
                      ]}
                    >
                      <Text
                        style={[
                          styles.yearGridText,
                          active && styles.cellTextActive,
                        ]}
                      >
                        {yr}
                      </Text>
                    </Pressable>
                  );
                })}
                {row.length < 4 &&
                  Array.from({ length: 4 - row.length }).map((_, emptyIdx) => (
                    <View key={`e-${emptyIdx}`} style={{ flex: 1 }} />
                  ))}
              </View>
            ))}
          </View>
        ) : (
          <View>
            {/* 4x3 Equal-Width Month Matrix */}
            <Text style={styles.subSectionLabel}>Mes</Text>
            <View style={{ gap: 8 }}>
              {MONTH_ROWS.map((row, rIdx) => (
                <View key={rIdx} style={{ flexDirection: 'row', gap: 8 }}>
                  {row.map((mIdx) => {
                    const active = mIdx === selMonth;
                    return (
                      <Pressable
                        key={mIdx}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setSelMonth(mIdx);
                        }}
                        style={({ pressed }) => [
                          styles.monthCell,
                          active && styles.monthCellActive,
                          pressed && styles.cellPressed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.monthCellText,
                            active && styles.cellTextActive,
                          ]}
                          numberOfLines={1}
                        >
                          {MONTH_NAMES[mIdx].substring(0, 3)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* 7-Column Real Weekday Calendar Matrix */}
            <Text style={[styles.subSectionLabel, { marginTop: 16 }]}>
              Calendario del Mes
            </Text>
            <View style={styles.calendarBox}>
              <View style={styles.weekHeaderRow}>
                {DAY_NAMES_SHORT.map((dName, idx) => (
                  <View key={idx} style={styles.weekHeaderCell}>
                    <Text
                      style={[
                        styles.weekHeaderText,
                        idx === 0 && { color: MD3_COLORS.secondary },
                      ]}
                    >
                      {dName.substring(0, 2)}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={{ gap: 6 }}>
                {calendarWeeks.map((week, wIdx) => (
                  <View key={wIdx} style={styles.weekRow}>
                    {week.map((dayNum, cIdx) => {
                      if (dayNum === null) {
                        return <View key={`empty-${cIdx}`} style={styles.dayCellEmpty} />;
                      }
                      const active = dayNum === validDay;
                      const cellIso = `${selYear}-${String(selMonth + 1).padStart(
                        2,
                        '0'
                      )}-${String(dayNum).padStart(2, '0')}`;
                      const isToday = cellIso === todayIso;

                      return (
                        <Pressable
                          key={dayNum}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setSelDay(dayNum);
                          }}
                          style={({ pressed }) => [
                            styles.dayCell,
                            isToday && !active && styles.dayCellToday,
                            active && styles.dayCellActive,
                            pressed && styles.cellPressed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayCellText,
                              isToday && !active && { color: MD3_COLORS.secondary, fontWeight: '900' },
                              active && styles.cellTextActive,
                            ]}
                          >
                            {dayNum}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}
      </SmoothSheet>
    </View>
  );
}

// ==================== 11. SMOOTH CONFIRMATION SHEET ====================
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel = 'Confirmar',
  danger = false,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <SmoothSheet
      visible={visible}
      onClose={onCancel}
      title={title}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <ActionButton
              label="Cancelar"
              variant="tonal"
              onPress={onCancel}
              fullWidth
            />
          </View>
          <View style={{ flex: 1 }}>
            <ActionButton
              label={confirmLabel}
              icon={danger ? 'trash-can-outline' : 'check'}
              variant={danger ? 'danger' : 'primary'}
              onPress={onConfirm}
              fullWidth
            />
          </View>
        </View>
      }
    >
      <Text style={styles.confirmMessage}>{message}</Text>
    </SmoothSheet>
  );
}

// ==================== 12. EMPTY STATE ====================
export function EmptyState({
  icon,
  title,
  subtitle,
}: {
  icon: string;
  title: string;
  subtitle: string;
}) {
  return (
    <View style={[styles.emptyBox, SOFT_SHADOW]}>
      <View style={styles.emptyIconCircle}>
        <MaterialCommunityIcons name={icon as any} size={32} color={MD3_COLORS.outline} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptySub}>{subtitle}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fluidCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  segTrack: {
    flexDirection: 'row',
    backgroundColor: '#E8ECF3',
    borderRadius: 16,
    padding: 4,
    position: 'relative',
    minHeight: 46,
    alignItems: 'center',
  },
  segIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  segOption: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    paddingHorizontal: 4,
  },
  segOptionInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  segLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: MD3_COLORS.textMuted,
  },
  segLabelActive: {
    color: MD3_COLORS.onSurface,
    fontWeight: '800',
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 6,
    marginLeft: 2,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: MD3_COLORS.inputFill,
    borderRadius: 16,
    minHeight: 54,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(148, 163, 184, 0.18)',
  },
  inputBoxFocused: {
    backgroundColor: '#FFFFFF',
    borderColor: MD3_COLORS.secondary,
  },
  nativeInput: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: '600',
    color: MD3_COLORS.onSurface,
    paddingVertical: 10,
  },
  sheetRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
  },
  sheetContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 20,
    paddingBottom: Platform.OS === 'ios' ? 30 : 20,
    maxHeight: '90%',
  },
  sheetDragZone: {
    paddingTop: 10,
    paddingBottom: 6,
  },
  sheetHandleWrap: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  sheetHandle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 8,
    paddingBottom: 6,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    letterSpacing: -0.3,
  },
  sheetSub: {
    fontSize: 13,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    marginTop: 2,
  },
  closeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(15,23,42,0.06)',
  },
  headerContainer: {
    backgroundColor: MD3_COLORS.background,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    minWidth: 0,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: MD3_COLORS.onSurface,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: MD3_COLORS.textMuted,
    marginTop: 1,
  },
  headerActionBtn: {
    borderRadius: 15,
    paddingHorizontal: 14,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerActionText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  actionBtn: {
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  actionBtnLabel: {
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  progressTrack: {
    width: '100%',
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  skeletonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  skeletonCircle: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: '#E2E8F0',
  },
  skeletonBar: {
    height: 14,
    borderRadius: 7,
    backgroundColor: '#E2E8F0',
  },
  dateButton: {
    backgroundColor: MD3_COLORS.inputFill,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(148,163,184,0.18)',
    minHeight: 56,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  dateButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateValueText: {
    fontSize: 15,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
  },
  dateHintText: {
    fontSize: 12,
    color: MD3_COLORS.textMuted,
    marginTop: 1,
  },
  yearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 10,
  },
  yearStepBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearCenterChip: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
  },
  yearCenterText: {
    fontSize: 16.5,
    fontWeight: '800',
    color: MD3_COLORS.secondary,
  },
  yearGridCell: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  yearGridCellActive: {
    backgroundColor: MD3_COLORS.primary,
  },
  yearGridText: {
    fontSize: 15,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  subSectionLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: MD3_COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  monthCell: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#F4F6FA',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.04)',
  },
  monthCellActive: {
    backgroundColor: MD3_COLORS.secondary,
    borderColor: MD3_COLORS.secondary,
  },
  monthCellText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  calendarBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 18,
    padding: 10,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  weekHeaderRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  weekHeaderCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 3,
  },
  weekHeaderText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: MD3_COLORS.textMuted,
  },
  weekRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dayCellEmpty: {
    flex: 1,
    height: 40,
  },
  dayCell: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.05)',
  },
  dayCellToday: {
    borderColor: MD3_COLORS.secondary,
    borderWidth: 1.5,
    backgroundColor: '#EFF6FF',
  },
  dayCellActive: {
    backgroundColor: MD3_COLORS.primary,
    borderColor: MD3_COLORS.primary,
  },
  dayCellText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: MD3_COLORS.onSurface,
  },
  cellTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  cellPressed: {
    opacity: 0.72,
    transform: [{ scale: 0.96 }],
  },
  confirmMessage: {
    fontSize: 15.5,
    lineHeight: 23,
    color: MD3_COLORS.onSurfaceVariant,
    paddingVertical: 6,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 28,
    alignItems: 'center',
    marginTop: 10,
    borderWidth: 1,
    borderColor: MD3_COLORS.hairline,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: MD3_COLORS.onSurface,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 13.5,
    color: MD3_COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 20,
  },
});
