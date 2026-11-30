import { BadRequestException, ForbiddenException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { randomInt, randomUUID } from 'crypto';
import { AuthUser } from '../auth/panel-auth.service';
import { PanelMailClient } from './mail.client';
import { FeedOrder, OrdersClient } from './orders.client';
import { Entry, Referral, ReferralSettings, StoreService } from './store.service';
import { WalletClient } from './wallet.client';
import { own, safeKey, stripTrailingSlashes } from '../common/own';

const DAY = 86_400_000;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_RE = /^[A-Z0-9_-]{4,20}$/;
const RESERVED = new Set(['ADMIN', 'TEST', 'NULL', 'UNDEFINED', 'PANEL', 'SUPPORT']);
const PAID_ORDER = new Set(['paid', 'fulfilled']);

const round2 = (n: number) => Math.round(n * 100) / 100;
export function maskEmail(e: string): string {
  const [u = '', d = ''] = String(e).split('@');
  return `${u.slice(0, 2)}${'*'.repeat(Math.max(2, Math.min(5, u.length - 2)))}${d ? `@${d}` : ''}`;
}
const money = (n: number, cur: string) => {
  try { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: cur || 'EUR' }).format(n); } catch { return `${n.toFixed(2)} ${cur}`; }
};

@Injectable()
export class ReferralService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReferralService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly store: StoreService, private readonly orders: OrdersClient,
    private readonly wallet: WalletClient, private readonly mail: PanelMailClient,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.sync(), 60_000);
    setTimeout(() => void this.sync(), 8_000);
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }

  get settings(): ReferralSettings { return this.store.data.settings; }

  // ─── Codes et rattachements ──────────────────────────────────────────────────

  private codeTaken(code: string, exceptUser?: string): boolean {
    return Object.values(this.store.data.referrers).some((r) => r.code === code && r.user_id !== exceptUser);
  }

  /** Crée au besoin le code de parrainage d'un utilisateur (8 caractères sans ambiguïté : ni 0/O ni 1/I). */
  ensureReferrer(user: { id: string; email: string }) {
    const cur = own(this.store.data.referrers, user.id);
    if (cur) {
      if (cur.email !== user.email && user.email) { cur.email = user.email; this.store.persist(); }
      return cur;
    }
    let code = '';
    do { code = Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join(''); } while (this.codeTaken(code));
    const r = { user_id: user.id, email: user.email, code, custom: false, created_at: new Date().toISOString() };
    this.store.data.referrers[safeKey(user.id)] = r;
    this.store.persist();
    return r;
  }

  setCode(user: AuthUser, raw: string) {
    if (!this.settings.allow_custom_code) throw new ForbiddenException('CUSTOM_CODE_DISABLED');
    const code = String(raw ?? '').trim().toUpperCase();
    if (!CODE_RE.test(code) || RESERVED.has(code)) throw new BadRequestException('CODE_FORMAT');
    if (this.codeTaken(code, user.id)) throw new BadRequestException('CODE_TAKEN');
    const r = this.ensureReferrer(user);
    r.code = code;
    r.custom = true;
    this.store.persist();
    return r;
  }

  private referralOf(refereeId: string): Referral | undefined {
    return Object.values(this.store.data.referrals).find((r) => r.referee_id === refereeId);
  }

  /** Le client a-t-il déjà une commande payée (vue par la synchronisation) ? */
  private hasPaidOrder(userId: string): boolean {
    return Object.values(this.store.data.orders).some((o) => o.u === userId && PAID_ORDER.has(o.s) && o.k !== 'topup');
  }

  claim(user: { id: string; email: string }, rawCode: string, opts: { manual?: boolean } = {}) {
    if (!this.settings.enabled && !opts.manual) throw new ForbiddenException('DISABLED');
    const code = String(rawCode ?? '').trim().toUpperCase();
    const referrer = Object.values(this.store.data.referrers).find((r) => r.code === code);
    if (!referrer) throw new BadRequestException('UNKNOWN_CODE');
    if (referrer.user_id === user.id) throw new BadRequestException('SELF');
    if (this.referralOf(user.id)) throw new BadRequestException('ALREADY_REFERRED');
    // Pas de parrainage « en boucle » : A parraine B, B ne peut pas parrainer A.
    const back = this.referralOf(referrer.user_id);
    if (back && back.referrer_id === user.id) throw new BadRequestException('LOOP');
    if (!opts.manual && !this.settings.allow_existing_customers && this.hasPaidOrder(user.id)) throw new BadRequestException('NOT_NEW_CUSTOMER');
    const ref: Referral = { id: randomUUID(), referrer_id: referrer.user_id, referee_id: user.id, referee_email: user.email, code, at: new Date().toISOString(), manual: !!opts.manual };
    this.store.data.referrals[safeKey(ref.id)] = ref;
    this.store.persistNow();
    void this.mail.send('referral.joined', referrer.email, { referee: maskEmail(user.email) });
    return ref;
  }

  // ─── Synchronisation avec Orders ─────────────────────────────────────────────

  /** Lit les commandes modifiées depuis la dernière synchro, crée / annule les gains, puis verse ceux dont le délai est écoulé. */
  async sync(): Promise<{ orders: number; error: string | null }> {
    if (this.running) return { orders: 0, error: null };
    this.running = true;
    let n = 0;
    try {
      if (this.orders.isConfigured()) {
        const since = new Date(Math.max(0, Date.parse(this.store.data.since) - 5 * 60_000)).toISOString();
        const list = await this.orders.feed(since);
        for (const o of list) { this.processOrder(o); n += 1; }
        if (list.length) this.store.data.since = list[list.length - 1].updated_at;
        this.store.data.last_error = null;
      } else {
        this.store.data.last_error = 'ORDERS_NOT_CONFIGURED';
      }
      this.store.data.last_sync = new Date().toISOString();
      this.store.persistNow();
      await this.payDue();
    } catch (e: any) {
      this.store.data.last_error = String(e?.message ?? e).slice(0, 200);
      this.store.persist();
      this.logger.warn(`Synchronisation Orders impossible : ${this.store.data.last_error}`);
    } finally {
      this.running = false;
    }
    return { orders: n, error: this.store.data.last_error };
  }

  private entriesOfOrder(orderId: string): Entry[] {
    return Object.values(this.store.data.entries).filter((e) => e.order_id === orderId);
  }

  private processOrder(o: FeedOrder): void {
    const st = this.store.data;
    st.orders[o.id] = { u: o.user_id, s: o.status, c: o.created_at, t: o.total, k: o.kind };
    const existing = this.entriesOfOrder(o.id);

    if (o.status === 'cancelled') {
      for (const e of existing) {
        if (e.status === 'pending') { e.status = 'void'; e.note = 'ORDER_CANCELLED'; }
        else if (e.status === 'paid' || e.status === 'review') e.flag = 'ORDER_CANCELLED';
      }
      return;
    }
    if (!PAID_ORDER.has(o.status) || existing.length) return;

    const s = this.settings;
    if (!s.enabled) return;
    const referral = this.referralOf(o.user_id);
    if (!referral) return;
    const kind = o.kind === 'topup' ? 'topup' : 'shop';
    if (s.applies_to !== 'both' && s.applies_to !== kind) return;
    if (!(o.total > 0) || o.total < s.min_order) return;
    if (Date.parse(o.created_at) < Date.parse(referral.at)) return;

    const mine = Object.values(st.entries).filter((e) => e.referral_id === referral.id && e.type === 'commission' && e.status !== 'void');
    if (s.max_orders_per_referral > 0 && mine.length >= s.max_orders_per_referral) return;

    let amount = round2((o.total * s.commission_percent) / 100 + s.commission_fixed);
    if (s.max_total_per_referrer > 0) {
      const earned = Object.values(st.entries).filter((e) => e.referrer_id === referral.referrer_id && e.type === 'commission' && e.status !== 'void').reduce((a, e) => a + e.amount, 0);
      amount = round2(Math.min(amount, Math.max(0, s.max_total_per_referrer - earned)));
    }
    const now = new Date();
    const approve_at = new Date(now.getTime() + s.hold_days * DAY).toISOString();
    const referrer = st.referrers[referral.referrer_id];
    const base = {
      referral_id: referral.id, referrer_id: referral.referrer_id, referee_id: referral.referee_id, referee_email: referral.referee_email,
      order_id: o.id, order_total: o.total, currency: o.currency, approve_at, created_at: now.toISOString(), paid_at: null, note: '', flag: null,
      status: 'pending' as const,
    };
    if (amount > 0) {
      const id = randomUUID();
      st.entries[id] = { ...base, id, type: 'commission', beneficiary_id: referral.referrer_id, beneficiary_email: referrer?.email ?? '', amount };
    }
    if (s.referee_bonus > 0 && !Object.values(st.entries).some((e) => e.referral_id === referral.id && e.type === 'bonus')) {
      const id = randomUUID();
      st.entries[id] = { ...base, id, type: 'bonus', beneficiary_id: referral.referee_id, beneficiary_email: referral.referee_email, amount: round2(s.referee_bonus) };
    }
  }

  /** Verse les gains dont le délai de rétention est écoulé (un seul versement à la fois). */
  private async payDue(): Promise<void> {
    const now = Date.now();
    const due = Object.values(this.store.data.entries).filter((e) => e.status === 'pending' && Date.parse(e.approve_at) <= now);
    if (!due.length) return;
    if (!(await this.wallet.isAvailable())) { this.logger.warn('Wallet indisponible : versements reportés.'); return; }
    for (const e of due) {
      const seen = own(this.store.data.orders, e.order_id);
      if (seen && !PAID_ORDER.has(seen.s)) { e.status = 'void'; e.note = 'ORDER_CANCELLED'; this.store.persist(); continue; }
      await this.pay(e);
    }
  }

  /**
   * Versement : l'état « paying » est écrit sur disque AVANT l'appel au Wallet. En cas de plantage au milieu, l'entrée passe en revue
   * manuelle au redémarrage (jamais rejouée automatiquement : le Wallet n'a pas d'idempotence, un double crédit est pire qu'un retard).
   */
  private async pay(e: Entry): Promise<void> {
    e.status = 'paying';
    this.store.persistNow();
    try {
      const label = e.type === 'commission' ? `Parrainage — commission (${maskEmail(e.referee_email)})` : 'Parrainage — bonus de bienvenue';
      await this.wallet.credit(e.beneficiary_id, e.amount, label);
      e.status = 'paid';
      e.paid_at = new Date().toISOString();
      this.store.persistNow();
      void this.mail.send(e.type === 'commission' ? 'referral.commission' : 'referral.welcome-bonus', e.beneficiary_email, { amount: money(e.amount, e.currency), referee: maskEmail(e.referee_email) });
    } catch (err: any) {
      if (err instanceof BadRequestException) {
        // Refus net du Wallet (compte inconnu, montant invalide…) : rien n'a été crédité, on réessaiera.
        e.status = 'pending';
        e.note = `WALLET:${String(err.message).slice(0, 120)}`;
      } else {
        e.status = 'review';
        e.note = 'Résultat du versement incertain (Wallet injoignable pendant l’appel) : vérifiez le solde avant de réessayer.';
      }
      this.store.persistNow();
      this.logger.warn(`Versement ${e.id} : ${e.note}`);
    }
  }

  // ─── Vues utilisateur ────────────────────────────────────────────────────────

  publicSettings() {
    const s = this.settings;
    return {
      enabled: s.enabled, commission_percent: s.commission_percent, commission_fixed: s.commission_fixed, applies_to: s.applies_to, min_order: s.min_order,
      hold_days: s.hold_days, referee_bonus: s.referee_bonus, allow_custom_code: s.allow_custom_code, max_orders_per_referral: s.max_orders_per_referral, panel_url: s.panel_url,
    };
  }

  async me(user: AuthUser) {
    const r = this.ensureReferrer(user);
    const st = this.store.data;
    const referrals = Object.values(st.referrals).filter((x) => x.referrer_id === user.id);
    const entries = Object.values(st.entries).filter((e) => e.beneficiary_id === user.id).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    const sum = (f: (e: Entry) => boolean) => round2(entries.filter(f).reduce((a, e) => a + e.amount, 0));
    const by = (id: string) => entries.filter((e) => e.referral_id === id && e.type === 'commission' && e.status !== 'void');
    const mine = this.referralOf(user.id);
    let currency = 'EUR';
    let wallet = false;
    try { wallet = await this.wallet.isAvailable(); if (wallet) currency = (await this.wallet.getBalance(user.id)).currency; } catch { /* devise par défaut */ }
    return {
      code: r.code, custom: r.custom, settings: this.publicSettings(), wallet, currency,
      referred_by: mine ? { code: mine.code, referrer: maskEmail(st.referrers[mine.referrer_id]?.email ?? ''), at: mine.at } : null,
      stats: {
        referrals: referrals.length, orders: entries.filter((e) => e.type === 'commission' && e.status !== 'void').length,
        pending: sum((e) => e.status === 'pending' || e.status === 'paying' || e.status === 'review'), paid: sum((e) => e.status === 'paid'),
      },
      referrals: referrals.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).map((x) => ({ id: x.id, email: maskEmail(x.referee_email), at: x.at, orders: by(x.id).length, earned: round2(by(x.id).filter((e) => e.status === 'paid').reduce((a, e) => a + e.amount, 0)) })),
      entries: entries.slice(0, 100).map((e) => ({ id: e.id, type: e.type, referee: maskEmail(e.referee_email), amount: e.amount, currency: e.currency, status: e.status, approve_at: e.approve_at, created_at: e.created_at, paid_at: e.paid_at, order_total: e.order_total })),
    };
  }

  // ─── Administration ──────────────────────────────────────────────────────────

  overview() {
    const st = this.store.data;
    const entries = Object.values(st.entries);
    const sum = (f: (e: Entry) => boolean) => round2(entries.filter(f).reduce((a, e) => a + e.amount, 0));
    const perReferrer = new Map<string, { paid: number; referrals: number }>();
    for (const r of Object.values(st.referrals)) perReferrer.set(r.referrer_id, { paid: 0, referrals: (perReferrer.get(r.referrer_id)?.referrals ?? 0) + 1 });
    for (const e of entries) if (e.type === 'commission' && e.status === 'paid') { const p = perReferrer.get(e.referrer_id); if (p) p.paid = round2(p.paid + e.amount); }
    return {
      referrers: perReferrer.size, referrals: Object.keys(st.referrals).length, codes: Object.keys(st.referrers).length,
      pending: sum((e) => e.status === 'pending' || e.status === 'paying'), paid: sum((e) => e.status === 'paid'), review: entries.filter((e) => e.status === 'review').length,
      flagged: entries.filter((e) => !!e.flag).length, void: entries.filter((e) => e.status === 'void').length,
      top: [...perReferrer.entries()].sort((a, b) => b[1].paid - a[1].paid || b[1].referrals - a[1].referrals).slice(0, 5)
        .map(([id, v]) => ({ email: st.referrers[id]?.email ?? id, code: st.referrers[id]?.code ?? '', referrals: v.referrals, paid: v.paid })),
      last_sync: st.last_sync, last_error: st.last_error, orders_seen: Object.keys(st.orders).length,
      orders_configured: this.orders.isConfigured(), wallet_configured: this.wallet.isConfigured(),
    };
  }

  listReferrals(q: { q?: string; limit?: number; offset?: number }) {
    const st = this.store.data;
    const needle = (q.q ?? '').toLowerCase().trim();
    let rows = Object.values(st.referrals).map((r) => {
      const es = Object.values(st.entries).filter((e) => e.referral_id === r.id && e.type === 'commission' && e.status !== 'void');
      return { id: r.id, referrer: st.referrers[r.referrer_id]?.email ?? r.referrer_id, referrer_code: r.code, referee: r.referee_email, at: r.at, manual: r.manual, orders: es.length, earned: round2(es.filter((e) => e.status === 'paid').reduce((a, e) => a + e.amount, 0)) };
    });
    if (needle) rows = rows.filter((r) => `${r.referrer} ${r.referee} ${r.referrer_code}`.toLowerCase().includes(needle));
    rows.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    const limit = Math.min(100, Math.max(1, q.limit ?? 20)), offset = Math.max(0, q.offset ?? 0);
    return { total: rows.length, limit, offset, referrals: rows.slice(offset, offset + limit) };
  }

  listEntries(q: { status?: string; type?: string; q?: string; limit?: number; offset?: number }) {
    let rows = Object.values(this.store.data.entries);
    if (q.status === 'attention') rows = rows.filter((e) => e.status === 'review' || !!e.flag);
    else if (q.status && q.status !== 'all') rows = rows.filter((e) => e.status === q.status);
    if (q.type) rows = rows.filter((e) => e.type === q.type);
    const needle = (q.q ?? '').toLowerCase().trim();
    if (needle) rows = rows.filter((e) => `${e.beneficiary_email} ${e.referee_email} ${e.order_id}`.toLowerCase().includes(needle));
    rows.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    const limit = Math.min(100, Math.max(1, q.limit ?? 20)), offset = Math.max(0, q.offset ?? 0);
    return { total: rows.length, limit, offset, entries: rows.slice(offset, offset + limit) };
  }

  private entry(id: string): Entry {
    const e = own(this.store.data.entries, id);
    if (!e) throw new NotFoundException('ENTRY_NOT_FOUND');
    return e;
  }

  /** void | approve | retry | mark-paid. */
  async act(id: string, action: string, reason?: string): Promise<Entry> {
    const e = this.entry(id);
    if (action === 'void') {
      if (e.status === 'paid' || e.status === 'paying') throw new BadRequestException('ALREADY_PAID');
      e.status = 'void';
      e.note = String(reason ?? 'ADMIN_VOID').slice(0, 200);
    } else if (action === 'approve') {
      if (e.status !== 'pending') throw new BadRequestException('NOT_PENDING');
      if (!(await this.wallet.isAvailable())) throw new BadRequestException('WALLET_DOWN');
      e.approve_at = new Date().toISOString();
      this.store.persistNow();
      await this.pay(e);
    } else if (action === 'retry') {
      if (e.status !== 'review') throw new BadRequestException('NOT_REVIEW');
      e.status = 'pending';
      e.approve_at = new Date().toISOString();
      e.note = '';
    } else if (action === 'mark-paid') {
      if (e.status !== 'review') throw new BadRequestException('NOT_REVIEW');
      e.status = 'paid';
      e.paid_at = new Date().toISOString();
      e.note = 'MARKED_PAID';
    } else {
      throw new BadRequestException('ACTION');
    }
    this.store.persistNow();
    return e;
  }

  attach(referrerCodeOrUserId: string, referee: { id: string; email: string }) {
    const code = referrerCodeOrUserId.trim().toUpperCase();
    const byCode = Object.values(this.store.data.referrers).find((r) => r.code === code);
    if (!byCode) throw new BadRequestException('UNKNOWN_CODE');
    return this.claim(referee, byCode.code, { manual: true });
  }

  detach(id: string): void {
    if (!own(this.store.data.referrals, id)) throw new NotFoundException('REFERRAL_NOT_FOUND');
    for (const e of Object.values(this.store.data.entries)) if (e.referral_id === id && e.status === 'pending') { e.status = 'void'; e.note = 'REFERRAL_REMOVED'; }
    delete this.store.data.referrals[safeKey(id)];
    this.store.persistNow();
  }

  updateSettings(dto: Partial<ReferralSettings>): ReferralSettings {
    const cur = this.settings;
    const next: ReferralSettings = { ...cur };
    const num = (k: keyof ReferralSettings, min: number, max: number) => { const v = (dto as any)[k]; if (v !== undefined) (next as any)[k] = Math.min(max, Math.max(min, Number(v) || 0)); };
    num('commission_percent', 0, 100); num('commission_fixed', 0, 10000); num('min_order', 0, 1_000_000); num('max_orders_per_referral', 0, 1000);
    num('max_total_per_referrer', 0, 10_000_000); num('hold_days', 0, 365); num('referee_bonus', 0, 10000);
    for (const k of ['enabled', 'allow_custom_code', 'allow_existing_customers'] as const) if (typeof dto[k] === 'boolean') next[k] = dto[k] as boolean;
    if (dto.applies_to && ['shop', 'topup', 'both'].includes(dto.applies_to)) next.applies_to = dto.applies_to;
    if (typeof dto.panel_url === 'string') next.panel_url = /^https?:\/\/[^\s]+$/.test(dto.panel_url.trim()) ? stripTrailingSlashes(dto.panel_url.trim()) : '';
    this.store.data.settings = next;
    this.store.persistNow();
    return next;
  }
}
