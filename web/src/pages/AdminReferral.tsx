import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAddon } from '../context';
import { errText, useT } from '../i18n';
import { useApi, useDebounced, useFetch } from '../lib/api';
import { fmtDate, fmtDateTime, fmtMoney, timeAgo } from '../lib/format';
import { Icon } from '../components/icons';
import { Badge, Card, Empty, ErrorBox, Field, Modal, Notice, PageSkeleton, Pagination, SearchInput, Seg, Stat, Switch, Tabs, useConfirm } from '../components/ui';
import { Entry, Overview, RefRow, STATUS_TONE, Settings } from '../lib/types';

type Tab = 'overview' | 'referrals' | 'entries' | 'settings';
const PAGE = 15;

/** Administration du parrainage : aperçu, parrainages, gains (validation / annulation), réglages. */
export default function AdminReferral() {
  const { token, role } = useAddon();
  const t = useT();
  const ov = useFetch<Overview>(token && role === 'ADMIN' ? 'admin/overview' : null);
  const [tab, setTab] = useState<Tab>('overview');

  if (!token) return <div className="page"><Empty icon="key" title={t('noToken')} text={t('noTokenText')} /></div>;
  if (role !== 'ADMIN') return <div className="page"><Empty icon="ban" title={t('noAdmin')} text={t('noAdminText')} /></div>;
  if (ov.loading && !ov.data) return <div className="page"><PageSkeleton /></div>;
  if (ov.error && !ov.data) return <div className="page"><ErrorBox message={ov.error} onRetry={ov.reload} /></div>;

  return (
    <div className="page stack">
      <div className="page-head"><div><h1 className="page-title">{t('adminTitle')}</h1><p className="page-sub">{t('adminSub')}</p></div></div>
      <Tabs<Tab> value={tab} onChange={setTab} tabs={[
        { id: 'overview', label: t('tabOverview'), icon: 'trendingUp' }, { id: 'referrals', label: t('tabReferrals'), icon: 'users' },
        { id: 'entries', label: t('tabEntries'), icon: 'coins', count: ov.data!.review + ov.data!.flagged }, { id: 'settings', label: t('tabSettings'), icon: 'settings' },
      ]} />
      {tab === 'overview' && <OverviewTab o={ov.data!} reload={ov.reload} />}
      {tab === 'referrals' && <ReferralsTab onChanged={ov.reload} />}
      {tab === 'entries' && <EntriesTab onChanged={ov.reload} />}
      {tab === 'settings' && <SettingsTab onSaved={ov.reload} />}
    </div>
  );
}

function OverviewTab({ o, reload }: { o: Overview; reload: () => void }) {
  const t = useT();
  const { lang } = useAddon();
  const api = useApi();
  const [busy, setBusy] = useState(false);
  return (
    <div className="stack">
      <div className="stat-grid">
        <Stat label={t('aReferrers')} value={o.referrers} tone="primary" sub={`${t('aCodes')} : ${o.codes}`} />
        <Stat label={t('aReferrals')} value={o.referrals} />
        <Stat label={t('aPending')} value={fmtMoney(o.pending, 'EUR', lang)} tone={o.pending > 0 ? 'warn' : undefined} />
        <Stat label={t('aPaid')} value={fmtMoney(o.paid, 'EUR', lang)} tone="good" />
        <Stat label={t('aAttention')} value={o.review + o.flagged} tone={o.review + o.flagged > 0 ? 'bad' : undefined} />
      </div>
      {!o.orders_configured && <Notice tone="warn">{t('syncErrNone')}</Notice>}
      {o.last_error && o.orders_configured && <Notice tone="warn">{t('syncErrOrders')} ({o.last_error})</Notice>}
      <Card title={t('lastSync')} right={<button className="btn btn-outline btn-sm" disabled={busy} onClick={async () => { setBusy(true); try { await api.post('admin/sync'); toast.success(t('synced')); reload(); } catch (e) { toast.error(errText(t, e)); } finally { setBusy(false); } }}><Icon name="refresh" size={13} />{t('syncNow')}</button>}>
        <p className="text-sm">{o.last_sync ? timeAgo(o.last_sync, lang) : '—'} · {t('ordersSeen', { n: o.orders_seen })}</p>
      </Card>
      <Card flush title={t('topTitle')}>
        {o.top.length === 0 ? <Empty icon="users" title={t('noReferrals')} text={t('noReferralsText')} /> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>{t('colReferrer')}</th><th>{t('colCode')}</th><th className="num">{t('stReferrals')}</th><th className="num">{t('colEarned')}</th></tr></thead>
            <tbody>{o.top.map((r) => <tr key={r.code}><td>{r.email}</td><td className="mono">{r.code}</td><td className="num">{r.referrals}</td><td className="num">{fmtMoney(r.paid, 'EUR', lang)}</td></tr>)}</tbody>
          </table></div>
        )}
      </Card>
    </div>
  );
}

