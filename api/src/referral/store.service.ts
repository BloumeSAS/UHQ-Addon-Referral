import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';

export interface ReferralSettings {
  enabled: boolean;
  /** Commission en % du total de la commande du filleul. */
  commission_percent: number;
  /** Montant fixe ajouté à chaque commission. */
  commission_fixed: number;
  /** Commandes qui rapportent une commission. */
  applies_to: 'shop' | 'topup' | 'both';
  /** Commande minimum pour déclencher une commission (0 = aucune). */
  min_order: number;
  /** Nombre maximum de commissions par filleul (0 = illimité). */
  max_orders_per_referral: number;
  /** Plafond total de gains par parrain (0 = illimité). */
  max_total_per_referrer: number;
  /** Jours de rétention avant versement (protège des annulations / remboursements). */
  hold_days: number;
  /** Bonus versé au filleul à sa première commande éligible validée (0 = aucun). */
  referee_bonus: number;
  /** Les parrains peuvent choisir leur code. */
  allow_custom_code: boolean;
  /** Un client qui a déjà commandé peut devenir filleul (par défaut : nouveaux clients seulement). */
  allow_existing_customers: boolean;
  /** URL publique du panel (lien de parrainage hors mode embarqué). */
  panel_url: string;
}

export const DEFAULT_SETTINGS: ReferralSettings = {
  enabled: true,
  commission_percent: 10,
  commission_fixed: 0,
  applies_to: 'shop',
  min_order: 0,
  max_orders_per_referral: 0,
  max_total_per_referrer: 0,
  hold_days: 7,
  referee_bonus: 0,
  allow_custom_code: true,
  allow_existing_customers: false,
  panel_url: '',
};

export interface Referrer { user_id: string; email: string; code: string; custom: boolean; created_at: string }

export interface Referral {
  id: string;
  referrer_id: string;
  referee_id: string;
  referee_email: string;
  code: string;
  at: string;
  /** Rattachement fait par un administrateur. */
  manual: boolean;
}

/** 'commission' = gain du parrain ; 'bonus' = bonus de bienvenue du filleul. */
export interface Entry {
  id: string;
  type: 'commission' | 'bonus';
  referral_id: string;
  /** Qui est crédité sur son Wallet. */
  beneficiary_id: string;
  beneficiary_email: string;
  referrer_id: string;
  referee_id: string;
  referee_email: string;
  order_id: string;
  order_total: number;
  currency: string;
  amount: number;
  /** pending → (délai de rétention) → paying → paid ; void = annulée ; review = versement à vérifier à la main. */
  status: 'pending' | 'paying' | 'paid' | 'void' | 'review';
  approve_at: string;
  created_at: string;
  paid_at: string | null;
  note: string;
  /** Commande annulée alors que le gain était déjà versé : à examiner. */
  flag: string | null;
}

/** Index minimal d'une commande déjà vue (détection des changements de statut). */
export interface SeenOrder { u: string; s: string; c: string; t: number; k: string }

interface StoreData {
  settings: ReferralSettings;
  referrers: Record<string, Referrer>;
  referrals: Record<string, Referral>;
  entries: Record<string, Entry>;
  orders: Record<string, SeenOrder>;
  since: string;
  last_sync: string | null;
  last_error: string | null;
}

/** Persistance JSON atomique (fichier 0600), mise de côté d'un fichier illisible — même mécanique que les autres addons. */
@Injectable()
export class StoreService implements OnModuleInit {
  private readonly logger = new Logger(StoreService.name);
  private readonly dbPath: string;
  data: StoreData = { settings: { ...DEFAULT_SETTINGS }, referrers: {}, referrals: {}, entries: {}, orders: {}, since: '1970-01-01T00:00:00.000Z', last_sync: null, last_error: null };
  private readOnly = false;
  private timer: NodeJS.Timeout | null = null;

  constructor() {
    const defaultDb = path.resolve(__dirname, '..', '..', '..', 'referral-data.json');
    this.dbPath = path.resolve(process.env.DB_PATH ?? defaultDb);
  }

  onModuleInit() {
    try {
      if (fs.existsSync(this.dbPath)) {
        const p = JSON.parse(fs.readFileSync(this.dbPath, 'utf8'));
        this.data = {
          settings: { ...DEFAULT_SETTINGS, ...(p?.settings ?? {}) },
          referrers: p?.referrers ?? {}, referrals: p?.referrals ?? {}, entries: p?.entries ?? {}, orders: p?.orders ?? {},
          since: typeof p?.since === 'string' ? p.since : '1970-01-01T00:00:00.000Z',
          last_sync: p?.last_sync ?? null, last_error: p?.last_error ?? null,
        };
        // Un versement interrompu en plein vol (crash entre l'appel au Wallet et l'enregistrement) n'est JAMAIS rejoué : revue manuelle.
        let n = 0;
        for (const e of Object.values(this.data.entries)) if (e.status === 'paying') { e.status = 'review'; e.note = 'Versement interrompu : vérifiez le solde Wallet avant de réessayer.'; n += 1; }
        if (n) { this.logger.warn(`${n} versement(s) interrompu(s) mis en revue manuelle.`); this.persistNow(); }
        this.logger.log(`Données chargées depuis ${this.dbPath}`);
      } else {
        this.persistNow();
      }
    } catch {
      const aside = `${this.dbPath}.corrupt-${Date.now()}`;
      try {
        fs.renameSync(this.dbPath, aside);
        this.logger.error(`${this.dbPath} illisible — conservé sous ${aside} ; démarrage avec des données vides.`);
      } catch {
        this.logger.error(`${this.dbPath} illisible et impossible à mettre de côté — écritures désactivées pour ne rien écraser.`);
        this.readOnly = true;
      }
    }
  }

  restore(d: Partial<StoreData>): void {
    this.data = {
      settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) },
      referrers: d.referrers ?? {}, referrals: d.referrals ?? {}, entries: d.entries ?? {}, orders: d.orders ?? {},
      since: d.since ?? '1970-01-01T00:00:00.000Z', last_sync: null, last_error: null,
    };
    this.persistNow();
  }

  persist(): void {
    if (this.timer) return;
    this.timer = setTimeout(() => { this.timer = null; this.persistNow(); }, 250);
  }

  persistNow(): void {
    if (this.readOnly) return;
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    const tmp = this.dbPath + '.tmp';
    try {
      fs.writeFileSync(tmp, JSON.stringify(this.data), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmp, this.dbPath);
    } catch (err) {
      this.logger.error('Erreur de persistance :', err);
    }
  }
}
