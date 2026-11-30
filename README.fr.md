[🇬🇧 English](README.md) · 🇫🇷 Français

# UHQ Referral — addon de parrainage pour UHQ Panel OS

Vos clients parrainent leurs amis et gagnent du **solde Wallet** à chaque commande de leurs filleuls.

> **Free Addon by [Bloume SAS](https://bloume.fr)** — licence MIT. Documentation : <https://uhq-panel-os-docs.bloume.fr/addons/official/referral>

**Dépend de** : addons **Wallet** (versement) et **Orders ≥ 1.6** (flux de commandes, `GET /api/internal/orders-feed`).

## Fonctionnement

1. Chaque client a un code et un lien (`…/addon-proxy/referral/r/CODE`).
2. Le lien mémorise le code dans le navigateur ; une fois connecté, la page « Parrainage » l'applique automatiquement (ou saisie manuelle).
3. Toutes les minutes, l'addon lit les commandes modifiées d'Orders (lecture seule), crée les commissions des commandes payées et annule celles des commandes annulées.
4. Après le délai de protection (`hold_days`, 7 par défaut), la commission est versée sur le Wallet du parrain.

## Garde-fous

- Pas d'auto-parrainage ni de boucle (A→B, B→A) ; nouveaux clients seulement (réglable).
- Commissions idempotentes par commande ; plafonds par filleul et par parrain ; commande minimum.
- Versement : l'état `paying` est écrit sur disque **avant** l'appel au Wallet. Résultat incertain → `review` (jamais rejoué automatiquement).
- E-mails des filleuls masqués côté client (`ma***@exemple.fr`).

## Variables d'environnement

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | `3108` | Port d'écoute |
| `PANEL_URL` / `PANEL_API_KEY` | — | Vérification des jetons, e-mails, appels internes |
| `WALLET_URL` | — | Addon Wallet |
| `ORDERS_URL` | — | Addon Orders |
| `DB_PATH` | `./referral-data.json` | Fichier de données |

## Développement

```bash
npm run install:all
cd api && npm run start:dev   # API :3108
cd web && npm run dev         # Vite :5178
npm run build
```

## API interne

`POST /api/internal/claim` (`X-Panel-Key`) — `{ "user_id", "user_email", "code" }` rattache un client à un parrain depuis un autre outil.

## 💛 Sponsors

UHQ Panel OS, ses extensions et BloumeID sont gratuits et open source. Les sponsors financent les serveurs de test, l'hébergement et le temps de développement.

<p align="center">
<a href="https://github.com/sponsors/BloumeSAS"><img src="https://uhq-panel-os-docs.bloume.fr/sponsors.svg" alt="Sponsors" width="800" /></a>
</p>

<p align="center">

[![Sponsor](https://img.shields.io/badge/Sponsor-BloumeSAS-ea4aaa?style=for-the-badge&logo=githubsponsors&logoColor=white)](https://github.com/sponsors/BloumeSAS)

</p>

La liste se met à jour automatiquement depuis [GitHub Sponsors](https://github.com/sponsors/BloumeSAS) — voir [tous les sponsors et paliers](https://uhq-panel-os-docs.bloume.fr/sponsors). Contact : sponsor@bloume.fr

