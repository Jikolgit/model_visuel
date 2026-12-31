import { useEffect, useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useControls } from 'leva'
import {
  AddOperation,
  Box3,
  Color,
  MathUtils,
  MeshBasicMaterial,
  MeshPhongMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  MeshToonMaterial,
  PMREMGenerator,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Material, Mesh, Object3D, PerspectiveCamera, Texture, WebGLRenderer } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import Headlight, { type HeadlightPlacement } from './Headlight'

export type ModelEntry = {
  id: string
  label: string
  url: string
  /** Couleurs unies (nom du matériau → couleur) affichées quand la texture est désactivée. */
  materialColors?: Record<string, string>
  /** Nom du nœud du phare avant, qui peut s'allumer. */
  headlight?: RegExp
}

export const MODELS: ModelEntry[] = [
  {
    id: 'moto_1',
    label: 'Moto 1',
    url: '/models/moto_1/moto_1.glb',
    headlight: /lumi.re_avant/i, // nœud moto_1_lumière_avant
    // moto_1_5 est absent : il garde toujours sa texture.
    materialColors: {
      moto_1_1: '#B33A3D',
      moto_1_2: '#353A3F',
      moto_1_3: '#7A8288',
      moto_1_4: '#CCA43A',
      moto_1_6: '#CFCFCF',
      moto_1_7: '#E7E7E7',
    },
  },
  { id: 'moto_3', label: 'Moto 3', url: '/models/moto_3/moto_3.glb' },
  {
    id: 'trone_behanzin',
    label: 'Trône Béhanzin',
    url: '/models/trone_behanzin/trone_behanzin.glb',
  },
  {
    id: 'tricycle',
    label: 'Tricycle',
    url: '/models/tricycle/tricycle.glb',
  },
  {
    id: 'tricycle_vtc',
    label: 'Tricycle VTC',
    url: '/models/tricycle_vtc/tricycle_vtc.glb',
  },
]

export const DEFAULT_MODEL = MODELS.find((m) => m.id === 'moto_3')!

/** Seul le mesh dont le nœud contient « chrom » reçoit la finition chromée. */
const CHROME_PATTERN = /chrom/i

/** Les vitres (ex. tricycle_glass) sont identifiées par le nom de leur nœud. */
const GLASS_PATTERN = /glass|vitre|window/i

const MATERIAL_TYPES = [
  'MeshBasicMaterial',
  'MeshStandardMaterial',
  'MeshPhysicalMaterial',
  'MeshToonMaterial',
  'MeshPhongMaterial',
] as const

type MaterialType = (typeof MATERIAL_TYPES)[number]

/** Le réglage chrome n'a d'effet que sur les matériaux PBR. */
const isPbr = (get: (path: string) => any) =>
  get('Matériau.type') === 'MeshPhysicalMaterial' ||
  get('Matériau.type') === 'MeshStandardMaterial'

type Finish = {
  metalness: number
  roughness: number
  clearcoat: number
  clearcoatRoughness: number
  envMapIntensity: number
}

/** Chrome verni : base métallique + couche de vernis qui renvoie des reflets nets. */
const CHROME: Finish = {
  metalness: 0.95,
  roughness: 0.1,
  clearcoat: 1,
  clearcoatRoughness: 0.03,
  envMapIntensity: 2.4,
}

/** Peinture satinée : état du mesh chromé quand l'intensité est à 0. */
const PAINT: Finish = {
  metalness: 0.05,
  roughness: 0.5,
  clearcoat: 0.25,
  clearcoatRoughness: 0.25,
  envMapIntensity: 0.7,
}

/** Verre : brillant, légèrement teinté et coiffé d'un reflet studio discret. */
const GLASS: Finish = {
  metalness: 0,
  roughness: 0.02,
  clearcoat: 1,
  clearcoatRoughness: 0.02,
  // Les reflets sont atténués par l'opacité : on les renforce pour qu'ils restent visibles.
  envMapIntensity: 2,
}
const GLASS_OPACITY = 0.25
const GLASS_TINT = new Color('#dbe9f0')

