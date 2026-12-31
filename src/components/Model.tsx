import { useEffect, useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useControls } from 'leva'
import {
  AddOperation,
  AdditiveBlending,
  Box3,
  BufferGeometry,
  Color,
  MathUtils,
  Mesh,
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
import type { Material, Object3D, PerspectiveCamera, Texture, WebGLRenderer } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { Beam, Halo } from './Headlight'

export type ModelEntry = {
  id: string
  label: string
  url: string
  /** Couleurs unies (nom du matériau → couleur) affichées quand la texture est désactivée. */
  materialColors?: Record<string, string>
  /** Nom du nœud du phare avant, qui peut s'allumer. */
  headlight?: RegExp
  /** Nœud du feu arrière (rouge). */
  taillight?: RegExp
  /** Nœud des clignotants arrière (orange, clignotants). */
  signals?: RegExp
}

export const MODELS: ModelEntry[] = [
  {
    id: 'moto_1',
    label: 'Moto 1',
    url: '/models/moto_1/moto_1.glb',
    headlight: /lumi.re_avant/i, // nœud moto_1_lumière_avant
    taillight: /lumi.re_arri.re/i, // nœud moto_1_lumière_arrière
    signals: /clignon?tant/i, // nœud moto_1_clignontant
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

const TAIL_COLOR = '#ff1f1f'
const SIGNAL_COLOR = '#ffa31a'

/** Cycle des clignotants (en secondes) : montée douce, plateau allumé, extinction douce, pause. */
const BLINK_RISE = 0.18
const BLINK_ON = 0.42
const BLINK_FALL = 0.28
const BLINK_OFF = 0.42
const BLINK_PERIOD = BLINK_RISE + BLINK_ON + BLINK_FALL + BLINK_OFF

const smoothstep = (t: number) => t * t * (3 - 2 * t)

/** Intensité continue des clignotants entre 0 (éteint) et 1 (allumé). */
function blinkLevel(elapsed: number) {
  const t = elapsed % BLINK_PERIOD
  if (t < BLINK_RISE) return smoothstep(t / BLINK_RISE)
  if (t < BLINK_RISE + BLINK_ON) return 1
  if (t < BLINK_RISE + BLINK_ON + BLINK_FALL) {
    return 1 - smoothstep((t - BLINK_RISE - BLINK_ON) / BLINK_FALL)
  }
  return 0
}

/** Entrée du modèle choisi dans le panneau « Modèles » (pour les conditions Leva). */
const selectedEntry = (get: (path: string) => unknown) =>
  MODELS.find((m) => m.label === get('Modèle.modelId'))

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

  const taillight = entry?.taillight
  const signals = entry?.signals

  const { lit, beamLength, beamStrength, haloSize, tailOn, signalsOn } = useControls(
    'Options',
    {
      lit: {
        value: true,
        label: 'Phare avant',
        render: (get) => selectedEntry(get)?.headlight !== undefined,
      },
      beamLength: {
        value: 1,
        min: 0.5,
        max: 4,
        step: 0.1,
        label: 'Longueur du faisceau',
        render: (get) => selectedEntry(get)?.headlight !== undefined && get('Options.lit'),
      },
      beamStrength: {
        value: 0.55,
        min: 0,
        max: 1,
        step: 0.05,
        label: 'Intensité du faisceau',
        render: (get) => selectedEntry(get)?.headlight !== undefined && get('Options.lit'),
      },
      haloSize: {
        value: 0.6,
        min: 0,
        max: 2,
        step: 0.05,
        label: 'Taille du halo',
        render: (get) => selectedEntry(get)?.headlight !== undefined && get('Options.lit'),
      },
      tailOn: {
        value: true,
        label: 'Feu arrière',
        render: (get) => selectedEntry(get)?.taillight !== undefined,
      },
      signalsOn: {
        value: true,
        label: 'Clignotants',
        render: (get) => selectedEntry(get)?.signals !== undefined,
      },
    },
    { collapsed: true },
  )

  // Intensité continue des clignotants, animée à chaque image (0 → 1 → 0).
  const signalLevel = useRef(0)
  const blinkStart = useRef<number | null>(null)
  const signalGlows = useRef<MeshBasicMaterial[]>([])
  const signalOverlays = useRef<Mesh[]>([])
  useEffect(() => {
    signalLevel.current = 0
    blinkStart.current = null
  }, [signals, signalsOn])

  useFrame((state) => {
    const now = state.clock.elapsedTime
    if (signalsOn && signals) {
      if (blinkStart.current === null) blinkStart.current = now
      signalLevel.current = blinkLevel(now - blinkStart.current)
    } else {
      signalLevel.current = 0
    }
    for (const material of signalGlows.current) {
      material.opacity = signalLevel.current
    }
  })
  const { scene } = useGLTF(url)
  // Retirés avant le cadrage, pour que les faisceaux ne changent pas la taille du véhicule.
  const cones = useMemo(() => detachCones(scene), [scene])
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

  // Position des feux, calculée une fois le modèle placé au sol.
  const lamps = useMemo(() => locateLamps(scene, headlight, taillight, signals), [
    scene,
    headlight,
    taillight,
    signals,
  ])

  // Les cônes suivent le recentrage appliqué au véhicule.
  const beams = useMemo(
    () =>
      cones.map(({ name, geometry }) => ({
        name,
        geometry: geometry
          .clone()
          .translate(scene.position.x, scene.position.y, scene.position.z),
      })),
    [cones, scene, lamps],
  )
  const coneOf = (pattern?: RegExp) => beams.find((b) => pattern?.test(b.name))?.geometry
  const headCone = coneOf(headlight)
  const tailCone = coneOf(taillight)
  const signalCone = coneOf(signals)

  // Reconstruit les matériaux quand le type change.
  useEffect(() => {
    for (const material of builtMaterials.current) material.dispose()
    builtMaterials.current = []
    pbrMaterials.current = []
    for (const overlay of signalOverlays.current) overlay.removeFromParent()
    signalOverlays.current = []
    for (const material of signalGlows.current) material.dispose()
    signalGlows.current = []

    const glow = (color: string) => {
      const material = new MeshBasicMaterial({ color, toneMapped: false })
      builtMaterials.current.push(material)
      return material
    }

    scene.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh || mesh.userData.isSignalGlow) return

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
        // Feu allumé : couleur pure, insensible à l'éclairage de la scène.
        if (lit && headlight?.test(chain)) return glow('#ffffff')
        if (tailOn && taillight?.test(chain)) return glow(TAIL_COLOR)
        const flatColor = textured ? undefined : materialColors?.[material.name]
        const built = buildMaterial(material, finish, materialType, isGlass, glassEnv, flatColor)
        builtMaterials.current.push(built)
        if (!isGlass && built instanceof MeshStandardMaterial) {
          pbrMaterials.current.push(built)
        }
        return built
      }

      mesh.material = Array.isArray(source) ? source.map(convert) : convert(source)
      if (signalsOn && signals?.test(chain)) {
        // Voile lumineux additive sur le feu : son opacité suit l'intensité
        // continue, sans jamais remplacer le matériau d'origine du clignotant.
        const material = new MeshBasicMaterial({
          color: SIGNAL_COLOR,
          transparent: true,
          opacity: signalLevel.current,
          blending: AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        })
        const overlay = new Mesh(mesh.geometry, material)
        overlay.name = `${mesh.name}_glow`
        overlay.userData.isSignalGlow = true
        overlay.renderOrder = 1
        overlay.raycast = () => {}
        overlay.castShadow = false
        overlay.receiveShadow = false
        mesh.add(overlay)
        signalGlows.current.push(material)
        signalOverlays.current.push(overlay)
      }
    })
    invalidate()
  }, [scene, materialType, textured, materialColors, lit, headlight, tailOn, taillight, signalsOn, signals, glassEnv, invalidate])

  // Affichage fil de fer, appliqué à tous les types de matériaux.
  useEffect(() => {
    for (const material of [...builtMaterials.current, ...signalGlows.current]) {
      ;(material as Material & { wireframe?: boolean }).wireframe = wireframe
    }
    invalidate()
  }, [wireframe, materialType, textured, lit, tailOn, signalsOn, invalidate])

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
  }, [enabled, intensity, roughness, envMapIntensity, materialType, textured, lit, tailOn, signalsOn, invalidate])

  return (
    <>
      <primitive object={scene} />
      {lit && lamps.head && headCone && (
        <Beam
          cone={headCone}
          origin={lamps.head.position}
          direction={lamps.head.direction}
          color="#ffffff"
          strength={beamStrength}
          length={beamLength}
        />
      )}
      {lit && lamps.head && <Halo position={lamps.head.position} size={haloSize} color="#ffffff" />}
      {tailOn && lamps.tailSource && tailCone && (
        <Beam
          cone={tailCone}
          origin={lamps.tailSource.position}
          direction={lamps.tailSource.direction}
          color={TAIL_COLOR}
          strength={0.7}
        />
      )}
      {signalsOn && lamps.signalSource && signalCone && (
        <Beam
          cone={signalCone}
          origin={lamps.signalSource.position}
          direction={lamps.signalSource.direction}
          color={SIGNAL_COLOR}
          strength={0.7}
          level={signalLevel}
        />
      )}
      {tailOn && lamps.tail.map((halo, i) => <Halo key={i} {...halo} color={TAIL_COLOR} />)}
      {signalsOn &&
        lamps.signals.map((halo, i) => (
          <Halo key={i} {...halo} color={SIGNAL_COLOR} level={signalLevel} />
        ))}
    </>
  )
}

