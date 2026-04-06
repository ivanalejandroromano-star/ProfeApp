import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Copy, Check, Share2, Download, ExternalLink } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  appUrl: string;
}

export const ShareModal: React.FC<ShareModalProps> = ({ isOpen, onClose, appUrl }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(appUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'ProfeApp',
          text: 'Mi registro pedagógico digital',
          url: appUrl,
        });
      } catch (err) {
        console.error('Error sharing:', err);
      }
    }
  };

  const downloadQR = () => {
    const svg = document.getElementById('qr-code-svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx?.drawImage(img, 0, 0);
      const pngFile = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = 'ProfeApp_QR.png';
      downloadLink.href = pngFile;
      downloadLink.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(svgData);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[1000]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-x-4 top-1/2 -translate-y-1/2 md:inset-auto md:left-1/2 md:-translate-x-1/2 w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl z-[1001] overflow-hidden"
          >
            <div className="p-8 border-b border-slate-50 bg-slate-50/30 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white flex items-center justify-center shadow-sm">
                  <Share2 className="w-6 h-6 text-primary" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900">Compartir App</h2>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Acceso rápido y fácil</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-900 shadow-sm transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-8 space-y-8">
              <div className="flex flex-col items-center gap-4">
                <div className="p-4 bg-white rounded-3xl border border-slate-100 shadow-sm">
                  <QRCodeSVG 
                    id="qr-code-svg"
                    value={appUrl} 
                    size={200}
                    level="H"
                    includeMargin={true}
                  />
                </div>
                <p className="text-xs font-bold text-slate-400 text-center max-w-[200px]">
                  Escanea este código con la cámara de tu celular para abrir la app al instante.
                </p>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Enlace Directo</label>
                <div className="flex gap-2">
                  <div className="flex-1 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-100 text-sm font-medium text-slate-600 truncate">
                    {appUrl}
                  </div>
                  <button 
                    onClick={handleCopy}
                    className={`shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${copied ? 'bg-emerald-500 text-white' : 'bg-slate-900 text-white hover:bg-slate-800'}`}
                  >
                    {copied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={downloadQR}
                  className="flex items-center justify-center gap-2 py-4 bg-slate-100 text-slate-600 rounded-2xl font-bold hover:bg-slate-200 transition-all"
                >
                  <Download className="w-5 h-5" />
                  Descargar QR
                </button>
                {navigator.share ? (
                  <button 
                    onClick={handleShare}
                    className="flex items-center justify-center gap-2 py-4 bg-primary text-white rounded-2xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
                  >
                    <Share2 className="w-5 h-5" />
                    Compartir
                  </button>
                ) : (
                  <a 
                    href={appUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 py-4 bg-primary text-white rounded-2xl font-bold hover:bg-primary-dark transition-all shadow-lg shadow-primary/20"
                  >
                    <ExternalLink className="w-5 h-5" />
                    Abrir Link
                  </a>
                )}
              </div>
            </div>

            <div className="p-6 bg-slate-50/50 border-t border-slate-50 text-center">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Tip: Puedes instalar la app en tu pantalla de inicio desde el navegador.
              </p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
