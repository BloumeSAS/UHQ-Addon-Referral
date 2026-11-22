import { Injectable, Logger } from '@nestjs/common';

export interface FeedOrder {
  id: string; user_id: string; user_email: string; kind: string; total: number; currency: string;
  status: string; payment_method: string; created_at: string; updated_at: string;
}

/** Flux de commandes de l'addon Orders (lecture seule, X-Panel-Key). Aucune commande n'est jamais modifiée d'ici. */
@Injectable()
export class OrdersClient {
  private readonly logger = new Logger(OrdersClient.name);
  private readonly baseUrl = (process.env.ORDERS_URL ?? '').replace(/\/+$/, '');
  private readonly key = process.env.PANEL_API_KEY ?? '';

  isConfigured(): boolean { return !!this.baseUrl && !!this.key; }

  async feed(since: string): Promise<FeedOrder[]> {
    if (!this.isConfigured()) throw new Error('ORDERS_URL / PANEL_API_KEY non configurés');
    const res = await fetch(`${this.baseUrl}/api/internal/orders-feed?since=${encodeURIComponent(since)}`, {
      headers: { 'X-Panel-Key': this.key }, signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Orders HTTP ${res.status}`);
    const json: any = await res.json();
    return Array.isArray(json?.orders) ? json.orders : [];
  }
}
