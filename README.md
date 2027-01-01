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
    moto_2/moto_2.glb                 modèle autonome (texture embarquée)
    trone_behanzin/trone_behanzin.glb  idem
    tricycle/tricycle.glb              idem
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

Un panneau **Leva** (en bas à droite) permet de choisir le modèle, régler la finition
et exporter des captures. **Tous les onglets sont fermés au départ** ; cliquez sur un
titre pour l'ouvrir. Les valeurs sont mémorisées dans `localStorage` (le chrome est
désactivé par défaut).

| Réglage | Effet |
|---|---|
| **Modèle → Choisir** | bascule entre `Moto 1`, `Moto 2`, `Trône Béhanzin`, `Tricycle`, `Tricycle VTC`, `Cabine MoMo` et `Parassol` (recadrage automatique de la caméra) |
| **Matériau → Type** | `MeshBasicMaterial`, `MeshStandardMaterial`, `MeshPhysicalMaterial` (défaut), `MeshToonMaterial`, `MeshPhongMaterial` — reconstruit les matériaux à la volée en conservant la texture |
| **Matériau → Wireframe** | affiche les arêtes du maillage au lieu des surfaces (fonctionne avec tous les types) |
| **Lumière → Intensité** | multiplie la lumière directionnelle (0 = éteinte, 1 = réglage d'origine, 2 = doublée) |
| **Lumière → Intensité ambiante** | lumière ambiante uniforme (hémisphère, défaut 1,2 ; 0 = aucune ambiance) qui éclaire les zones à l'ombre |
| **Lumière** | une seule lumière directionnelle est utilisée ; elle est contrôlable avec le gizmo et projette les ombres |
| **Lumière → Position X/Y/Z** | position de la source lumineuse principale |
| **Lumière → Rotation X/Y/Z** | orientation de la lumière (définit la direction de l'ombre) |
| **Lumière → Ombre portée** | active/désactive l'ombre réelle projetée par la lumière principale |
| **Lumière → Densité ombre** | contrôle l'opacité de l'ombre de contact lorsque le sol réel est désactivé |
| **Lumière → Douceur ombre** | contrôle la diffusion du bord de l'ombre (`0` = nette) |
| **Lumière → Résolution ombre** | augmente la précision de la carte d'ombre au prix de performances supplémentaires |
| **Lumière → Afficher la source** | affiche un cube à la position de la lumière et une ligne de direction |
| **Lumière → Gizmo** | `Position` (flèches pour déplacer la source) ou `Rotation` (anneaux pour orienter la lumière) — les valeurs X/Y/Z correspondantes se mettent à jour automatiquement |
| **Lumière → Cadrer la source** | recentre la caméra sur le cube lumineux pour attraper facilement le gizmo |
| **Studio → Sol / Mur fond / Mur gauche / Mur droit** | affiche un sol et des murs de studio (les murs sont placés aux extrémités du sol) |
| **Studio → Taille sol** | taille du sol (défaut 60) et donc l'écartement des murs (`± taille/2`) |
| **Studio → Échelle sol + murs** | facteur global (0,25 → 2) qui réduit/agrandit **le sol et l'écartement des murs ensemble** |
| **Studio → Hauteur murs** | hauteur des murs (indépendante de la taille du sol) |
| **Studio → Couleur sol / murs** | couleur des plans du studio |

Le panneau Leva défile verticalement (`scrollbar`) quand les réglages dépassent
la hauteur de la fenêtre.
| **Chrome → Activer le chrome** | désactive l'effet : le mesh chromé repasse en peinture satinée (panneau masqué pour Basic/Toon/Phong, le chrome n'existe que sur les matériaux PBR) |
| Chrome → Intensité | 0 = peinture satinée, 1 = chrome complet |
| Chrome → Rugosité | netteté des reflets (plus bas = miroir) |
| Chrome → Reflets | intensité de la carte d'environnement |
| **Bouton caméra (coin inférieur gauche)** | télécharge un PNG du rendu courant (`<id_modele>_<horodatage>.png`) |
| **Enregistrement → Fond transparent** | masque le fond gris pendant l'export PNG (idéal CGTrader) |
| **Enregistrement → Enregistrement HD** | vidéo fixe 1280×720 (16/9) ; désactivé = taille de la fenêtre |
| **Bouton vidéo (à côté de la photo)** | `play.png` → démarre + chronomètre en haut, `stop.png` → arrête et télécharge la vidéo (MP4/H.264) |

## Scène actuelle

Plusieurs modèles sont disponibles, chacun dans son propre dossier :

| Modèle | Fichier | Triangles | Texture |
|---|---|---|---|
| Moto 2 | `public/models/moto_2/moto_2.glb` | — | 6 matériaux PBR, texture 512×512 embarquée |
| Trône Béhanzin | `public/models/trone_behanzin/trone_behanzin.glb` | ~31 600 | 1024×1024 |
| Tricycle | `public/models/tricycle/tricycle.glb` | — | 7 matériaux PBR `doubleSided`, texture PNG 360×225 embarquée |
| Cabine MoMo | `public/models/cabine_momo/cabine_momo.glb` | — | 3 matériaux PBR avec textures embarquées |
| Parassol | `public/models/parassol/parassol.glb` | — | 3 matériaux PBR (couleurs unies) |

Pour changer la couleur d'un matériau sans repasser par Blender :
```bash
node scripts/tint_glb_material.js public/models/tricycle/tricycle.glb tricycle_vtc "#60B0E0"
```
(`tricycle_vtc`, la carrosserie du Tricycle, est bleu ciel `#60B0E0` d'après la photo de référence.)

Les modèles sont recentrés sur X/Z, posés sur le sol et recadrés automatiquement
(caméra 3/4, brouillard adapté à leur taille), avec ombre douce et caméra
orbitale (glisser pour tourner, molette pour zoomer).
Le fond est un gris studio (`#7a7f85`), identique à la couleur du brouillard.

La texture est embarquée dans le GLB avec un filtrage `NEAREST` (Blender
`Closest`) pour éviter le mélange entre les cases de couleur. Pour ajouter un
modèle : déposer le `.glb` et sa texture, puis lancer :

```bash
blender --background --factory-startup --python scripts/pack_texture.py -- <source.glb> <texture.jpg> <sortie.glb>
```

La finition est appliquée **par mesh** :
- `*_chrom` (ex. `moto_3_body_chrom`) → **chrome verni** (`MeshPhysicalMaterial` :
  `metalness 0.95`, `roughness 0.1`, `clearcoat 1`, `clearcoatRoughness 0.03`)
- `*_glass` / `vitre` / `window` (ex. `tricycle_glass`) → **verre translucide**
  (`opacity 0.28`, teinte claire, brillant, sans ombre portée opaque, indépendant
  du réglage chrome)
- les autres meshes (corps, roues) → peinture satinée (`metalness 0.05`,
  `roughness 0.5`, vernis léger)

L'éclairage combine une lumière ambiante réglable (`Lumière → Intensité ambiante`)
et l'unique lumière directionnelle pilotée par le gizmo.

## Prochaines étapes

- Presets de capture (1920×1080 / 1200×1200, angles prédéfinis, fond au choix)
- Fiche produit / prix reliés aux données du modèle
- Paiement et livraison des fichiers après achat
- Optimisation des assets (compression Draco / KTX2)
