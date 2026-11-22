import { useCallback } from 'react';
import { useAddon } from './context';

type Dict = Record<string, string>;

const fr: Dict = {
  'ui.retry': 'Réessayer', 'ui.cancel': 'Annuler', 'ui.confirm': 'Confirmer', 'ui.close': 'Fermer', 'ui.prev': 'Précédent', 'ui.next': 'Suivant',
  'ui.pageOf': 'Page {page} / {pages} — {total} résultats', 'ui.copy': 'Copier', 'ui.copied': 'Copié', 'ui.refresh': 'Actualiser', 'ui.loading': 'Chargement…',
  noToken: 'Connexion requise', noTokenText: 'Ouvrez cette page depuis le panel pour accéder au parrainage.', noAdmin: 'Accès réservé aux administrateurs', noAdminText: 'La gestion du parrainage est réservée aux administrateurs.',
  save: 'Enregistrer', saved: 'Enregistré', delete: 'Supprimer', edit: 'Modifier', all: 'Tous', add: 'Ajouter', none: 'Aucun',

  // Utilisateur
  title: 'Parrainage', sub: 'Invitez vos amis et gagnez du solde à chaque commande qu’ils passent.',
  disabledMsg: 'Le programme de parrainage est actuellement désactivé.',
  yourCode: 'Votre code de parrainage', yourLink: 'Votre lien de parrainage', shareHint: 'Partagez ce lien : vos filleuls le suivent, créent leur compte et vous êtes récompensé.',
  copyLink: 'Copier le lien', copyCode: 'Copier le code', changeCode: 'Personnaliser mon code', newCode: 'Nouveau code', newCodeHint: '4 à 20 caractères : lettres, chiffres, - et _.', codeSaved: 'Code mis à jour',
  how: 'Comment ça marche', how1: 'Partagez votre lien', how2: 'Votre filleul commande', how3: 'Vous recevez votre commission',
  earnPercent: '{p} % de chaque commande', earnFixed: '+ {v} par commande', earnBoth: '{p} % + {v} par commande', onShop: 'de la boutique', onTopup: 'des recharges', onBoth: 'de la boutique et des recharges',
  holdNote: 'Versées sur votre solde {d} jour(s) après la commande (délai de protection contre les annulations).', holdNone: 'Versées sur votre solde dès la commande.',
  refereeBonus: 'Votre filleul reçoit {v} de bonus à sa première commande.', limitOrders: 'Limité aux {n} premières commandes de chaque filleul.', minOrder: 'Commande minimum : {v}.',
  stReferrals: 'Filleuls', stOrders: 'Commandes récompensées', stPending: 'En attente', stPaid: 'Déjà gagné',
  myReferrals: 'Mes filleuls', noReferrals: 'Aucun filleul pour l’instant', noReferralsText: 'Partagez votre lien pour commencer à gagner.',
  colReferee: 'Filleul', colSince: 'Depuis', colOrders: 'Commandes', colEarned: 'Gagné',
  history: 'Historique des gains', noHistory: 'Aucun gain', noHistoryText: 'Vos commissions apparaîtront ici dès qu’un filleul commande.',
  colDate: 'Date', colType: 'Type', colAmount: 'Montant', colStatus: 'Statut', colPayDate: 'Versement',
  'type.commission': 'Commission', 'type.bonus': 'Bonus de bienvenue',
  'st.pending': 'En attente', 'st.paying': 'Versement…', 'st.paid': 'Versé', 'st.void': 'Annulé', 'st.review': 'À vérifier',
  hadCode: 'J’ai un code de parrainage', hadCodeHint: 'Saisissez le code de la personne qui vous a invité.', apply: 'Valider', claimed: 'Parrain enregistré, merci !',
  referredBy: 'Vous avez été parrainé par {who} (code {code}).', autoClaim: 'Code de parrainage {code} appliqué automatiquement.',
  walletDown: 'Le Wallet est indisponible : les gains seront versés dès son retour.',
  'err.DISABLED': 'Le parrainage est désactivé.', 'err.UNKNOWN_CODE': 'Code de parrainage inconnu.', 'err.SELF': 'Vous ne pouvez pas utiliser votre propre code.',
  'err.ALREADY_REFERRED': 'Vous avez déjà un parrain.', 'err.LOOP': 'Ce parrainage est impossible (parrainage réciproque).', 'err.NOT_NEW_CUSTOMER': 'Le parrainage est réservé aux nouveaux clients (aucune commande payée).',
  'err.CODE_FORMAT': 'Code invalide : 4 à 20 caractères (lettres, chiffres, - et _).', 'err.CODE_TAKEN': 'Ce code est déjà utilisé.', 'err.CUSTOM_CODE_DISABLED': 'La personnalisation du code est désactivée.',
  'err.USER_NOT_FOUND': 'Aucun compte avec cet e-mail.', 'err.ALREADY_PAID': 'Déjà versé : impossible à annuler.', 'err.NOT_PENDING': 'Seule une entrée en attente peut être versée maintenant.',
  'err.WALLET_DOWN': 'Wallet injoignable.', 'err.NOT_REVIEW': 'Cette entrée n’est pas à vérifier.', 'err.ENTRY_NOT_FOUND': 'Entrée introuvable.',

  // Landing
  landTitle: 'Invitation de parrainage', landText: 'Vous avez été invité(e) ! Votre code est enregistré, créez votre compte pour en profiter.', landGo: 'Continuer', landDisabled: 'Le parrainage est actuellement désactivé.',

  // Admin
  adminTitle: 'Parrainage — administration', adminSub: 'Suivez les parrains, validez les gains et réglez le programme.',
  tabOverview: 'Aperçu', tabReferrals: 'Parrainages', tabEntries: 'Gains', tabSettings: 'Réglages',
  aReferrers: 'Parrains actifs', aReferrals: 'Filleuls', aPending: 'En attente de versement', aPaid: 'Total versé', aAttention: 'À examiner', aCodes: 'Codes créés',
  syncNow: 'Synchroniser', synced: 'Synchronisation terminée', lastSync: 'Dernière synchronisation', ordersSeen: '{n} commande(s) suivie(s)', topTitle: 'Meilleurs parrains',
  syncErrOrders: 'Orders n’est pas joignable : les commandes ne sont pas suivies (addon Orders requis).', syncErrNone: 'ORDERS_URL non configuré : activez l’addon Orders.',
  searchRef: 'Rechercher (parrain, filleul, code)…', colReferrer: 'Parrain', colCode: 'Code', colManual: 'Manuel', attach: 'Rattacher un filleul', attachEmail: 'E-mail du filleul', attachCode: 'Code du parrain', attached: 'Filleul rattaché',
  remove: 'Retirer', removeConfirmT: 'Retirer ce parrainage ?', removeConfirmB: 'Les gains en attente seront annulés ; les gains déjà versés restent acquis.', removed: 'Parrainage retiré',
  fAttention: 'À examiner', fPending: 'En attente', fPaid: 'Versés', fVoid: 'Annulés', searchEntry: 'Rechercher (e-mail, commande)…',
  colBeneficiary: 'Bénéficiaire', colOrderTotal: 'Commande', colFlag: 'Alerte',
  'act.approve': 'Verser maintenant', 'act.void': 'Annuler', 'act.retry': 'Réessayer', 'act.mark-paid': 'Déjà versé',
  'flag.ORDER_CANCELLED': 'Commande annulée après versement : à examiner', 'note.ORDER_CANCELLED': 'Commande annulée', 'note.ADMIN_VOID': 'Annulé par un administrateur', 'note.REFERRAL_REMOVED': 'Parrainage retiré', 'note.MARKED_PAID': 'Marqué comme versé',
  actDone: 'Action effectuée', voidConfirmT: 'Annuler ce gain ?', voidConfirmB: 'Le bénéficiaire ne le recevra pas.',
  sEnabled: 'Programme activé', sPercent: 'Commission (% de la commande)', sFixed: 'Commission fixe par commande', sAppliesTo: 'Commandes concernées', 'applies.shop': 'Boutique', 'applies.topup': 'Recharges du solde', 'applies.both': 'Boutique et recharges',
  sMin: 'Commande minimum', sMaxOrders: 'Commissions max par filleul', sMaxOrdersHint: '0 = illimité.', sMaxTotal: 'Gains max par parrain', sMaxTotalHint: '0 = illimité.', sHold: 'Délai avant versement (jours)', sHoldHint: 'Protège des annulations et remboursements. 0 = immédiat.',
  sBonus: 'Bonus de bienvenue du filleul', sBonusHint: 'Versé à sa première commande éligible (0 = aucun).', sCustom: 'Les parrains peuvent choisir leur code', sExisting: 'Autoriser les clients ayant déjà commandé', sPanelUrl: 'URL publique du panel', sPanelUrlHint: 'Utilisée pour le lien de parrainage hors mode embarqué (ex. https://panel.exemple.fr).',
};

