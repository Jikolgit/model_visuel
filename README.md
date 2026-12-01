# Model Visuel

Visualiseur 3D interactif : les clients explorent un modèle sous tous les angles
avant de l'acheter.

## Stack

- **Vite** — serveur de dev et build
- **React + TypeScript**
- **Three.js** via **React Three Fiber** (`@react-three/fiber`)
- **drei** — contrôles orbitaux, ombres de contact, helpers (`@react-three/drei`)
- **Leva** — panneau de réglages en direct (`leva`)

## Démarrer

```bash
npm install
npm run dev
```

Le site est servi sur http://localhost:5173.

## Scripts

| Commande          | Rôle                                  |
| ----------------- | ------------------------------------- |
| `npm run dev`     | Serveur de développement (HMR)        |
| `npm run build`   | Vérification TypeScript + build `dist` |
| `npm run preview` | Prévisualisation du build             |

## Structure

```
index.html
public/
  models/
    moto_3/moto_3.glb       modèle autonome (texture embarquée)
scripts/
  pack_texture.py           injecte une texture palette dans un GLB (Blender headless)
src/
  main.tsx                  point d'entrée React
  App.tsx                   mise en page (Canvas + HUD + chargement)
  index.css                 styles globaux
  components/
    Scene.tsx               scène 3D : lumières, ombre, caméra orbitale
    Model.tsx               chargement + normalisation du GLB + réglages chrome
    StudioEnvironment.tsx   studio virtuel (Lightformer) pour les reflets
```

## Réglages (GUI)

Un panneau **Leva** (en bas à droite) permet d'ajuster la finition chrome en direct :

| Réglage | Effet |
|---|---|
| **Lumière → Intensité** | 0 = lumières directes éteintes (les reflets restent), 1 = réglage d'origine, 2 = lumière doublée |
| **Chrome → Activer le chrome** | désactive l'effet : le mesh chromé repasse en peinture satinée (les autres curseurs sont masqués) |
| Chrome → Intensité | 0 = peinture satinée, 1 = chrome complet |
| Chrome → Rugosité | netteté des reflets (plus bas = miroir) |
| Chrome → Reflets | intensité de la carte d'environnement |

## Scène actuelle

Le modèle `moto_3` (7 887 triangles) est chargé depuis
`public/models/moto_3/moto_3.glb`, recentré et posé sur le sol, avec ombre
douce et caméra orbitale (glisser pour tourner, molette pour zoomer).
Le fond est un gris studio (`#7a7f85`), identique à la couleur du brouillard.

La texture d'origine était une palette 99×99 ; elle est embarquée dans le GLB
avec un filtrage `NEAREST` pour éviter le mélange entre les cases de couleur.

La finition est appliquée **par mesh** :
- `moto_3_body_chrom` → **chrome verni** (`MeshPhysicalMaterial` : `metalness 0.95`,
  `roughness 0.1`, `clearcoat 1`, `clearcoatRoughness 0.03`)
- les autres meshes (corps, roues) → peinture satinée (`metalness 0.05`,
  `roughness 0.5`, vernis léger)

Les reflets viennent d'un studio virtuel fait de bandes lumineuses
(`Lightformer`), sans HDR à télécharger.

## Prochaines étapes

- Catalogue de modèles (manifeste `catalog.json` + grille)
- Fiche produit / prix reliés aux données du modèle
- Paiement et livraison des fichiers après achat
- Optimisation des assets (compression Draco / KTX2)
