import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { AppLanguage } from '../types/wheel';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  language: AppLanguage;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ language }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="h-full px-2.5 sm:px-3.5 flex items-center gap-1.5 text-sm font-semibold text-[#245308] bg-[#EEF5E7] hover:bg-[#E1EED4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title={language === 'km' ? 'ដំឡើងកម្មវិធីសម្រាប់ប្រើ Offline' : 'Install App for Offline Use'}
      >
        <Download className="w-4 h-4" />
        <span className="hidden lg:inline">
          {language === 'km' ? 'ដំឡើង Offline' : 'Install App'}
        </span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="h-full px-2.5 sm:px-3 flex items-center gap-1.5 text-sm font-medium text-[#245308] hover:bg-[#F3F6F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="w-4 h-4" />
          <span className="hidden lg:inline">
            {language === 'km' ? 'ដំឡើងលើ iOS' : 'Install App'}
          </span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install Picker Wheel on iOS"
          >
            <div className="w-full max-w-sm bg-white border border-[#D4DCD0] shadow-2xl overflow-hidden">
              <div className="bg-[#245308] text-white px-5 py-3.5 flex items-center justify-between">
                <h3 className="font-display font-bold text-base">
                  {language === 'km' ? 'ដំឡើងលើ iPhone / iPad' : 'Install on iPhone / iPad'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="p-1 text-white/80 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-sm text-[#1E231B]">
                <p>
                  {language === 'km'
                    ? 'ដើម្បីប្រើ Picker Wheel ដោយគ្មានអ៊ីនធឺណិត (Offline)៖'
                    : 'Install Picker Wheel to your home screen for offline use:'}
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#37412F]">
                  <li>
                    {language === 'km'
                      ? 'ចុចប៊ូតុង Share នៅរបារ Safari ខាងក្រោម'
                      : 'Tap the Share button in Safari toolbar'}
                  </li>
                  <li>
                    {language === 'km'
                      ? 'អូសចុះក្រោម ហើយជ្រើស Add to Home Screen'
                      : 'Scroll down and tap Add to Home Screen'}
                  </li>
                </ol>
              </div>
              <div className="px-5 py-3 bg-[#F6F8F4] border-t border-[#E5EAE0] flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-4 py-1.5 text-xs font-semibold bg-[#245308] text-white rounded cursor-pointer"
                >
                  {language === 'km' ? 'យល់ព្រម' : 'Got it'}
                </button>
              </div>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

interface OfflineIndicatorProps {
  language: AppLanguage;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ language }) => {
  const { isOnline } = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded bg-[#245308] text-white px-3.5 py-2 text-xs font-semibold shadow-lg border border-white/20"
      role="status"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#FCEB8C]" />
      <span>
        {language === 'km'
          ? 'កំពុងប្រើ Offline — មុខងារទាំងអស់ដំណើរការធម្មតា'
          : 'Offline Mode — All wheel tools work offline'}
      </span>
    </div>
  );
};
