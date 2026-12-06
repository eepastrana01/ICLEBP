import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { LOGO_ICLEB_HD_BASE64 } from './logoHdBase64';
import {
  LUTHER_ROSE_DOCX_BASE64,
  VIVALDI_FONT_BASE64,
  CORSIVA_FONT_BASE64,
  GOUDY_REGULAR_BASE64,
  GOUDY_BOLD_BASE64,
} from './bautismoFonts';
import {
  MONTH_NAMES,
  DAY_NAMES_SHORT,
  parseLocalDate,
  formatReadableDate,
  formatLempira,
  detectCategoryFromTitle,
  type Bautismo,
  type Actividad,
  type EventoEspecial,
  type EventoParticipante,
  type Miembro,
} from '../types/models';

function escapeHtml(text?: string | null): string {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function printAndShareHtml(
  html: string,
  dialogTitle: string,
  landscape = false
): Promise<void> {
  const { uri } = await Print.printToFileAsync({
    html,
    width: landscape ? 792 : 612,  // Letter in points (72 dpi: 8.5x11 in = 612x792)
    height: landscape ? 612 : 792,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle,
      UTI: 'com.adobe.pdf',
    });
  } else {
    await Print.printAsync({ html });
  }
}

// ============================================================================
// 1. CERTIFICADO OFICIAL DE FE DE BAUTISMO (IDÉNTICO AL DOCUMENTO CANÓNICO)
// ============================================================================
export async function shareBaptismCertificatePdf(data: Bautismo): Promise<void> {
  const isFemenino = data.genero === 'F';
  const hijoTexto = isFemenino ? 'Hija' : 'Hijo';
  const herederoTexto = isFemenino ? 'Heredera' : 'Heredero';
  const hechoTexto = isFemenino ? 'hecha' : 'hecho';

  const fechaNac = formatReadableDate(data.fecha_nacimiento);
  const fechaBaut = formatReadableDate(data.fecha_bautismo);
  const padres =
    data.padre && data.madre
      ? `${data.padre} y ${data.madre}`
      : data.padre || data.madre || '';

  const pastorNombre =
    data.pastor_oficiante.startsWith('Pr.') || data.pastor_oficiante.startsWith('Pastor')
      ? data.pastor_oficiante
      : `Pr. ${data.pastor_oficiante}`;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { size: letter portrait; margin: 0; }
    @font-face { font-family: 'VivaldiCustom'; src: url('data:font/ttf;base64,${VIVALDI_FONT_BASE64}') format('truetype'); }
    @font-face { font-family: 'CorsivaCustom'; src: url('data:font/ttf;base64,${CORSIVA_FONT_BASE64}') format('truetype'); }
    @font-face { font-family: 'GoudyRegular'; src: url('data:font/ttf;base64,${GOUDY_REGULAR_BASE64}') format('truetype'); }
    @font-face { font-family: 'GoudyBold'; src: url('data:font/ttf;base64,${GOUDY_BOLD_BASE64}') format('truetype'); }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 8.5in;
      height: 11in;
      padding: 10mm;
      background: #FFFFFF;
      color: #000000;
      font-family: 'GoudyRegular', Georgia, serif;
    }
    .frame {
      width: 100%;
      height: 100%;
      border: 1.3px solid #000000;
      padding: 8mm 10mm 10mm 10mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
    }
    .top-section { text-align: center; }
    .rose { width: 29mm; height: 29mm; object-fit: contain; margin: 0 auto 4mm auto; display: block; }
    .main-title {
      font-family: 'VivaldiCustom', cursive, serif;
      font-size: 35pt;
      font-weight: bold;
      margin-bottom: 5mm;
    }
    .scripture {
      font-size: 11.5pt;
      text-align: justify;
      line-height: 1.38;
      margin-bottom: 3mm;
    }
    .scripture-ref { float: right; font-weight: normal; }
    .person-name {
      font-family: 'CorsivaCustom', cursive, serif;
      font-size: 27pt;
      font-weight: bold;
      display: inline-block;
      border-bottom: 1.5px solid #000;
      padding: 0 8px 1px 8px;
      margin: 6mm 0 4mm 0;
    }
    .body-line { font-size: 13pt; line-height: 1.5; text-align: center; }
    .parents-names { font-family: 'CorsivaCustom', cursive, serif; font-size: 19pt; font-weight: bold; }
    .santo-bautismo {
      font-family: 'VivaldiCustom', cursive, serif;
      font-size: 28pt;
      font-weight: bold;
      display: inline-block;
      border-bottom: 1.5px solid #000;
      padding: 0 8px 1px 8px;
      margin: 4mm 0;
    }
    .church-bold { font-family: 'GoudyBold', Georgia, serif; font-weight: bold; font-size: 13.2pt; margin-top: 2mm; }
    .trinity { font-family: 'GoudyBold', Georgia, serif; font-weight: bold; font-size: 13.8pt; margin-top: 3mm; }
    .heir { font-family: 'GoudyBold', Georgia, serif; font-weight: bold; font-size: 17pt; margin-top: 3mm; }
    .damos-fe { font-family: 'GoudyBold', Georgia, serif; font-weight: bold; font-size: 13pt; margin-top: 3mm; }
    .signature-block { text-align: center; margin-top: 16mm; }
    .sig-line { width: 72mm; border-top: 1.4px solid #000; margin: 0 auto 2.5mm auto; }
    .pastor-name { font-family: 'CorsivaCustom', cursive, serif; font-size: 16pt; font-weight: bold; }
    .pastor-role { font-family: 'CorsivaCustom', cursive, serif; font-size: 15pt; }
    .footer-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 9.5pt;
      margin-top: 6mm;
    }
    .reg-box {
      font-family: 'GoudyBold', Georgia, serif;
      font-weight: bold;
      font-size: 10.5pt;
      border-bottom: 1.2px solid #000;
      padding-bottom: 1px;
      margin-left: auto;
    }
  </style>