/**
 * Sort du modèle les cônes modélisés pour les lumières (objets « …_light ») et renvoie
 * leur géométrie. Le résultat est mémorisé, car le GLB reste en cache.
 */
function detachCones(scene: Object3D): { name: string; geometry: BufferGeometry }[] {
  if (!scene.userData.cones) {
    scene.updateMatrixWorld(true)
    const found: Mesh[] = []
    scene.traverse((object) => {
      if ((object as Mesh).isMesh && /_light$/i.test(object.name)) found.push(object as Mesh)
    })
    const toModel = scene.matrixWorld.clone().invert()
    scene.userData.cones = found.map((mesh) => {
      const geometry = mesh.geometry
        .clone()
        .applyMatrix4(toModel.clone().multiply(mesh.matrixWorld))
      mesh.removeFromParent()
      return { name: mesh.name, geometry }
    })
  }
  return scene.userData.cones
}

/**
 * Repère les feux du véhicule pour y placer faisceau et halos.
 * L'avant est la direction qui va du centre du véhicule vers le phare.
 */
function locateLamps(scene: Object3D, headlight?: RegExp, taillight?: RegExp, signals?: RegExp) {
  scene.updateMatrixWorld(true)
  const center = new Box3().setFromObject(scene).getCenter(new Vector3())

  const find = (pattern?: RegExp) => {
    let found: Object3D | undefined
    if (pattern) {
      scene.traverse((object) => {
        if (!found && !object.userData.isSignalGlow && pattern.test(object.name)) found = object
      })
    }
    return found
  }

  // Sommets d'un feu, en coordonnées de la scène.
  const points = (lamp: Object3D) => {
    const list: Vector3[] = []
    lamp.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh || mesh.userData.isSignalGlow) return
      const position = mesh.geometry.getAttribute('position')
      for (let i = 0; i < position.count; i++) {
        list.push(new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld))
      }
    })
    return list
  }

  const measure = (list: Vector3[]) => {
    const box = new Box3().setFromPoints(list)
    return { center: box.getCenter(new Vector3()), size: box.getSize(new Vector3()) }
  }

  const front = find(headlight)
  const rear = find(taillight)
  const blinkers = find(signals)

  let head: { position: Vector3; direction: Vector3 } | null = null
  if (front) {
    const { center: middle, size } = measure(points(front))
    const direction = new Vector3(0, 0, Math.sign(middle.z - center.z) || -1)
    head = {
      position: middle.addScaledVector(direction, size.z / 2),
      direction,
    }
  }

  // Halo posé sur la face arrière d'un feu.
  const rearHalo = (list: Vector3[], scale: number) => {
    const { center: middle, size } = measure(list)
    middle.z += (Math.sign(middle.z - center.z) || 1) * (size.z / 2 + 0.01)
    return { position: middle, size: Math.max(size.x, size.y) * scale }
  }

  const tail = rear ? [rearHalo(points(rear), 1.8)] : []

  // Les deux clignotants forment un seul objet : on sépare gauche et droite.
  let blinkerHalos: ReturnType<typeof rearHalo>[] = []
  if (blinkers) {
    const all = points(blinkers)
    const middle = measure(all).center.x
    blinkerHalos = [all.filter((p) => p.x < middle), all.filter((p) => p.x >= middle)]
      .filter((side) => side.length > 0)
      .map((side) => rearHalo(side, 3.5))
  }

  // Point de départ des faisceaux arrière.
  const backward = new Vector3(0, 0, -(head?.direction.z ?? -1))
  const rearFace = (lamp?: Object3D) => {
    if (!lamp) return null
    const { center: middle, size } = measure(points(lamp))
    return { position: middle.addScaledVector(backward, size.z / 2), direction: backward }
  }

  return {
    head,
    tail,
    signals: blinkerHalos,
    tailSource: rearFace(rear),
    signalSource: rearFace(blinkers),
  }
}

MODELS.forEach((m) => useGLTF.preload(m.url))