function ReferralsTab({ onChanged }: { onChanged: () => void }) {
  const t = useT();
  const { lang } = useAddon();
  const api = useApi();
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [offset, setOffset] = useState(0);
  useEffect(() => setOffset(0), [q]);
  const list = useFetch<{ total: number; referrals: RefRow[] }>(`admin/referrals?limit=${PAGE}&offset=${offset}${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const [attach, setAttach] = useState(false);
  const [f, setF] = useState({ email: '', code: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [confirm, confirmEl] = useConfirm();
  const reload = () => { list.reload(); onChanged(); };

  return (
    <div className="stack-sm">
      <div className="row">
        <SearchInput value={search} onChange={setSearch} placeholder={t('searchRef')} />
        <button className="btn btn-primary btn-sm" onClick={() => { setAttach(true); setErr(''); }}><Icon name="plus" size={14} />{t('attach')}</button>
      </div>
      {list.data && (list.data.referrals.length === 0 ? <Card><Empty icon="users" title={t('noReferrals')} /></Card> : (
        <Card flush>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>{t('colReferrer')}</th><th>{t('colReferee')}</th><th>{t('colCode')}</th><th>{t('colSince')}</th><th className="num">{t('colOrders')}</th><th className="num">{t('colEarned')}</th><th /></tr></thead>
            <tbody>{list.data.referrals.map((r) => (
              <tr key={r.id}>
                <td>{r.referrer}</td><td>{r.referee}{r.manual && <> <Badge>{t('colManual')}</Badge></>}</td><td className="mono">{r.referrer_code}</td>
                <td className="text-muted">{fmtDate(r.at, lang)}</td><td className="num">{r.orders}</td><td className="num">{fmtMoney(r.earned, 'EUR', lang)}</td>
                <td className="num"><button className="btn btn-danger btn-sm" onClick={async () => { if (await confirm({ title: t('removeConfirmT'), message: t('removeConfirmB'), confirmLabel: t('remove') })) { try { await api.del(`admin/referrals/${r.id}`); toast.success(t('removed')); reload(); } catch (e) { toast.error(errText(t, e)); } } }}><Icon name="trash" size={13} /></button></td>
              </tr>
            ))}</tbody>
          </table></div>
          <Pagination total={list.data.total} limit={PAGE} offset={offset} onChange={setOffset} />
        </Card>
      ))}
      {attach && (
        <Modal title={t('attach')} onClose={() => setAttach(false)} busy={busy}
          footer={<><button className="btn btn-outline" onClick={() => setAttach(false)}>{t('ui.cancel')}</button>
            <button className="btn btn-primary" disabled={busy || !f.email || !f.code} onClick={async () => { setBusy(true); setErr(''); try { await api.post('admin/referrals', f); toast.success(t('attached')); setAttach(false); setF({ email: '', code: '' }); reload(); } catch (e) { setErr(errText(t, e)); } finally { setBusy(false); } }}>{t('add')}</button></>}>
          <div className="stack-sm">
            {err && <Notice tone="error">{err}</Notice>}
            <Field label={t('attachEmail')}><input className="input" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoFocus /></Field>
            <Field label={t('attachCode')}><input className="input mono" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} /></Field>
          </div>
        </Modal>
      )}
      {confirmEl}
    </div>
  );
}

function EntriesTab({ onChanged }: { onChanged: () => void }) {
  const t = useT();
  const { lang } = useAddon();
  const api = useApi();
  const [status, setStatus] = useState('attention');
  const [search, setSearch] = useState('');
  const q = useDebounced(search.trim());
  const [offset, setOffset] = useState(0);
  useEffect(() => setOffset(0), [status, q]);
  const list = useFetch<{ total: number; entries: Entry[] }>(`admin/entries?status=${status}&limit=${PAGE}&offset=${offset}${q ? `&q=${encodeURIComponent(q)}` : ''}`);
  const [confirm, confirmEl] = useConfirm();
  const [busy, setBusy] = useState(false);
  const act = async (e: Entry, action: string) => {
    if (action === 'void' && !(await confirm({ title: t('voidConfirmT'), message: t('voidConfirmB'), confirmLabel: t('act.void') }))) return;
    setBusy(true);
    try { await api.post(`admin/entries/${e.id}/${action}`, {}); toast.success(t('actDone')); list.reload(); onChanged(); } catch (x) { toast.error(errText(t, x)); } finally { setBusy(false); }
  };
  const note = (e: Entry) => (e.flag ? t(`flag.${e.flag}`) : e.note ? (t(`note.${e.note}`) !== `note.${e.note}` ? t(`note.${e.note}`) : e.note.replace(/^WALLET:/, '')) : '');

  return (
    <div className="stack-sm">
      <div className="row">
        <Seg<string> value={status} onChange={setStatus} options={[{ id: 'attention', label: t('fAttention') }, { id: 'pending', label: t('fPending') }, { id: 'paid', label: t('fPaid') }, { id: 'void', label: t('fVoid') }, { id: 'all', label: t('all') }]} />
        <SearchInput value={search} onChange={setSearch} placeholder={t('searchEntry')} />
      </div>
      {list.data && (list.data.entries.length === 0 ? <Card><Empty icon="coins" title={t('noHistory')} /></Card> : (
        <Card flush>
          <div className="table-wrap"><table className="table">
            <thead><tr><th>{t('colDate')}</th><th>{t('colType')}</th><th>{t('colBeneficiary')}</th><th>{t('colReferee')}</th><th className="num">{t('colOrderTotal')}</th><th className="num">{t('colAmount')}</th><th>{t('colStatus')}</th><th /></tr></thead>
            <tbody>{list.data.entries.map((e) => (
              <tr key={e.id}>
                <td className="text-muted">{fmtDateTime(e.created_at, lang)}</td><td>{t(`type.${e.type}`)}</td><td>{e.beneficiary_email}</td><td>{e.referee_email}</td>
                <td className="num">{fmtMoney(e.order_total, e.currency, lang)}</td><td className="num"><b>{fmtMoney(e.amount, e.currency, lang)}</b></td>
                <td><Badge tone={STATUS_TONE[e.status]} title={e.status === 'pending' ? fmtDate(e.approve_at, lang) : undefined}>{t(`st.${e.status}`)}</Badge>{note(e) && <div className="text-xs text-muted">{note(e)}</div>}</td>
                <td className="num"><div className="row" style={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                  {e.status === 'pending' && <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => act(e, 'approve')}>{t('act.approve')}</button>}
                  {e.status === 'review' && <><button className="btn btn-outline btn-sm" disabled={busy} onClick={() => act(e, 'retry')}>{t('act.retry')}</button><button className="btn btn-outline btn-sm" disabled={busy} onClick={() => act(e, 'mark-paid')}>{t('act.mark-paid')}</button></>}
                  {(e.status === 'pending' || e.status === 'review') && <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => act(e, 'void')}>{t('act.void')}</button>}
                </div></td>
              </tr>
            ))}</tbody>
          </table></div>
          <Pagination total={list.data.total} limit={PAGE} offset={offset} onChange={setOffset} />
        </Card>
      ))}
      {confirmEl}
    </div>
  );
}

function SettingsTab({ onSaved }: { onSaved: () => void }) {
  const t = useT();
  const api = useApi();
  const cur = useFetch<{ settings: Settings }>('admin/settings');
  const [s, setS] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (cur.data) setS(cur.data.settings); }, [cur.data]);
  if (!s) return <PageSkeleton rows={3} />;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v });
  const num = (k: keyof Settings, label: string, hint?: string, step = 1) => (
    <Field label={label} hint={hint}><input className="input" type="number" min={0} step={step} value={s[k] as number} onChange={(e) => set(k, Number(e.target.value) as never)} /></Field>
  );
  const sw = (k: keyof Settings, label: string) => <label className="row gap-2"><Switch checked={!!s[k]} onChange={(v) => set(k, v as never)} label={label} />{label}</label>;
  const save = async () => { setBusy(true); try { await api.put('admin/settings', s); toast.success(t('saved')); cur.reload(); onSaved(); } catch (e) { toast.error(errText(t, e)); } finally { setBusy(false); } };
  return (
    <Card>
      <div className="stack-sm">
        {sw('enabled', t('sEnabled'))}
        <div className="form-grid">
          {num('commission_percent', t('sPercent'), undefined, 0.5)}
          {num('commission_fixed', t('sFixed'), undefined, 0.5)}
          <Field label={t('sAppliesTo')}><select className="input" value={s.applies_to} onChange={(e) => set('applies_to', e.target.value as Settings['applies_to'])}>{['shop', 'topup', 'both'].map((x) => <option key={x} value={x}>{t(`applies.${x}`)}</option>)}</select></Field>
          {num('min_order', t('sMin'), undefined, 0.5)}
          {num('max_orders_per_referral', t('sMaxOrders'), t('sMaxOrdersHint'))}
          {num('max_total_per_referrer', t('sMaxTotal'), t('sMaxTotalHint'), 1)}
          {num('hold_days', t('sHold'), t('sHoldHint'))}
          {num('referee_bonus', t('sBonus'), t('sBonusHint'), 0.5)}
        </div>
        {sw('allow_custom_code', t('sCustom'))}
        {sw('allow_existing_customers', t('sExisting'))}
        <Field label={t('sPanelUrl')} hint={t('sPanelUrlHint')}><input className="input" value={s.panel_url} placeholder="https://panel.exemple.fr" onChange={(e) => set('panel_url', e.target.value)} /></Field>
        <div><button className="btn btn-primary" disabled={busy} onClick={save}>{t('save')}</button></div>
      </div>
    </Card>
  );
}