</head>
<body>
  <div class="frame">
    <div class="top-section">
      <img class="rose" src="${LUTHER_ROSE_DOCX_BASE64}" />
      <div class="main-title">Fe de Bautismo</div>

      <div class="scripture">
        Jesús se acercó a ellos y les dijo: –Dios me ha dado toda autoridad en el cielo y en la tierra. Vayan, pues, a las gentes de todas las naciones, y háganlas mis discípulos; bautícenlas en el nombre del Padre, del Hijo y del espíritu Santo, y enséñenles a obedecer todo lo que les he mandado a ustedes. Por mi parte, yo estaré con ustedes todos los días, hasta el fin del mundo.
        <span class="scripture-ref">San Mateo 28:18-20</span>
      </div>

      <div class="scripture" style="margin-top:2mm;">
        El que no naciere de agua y del Espíritu, no puede entrar en el reino de Dios.
        <span class="scripture-ref">San Juan 3:5</span>
      </div>

      <div><span class="person-name">${escapeHtml(data.nombre_persona)}</span></div>

      <div class="body-line">Que nació el día ${escapeHtml(fechaNac)}, en la ciudad de</div>
      <div class="body-line">${escapeHtml(data.lugar_nacimiento)}.</div>
      <div class="body-line" style="margin-top:2mm;">
        ${hijoTexto} de: <span class="parents-names">${escapeHtml(padres)}</span>
      </div>
      <div class="body-line" style="margin-top:2mm;">
        El día ${escapeHtml(fechaBaut)}, fue ${hechoTexto} ${hijoTexto.toLowerCase()} de Dios, por el:
      </div>

      <div><span class="santo-bautismo">Santo Bautismo</span></div>

      <div class="body-line church-bold">
        En la Iglesia Cristiana Luterana El Buen Pastor, de San Pedro Sula, Cortes, Honduras.
      </div>
      <div class="body-line trinity">
        En el nombre del PADRE, y del HIJO, y del ESPIRITU SANTO.
      </div>
      <div class="body-line" style="margin-top:3mm; font-size:12.5pt;">
        Por medio de este <strong style="font-family:'GoudyBold',serif;">SACRAMENTO,</strong> ha recibido el perdón de sus pecados, ha sido ${hechoTexto}
      </div>
      <div class="body-line">${hijoTexto} de Dios y</div>
      <div class="body-line heir">${herederoTexto} de la vida eterna.</div>
      <div class="body-line damos-fe">Damos fe:</div>
    </div>

    <div>
      <div class="signature-block">
        <div class="sig-line"></div>
        <div class="pastor-name">${escapeHtml(pastorNombre)}</div>
        <div class="pastor-role">Pastor</div>
      </div>

      <div class="footer-row">
        <div style="max-width:65%; text-align:left;">
          ${data.es_reposicion && data.nota_reposicion ? escapeHtml(data.nota_reposicion) : ''}
        </div>
        <div class="reg-box">N° Registro: ${escapeHtml(data.numero_registro)}</div>
      </div>
    </div>
  </div>
