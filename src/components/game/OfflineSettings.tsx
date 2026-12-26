import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Smartphone } from 'lucide-react';
import { installPrompt, registration, takeInstallPrompt } from '../../pwa';
import { Button } from '../ui/button';

type Status = {
  state: 'checking' | 'idle' | 'saving' | 'ready' | 'error' | 'unavailable';
  remaining?: number;
  total?: number;
};

function describe({ state, remaining, total }: Status) {
  switch (state) {
    case 'checking': return '저장 공간 확인 중…';
    case 'idle': return `지도와 소리 등 약 ${Math.ceil((remaining ?? 0) / 1_000_000)} MB`;
    case 'saving': return total && remaining != null
      ? `저장 중 · ${Math.floor(100 * (1 - remaining / total))}%` : '저장 중…';
    case 'ready': return '인터넷 없이 플레이할 수 있어요.';
    case 'error': return '연결과 남은 저장 공간을 확인해 주세요.';
    case 'unavailable': return '온라인에서 게임을 다시 열어 주세요.';
  }
}

export function OfflineSettings() {
  const [status, setStatus] = useState<Status>({ state: 'checking' });
  const [canInstall, setCanInstall] = useState(Boolean(installPrompt));
  const [installed, setInstalled] = useState(() => matchMedia('(display-mode: standalone)').matches);

  useEffect(() => {
    if (!registration) return;
    const worker = navigator.serviceWorker;
    const check = () => {
      if (!document.hidden) worker.controller?.postMessage('mossbell-status');
    };
    const update = (event: MessageEvent) => {
      if (event.source === worker.controller && event.data?.type === 'mossbell-offline') setStatus(event.data);
    };
    const available = () => setCanInstall(true);
    const installed = () => setInstalled(true);
    worker.addEventListener('message', update);
    worker.addEventListener('controllerchange', check);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('beforeinstallprompt', available);
    window.addEventListener('appinstalled', installed);
    check();
    const timer = window.setTimeout(() => {
      setStatus(current => current.state === 'checking' ? { state: 'unavailable' } : current);
    }, 15000);
    return () => {
      worker.removeEventListener('message', update);
      worker.removeEventListener('controllerchange', check);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('beforeinstallprompt', available);
      window.removeEventListener('appinstalled', installed);
      window.clearTimeout(timer);
    };
  }, []);

  if (!registration) return null;
  const save = () => {
    setStatus({ state: 'saving' });
    navigator.serviceWorker.controller?.postMessage('mossbell-save');
  };

  return (
    <section className="offline-settings" aria-label="이 기기에서 플레이">
      <div data-offline-state={status.state}>
        {status.state === 'ready' ? <CheckCircle2 aria-hidden="true" /> : <Download aria-hidden="true" />}
        <div><strong>오프라인 플레이</strong><span role="status">{describe(status)}</span></div>
        {(status.state === 'idle' || status.state === 'error') && (
          <Button size="sm" variant="secondary" onClick={save}>{status.state === 'error' ? '다시 시도' : '저장'}</Button>
        )}
      </div>
      {!installed && (
        <div>
          <Smartphone aria-hidden="true" />
          {canInstall ? (
            <Button size="sm" variant="secondary" onClick={() => {
              setCanInstall(false);
              void takeInstallPrompt()?.prompt().catch(() => {});
            }}>홈 화면에 설치</Button>
          ) : <span>브라우저의 공유 또는 메뉴에서 ‘홈 화면에 추가’를 선택하세요.</span>}
        </div>
      )}
    </section>
  );
}