/** Environnement studio procédural (aucun fichier HDR à télécharger), mise en cache par renderer. */
const STUDIO_ENVS = new WeakMap<WebGLRenderer, Texture>()
function getStudioEnv(gl: WebGLRenderer) {
  let env = STUDIO_ENVS.get(gl)
  if (!env) {
    const pmrem = new PMREMGenerator(gl)
    const room = new RoomEnvironment()
    env = pmrem.fromScene(room, 0.04).texture
    room.dispose()
    pmrem.dispose()
    STUDIO_ENVS.set(gl, env)
  }
  return env
}

function nameChain(object: Object3D) {
  const names: string[] = []
  for (let node: Object3D | null = object; node; node = node.parent) {
    names.push(node.name)
  }
  return names.join(' ')
}

/** Reconstruit un matériau du type demandé en conservant la texture du GLB. */
function buildMaterial(
  source: Material,
  finish: Finish,
  type: MaterialType,
  glass = false,
  envMap?: Texture,
  flatColor?: string,
): Material {
  const base = source as MeshStandardMaterial
  const map = glass || flatColor ? null : (base.map ?? null)
  if (map) map.colorSpace = SRGBColorSpace
  const color = flatColor
    ? new Color(flatColor)
    : base.color
    ? base.color.clone().lerp(GLASS_TINT, glass ? 0.85 : 0)
    : new Color('#ffffff')
  const common = {
    map,
    color,
    side: base.side,
    transparent: glass || base.transparent,
    opacity: glass ? GLASS_OPACITY : base.opacity,
    depthWrite: !glass,
    alphaTest: base.alphaTest,
    vertexColors: base.vertexColors,
  }
  // Seul le verre reçoit ce reflet : les autres matériaux gardent leur rendu d'origine.
  const reflection =
    glass && envMap ? { envMap, envMapIntensity: GLASS.envMapIntensity } : {}

  switch (type) {
    case 'MeshBasicMaterial':
      return new MeshBasicMaterial(common)
    case 'MeshStandardMaterial':
      return new MeshStandardMaterial({
        ...common,
        ...reflection,
        normalMap: base.normalMap ?? null,
        aoMap: base.aoMap ?? null,
        flatShading: base.flatShading,
        metalness: finish.metalness,
        roughness: finish.roughness,
      })
    case 'MeshPhysicalMaterial':
      return new MeshPhysicalMaterial({
        ...common,
        ...reflection,
        normalMap: base.normalMap ?? null,
        aoMap: base.aoMap ?? null,
        flatShading: base.flatShading,
        metalness: finish.metalness,
        roughness: finish.roughness,
        clearcoat: finish.clearcoat,
        clearcoatRoughness: finish.clearcoatRoughness,
        ior: glass ? 1.45 : 1.5,
      })
    case 'MeshToonMaterial':
      return new MeshToonMaterial({
        ...common,
        normalMap: base.normalMap ?? null,
        aoMap: base.aoMap ?? null,
      })
    case 'MeshPhongMaterial':
      return new MeshPhongMaterial({
        ...common,
        ...(glass && envMap
          ? { envMap, reflectivity: 0.35, combine: AddOperation }
          : {}),
        normalMap: base.normalMap ?? null,
        aoMap: base.aoMap ?? null,
        flatShading: base.flatShading,
        specular: '#222222',
        shininess: 45,
      })
  }
}

/**
 * Charge le modèle et le normalise :
 * - centré sur X/Z, posé sur le sol
 * - type de matériau choisi dans le panneau « Matériau »
 * - chrome sur les meshes dont le nom contient « chrom » (sinon peinture)
 * - vitres translucides sur les meshes dont le nom contient « glass »
 * - l'intensité du chrome est réglable dans le panneau « Chrome »
 */