</body>
</html>`;

  await printAndShareHtml(html, `Fe de Bautismo - ${data.nombre_persona}`);
}

// ============================================================================
// 2. CARTELERA MENSUAL DE ACTIVIDADES (HD LOGO + CENTRADO PERFECTO)
// ============================================================================
export const CARTELERA_THEMES: Record<
  string,
  {
    name: string;
    headerGradient: string;
    accent: string;
    paperBg: string;
    verseBg: string;
    verseBorder: string;
    verseColor: string;
    cardBorder: string;
  }
> = {
  slate: {
    name: 'Editorial Moderno',
    headerGradient: 'linear-gradient(90deg, #020617, #0f172a, #020617)',
    accent: '#0F172A',
    paperBg: '#F8FAFC',
    verseBg: '#F1F5F9',
    verseBorder: '#E2E8F0',
    verseColor: '#0F172A',
    cardBorder: '#E2E8F0',
  },
  navy: {
    name: 'Azul Clásico',
    headerGradient: 'linear-gradient(90deg, #090d16, #172554, #090d16)',
    accent: '#1E3A8A',
    paperBg: '#F8FAFC',
    verseBg: '#EFF6FF',
    verseBorder: '#BFDBFE',
    verseColor: '#172554',
    cardBorder: '#DBEAFE',
  },
  sage: {
    name: 'Salvia & Menta',
    headerGradient: 'linear-gradient(90deg, #022c22, #042f2e, #022c22)',
    accent: '#065F46',
    paperBg: '#F4F7F5',
    verseBg: '#ECFDF5',
    verseBorder: '#A7F3D0',
    verseColor: '#064E3B',
    cardBorder: '#D1FAE5',
  },
  terracotta: {
    name: 'Terracota',
    headerGradient: 'linear-gradient(90deg, #451a03, #7c2d12, #451a03)',
    accent: '#9C4221',
    paperBg: '#FAF6F2',
    verseBg: '#FFFBEB',
    verseBorder: '#FDE68A',
    verseColor: '#78350F',
    cardBorder: '#FDE68A',
  },
  burgundy: {
    name: 'Borgoña Real',
    headerGradient: 'linear-gradient(90deg, #4c0519, #3b0764, #4c0519)',
    accent: '#831843',
    paperBg: '#FCF8F9',
    verseBg: '#FFF1F2',
    verseBorder: '#FECDD3',
    verseColor: '#881337',
    cardBorder: '#FECDD3',
  },
};

export async function shareCarteleraPdf(opts: {
  month: number;
  year: number;
  themeKey: string;
  verseText: string;
  orientation: 'portrait' | 'landscape';
  activities: Actividad[];
}): Promise<void> {
  const theme = CARTELERA_THEMES[opts.themeKey] || CARTELERA_THEMES.slate;
  const isLandscape = opts.orientation === 'landscape';
  const count = opts.activities.length;

  let cols = 1;
  let cardPad = '18px 20px';
  let badgePx = 72;
  let titlePt = '15pt';

  if (isLandscape) {
    cols = count <= 4 ? 2 : count <= 8 ? 3 : 4;
    cardPad = count <= 4 ? '16px' : '11px';
    badgePx = count <= 4 ? 64 : 50;
    titlePt = count <= 4 ? '13pt' : '10.5pt';
  } else {
    if (count <= 3) {
      cols = 1;
      cardPad = '24px';
      badgePx = 78;
      titlePt = '17pt';
    } else if (count <= 5) {
      cols = 1;
      cardPad = '18px 20px';
      badgePx = 72;
      titlePt = '14.5pt';
    } else if (count <= 7) {
      cols = 1;
      cardPad = '13px 16px';
      badgePx = 58;
      titlePt = '12.5pt';
    } else {
      cols = 2;
      cardPad = '11px 13px';
      badgePx = 50;
      titlePt = '10.5pt';
    }
  }

  const cardsHtml = opts.activities
    .map((act) => {
      const d = parseLocalDate(act.fecha);
      const dayNum = String(d.getDate()).padStart(2, '0');
      const dayName = DAY_NAMES_SHORT[d.getDay()];
      const cat = (act.categoria || detectCategoryFromTitle(act.actividad)).toUpperCase();
      return `
      <div class="card">
        <div class="badge">
          <div class="badge-day">${dayName}</div>
          <div class="badge-num">${dayNum}</div>
        </div>
        <div class="card-content">
          <div class="cat-tag">${escapeHtml(cat)}</div>
          <div class="card-title">${escapeHtml(act.actividad)}</div>
          <div class="card-desc">${
            act.detalles ? escapeHtml(act.detalles) : '<i>Actividad congregacional</i>'
          }</div>
        </div>
      </div>`;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { size: letter ${isLandscape ? 'landscape' : 'portrait'}; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; }
    body {
      width: ${isLandscape ? '11in' : '8.5in'};
      height: ${isLandscape ? '8.5in' : '11in'};
      background: ${theme.paperBg};
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .header {
      background: ${theme.headerGradient};
      color: #FFFFFF;
      padding: 24px 32px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .header-left { display: flex; align-items: center; gap: 18px; }
    .logo-box {
      width: 74px; height: 74px; border-radius: 16px; background: #FFFFFF;
      padding: 6px; display: flex; align-items: center; justify-content: center;
      box-shadow: 0 4px 12px rgba(0,0,0,0.25);
    }
    .logo-box img { width: 100%; height: 100%; object-fit: contain; }
    .church-sub { font-size: 9pt; font-weight: 700; letter-spacing: 1.4px; text-transform: uppercase; opacity: 0.88; }
    .header-title { font-size: 20pt; font-weight: 900; margin-top: 2px; }
    .church-loc { font-size: 9.5pt; opacity: 0.8; margin-top: 2px; }
    .header-right { text-align: right; }
    .pill {
      display: inline-block; padding: 4px 10px; border-radius: 6px;
      background: rgba(255,255,255,0.18); border: 1px solid rgba(255,255,255,0.28);
      font-size: 8pt; font-weight: 800; letter-spacing: 1.2px; margin-bottom: 4px;
    }
    .month-name { font-size: 26pt; font-weight: 900; text-transform: uppercase; line-height: 1.05; }
    .year-num { font-size: 13pt; font-weight: 700; opacity: 0.9; }
    .verse-bar {
      background: ${theme.verseBg};
      border-bottom: 1px solid ${theme.verseBorder};
      color: ${theme.verseColor};
      text-align: center;
      padding: 11px 28px;
      font-size: 10.5pt;
      font-style: italic;
      font-weight: 600;
    }
    .body-wrap {
      flex: 1;
      padding: 24px 32px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(${cols}, 1fr);
      gap: 14px;
      width: 100%;
    }
    .card {
      background: #FFFFFF;
      border: 1.2px solid ${theme.cardBorder};
      border-radius: 16px;
      padding: ${cardPad};
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .badge {
      width: ${badgePx}px;
      height: ${badgePx}px;
      min-width: ${badgePx}px;
      border-radius: 14px;
      background: ${theme.accent};
      color: #FFFFFF;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
    }
    .badge-day { font-size: 8.5pt; font-weight: 800; letter-spacing: 0.8px; text-transform: uppercase; opacity: 0.92; }
    .badge-num { font-size: 18pt; font-weight: 900; line-height: 1.1; margin-top: 2px; }
    .card-content { flex: 1; }
    .cat-tag { font-size: 8pt; font-weight: 800; color: #475569; letter-spacing: 1px; margin-bottom: 3px; }
    .card-title { font-size: ${titlePt}; font-weight: 800; color: #0F172A; line-height: 1.25; margin-bottom: 3px; }
    .card-desc { font-size: 9.5pt; color: #475569; line-height: 1.3; }
    .footer {
      background: #FFFFFF;
      border-top: 1px solid #E2E8F0;
      padding: 12px 32px;
      display: flex;
      justify-content: space-between;
      font-size: 8.5pt;
      color: #64748B;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <div>
    <div class="header">
      <div class="header-left">
        <div class="logo-box"><img src="${LOGO_ICLEB_HD_BASE64}" /></div>
        <div>
          <div class="church-sub">Iglesia Cristiana Luterana El Buen Pastor</div>
          <div class="header-title">Agenda de Actividades</div>
          <div class="church-loc">San Pedro Sula, Cortés • Colonia Unión</div>
        </div>
      </div>
      <div class="header-right">
        <div class="pill">CARTELERA OFICIAL</div>
        <div class="month-name">${MONTH_NAMES[opts.month]}</div>
        <div class="year-num">${opts.year}</div>
      </div>
    </div>
    ${opts.verseText.trim() ? `<div class="verse-bar">${escapeHtml(opts.verseText)}</div>` : ''}
  </div>

  <div class="body-wrap">
    <div class="grid">${cardsHtml}</div>
  </div>

  <div class="footer">
    <span>Colonia Unión, San Pedro Sula • Iglesia Cristiana Luterana El Buen Pastor</span>
    <span>«Una iglesia que ama, sirve y proclama»</span>
  </div>
</body>
</html>`;

  await printAndShareHtml(
    html,
    `Cartelera ${MONTH_NAMES[opts.month]} ${opts.year}`,
    isLandscape
  );
}

