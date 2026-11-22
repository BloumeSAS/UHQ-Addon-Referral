import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAddon } from '../context';
import { errText, useT } from '../i18n';
import { useApi, useFetch } from '../lib/api';
import { fmtDate, fmtDateTime, fmtMoney } from '../lib/format';
import { Icon } from '../components/icons';
import { Badge, Card, CopyButton, Empty, ErrorBox, Field, Notice, PageSkeleton, Stat } from '../components/ui';
import { Me, STATUS_TONE, REF_KEY } from '../lib/types';

/** Lien de parrainage : page d'atterrissage de CET addon (qui mémorise le code puis renvoie vers le panel). */
export function referralLink(code: string, panelUrl: string): string {
  const base = `${window.location.origin}${import.meta.env.BASE_URL}`;
  void panelUrl;
  return `${base}r/${code}`;
}

export default function MyReferral() {
  const { token, lang } = useAddon();
  const t = useT();
  const api = useApi();
  const me = useFetch<Me>(token ? 'me' : null);
  const [editing, setEditing] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [claimCode, setClaimCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  // Lien suivi avant la connexion : le code mémorisé par la page d'atterrissage est appliqué automatiquement.
  useEffect(() => {
    if (!me.data || me.data.referred_by || !me.data.settings.enabled) return;
    let saved = '';
    try { saved = localStorage.getItem(REF_KEY) ?? ''; } catch { /* stockage indisponible */ }
    if (!saved) return;
    api.post('claim', { code: saved })
      .then(() => { toast.success(t('autoClaim', { code: saved })); me.reload(); })
      .catch(() => undefined)
      .finally(() => { try { localStorage.removeItem(REF_KEY); } catch { /* ignoré */ } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me.data?.code]);

  if (!token) return <div className="page"><Empty icon="key" title={t('noToken')} text={t('noTokenText')} /></div>;
  if (me.loading && !me.data) return <div className="page"><PageSkeleton rows={3} /></div>;
  if (me.error && !me.data) return <div className="page"><ErrorBox message={me.error} onRetry={me.reload} /></div>;
  const d = me.data!;
  const s = d.settings;
  const link = referralLink(d.code, s.panel_url);
  const money = (n: number) => fmtMoney(n, d.currency, lang);

  const earn = s.commission_percent > 0 && s.commission_fixed > 0 ? t('earnBoth', { p: s.commission_percent, v: money(s.commission_fixed) })
    : s.commission_fixed > 0 ? t('earnFixed', { v: money(s.commission_fixed) }) : t('earnPercent', { p: s.commission_percent });
  const where = s.applies_to === 'shop' ? t('onShop') : s.applies_to === 'topup' ? t('onTopup') : t('onBoth');

  const run = async (fn: () => Promise<unknown>, ok: string, after?: () => void) => {
    setBusy(true); setErr('');
    try { await fn(); toast.success(ok); after?.(); me.reload(); } catch (e) { setErr(errText(t, e)); } finally { setBusy(false); }
  };

  return (
    <div className="page stack">
      <div className="page-head"><div><h1 className="page-title">{t('title')}</h1><p className="page-sub">{t('sub')}</p></div></div>
      {!s.enabled && <Notice tone="warn">{t('disabledMsg')}</Notice>}
      {err && <Notice tone="error">{err}</Notice>}
      {!d.wallet && <Notice tone="warn">{t('walletDown')}</Notice>}

      <div className="stat-grid">
        <Stat label={t('stReferrals')} value={d.stats.referrals} tone="primary" />
        <Stat label={t('stOrders')} value={d.stats.orders} />
        <Stat label={t('stPending')} value={money(d.stats.pending)} tone={d.stats.pending > 0 ? 'warn' : undefined} />
        <Stat label={t('stPaid')} value={money(d.stats.paid)} tone="good" />
      </div>

      <div className="two-col">
        <Card title={<span className="row gap-2"><Icon name="share" size={16} />{t('yourLink')}</span>}>
          <div className="stack-sm">
            <p className="text-sm text-muted">{t('shareHint')}</p>
            <div className="row"><input className="input grow mono" readOnly value={link} onFocus={(e) => e.target.select()} /><CopyButton text={link} label={t('copyLink')} small={false} /></div>
            <div className="row">
              <span className="text-sm text-muted">{t('yourCode')} :</span><Badge tone="primary">{d.code}</Badge><CopyButton text={d.code} label={t('copyCode')} />
              {s.allow_custom_code && <button className="btn btn-ghost btn-sm" onClick={() => { setEditing(!editing); setNewCode(d.code); }}><Icon name="edit" size={13} />{t('changeCode')}</button>}
            </div>
            {editing && (
              <form className="row" onSubmit={(e) => { e.preventDefault(); run(() => api.post('code', { code: newCode }), t('codeSaved'), () => setEditing(false)); }}>
                <Field hint={t('newCodeHint')}><input className="input mono" value={newCode} maxLength={20} onChange={(e) => setNewCode(e.target.value.toUpperCase())} aria-label={t('newCode')} /></Field>
                <button className="btn btn-primary btn-sm" disabled={busy || newCode.length < 4}>{t('save')}</button>
              </form>
            )}
          </div>
        </Card>

        <Card title={t('how')}>
          <ol className="stack-sm" style={{ paddingLeft: '1.1rem' }}>
            <li>{t('how1')}</li><li>{t('how2')}</li><li><b>{earn}</b> {where}.</li>
          </ol>
          <ul className="stack-sm text-sm text-muted" style={{ paddingLeft: '1.1rem', marginTop: '0.6rem' }}>
            <li>{s.hold_days > 0 ? t('holdNote', { d: s.hold_days }) : t('holdNone')}</li>
            {s.referee_bonus > 0 && <li>{t('refereeBonus', { v: money(s.referee_bonus) })}</li>}
            {s.max_orders_per_referral > 0 && <li>{t('limitOrders', { n: s.max_orders_per_referral })}</li>}
            {s.min_order > 0 && <li>{t('minOrder', { v: money(s.min_order) })}</li>}
          </ul>
        </Card>
      </div>

      {d.referred_by ? (
        <Notice tone="success" icon="gift">{t('referredBy', { who: d.referred_by.referrer, code: d.referred_by.code })}</Notice>
      ) : s.enabled && (
        <Card title={t('hadCode')}>
          <form className="row" onSubmit={(e) => { e.preventDefault(); run(() => api.post('claim', { code: claimCode }), t('claimed'), () => setClaimCode('')); }}>
            <Field hint={t('hadCodeHint')}><input className="input mono" value={claimCode} maxLength={20} onChange={(e) => setClaimCode(e.target.value.toUpperCase())} /></Field>
            <button className="btn btn-primary btn-sm" disabled={busy || claimCode.length < 4}>{t('apply')}</button>
          </form>
        </Card>
      )}

      <Card flush title={t('myReferrals')}>
        {d.referrals.length === 0 ? <Empty icon="users" title={t('noReferrals')} text={t('noReferralsText')} /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>{t('colReferee')}</th><th>{t('colSince')}</th><th className="num">{t('colOrders')}</th><th className="num">{t('colEarned')}</th></tr></thead>
            <tbody>{d.referrals.map((r) => <tr key={r.id}><td className="mono">{r.email}</td><td className="text-muted">{fmtDate(r.at, lang)}</td><td className="num">{r.orders}</td><td className="num">{money(r.earned)}</td></tr>)}</tbody>
          </table></div>
        )}
      </Card>

      <Card flush title={t('history')}>
        {d.entries.length === 0 ? <Empty icon="coins" title={t('noHistory')} text={t('noHistoryText')} /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>{t('colDate')}</th><th>{t('colType')}</th><th>{t('colReferee')}</th><th className="num">{t('colAmount')}</th><th>{t('colStatus')}</th></tr></thead>
            <tbody>{d.entries.map((e) => (
              <tr key={e.id}>
                <td className="text-muted">{fmtDateTime(e.created_at, lang)}</td><td>{t(`type.${e.type}`)}</td><td className="mono">{e.referee}</td>
                <td className="num">{fmtMoney(e.amount, e.currency, lang)}</td>
                <td><Badge tone={STATUS_TONE[e.status]} title={e.status === 'pending' ? fmtDate(e.approve_at, lang) : undefined}>{t(`st.${e.status}`)}</Badge></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
    </div>
  );
}
