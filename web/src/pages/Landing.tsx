import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useT } from '../i18n';
import { Icon } from '../components/icons';
import { REF_KEY } from '../lib/types';

/**
 * Page d'atterrissage d'un lien de parrainage (PUBLIQUE, sans connexion) : mémorise le code dans CE navigateur, puis renvoie
 * vers le panel. Une fois connecté, la page « Parrainage » applique le code mémorisé automatiquement.
 */
export default function Landing() {
  const { code = '' } = useParams();
  const t = useT();
  const [state, setState] = useState<'loading' | 'ok' | 'off'>('loading');
  const [target, setTarget] = useState('/');

  useEffect(() => {
    const clean = code.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 20);
    fetch(`${import.meta.env.BASE_URL}api/public/info`).then((r) => r.json()).then((info: { enabled: boolean; panel_url: string }) => {
      if (!info.enabled) { setState('off'); return; }
      try { if (clean) localStorage.setItem(REF_KEY, clean); } catch { /* stockage indisponible : le code se saisit à la main */ }
      const dest = info.panel_url || '/';
      setTarget(dest);
      setState('ok');
      setTimeout(() => window.location.replace(dest), 1800);
    }).catch(() => setState('ok'));
  }, [code]);

  return (
    <div className="page" style={{ display: 'grid', placeItems: 'center' }}>
      <div className="card" style={{ maxWidth: 440, textAlign: 'center' }}>
        <div className="empty-icon" style={{ margin: '0 auto 0.7rem' }}><Icon name="gift" size={26} /></div>
        <h1 className="page-title">{t('landTitle')}</h1>
        <p className="page-sub" style={{ margin: '0.5rem 0 1rem' }}>{state === 'off' ? t('landDisabled') : t('landText')}</p>
        {state !== 'off' && <a className="btn btn-primary" href={target}>{t('landGo')}</a>}
      </div>
    </div>
  );
}