// ============================================================================
// 3. REPORTE DE RIFA / EVENTO ESPECIAL
// ============================================================================
export async function shareEventoPdf(
  evento: EventoEspecial,
  participantes: EventoParticipante[]
): Promise<void> {
  const totalBoletos = participantes.reduce((s, p) => s + (p.cantidad_boletos || 0), 0);
  const recaudado = participantes
    .filter((p) => p.pagado)
    .reduce((s, p) => s + (p.monto_total || 0), 0);
  const pendiente = participantes
    .filter((p) => !p.pagado)
    .reduce((s, p) => s + (p.monto_total || 0), 0);

  const rowsHtml = participantes
    .map(
      (p, i) => `
    <tr>
      <td>${i + 1}</td>
      <td><strong>${escapeHtml(p.nombre_persona)}</strong>${
        p.telefono ? `<br/><small>${escapeHtml(p.telefono)}</small>` : ''
      }</td>
      <td style="text-align:center;">${p.cantidad_boletos}</td>
      <td>${escapeHtml(p.numeros_boletos || '-')}</td>
      <td style="text-align:right; font-weight:700;">${formatLempira(p.monto_total)}</td>
      <td style="text-align:center; color:${p.pagado ? '#047857' : '#B45309'}; font-weight:800;">
        ${p.pagado ? 'PAGADO' : 'PENDIENTE'}
      </td>
      <td style="text-align:center;">${p.entregado ? 'Sí' : 'No'}</td>
    </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { size: letter portrait; margin: 15mm; }
    body { font-family: Helvetica, Arial, sans-serif; color: #0F172A; }
    .top { display:flex; align-items:center; gap:14px; border-bottom:2px solid #E2E8F0; padding-bottom:12px; margin-bottom:16px; }
    .top img { width:54px; height:54px; object-fit:contain; }
    .kpis { display:grid; grid-template-columns: repeat(4, 1fr); gap:10px; margin-bottom:18px; }
    .kpi { background:#F8FAFC; border:1px solid #CBD5E1; border-radius:10px; padding:10px; text-align:center; }
    .kpi-label { font-size:8pt; color:#64748B; font-weight:700; text-transform:uppercase; }
    .kpi-val { font-size:12pt; font-weight:900; margin-top:4px; }
    table { width:100%; border-collapse:collapse; font-size:9pt; }
    th { background:#0F172A; color:#FFF; padding:8px; text-align:left; }
    td { padding:7px 8px; border-bottom:1px solid #E2E8F0; }
  </style>
</head>
<body>
  <div class="top">
    <img src="${LOGO_ICLEB_HD_BASE64}" />
    <div>
      <div style="font-size:9pt; font-weight:800; color:#475569;">IGLESIA CRISTIANA LUTERANA EL BUEN PASTOR</div>
      <div style="font-size:16pt; font-weight:900;">${escapeHtml(evento.nombre)}</div>
      <div style="font-size:9pt; color:#64748B;">
        Estado: ${evento.activo ? 'ACTIVA' : 'CERRADA'} • Precio boleto: ${formatLempira(evento.precio_boleto)}
      </div>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Participantes</div><div class="kpi-val">${participantes.length}</div></div>
    <div class="kpi"><div class="kpi-label">Boletos</div><div class="kpi-val">${totalBoletos}</div></div>
    <div class="kpi"><div class="kpi-label">Cobrado</div><div class="kpi-val" style="color:#047857;">${formatLempira(recaudado)}</div></div>
    <div class="kpi"><div class="kpi-label">Por Cobrar</div><div class="kpi-val" style="color:#B45309;">${formatLempira(pendiente)}</div></div>
  </div>
  <table>
    <thead>
      <tr><th>#</th><th>Participante</th><th>Cant.</th><th>Números</th><th>Total</th><th>Pago</th><th>Entregado</th></tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`;

  await printAndShareHtml(html, `Reporte - ${evento.nombre}`);
}

// ============================================================================
// 4. DIRECTORIO DE CUMPLEAÑEROS DEL MES
// ============================================================================
export async function shareBirthdaysPdf(
  month: number,
  year: number,
  items: Array<{ miembro: Miembro; day: number; ageTurning: number }>
): Promise<void> {
  const cards = items
    .map(
      (it) => `
    <div class="item">
      <div class="day">${String(it.day).padStart(2, '0')}</div>
      <div style="flex:1;">
        <div class="name">${escapeHtml(it.miembro.nombre)}</div>
        <div class="sub">${escapeHtml(it.miembro.congregacion || 'Congregación General')} • Cumple ${it.ageTurning} años</div>
      </div>
    </div>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <style>
    @page { size: letter portrait; margin: 14mm; }
    body { font-family: Helvetica, Arial, sans-serif; color: #0F172A; }
    .header { display:flex; align-items:center; justify-content:space-between; border-bottom:2px solid #F1F5F9; padding-bottom:14px; margin-bottom:18px; }
    .header-left { display:flex; align-items:center; gap:14px; }
    .header img { width:60px; height:60px; object-fit:contain; }
    .grid { display:grid; grid-template-columns: repeat(2, 1fr); gap:10px; }
    .item { display:flex; align-items:center; gap:12px; border:1px solid #FECDD3; background:#FFF1F2; border-radius:12px; padding:10px 12px; }
    .day { width:42px; height:42px; border-radius:10px; background:#BE123C; color:#FFF; font-weight:900; font-size:14pt; display:flex; align-items:center; justify-content:center; }
    .name { font-size:10.5pt; font-weight:800; color:#0F172A; }
    .sub { font-size:8.5pt; color:#64748B; margin-top:2px; }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      <img src="${LOGO_ICLEB_HD_BASE64}" />
      <div>
        <div style="font-size:8.5pt; font-weight:800; color:#64748B; text-transform:uppercase;">Iglesia Cristiana Luterana El Buen Pastor</div>
        <div style="font-size:18pt; font-weight:900;">Cumpleañeros de ${MONTH_NAMES[month]} ${year}</div>
        <div style="font-size:9.5pt; color:#BE123C; font-weight:700;">${items.length} celebraciones de vida este mes</div>
      </div>
    </div>
  </div>
  <div class="grid">${cards}</div>
</body>
</html>`;

  await printAndShareHtml(html, `Cumpleañeros ${MONTH_NAMES[month]} ${year}`);
}
