# Model Visuel

Visualiseur 3D interactif : les clients explorent un modèle sous tous les angles
avant de l'acheter.

## Stack

- **Vite** — serveur de dev et build
- **React + TypeScript**
- **Three.js** via **React Three Fiber** (`@react-three/fiber`)
- **drei** — contrôles orbitaux, ombres de contact, helpers (`@react-three/drei`)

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
src/
  main.tsx                  point d'entrée React
  App.tsx                   mise en page (Canvas + HUD)
  index.css                 styles globaux
  components/
    Scene.tsx               scène 3D : lumières, cube, caméra orbitale
    ProductPanel.tsx        fiche produit provisoire (prix, achat)
```

## Scène actuelle

Un cube centré, éclairé en studio, avec ombre douce et caméra orbitale
(glisser pour tourner, molette pour zoomer).

## Prochaines étapes

- Remplacer le cube par le chargement de modèles `.glb` (`useGLTF`)
- Sélecteur de modèles / catalogue
- Fiche produit reliée aux données réelles du modèle
- Paiement et livraison des fichiers après achat
- Optimisation des assets (compression Draco / KTX2)
