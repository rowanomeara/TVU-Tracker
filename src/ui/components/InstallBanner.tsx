import { AnimatePresence, motion } from 'motion/react';
import type { InstallPromptState } from '../hooks/useInstallPrompt';
import { SHEET_SPRING } from '../lib/motion';
import { Button, IconButton } from './Button';
import { Icon } from './Icon';

interface InstallBannerProps {
  install: InstallPromptState;
}

/**
 * Quiet, flat install prompt shown on Dashboard only when the app is NOT
 * running in standalone mode and the user hasn't dismissed it.
 */
export function InstallBanner({ install }: InstallBannerProps) {
  const { env, canInstallNatively, dismissed, dismiss, triggerInstall } = install;

  const showInApp = Boolean(env.inAppBrowser);
  const showNative = !showInApp && canInstallNatively && env.platform !== 'ios';
  const showIos = !showInApp && !showNative && env.platform === 'ios';
  const visible = !env.isStandalone && !dismissed && (showInApp || showNative || showIos);

  const targetBrowser = env.platform === 'ios' ? 'Safari' : 'Chrome';

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.aside
          key="install-banner"
          className="card install-banner"
          aria-label="Install app"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6, transition: { duration: 0.14 } }}
          transition={SHEET_SPRING}
        >
          <div className="install-banner__icon" aria-hidden="true">
            <Icon name={showIos ? 'share' : 'smartphone'} size={18} />
          </div>

          <div className="install-banner__body">
            {showInApp && (
              <>
                <p className="install-banner__title">Open in {targetBrowser} to install</p>
                <p className="install-banner__text">
                  Contacts saved inside {env.inAppBrowser} won’t transfer to the installed app. Tap the menu and choose
                  Open in {targetBrowser}.
                </p>
              </>
            )}

            {showNative && (
              <>
                <p className="install-banner__title">Install Connection Tracker</p>
                <p className="install-banner__text">Add to your home screen for one-tap offline access.</p>
                <div className="install-banner__actions">
                  <Button variant="primary" icon="download" onClick={() => void triggerInstall()}>
                    Install app
                  </Button>
                </div>
              </>
            )}

            {showIos && (
              <>
                <p className="install-banner__title">Install on your iPhone</p>
                <p className="install-banner__text install-banner__steps">
                  <span>Tap</span>
                  <span className="install-banner__glyph" aria-label="Share">
                    <Icon name="share" size={14} />
                    <span>Share</span>
                  </span>
                  <span>then Add to Home Screen.</span>
                </p>
              </>
            )}
          </div>

          <IconButton icon="close" label="Dismiss install hint" onClick={dismiss} className="install-banner__close" />
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
