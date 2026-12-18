import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Smartphone, Check, Copy, X, ShieldCheck, ExternalLink, Loader2 } from 'lucide-react';

export const APK_DIRECT_URL =
  import.meta.env.VITE_APK_DOWNLOAD_URL ||
  'https://github.com/eepastrana01/ICLEBP/releases/latest/download/PlannerPastoral-ICLEBP.apk';

const GITHUB_LATEST_API = 'https://api.github.com/repos/eepastrana01/ICLEBP/releases/latest';
const GITHUB_ACTIONS_URL = 'https://github.com/eepastrana01/ICLEBP/actions';

interface ApkDownloadButtonProps {
  variant?: 'login-card' | 'sidebar' | 'drawer' | 'info-banner';
}

export function ApkDownloadButton({ variant = 'sidebar' }: ApkDownloadButtonProps) {
  const [showGuide, setShowGuide] = useState(false);
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [buildPending, setBuildPending] = useState(false);
  const [resolvedUrl, setResolvedUrl] = useState(APK_DIRECT_URL);

  const handleTriggerDownload = async () => {
    setChecking(true);
    setBuildPending(false);

    try {
      const res = await fetch(GITHUB_LATEST_API, {
        headers: { Accept: 'application/vnd.github+json' },
      });

      if (res.ok) {
        const data = await res.json();
        const apkAsset = (data.assets || []).find((a: any) =>
          String(a.name || '').toLowerCase().endsWith('.apk')
        );
        if (apkAsset?.browser_download_url) {
          setResolvedUrl(apkAsset.browser_download_url);
          setShowGuide(true);
          window.location.href = apkAsset.browser_download_url;
          setChecking(false);
          return;
        }
      }

      // Si aún se está compilando el primer release en GitHub Actions
      setBuildPending(true);
      setShowGuide(true);
    } catch {
      // Fallback directo al enlace permanente
      setShowGuide(true);
      window.location.href = APK_DIRECT_URL;
    } finally {
      setChecking(false);
    }
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(resolvedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const renderTrigger = () => {
    if (variant === 'login-card') {
      return (
        <div className="mt-4 bg-white rounded-2xl p-4 border border-slate-200/90 shadow-[0_6px_24px_rgba(15,23,42,0.03)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900 leading-tight">
                App Móvil para Android
              </p>
              <p className="text-[11px] font-medium text-slate-500 truncate mt-0.5">
                Diseño Material 3 con letras claras
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTriggerDownload}
            disabled={checking}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shrink-0 cursor-pointer shadow-2xs active:scale-95 disabled:opacity-70"
          >
            {checking ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            <span>Descargar APK</span>
          </button>
        </div>
      );
    }

    if (variant === 'info-banner') {
      return (
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/80 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-13 h-13 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-black text-slate-900">
                  Aplicación Móvil Android (APK)
                </h3>
                <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md uppercase tracking-wider">
                  Material Design 3
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
                Versión optimizada para teléfonos Android con controles amplios, sesión permanente y certificados PDF.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Enlace copiado' : 'Copiar link'}</span>
            </button>

            <button
              type="button"
              onClick={handleTriggerDownload}
              disabled={checking}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer disabled:opacity-70"
            >
              {checking ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>Descargar APK</span>
            </button>
          </div>
        </div>
      );
    }

    // Sidebar / Mobile Drawer compact button
    return (
      <button
        type="button"
        onClick={handleTriggerDownload}
        disabled={checking}
        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-emerald-50/90 hover:bg-emerald-100/80 border border-emerald-200/80 text-emerald-950 transition-all cursor-pointer group"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
            {checking ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Smartphone className="w-3.5 h-3.5" />
            )}
          </div>
          <div className="text-left min-w-0">
            <span className="block text-xs font-extrabold leading-tight truncate">
              Descargar App Android
            </span>
            <span className="block text-[10px] font-semibold text-emerald-700 leading-tight">
              Instalador directo (.APK)
            </span>
          </div>
        </div>
        <Download className="w-3.5 h-3.5 text-emerald-700 shrink-0 group-hover:translate-y-0.5 transition-transform" />
      </button>
    );
  };

  return (
    <>
      {renderTrigger()}

      {showGuide &&
        createPortal(
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 border border-slate-200 shadow-2xl space-y-5 relative animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-slate-900">
                      Planner Pastoral para Android
                    </h3>
                    <p className="text-xs font-medium text-slate-500">
                      Versión 2.7 • Fluid Turbo Material Design 3
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {buildPending ? (
                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2">
                  <p className="text-xs font-extrabold text-amber-900">
                    Compilando nueva versión del instalador APK
                  </p>
                  <p className="text-xs text-amber-800 leading-relaxed">
                    El servidor automático está generando el archivo <strong>.apk</strong> en este momento. Estará listo para descarga directa en unos minutos.
                  </p>
                  <a
                    href={GITHUB_ACTIONS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-900 underline pt-1"
                  >
                    <span>Ver progreso de compilación</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : (
                <>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
                    <p className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                      Pasos sencillos para instalar en el celular:
                    </p>
                    <ol className="space-y-2 text-xs text-slate-600 font-medium">
                      <li className="flex items-start gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          1
                        </span>
                        <span>
                          Abre el archivo <strong>PlannerPastoral-ICLEBP.apk</strong> cuando termine de descargarse.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          2
                        </span>
                        <span>
                          Si tu teléfono pregunta permisos de instalación, toca <strong>Permitir / Instalar de todos modos</strong>.
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                          3
                        </span>
                        <span>
                          Ingresa con tu usuario una sola vez; tu sesión quedará guardada automáticamente.
                        </span>
                      </li>
                    </ol>
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-3.5 py-2.5 rounded-xl font-semibold">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Conectada en tiempo real con la base de datos oficial de ICLEBP.</span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors cursor-pointer"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                      <span>{copied ? 'Enlace copiado' : 'Copiar link para WhatsApp'}</span>
                    </button>

                    <a
                      href={resolvedUrl}
                      className="flex-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      <span>Descargar de nuevo</span>
                    </a>
                  </div>
                </>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