export default function Model({ url }: { url: string }) {
  const entry = MODELS.find((m) => m.url === url)
  const materialColors = entry?.materialColors
  const headlight = entry?.headlight

  const { lit } = useControls('Affichage', {
    lit: {
      value: true,
      label: 'Phare allumé',
      render: (get) =>
        MODELS.find((m) => m.label === get('Modèle.modelId'))?.headlight !== undefined,
    },
  }, { collapsed: true })
  const { scene } = useGLTF(url)
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera as PerspectiveCamera)
  const controls = useThree((s) => s.controls as OrbitControlsImpl | undefined)
  const rootScene = useThree((s) => s.scene)
  const invalidate = useThree((s) => s.invalidate)
  const glassEnv = useMemo(() => getStudioEnv(gl), [gl])

  const { type: materialType, textured, wireframe } = useControls('Matériau', {
    type: {
      value: 'MeshPhysicalMaterial' as MaterialType,
      options: [...MATERIAL_TYPES],
      label: 'Type',
      hint: 'Basic = sans lumière · Toon = aplati · Phong = brillance classique · Standard/Physical = PBR (chrome possible)',
    },
    textured: {
      value: true,
      label: 'Texture',
      hint: 'Désactivée : affiche les couleurs unies des matériaux',
      render: (get) =>
        MODELS.find((m) => m.label === get('Modèle.modelId'))?.materialColors !== undefined,
    },
    wireframe: {
      value: false,
      label: 'Wireframe',
      hint: 'Affiche les arêtes du maillage au lieu des surfaces',
    },
  }, { collapsed: true })

  const { enabled, intensity, roughness, envMapIntensity } = useControls('Chrome', {
    enabled: {
      value: false,
      label: 'Activer le chrome',
      render: isPbr,
    },
    intensity: {
      value: 1,
      min: 0,
      max: 1,
      step: 0.01,
      label: 'Intensité',
      hint: '0 = peinture satinée, 1 = chrome complet',
      render: (get) => get('Chrome.enabled') && isPbr(get),
    },
    roughness: {
      value: CHROME.roughness,
      min: 0.02,
      max: 0.6,
      step: 0.01,
      label: 'Rugosité',
      render: (get) => get('Chrome.enabled') && isPbr(get),
    },
    envMapIntensity: {
      value: CHROME.envMapIntensity,
      min: 0.2,
      max: 4,
      step: 0.05,
      label: 'Reflets',
      render: (get) => get('Chrome.enabled') && isPbr(get),
    },
  }, { collapsed: true })

  // Les matériaux d'origine sont gardés pour pouvoir reconstruire le modèle
  // à chaque changement de type sans perdre la texture embarquée.
  const originals = useRef(new Map<Mesh, Material | Material[]>())
  const captured = useRef(false)
  const builtMaterials = useRef<Material[]>([])
  const pbrMaterials = useRef<(MeshStandardMaterial | MeshPhysicalMaterial)[]>([])
  const initialBounds = useRef<{ center: Vector3; minY: number } | null>(null)

  useMemo(() => {
    if (!captured.current) {
      captured.current = true
      scene.traverse((object) => {
        const mesh = object as Mesh
        if (mesh.isMesh) originals.current.set(mesh, mesh.material)
      })
    }

    const box = new Box3().setFromObject(scene)
    const center = box.getCenter(new Vector3())
    const size = box.getSize(new Vector3())
    if (!initialBounds.current) {
      initialBounds.current = { center: center.clone(), minY: box.min.y }
    }
    const source = initialBounds.current
    scene.position.set(-source.center.x, -source.minY, -source.center.z)

    // Recadrage automatique : on ajuste la caméra/les contrôles à la taille du modèle
    const maxDim = Math.max(size.x, size.y, size.z)
    const fov = (camera.fov * Math.PI) / 180
    const dist = (maxDim / 2) / Math.tan(fov / 2) * 1.6
    camera.position.set(dist * 0.6, size.y * 0.5, dist * 0.75)
    camera.near = Math.max(dist / 100, 0.01)
    camera.far = dist * 100
    camera.updateProjectionMatrix()

    if (controls) {
      controls.target.set(0, size.y * 0.45, 0)
      controls.minDistance = dist * 0.4
      controls.maxDistance = dist * 2.2
      controls.update()
    }

    // Adapte le brouillard à la taille du modèle
    const fog = rootScene.fog as unknown as { near: number; far: number } | null
    if (fog && 'near' in fog) {
      fog.near = dist * 2
      fog.far = dist * 4
    }
    invalidate()
  }, [scene, camera, controls, rootScene, invalidate])

  // Position du faisceau, calculée une fois le modèle placé au sol.
  const placement = useMemo<HeadlightPlacement | null>(() => {
    if (!headlight) return null
    scene.updateMatrixWorld(true)
    let lamp: Object3D | undefined
    scene.traverse((object) => {
      if (!lamp && headlight.test(object.name)) lamp = object
    })
    if (!lamp) return null

    const box = new Box3().setFromObject(lamp)
    const center = box.getCenter(new Vector3())
    const size = box.getSize(new Vector3())
    // Le phare pointe du centre du véhicule vers lui, à l'horizontale.
    const direction = center
      .clone()
      .sub(new Box3().setFromObject(scene).getCenter(new Vector3()))
    direction.x = 0
    direction.y = 0
    direction.normalize()
    const position = center.clone().addScaledVector(direction, size.z / 2)
    return { position, direction, radius: size.x / 2 }
  }, [scene, headlight])

  // Reconstruit les matériaux quand le type change.
  useEffect(() => {
    for (const material of builtMaterials.current) material.dispose()
    builtMaterials.current = []
    pbrMaterials.current = []

    scene.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return

      const chain = nameChain(mesh)
      const isGlass = GLASS_PATTERN.test(chain)
      const isChrome = !isGlass && CHROME_PATTERN.test(chain)
      const finish = isGlass ? GLASS : isChrome ? CHROME : PAINT

      // Une vitre transparente ne doit pas projeter d'ombre opaque.
      mesh.castShadow = !isGlass
      mesh.receiveShadow = !isGlass

      const source = originals.current.get(mesh)
      if (!source) return

      const convert = (material: Material) => {
        // Phare allumé : blanc pur, insensible à l'éclairage de la scène.
        if (lit && headlight?.test(chain)) {
          const glow = new MeshBasicMaterial({ color: '#ffffff', toneMapped: false })
          builtMaterials.current.push(glow)
          return glow
        }
        const flatColor = textured ? undefined : materialColors?.[material.name]
        const built = buildMaterial(material, finish, materialType, isGlass, glassEnv, flatColor)
        builtMaterials.current.push(built)
        if (!isGlass && built instanceof MeshStandardMaterial) {
          pbrMaterials.current.push(built)
        }
        return built
      }

      mesh.material = Array.isArray(source) ? source.map(convert) : convert(source)
    })
    invalidate()
  }, [scene, materialType, textured, materialColors, lit, headlight, glassEnv, invalidate])

  // Affichage fil de fer, appliqué à tous les types de matériaux.
  useEffect(() => {
    for (const material of builtMaterials.current) {
      ;(material as Material & { wireframe?: boolean }).wireframe = wireframe
    }
    invalidate()
  }, [wireframe, materialType, textured, lit, invalidate])

  // Mise à jour en direct des matériaux PBR quand on bouge les curseurs.
  // Chrome désactivé = on retombe sur la peinture satinée (t = 0).
  useEffect(() => {
    const t = enabled ? intensity : 0
    for (const material of pbrMaterials.current) {
      material.metalness = MathUtils.lerp(PAINT.metalness, CHROME.metalness, t)
      material.roughness = MathUtils.lerp(PAINT.roughness, roughness, t)
      material.envMapIntensity = MathUtils.lerp(PAINT.envMapIntensity, envMapIntensity, t)
      if (material instanceof MeshPhysicalMaterial) {
        material.clearcoat = MathUtils.lerp(PAINT.clearcoat, CHROME.clearcoat, t)
        material.clearcoatRoughness = MathUtils.lerp(
          PAINT.clearcoatRoughness,
          CHROME.clearcoatRoughness,
          t,
        )
      }
    }
    invalidate()
  }, [enabled, intensity, roughness, envMapIntensity, materialType, textured, lit, invalidate])

  return (
    <>
      <primitive object={scene} />
      {lit && placement && <Headlight {...placement} />}
    </>
  )
}

MODELS.forEach((m) => useGLTF.preload(m.url))
