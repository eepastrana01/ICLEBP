import React, { useState, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Printer,
  Download,
  Image as ImageIcon,
  Sparkles,
  Calendar,
  Layers,
  Palette,
  Quote,
  Check,
  MapPin,
  Clock,
  Church,
  Ticket,
  PartyPopper,
  Users,
  Wrench,
  Tag,
  AlertCircle
} from 'lucide-react';
import api from '../lib/api';
import { LOGO_ICLEB_HD_BASE64 } from '../lib/logoHdBase64';
import { detectCategoryFromTitle, type Actividad } from './ActivityModal';
import { Button } from './ui/Button';
import { Select } from './ui/Select';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const DAY_NAMES_SHORT = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];

interface ThemeOption {
  id: string;
  name: string;
  tagline: string;
  accentColor: string;
  headerBgStyle: { background: string };
  headerBg: string;
  headerText: string;
  paperBgStyle: { backgroundColor: string };
  paperBg: string;
  cardBgStyle: { backgroundColor: string; borderColor: string };
  cardBg: string;
  cardBorder: string;
  dayBadgeBgStyle: { backgroundColor: string; color: string };
  dayBadgeBg: string;
  dayBadgeText: string;
  titleColor: string;
  mutedColor: string;
  verseBgStyle: { backgroundColor: string; borderColor: string; color: string };
  verseBg: string;
  verseBorder: string;
  verseText: string;
  tagDot: string;
}

