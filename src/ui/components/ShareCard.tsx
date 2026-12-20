import { useMemo } from 'react';
import { encode } from 'uqr';
import type { InstallPromptState } from '../hooks/useInstallPrompt';
import { copyText, vibrate } from '../lib/clipboard';
import { getShareUrl } from '../lib/install';
import { toast } from '../lib/toast';
import { Card } from './Bits';
import { Button } from './Button';
import { CopyButton } from './CopyButton';
import { Icon } from './Icon';

interface ShareCardProps {
  install: InstallPromptState;
}

/**
 * Team sharing card in Settings. Generates the QR code locally as an inline
 * SVG path so it works 100% offline with zero network calls.
 */
export function ShareCard({ install }: ShareCardProps) {
  const { env, canInstallNatively, triggerInstall } = install;
  const showNativeInstall = canInstallNatively && env.platform !== 'ios' && !env.inAppBrowser;
  const shareUrl = useMemo(() => getShareUrl(), []);

  const qr = useMemo(() => {
    if (!shareUrl) return null;
    const encoded = encode(shareUrl, { ecc: 'M', border: 2 });
    const parts: string[] = [];
    for (let y = 0; y < encoded.size; y += 1) {
      const row = encoded.data[y];
      for (let x = 0; x < encoded.size; x += 1) {
        if (row[x]) parts.push(`M${x} ${y}h1v1h-1z`);
      }
    }
    return { size: encoded.size, d: parts.join('') };
  }, [shareUrl]);

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const onShare = async () => {
    if (canNativeShare) {
      try {
        await navigator.share({
          title: 'Connection Tracker',
          text: 'Log conversations and track your weekly connecting pipeline, offline.',
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        // fall through to clipboard copy
      }
    }
    const ok = await copyText(shareUrl);
    if (ok) {
      vibrate([25, 30, 25]);
      toast('Link copied', { tone: 'success' });
    } else {
      toast('Could not copy automatically. Select the link below and copy it.', {
        tone: 'error',
        selectable: shareUrl,
      });
    }
  };

  return (
    <Card
      className="set-share share-card"
      title="Share with your team"
      subtitle="Each person gets their own private tracker on their phone"
    >
      <div className="share-card__layout">
        {qr && (
          <div className="share-card__qr" aria-label={`QR code for ${shareUrl}`} role="img">
            <svg viewBox={`0 0 ${qr.size} ${qr.size}`} shapeRendering="crispEdges" aria-hidden="true">
              <rect width={qr.size} height={qr.size} fill="#ffffff" />
              <path d={qr.d} fill="#0b0e13" />
            </svg>
          </div>
        )}

        <div className="share-card__info">
          <p className="share-card__hint">Scan this code in person, or send the link in your team chat.</p>
          <p className="share-card__url num">{shareUrl}</p>
          <div className="share-card__actions">
            {canNativeShare && (
              <Button variant="primary" icon="share" onClick={() => void onShare()}>
                Share link
              </Button>
            )}
            <CopyButton
              variant={canNativeShare ? 'secondary' : 'primary'}
              label="Copy link"
              copiedLabel="Copied"
              getText={() => shareUrl}
            />
          </div>
        </div>
      </div>

      {!env.isStandalone && (
        <div className="share-card__install">
          <Icon name={env.platform === 'ios' ? 'share' : 'smartphone'} size={17} />
          <div className="share-card__install-text">
            {env.inAppBrowser ? (
              <span>
                Open in {env.platform === 'ios' ? 'Safari' : 'Chrome'} to install this app to your home screen.
              </span>
            ) : showNativeInstall ? (
              <span>Add this app to your home screen for offline use.</span>
            ) : env.platform === 'ios' ? (
              <span>On iPhone: tap Share in Safari, then Add to Home Screen.</span>
            ) : (
              <span>Use your browser menu and choose Install app or Add to Home screen.</span>
            )}
          </div>
          {showNativeInstall && (
            <Button variant="secondary" onClick={() => void triggerInstall()}>
              Install
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
