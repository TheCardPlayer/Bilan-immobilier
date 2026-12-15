# Bilan de promotion immobilière

Application web interactive pour établir le **bilan prévisionnel d'une opération de promotion immobilière** : hypothèses de foncier, travaux, ventes et financement, avec calculs automatiques (marge promoteur, TRI, frais financiers simulés), graphiques et analyse de sensibilité.

## Fonctionnalités

- **Saisie interactive** de toutes les hypothèses : foncier et droits de mutation, travaux (aléas, honoraires techniques), taxe d'aménagement, frais commerciaux et généraux, programme de ventes par lots (au m² ou au forfait), apport, emprunt et taux.
- **Calculs automatiques** : chiffre d'affaires, coûts détaillés, marge promoteur (en € et en % du CA), rentabilité des capitaux investis, TRI annualisé sur les flux de capitaux propres.
- **Simulation de financement** trimestre par trimestre : tirage d'emprunt sur les besoins non couverts par l'apport, remboursement par les recettes des ventes, frais financiers sur le solde, appels de capitaux complémentaires si l'emprunt maximum est dépassé.
- **Graphiques** : structure des coûts (camembert), échéancier trimestriel des recettes et des coûts.
- **Sensibilité** : matrice de la marge (en % du CA) selon la variation du prix de vente et du coût de construction.
- **Sauvegarde locale** automatique (localStorage du navigateur) et **export/import JSON** pour archiver ou partager une opération.
- **Impression** du bilan (Ctrl/Cmd + P), version allégée pour le papier.

## Lancer l'application sur MacBook Air

Prérequis : [Node.js](https://nodejs.org/) (version 18 ou plus).

```bash
npm install
npm run dev
```

Puis ouvrir http://localhost:5173 dans le navigateur. Toutes les données restent dans le navigateur : aucun serveur, aucune donnée envoyée en ligne.

## Build de production

```bash
npm run build      # vérifie les types puis génère le dossier dist/
npm run preview    # sert le build en local sur http://localhost:4173
```

## Mettre en ligne

Le build est un site statique, déployable gratuitement en quelques minutes :

- **Vercel** : importer le dépôt GitHub sur [vercel.com](https://vercel.com) — le framework Vite est détecté automatiquement.
- **Netlify** : importer le dépôt sur [netlify.com](https://netlify.com) — commande de build `npm run build`, dossier publié `dist`.

L'application est alors accessible depuis n'importe quel appareil, avec les données de chaque navigateur stockées localement.

## Limites du modèle

- Montants en euros **hors taxes** ; échéanciers (travaux, ventes, frais) répartis linéairement sur leur période.
- Les intérêts sont calculés sur le solde d'emprunt en début de trimestre.
- Le TRI est calculé par trimestrialisation des appels de fonds et de la valeur finale nette de dette, puis annualisé.
- Outil d'aide à la décision simplifié : il ne remplace pas un montage financier détaillé ni un avis professionnel.