const THEMES: Record<string, ThemeOption> = {
  slate: {
    id: 'slate',
    name: 'Editorial Moderno',
    tagline: 'Minimalista & Limpio',
    accentColor: '#0F172A',
    headerBgStyle: { background: 'linear-gradient(to right, #020617, #0f172a, #020617)' },
    headerBg: 'bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950',
    headerText: 'text-white',
    paperBgStyle: { backgroundColor: '#F8FAFC' },
    paperBg: 'bg-[#F8FAFC]',
    cardBgStyle: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' },
    cardBg: 'bg-white',
    cardBorder: 'border-slate-200',
    dayBadgeBgStyle: { backgroundColor: '#0F172A', color: '#FFFFFF' },
    dayBadgeBg: 'bg-slate-900 text-white',
    dayBadgeText: 'text-slate-900',
    titleColor: 'text-slate-900',
    mutedColor: 'text-slate-600',
    verseBgStyle: { backgroundColor: '#F1F5F9', borderColor: '#E2E8F0', color: '#0F172A' },
    verseBg: 'bg-slate-100',
    verseBorder: 'border-slate-200',
    verseText: 'text-slate-900',
    tagDot: 'bg-slate-800'
  },
  navy: {
    id: 'navy',
    name: 'Azul Clásico',
    tagline: 'Institucional & Sobrio',
    accentColor: '#1E3A8A',
    headerBgStyle: { background: 'linear-gradient(to right, #090d16, #172554, #090d16)' },
    headerBg: 'bg-gradient-to-r from-slate-900 via-blue-950 to-slate-900',
    headerText: 'text-white',
    paperBgStyle: { backgroundColor: '#F8FAFC' },
    paperBg: 'bg-[#F8FAFC]',
    cardBgStyle: { backgroundColor: '#FFFFFF', borderColor: '#E2E8F0' },
    cardBg: 'bg-white',
    cardBorder: 'border-slate-200',
    dayBadgeBgStyle: { backgroundColor: '#1E3A8A', color: '#FFFFFF' },
    dayBadgeBg: 'bg-blue-900 text-white',
    dayBadgeText: 'text-blue-900',
    titleColor: 'text-slate-900',
    mutedColor: 'text-slate-600',
    verseBgStyle: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE', color: '#172554' },
    verseBg: 'bg-blue-50',
    verseBorder: 'border-blue-200',
    verseText: 'text-blue-950',
    tagDot: 'bg-blue-700'
  },
  sage: {
    id: 'sage',
    name: 'Salvia & Menta',
    tagline: 'Natural & Pacífico',
    accentColor: '#065F46',
    headerBgStyle: { background: 'linear-gradient(to right, #022c22, #042f2e, #022c22)' },
    headerBg: 'bg-gradient-to-r from-emerald-950 via-teal-950 to-emerald-950',
    headerText: 'text-white',
    paperBgStyle: { backgroundColor: '#F4F7F5' },
    paperBg: 'bg-[#F4F7F5]',
    cardBgStyle: { backgroundColor: '#FFFFFF', borderColor: '#D1FAE5' },
    cardBg: 'bg-white',
    cardBorder: 'border-emerald-200',
    dayBadgeBgStyle: { backgroundColor: '#065F46', color: '#FFFFFF' },
    dayBadgeBg: 'bg-emerald-800 text-white',
    dayBadgeText: 'text-emerald-800',
    titleColor: 'text-emerald-950',
    mutedColor: 'text-emerald-800',
    verseBgStyle: { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0', color: '#064E3B' },
    verseBg: 'bg-emerald-50',
    verseBorder: 'border-emerald-200',
    verseText: 'text-emerald-950',
    tagDot: 'bg-emerald-600'
  },
  terracotta: {
    id: 'terracotta',
    name: 'Terracota',
    tagline: 'Cálido & Reforma',
    accentColor: '#9C4221',
    headerBgStyle: { background: 'linear-gradient(to right, #451a03, #7c2d12, #451a03)' },
    headerBg: 'bg-gradient-to-r from-[#5E2211] via-[#7A2E16] to-[#5E2211]',
    headerText: 'text-white',
    paperBgStyle: { backgroundColor: '#FAF6F2' },
    paperBg: 'bg-[#FAF6F2]',
    cardBgStyle: { backgroundColor: '#FFFFFF', borderColor: '#FDE68A' },
    cardBg: 'bg-white',
    cardBorder: 'border-amber-200',
    dayBadgeBgStyle: { backgroundColor: '#9C4221', color: '#FFFFFF' },
    dayBadgeBg: 'bg-[#9C4221] text-white',
    dayBadgeText: 'text-[#9C4221]',
    titleColor: 'text-stone-900',
    mutedColor: 'text-stone-600',
    verseBgStyle: { backgroundColor: '#FFFBEB', borderColor: '#FDE68A', color: '#78350F' },
    verseBg: 'bg-amber-50',
    verseBorder: 'border-amber-200',
    verseText: 'text-[#7A2E16]',
    tagDot: 'bg-[#9C4221]'
  },
  burgundy: {
    id: 'burgundy',
    name: 'Borgoña Real',
    tagline: 'Festivo & Distinguido',
    accentColor: '#831843',
    headerBgStyle: { background: 'linear-gradient(to right, #4c0519, #3b0764, #4c0519)' },
    headerBg: 'bg-gradient-to-r from-rose-950 via-purple-950 to-rose-950',
    headerText: 'text-white',
    paperBgStyle: { backgroundColor: '#FCF8F9' },
    paperBg: 'bg-[#FCF8F9]',
    cardBgStyle: { backgroundColor: '#FFFFFF', borderColor: '#FECDD3' },
    cardBg: 'bg-white',
    cardBorder: 'border-rose-200',
    dayBadgeBgStyle: { backgroundColor: '#831843', color: '#FFFFFF' },
    dayBadgeBg: 'bg-[#831843] text-white',
    dayBadgeText: 'text-[#831843]',
    titleColor: 'text-slate-900',
    mutedColor: 'text-slate-600',
    verseBgStyle: { backgroundColor: '#FFF1F2', borderColor: '#FECDD3', color: '#881337' },
    verseBg: 'bg-rose-50',
    verseBorder: 'border-rose-200',
    verseText: 'text-[#831843]',
    tagDot: 'bg-[#831843]'
  }
};

const VERSE_SUGGESTIONS = [
  '«El Señor es mi pastor; nada me faltará.» — Salmo 23:1',
  '«Porque por gracia sois salvos por medio de la fe; y esto no de vosotros, pues es don de Dios.» — Efesios 2:8',
  '«Mirad cuán bueno y cuán delicioso es habitar los hermanos juntos en armonía.» — Salmo 133:1',
  '«Consagraos hoy al Señor para que él os dé hoy su bendición.» — Éxodo 32:29',
  '«Yo y mi casa serviremos al Señor.» — Josué 24:15',
  '«Todo lo que hagáis, hacedlo de corazón, como para el Señor y no para los hombres.» — Colosenses 3:23'
];

function getCategoryIcon(catId: string) {
  switch (catId) {
    case 'mantenimiento': return Wrench;
    case 'recaudacion': return Ticket;
    case 'celebracion': return PartyPopper;
    case 'reunion': return Users;
    case 'culto': return Church;
    default: return Tag;
  }
}

export default function CarteleraView() {
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [themeKey, setThemeKey] = useState<string>('slate');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [verseText, setVerseText] = useState<string>(
    '«El Señor es mi pastor; nada me faltará.» — Salmo 23:1'
  );
  const [exportingType, setExportingType] = useState<'pdf' | 'image' | null>(null);

  const printSheetRef = useRef<HTMLDivElement>(null);

  // Cargar actividades desde la API
  const { data: actividades = [], isLoading } = useQuery<Actividad[]>({
    queryKey: ['actividades'],
    queryFn: async () => {
      const res = await api.get('/actividades');
      return res.data;
    }
  });

  // Filtrar actividades del mes seleccionado
  const monthActivities = useMemo(() => {
    return actividades.filter((a) => {
      if (!a.fecha) return false;
      const f = new Date(a.fecha);
      const local = new Date(f.getTime() + f.getTimezoneOffset() * 60000);
      return local.getMonth() === selectedMonth && local.getFullYear() === selectedYear;
    }).sort((a, b) => new Date(a.fecha).getTime() - new Date(b.fecha).getTime());
  }, [actividades, selectedMonth, selectedYear]);

  // Inicializar selección con todas las del mes
  React.useEffect(() => {
    setSelectedIds(monthActivities.map(a => a.id));
  }, [monthActivities]);

  // Actividades elegidas para la cartelera
  const displayedActivities = useMemo(() => {
    return monthActivities.filter(a => selectedIds.includes(a.id));
  }, [monthActivities, selectedIds]);

  const theme = THEMES[themeKey] || THEMES.slate;

  const toggleSelectId = (id: number) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    setSelectedIds(monthActivities.map(a => a.id));
  };

  const handleDeselectAll = () => {
    setSelectedIds([]);
  };

  // 1. Impresión directa nativa
  const handlePrint = () => {
    window.print();
  };

  // Helper para generar el canvas de la cartelera con sanitización total de estilos
  const generateSheetCanvas = async (element: HTMLElement) => {
    const isLandscape = orientation === 'landscape';
    const targetWidth = isLandscape ? 1056 : 816;
    const targetHeight = isLandscape ? 816 : 1056;

    const helperCanvas = document.createElement('canvas');
    helperCanvas.width = 1;
    helperCanvas.height = 1;
    const helperCtx = helperCanvas.getContext('2d', { willReadFrequently: true });

    const convertSingleColor = (colorStr: string): string => {
      if (!colorStr || colorStr === 'transparent' || colorStr === 'none' || colorStr === 'inherit') {
        return colorStr;
      }
      if (!helperCtx) return '#000000';
      try {
        helperCtx.clearRect(0, 0, 1, 1);
        helperCtx.fillStyle = colorStr;
        helperCtx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = helperCtx.getImageData(0, 0, 1, 1).data;
        return `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(3)})`;
      } catch {
        return '#000000';
      }
    };

    const toRgba = (val: string): string => {
      if (!val || typeof val !== 'string') return val;
      if (!val.includes('oklch') && !val.includes('oklab') && !val.includes('color-mix')) {
        return val;
      }
      if (val.startsWith('oklch(') || val.startsWith('oklab(') || val.startsWith('color-mix(')) {
        return convertSingleColor(val);
      }
      return val.replace(/oklch\([^)]+\)|oklab\([^)]+\)/g, (match) => convertSingleColor(match));
    };

    const createStyleProxy = (style: CSSStyleDeclaration) => {
      return new Proxy(style, {
        get(target, prop) {
          if (prop === 'getPropertyValue') {
            return (propName: string) => {
              const v = target.getPropertyValue(propName);
              return toRgba(v);
            };
          }
          const v = (target as any)[prop];
          if (typeof v === 'string') {
            return toRgba(v);
          }
          if (typeof v === 'function') {
            return v.bind(target);
          }
          return v;
        }
      });
    };

    const origWindowGetComputedStyle = window.getComputedStyle;
    window.getComputedStyle = function (elt: Element, pseudoElt?: string | null) {
      const style = origWindowGetComputedStyle.call(this, elt, pseudoElt);
      return createStyleProxy(style);
    };

    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        logging: false,
        backgroundColor: '#FFFFFF',
        scrollX: 0,
        scrollY: 0,
        x: 0,
        y: 0,
        width: targetWidth,
        height: targetHeight,
        windowWidth: targetWidth,
        windowHeight: targetHeight,
        onclone: (clonedDoc) => {
          const clonedWin = clonedDoc.defaultView;
          if (clonedWin && clonedWin.getComputedStyle) {
            const origClonedGetComputedStyle = clonedWin.getComputedStyle.bind(clonedWin);
            clonedWin.getComputedStyle = function (elt: Element, pseudoElt?: string | null) {
              const style = origClonedGetComputedStyle(elt, pseudoElt);
              return createStyleProxy(style);
            };
          }

          clonedDoc.body.style.margin = '0px';
          clonedDoc.body.style.padding = '0px';
          clonedDoc.body.style.backgroundColor = '#FFFFFF';

          const clonedEl = clonedDoc.getElementById('lienzo-cartelera-imprimible');
          if (clonedEl) {
            clonedEl.style.position = 'absolute';
            clonedEl.style.top = '0px';
            clonedEl.style.left = '0px';
            clonedEl.style.margin = '0px';
            clonedEl.style.width = `${targetWidth}px`;
            clonedEl.style.height = `${targetHeight}px`;
            clonedEl.style.minHeight = `${targetHeight}px`;
            clonedEl.style.maxHeight = `${targetHeight}px`;
            clonedEl.style.boxShadow = 'none';
            clonedEl.style.transform = 'none';
            clonedEl.style.borderRadius = '0px';

            const glows = clonedEl.querySelectorAll('.cartelera-decor-glow');
            glows.forEach((g) => {
              (g as HTMLElement).style.display = 'none';
            });

            const allCloned = [clonedEl, ...Array.from(clonedEl.querySelectorAll('*'))] as HTMLElement[];
            allCloned.forEach((node) => {
              if (!node.style) return;
              node.style.filter = 'none';

              // Sanitizar fuentes y eliminar recortes agresivos
              if (node.tagName === 'H4' || node.tagName === 'P' || node.tagName === 'SPAN') {
                node.style.overflow = 'visible';
                (node.style as any).webkitLineClamp = 'unset';
                (node.style as any).webkitBoxOrient = 'unset';
              }
            });
          }
        }
      });

      window.getComputedStyle = origWindowGetComputedStyle;
      return canvas;
    } catch (error) {
      window.getComputedStyle = origWindowGetComputedStyle;
      throw error;
    }
  };

  // 2. Exportar como Documento PDF
  const handleDownloadPdf = async () => {
    if (!printSheetRef.current) return;
    setExportingType('pdf');

    try {
      const canvas = await generateSheetCanvas(printSheetRef.current);
      const isLandscape = orientation === 'landscape';

      const pdf = new jsPDF({
        orientation: isLandscape ? 'landscape' : 'portrait',
        unit: 'mm',
        format: 'letter'
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      const imgData = canvas.toDataURL('image/png', 1.0);
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');

      const fileName = `Cartelera_${MONTH_NAMES[selectedMonth]}_${selectedYear}.pdf`;
      pdf.save(fileName);
    } catch (err: any) {
      console.error('Error generando PDF de cartelera:', err);
      alert('Hubo un inconveniente al generar el PDF. Puedes usar el botón "Imprimir Hoja" como alternativa.');
    } finally {
      setExportingType(null);
    }
  };

  // 3. Exportar como Imagen PNG
  const handleDownloadImage = async () => {
    if (!printSheetRef.current) return;
    setExportingType('image');

    try {
      const canvas = await generateSheetCanvas(printSheetRef.current);

      canvas.toBlob((blob) => {
        try {
          if (!blob) {
            const link = document.createElement('a');
            link.download = `Cartelera_${MONTH_NAMES[selectedMonth]}_${selectedYear}.png`;
            link.href = canvas.toDataURL('image/png');
            link.click();
            return;
          }
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.download = `Cartelera_${MONTH_NAMES[selectedMonth]}_${selectedYear}.png`;
          link.href = url;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        } finally {
          setExportingType(null);
        }
      }, 'image/png');
    } catch (err: any) {
      console.error('Error exportando imagen de cartelera:', err);
      alert('Hubo un inconveniente al generar la imagen. Puedes usar el botón "Imprimir Hoja" como alternativa.');
      setExportingType(null);
    }
  };

  // Dimensiones dinámicas y proporcionadas según cantidad de actividades (evita vacíos y recortes)
  const cardSizeConfig = useMemo(() => {
    const count = displayedActivities.length;
    if (orientation === 'landscape') {
      if (count <= 4) {
        return { 
          cols: 'grid-cols-2', 
          pad: 'p-4 sm:p-5', 
          gap: 'gap-4', 
          dateSize: 'w-16 h-16 sm:w-18 sm:h-18', 
          dateBadgePx: 72,
          titleSize: 'text-base font-bold', 
          descSize: 'text-xs' 
        };
      }
      if (count <= 8) {
        return { 
          cols: 'grid-cols-3', 
          pad: 'p-3.5 sm:p-4', 
          gap: 'gap-3', 
          dateSize: 'w-14 h-14', 
          dateBadgePx: 56,
          titleSize: 'text-sm font-bold', 
          descSize: 'text-[11px]' 
        };
      }
      return { 
        cols: 'grid-cols-4', 
        pad: 'p-2.5 sm:p-3', 
        gap: 'gap-2.5', 
        dateSize: 'w-12 h-12', 
        dateBadgePx: 48,
        titleSize: 'text-xs font-bold', 
        descSize: 'text-[10px]' 
      };
    } else {
      // Orientación Vertical (Retrato)
      if (count <= 3) {
        return { 
          cols: 'grid-cols-1', 
          pad: 'p-6 sm:p-7', 
          gap: 'gap-5 sm:gap-6', 
          dateSize: 'w-20 h-20', 
          dateBadgePx: 80,
          titleSize: 'text-lg sm:text-xl font-black', 
          descSize: 'text-sm' 
        };
      }
      if (count <= 5) {
        return { 
          cols: 'grid-cols-1', 
          pad: 'p-5 sm:p-5.5', 
          gap: 'gap-4 sm:gap-4.5', 
          dateSize: 'w-18 h-18 sm:w-20 sm:h-20', 
          dateBadgePx: 76,
          titleSize: 'text-base sm:text-lg font-bold', 
          descSize: 'text-xs sm:text-sm' 
        };
      }
      if (count <= 7) {
        return { 
          cols: 'grid-cols-1', 
          pad: 'p-3.5 sm:p-4', 
          gap: 'gap-3 sm:gap-3.5', 
          dateSize: 'w-16 h-16', 
          dateBadgePx: 64,
          titleSize: 'text-sm sm:text-base font-bold', 
          descSize: 'text-xs' 
        };
      }
      return { 
        cols: 'grid-cols-2', 
        pad: 'p-3 sm:p-3.5', 
        gap: 'gap-3', 
        dateSize: 'w-14 h-14', 
        dateBadgePx: 56,
        titleSize: 'text-xs sm:text-sm font-bold', 
        descSize: 'text-[11px]' 
      };
    }
  }, [displayedActivities.length, orientation]);

  return (
    <div className="space-y-6 pb-16 font-sans text-slate-900">
      {/* Estilos específicos para impresión directa en papel tamaño Carta */}
      <style>{`
        @media print {
          body, html {
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          nav, aside, header, .no-print, [role="navigation"] {
            display: none !important;
          }
          .cartelera-print-container {
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100vw !important;
            height: 100vh !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
          }
          @page {
            size: letter ${orientation};
            margin: 6mm;
          }
        }
      `}</style>

      {/* Cabecera del Módulo (Material Surface Header) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 border border-slate-200/80 shadow-2xs mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-700" />
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
              Cartelera Mural • ICLEB
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900">
            Cartelera Mensual de Actividades
          </h1>
          <p className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5 max-w-2xl">
            Diseña e imprime el calendario visual de actividades en tamaño carta para la pizarra informativa del templo.
          </p>
        </div>

        {/* Acciones principales de exportación */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            onClick={handlePrint}
            disabled={exportingType !== null || displayedActivities.length === 0}
            className="gap-2 bg-slate-900 hover:bg-slate-850 text-white shadow-2xs"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir Hoja</span>
          </Button>

          <Button
            variant="outline"
            onClick={handleDownloadPdf}
            disabled={exportingType !== null || displayedActivities.length === 0}
            className="gap-2 shadow-2xs"
          >
            <Download className={`w-4 h-4 text-slate-700 ${exportingType === 'pdf' ? 'animate-bounce' : ''}`} />
            <span>{exportingType === 'pdf' ? 'Generando PDF...' : 'Descargar PDF'}</span>
          </Button>

          <Button
            variant="outline"
            onClick={handleDownloadImage}
            disabled={exportingType !== null || displayedActivities.length === 0}
            className="gap-2 shadow-2xs"
          >
            <ImageIcon className={`w-4 h-4 text-slate-700 ${exportingType === 'image' ? 'animate-bounce' : ''}`} />
            <span>{exportingType === 'image' ? 'Guardando imagen...' : 'Guardar Imagen'}</span>
          </Button>
        </div>
      </div>

      {/* Grid: Panel de Control (Izquierda) + Lienzo de Impresión (Derecha) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        
        {/* PANEL DE CONTROL / HERRAMIENTAS */}
        <div className="lg:col-span-4 space-y-5 no-print">
          
          {/* 1. Selector de Mes y Año (Custom Dropdowns) */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
            <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-600" />
              Período a Imprimir
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <Select
                value={selectedMonth}
                onChange={(val) => setSelectedMonth(Number(val))}
                options={MONTH_NAMES.map((m, idx) => ({ value: idx, label: m }))}
              />
              <Select
                value={selectedYear}
                onChange={(val) => setSelectedYear(Number(val))}
                options={[2024, 2025, 2026, 2027, 2028].map((y) => ({ value: y, label: String(y) }))}
              />
            </div>
          </div>

          {/* 2. Orientación y Paleta de Colores */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-4">
            {/* Orientación */}
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-2.5">
                <Layers className="w-3.5 h-3.5 text-slate-700" />
                Orientación del Papel (Carta)
              </label>
              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl border border-slate-200/60">
                <button
                  type="button"
                  onClick={() => setOrientation('portrait')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all text-center flex items-center justify-center gap-2 cursor-pointer ${
                    orientation === 'portrait'
                      ? 'bg-white text-slate-900 shadow-2xs font-black'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <svg className="w-3.5 h-3.5 text-slate-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="5" y="3" width="14" height="18" rx="2"/><line x1="9" y1="7" x2="15" y2="7"/></svg>
                  <span>Vertical</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation('landscape')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition-all text-center flex items-center justify-center gap-2 cursor-pointer ${
                    orientation === 'landscape'
                      ? 'bg-white text-slate-900 shadow-2xs font-black'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <svg className="w-3.5 h-3.5 text-slate-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="3" y="5" width="18" height="14" rx="2"/><line x1="7" y1="9" x2="13" y2="9"/></svg>
                  <span>Horizontal</span>
                </button>
              </div>
            </div>

            {/* Temas / Paletas */}
            <div>
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-2.5">
                <Palette className="w-3.5 h-3.5 text-slate-700" />
                Estilo & Paleta de Impresión
              </label>
              <div className="grid grid-cols-2 gap-2">
                {Object.values(THEMES).map((t) => {
                  const isActive = themeKey === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setThemeKey(t.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all relative cursor-pointer ${
                        isActive
                          ? 'border-slate-900 bg-slate-50 ring-2 ring-slate-900/10 shadow-2xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0 shadow-2xs"
                          style={{ backgroundColor: t.accentColor }}
                        />
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {t.name}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1 pl-5.5 truncate">
                        {t.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. Lema / Versículo Bíblico del Mes */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Quote className="w-3.5 h-3.5 text-slate-700" />
                Lema o Versículo del Mes
              </span>
              <span className="text-[10px] font-normal text-slate-400">Editable</span>
            </label>
            <textarea
              rows={2}
              value={verseText}
              onChange={(e) => setVerseText(e.target.value)}
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:bg-white focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 leading-relaxed resize-none shadow-2xs"
              placeholder="Escribe un versículo bíblico o lema..."
            />
            
            {/* Sugerencias Rápidas */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Sugerencias bíblicas:
              </span>
              <div className="flex flex-col gap-1.5">
                {VERSE_SUGGESTIONS.slice(0, 3).map((v, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setVerseText(v)}
                    className="text-left text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 p-2 rounded-xl transition-colors truncate border border-slate-200/60 cursor-pointer"
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 4. Selector de Actividades para la Pizarra */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-slate-700" />
                Actividades en Cartelera ({displayedActivities.length}/{monthActivities.length})
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="text-[11px] font-bold text-slate-800 hover:underline cursor-pointer"
                >
                  Todas
                </button>
                <span className="text-slate-300">•</span>
                <button
                  type="button"
                  onClick={handleDeselectAll}
                  className="text-[11px] font-medium text-slate-500 hover:underline cursor-pointer"
                >
                  Ninguna
                </button>
              </div>
            </div>

            {isLoading ? (
              <div className="p-4 rounded-xl bg-slate-50 text-center text-xs text-slate-500 border border-slate-200/60 animate-pulse">
                Cargando actividades del calendario...
              </div>
            ) : monthActivities.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 text-center text-xs text-slate-500 border border-slate-200/60">
                No hay actividades registradas en {MONTH_NAMES[selectedMonth]} {selectedYear}.
              </div>
            ) : (
              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                {monthActivities.map((act) => {
                  const isChecked = selectedIds.includes(act.id);
                  const f = new Date(act.fecha);
                  const local = new Date(f.getTime() + f.getTimezoneOffset() * 60000);
                  const dayNum = String(local.getDate()).padStart(2, '0');
                  const dayName = DAY_NAMES_SHORT[local.getDay()];

                  return (
                    <div
                      key={act.id}
                      onClick={() => toggleSelectId(act.id)}
                      className={`flex items-center gap-2.5 p-2 rounded-xl border text-xs cursor-pointer select-none transition-all ${
                        isChecked
                          ? 'bg-slate-50 border-slate-300 text-slate-900 shadow-2xs'
                          : 'bg-white border-slate-200/70 text-slate-400 hover:bg-slate-50/70'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-md flex items-center justify-center border transition-colors shrink-0 ${
                          isChecked
                            ? 'bg-slate-900 border-slate-900 text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>

                      <span className="font-bold text-[11px] text-slate-700 shrink-0 w-12 bg-slate-100 px-1.5 py-0.5 rounded-md text-center">
                        {dayName} {dayNum}
                      </span>

                      <span className="font-semibold truncate flex-1 text-slate-800">
                        {act.actividad}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {displayedActivities.length > 12 && (
              <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-xl flex items-center gap-1.5 border border-amber-200/60">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Tip: Para que las letras sean fácilmente legibles en la pizarra, se recomienda seleccionar de 4 a 10 actividades principales.</span>
              </p>
            )}
          </div>

        </div>

        {/* LIENZO DE VISTA PREVIA IMPRESA (HOJA CARTA) */}
        <div className="lg:col-span-8 flex justify-center">
          <div className="w-full flex flex-col items-center">
            
            {/* Mensaje de proporción para pantalla */}
            <div className="text-xs text-slate-500 mb-2 flex items-center gap-2 no-print">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Vista previa en proporción real de papel <strong>Carta (8.5 × 11 in)</strong></span>
            </div>

            {/* CONTENEDOR DE LA HOJA IMPRIMIBLE */}
            <div
              ref={printSheetRef}
              id="lienzo-cartelera-imprimible"
              className={`cartelera-print-container w-full max-w-[820px] shadow-2xl rounded-2xl border border-slate-300 overflow-hidden flex flex-col transition-all duration-300 ${theme.paperBg}`}
              style={{
                ...theme.paperBgStyle,
                aspectRatio: orientation === 'landscape' ? '11 / 8.5' : '8.5 / 11',
                minHeight: orientation === 'landscape' ? '560px' : '740px'
              }}
            >
              {/* ENCABEZADO INSTITUCIONAL DEL BOLETÍN */}
              <div
                style={theme.headerBgStyle}
                className={`${theme.headerText} p-6 sm:p-7 relative overflow-hidden shrink-0`}
              >
                <div className="relative z-10 flex items-center justify-between gap-4">
                  
                  {/* Bloque Izquierdo: Logotipo e Identidad */}
                  <div className="flex items-center gap-4">
                    <div
                      className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-white p-2 border-2 border-white/80 shadow-lg flex items-center justify-center shrink-0"
                    >
                      <img
                        src={LOGO_ICLEB_HD_BASE64}
                        alt="Logo ICLEB"
                        className="w-full h-full object-contain"
                      />
                    </div>

                    <div>
                      <span className="text-[10px] sm:text-xs font-bold tracking-widest uppercase opacity-85 block">
                        Iglesia Cristiana Luterana El Buen Pastor
                      </span>
                      <h2 className="text-xl sm:text-2xl font-black tracking-tight leading-tight mt-0.5">
                        Agenda de Actividades
                      </h2>
                      <p className="text-[11px] sm:text-xs opacity-75 mt-0.5">
                        San Pedro Sula, Cortés • Colonia Unión
                      </p>
                    </div>
                  </div>

                  {/* Bloque Derecho: Mes y Año Protagonistas */}
                  <div className="text-right shrink-0">
                    <span
                      style={{ backgroundColor: 'rgba(255, 255, 255, 0.18)', borderColor: 'rgba(255, 255, 255, 0.25)' }}
                      className="text-[11px] font-bold tracking-widest uppercase px-2.5 py-1 rounded-md border inline-block mb-1"
                    >
                      CARTELERA OFICIAL
                    </span>
                    <h3 className="text-2xl sm:text-3xl lg:text-4xl font-black uppercase tracking-tight text-white">
                      {MONTH_NAMES[selectedMonth]}
                    </h3>
                    <p className="text-base sm:text-lg font-bold opacity-90 tracking-wider">
                      {selectedYear}
                    </p>
                  </div>

                </div>

                {/* Sutil brillo decorativo */}
                <div
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)' }}
                  className="absolute -top-12 -right-12 w-48 h-48 rounded-full pointer-events-none cartelera-decor-glow"
                />
              </div>

              {/* CINTILLO CON EL LEMA / VERSÍCULO BÍBLICO */}
              {verseText.trim() && (
                <div
                  style={{
                    backgroundColor: theme.verseBgStyle.backgroundColor,
                    borderBottom: `1px solid ${theme.verseBgStyle.borderColor}`
                  }}
                  className="px-6 py-3 shrink-0 text-center"
                >
                  <p
                    style={{ color: theme.verseBgStyle.color }}
                    className="text-xs sm:text-sm font-semibold italic leading-relaxed tracking-tight"
                  >
                    {verseText}
                  </p>
                </div>
              )}

              {/* CUERPO DEL CALENDARIO: GRID DE TARJETAS PROPORCIONADAS Y CENTRADAS */}
              <div className="flex-1 p-5 sm:p-7 flex flex-col justify-center overflow-hidden">
                {displayedActivities.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-slate-300 rounded-2xl bg-white/50">
                    <Calendar className="w-10 h-10 text-slate-300 mb-2" />
                    <h4 className="text-base font-bold text-slate-700">Sin actividades seleccionadas</h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">
                      Selecciona al menos una actividad en el panel izquierdo para armar la cartelera de este mes.
                    </p>
                  </div>
                ) : (
                  <div className={`grid ${cardSizeConfig.cols} ${cardSizeConfig.gap} w-full`}>
                    {displayedActivities.map((act) => {
                      const f = new Date(act.fecha);
                      const local = new Date(f.getTime() + f.getTimezoneOffset() * 60000);
                      const dayNum = String(local.getDate()).padStart(2, '0');
                      const dayName = DAY_NAMES_SHORT[local.getDay()];
                      const catId = act.categoria || detectCategoryFromTitle(act.actividad);
                      const IconComponent = getCategoryIcon(catId);

                      return (
                        <div
                          key={act.id}
                          style={theme.cardBgStyle}
                          className={`${theme.cardBg} rounded-2xl border ${theme.cardBorder} ${cardSizeConfig.pad} shadow-2xs flex items-center gap-4 transition-all`}
                        >
                          {/* Chip de Fecha Proporcionado, milimétricamente centrado sin recortes */}
                          <div
                            style={{
                              ...theme.dayBadgeBgStyle,
                              width: `${cardSizeConfig.dateBadgePx}px`,
                              height: `${cardSizeConfig.dateBadgePx}px`,
                              minWidth: `${cardSizeConfig.dateBadgePx}px`,
                              minHeight: `${cardSizeConfig.dateBadgePx}px`,
                            }}
                            className={`rounded-2xl ${theme.dayBadgeBg} flex flex-col items-center justify-center shrink-0 shadow-xs text-center`}
                          >
                            <span
                              style={{ textAlign: 'center', width: '100%' }}
                              className="w-full text-center text-[10px] sm:text-[11px] font-extrabold tracking-wider uppercase opacity-90 leading-tight block mx-auto"
                            >
                              {dayName}
                            </span>
                            <span
                              style={{ textAlign: 'center', width: '100%' }}
                              className="w-full text-center text-xl sm:text-2xl font-black leading-tight mt-0.5 block mx-auto"
                            >
                              {dayNum}
                            </span>
                          </div>

                          {/* Contenido: Título, categoría y notas con line-height natural */}
                          <div className="flex-1 min-w-0 pr-1">
                            <div className="flex items-center gap-1.5 mb-1.5">
                              <span className="w-5 h-5 rounded-md bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                <IconComponent className="w-3 h-3" />
                              </span>
                              <span className="text-[10px] sm:text-[11px] font-bold text-slate-600 uppercase tracking-wider leading-tight">
                                {catId.toUpperCase()}
                              </span>
                            </div>

                            <h4 className={`${cardSizeConfig.titleSize} ${theme.titleColor} leading-normal mb-1`}>
                              {act.actividad}
                            </h4>

                            {act.detalles ? (
                              <div className={`${cardSizeConfig.descSize} ${theme.mutedColor} flex items-center gap-1.5 font-medium leading-normal`}>
                                <Clock className="w-3.5 h-3.5 shrink-0 opacity-70" />
                                <span>{act.detalles}</span>
                              </div>
                            ) : (
                              <p className="text-[11px] text-slate-400 italic leading-normal">
                                Actividad congregacional
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* PIE DE PÁGINA INSTITUCIONAL DEL BOLETÍN */}
              <div className="px-6 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
                <div className="flex items-center gap-1.5 font-medium leading-normal">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>Colonia Unión, San Pedro Sula • Iglesia Cristiana Luterana El Buen Pastor</span>
                </div>
                <div className="font-semibold text-slate-600 hidden sm:block leading-normal">
                  «Una iglesia que ama, sirve y proclama»
                </div>
              </div>

            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