const en: Dict = {
  'ui.retry': 'Retry', 'ui.cancel': 'Cancel', 'ui.confirm': 'Confirm', 'ui.close': 'Close', 'ui.prev': 'Previous', 'ui.next': 'Next',
  'ui.pageOf': 'Page {page} / {pages} — {total} results', 'ui.copy': 'Copy', 'ui.copied': 'Copied', 'ui.refresh': 'Refresh', 'ui.loading': 'Loading…',
  noToken: 'Sign-in required', noTokenText: 'Open this page from the panel to access referrals.', noAdmin: 'Administrators only', noAdminText: 'Referral management is reserved for administrators.',
  save: 'Save', saved: 'Saved', delete: 'Delete', edit: 'Edit', all: 'All', add: 'Add', none: 'None',

  title: 'Referral', sub: 'Invite your friends and earn balance on every order they place.',
  disabledMsg: 'The referral programme is currently disabled.',
  yourCode: 'Your referral code', yourLink: 'Your referral link', shareHint: 'Share this link: your referrals follow it, create their account and you get rewarded.',
  copyLink: 'Copy link', copyCode: 'Copy code', changeCode: 'Customise my code', newCode: 'New code', newCodeHint: '4 to 20 characters: letters, digits, - and _.', codeSaved: 'Code updated',
  how: 'How it works', how1: 'Share your link', how2: 'Your referral orders', how3: 'You get your commission',
  earnPercent: '{p}% of each order', earnFixed: '+ {v} per order', earnBoth: '{p}% + {v} per order', onShop: 'in the shop', onTopup: 'on balance top-ups', onBoth: 'in the shop and on top-ups',
  holdNote: 'Paid to your balance {d} day(s) after the order (protection against cancellations).', holdNone: 'Paid to your balance as soon as the order is placed.',
  refereeBonus: 'Your referral gets {v} as a bonus on their first order.', limitOrders: 'Limited to each referral’s first {n} orders.', minOrder: 'Minimum order: {v}.',
  stReferrals: 'Referrals', stOrders: 'Rewarded orders', stPending: 'Pending', stPaid: 'Earned so far',
  myReferrals: 'My referrals', noReferrals: 'No referrals yet', noReferralsText: 'Share your link to start earning.',
  colReferee: 'Referral', colSince: 'Since', colOrders: 'Orders', colEarned: 'Earned',
  history: 'Earnings history', noHistory: 'No earnings', noHistoryText: 'Your commissions will show up here as soon as a referral orders.',
  colDate: 'Date', colType: 'Type', colAmount: 'Amount', colStatus: 'Status', colPayDate: 'Payout',
  'type.commission': 'Commission', 'type.bonus': 'Welcome bonus',
  'st.pending': 'Pending', 'st.paying': 'Paying…', 'st.paid': 'Paid', 'st.void': 'Cancelled', 'st.review': 'To check',
  hadCode: 'I have a referral code', hadCodeHint: 'Enter the code of the person who invited you.', apply: 'Apply', claimed: 'Referrer saved, thank you!',
  referredBy: 'You were referred by {who} (code {code}).', autoClaim: 'Referral code {code} applied automatically.',
  walletDown: 'The Wallet is unavailable: earnings will be paid as soon as it is back.',
  'err.DISABLED': 'Referral is disabled.', 'err.UNKNOWN_CODE': 'Unknown referral code.', 'err.SELF': 'You cannot use your own code.',
  'err.ALREADY_REFERRED': 'You already have a referrer.', 'err.LOOP': 'This referral is not possible (mutual referral).', 'err.NOT_NEW_CUSTOMER': 'Referral is for new customers only (no paid order yet).',
  'err.CODE_FORMAT': 'Invalid code: 4 to 20 characters (letters, digits, - and _).', 'err.CODE_TAKEN': 'This code is already taken.', 'err.CUSTOM_CODE_DISABLED': 'Custom codes are disabled.',
  'err.USER_NOT_FOUND': 'No account with this e-mail.', 'err.ALREADY_PAID': 'Already paid: cannot be cancelled.', 'err.NOT_PENDING': 'Only a pending entry can be paid now.',
  'err.WALLET_DOWN': 'Wallet unreachable.', 'err.NOT_REVIEW': 'This entry does not need review.', 'err.ENTRY_NOT_FOUND': 'Entry not found.',

  landTitle: 'Referral invitation', landText: 'You have been invited! Your code is saved, create your account to enjoy it.', landGo: 'Continue', landDisabled: 'Referral is currently disabled.',

  adminTitle: 'Referral — administration', adminSub: 'Track referrers, validate earnings and tune the programme.',
  tabOverview: 'Overview', tabReferrals: 'Referrals', tabEntries: 'Earnings', tabSettings: 'Settings',
  aReferrers: 'Active referrers', aReferrals: 'Referrals', aPending: 'Awaiting payout', aPaid: 'Total paid', aAttention: 'To review', aCodes: 'Codes created',
  syncNow: 'Sync', synced: 'Sync complete', lastSync: 'Last sync', ordersSeen: '{n} order(s) tracked', topTitle: 'Top referrers',
  syncErrOrders: 'Orders is unreachable: orders are not tracked (Orders addon required).', syncErrNone: 'ORDERS_URL is not set: enable the Orders addon.',
  searchRef: 'Search (referrer, referral, code)…', colReferrer: 'Referrer', colCode: 'Code', colManual: 'Manual', attach: 'Attach a referral', attachEmail: 'Referral e-mail', attachCode: 'Referrer code', attached: 'Referral attached',
  remove: 'Remove', removeConfirmT: 'Remove this referral?', removeConfirmB: 'Pending earnings are cancelled; paid earnings stay.', removed: 'Referral removed',
  fAttention: 'To review', fPending: 'Pending', fPaid: 'Paid', fVoid: 'Cancelled', searchEntry: 'Search (e-mail, order)…',
  colBeneficiary: 'Beneficiary', colOrderTotal: 'Order', colFlag: 'Alert',
  'act.approve': 'Pay now', 'act.void': 'Cancel', 'act.retry': 'Retry', 'act.mark-paid': 'Already paid',
  'flag.ORDER_CANCELLED': 'Order cancelled after payout: review needed', 'note.ORDER_CANCELLED': 'Order cancelled', 'note.ADMIN_VOID': 'Cancelled by an administrator', 'note.REFERRAL_REMOVED': 'Referral removed', 'note.MARKED_PAID': 'Marked as paid',
  actDone: 'Done', voidConfirmT: 'Cancel this earning?', voidConfirmB: 'The beneficiary will not receive it.',
  sEnabled: 'Programme enabled', sPercent: 'Commission (% of the order)', sFixed: 'Fixed commission per order', sAppliesTo: 'Eligible orders', 'applies.shop': 'Shop', 'applies.topup': 'Balance top-ups', 'applies.both': 'Shop and top-ups',
  sMin: 'Minimum order', sMaxOrders: 'Max commissions per referral', sMaxOrdersHint: '0 = unlimited.', sMaxTotal: 'Max earnings per referrer', sMaxTotalHint: '0 = unlimited.', sHold: 'Delay before payout (days)', sHoldHint: 'Protects against cancellations and refunds. 0 = immediate.',
  sBonus: 'Referral welcome bonus', sBonusHint: 'Paid on their first eligible order (0 = none).', sCustom: 'Referrers can choose their code', sExisting: 'Allow customers who already ordered', sPanelUrl: 'Panel public URL', sPanelUrlHint: 'Used for the referral link outside embedded mode (e.g. https://panel.example.com).',
};

const DICT: Record<'fr' | 'en', Dict> = { fr, en };
export type Params = Record<string, string | number | null | undefined>;

export function translate(lang: 'fr' | 'en', key: string, params: Params = {}): string {
  const tpl = DICT[lang][key] ?? DICT.fr[key] ?? key;
  return tpl.replace(/\{(\w+)\}/g, (_m, name: string) => (params[name] === undefined || params[name] === null ? '' : String(params[name])));
}

export function useT() {
  const { lang } = useAddon();
  return useCallback((key: string, params?: Params) => translate(lang, key, params), [lang]);
}

export function errText(t: (k: string) => string, e: any): string {
  const m = String(e?.message ?? e);
  const k = `err.${m}`;
  return t(k) !== k ? t(k) : m.startsWith('WALLET:') ? m.slice(7) : m;
}
