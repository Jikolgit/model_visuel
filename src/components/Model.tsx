import { useEffect, useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { useControls } from 'leva'
import { Box3, MathUtils, MeshPhysicalMaterial, Vector3 } from 'three'
import type { Material, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'

export type ModelEntry = {
  id: string
  label: string
  url: string
}

export const MODELS: ModelEntry[] = [
  { id: 'moto_3', label: 'Moto 3', url: '/models/moto_3/moto_3.glb' },
  {
    id: 'trone_behanzin',
    label: 'Trône Béhanzin',
    url: '/models/trone_behanzin/trone_behanzin.glb',
  },
]

export const DEFAULT_MODEL = MODELS[0]

/** Seul le mesh dont le nœud contient « chrom » reçoit la finition chromée. */
const CHROME_PATTERN = /chrom/i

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

function nameChain(object: Object3D) {
  const names: string[] = []
  for (let node: Object3D | null = object; node; node = node.parent) {
    names.push(node.name)
  }
  return names.join(' ')
}

function buildMaterial(source: Material, finish: Finish): Material {
  const base = source as MeshStandardMaterial
  if (!('metalness' in base)) return source

  const material = new MeshPhysicalMaterial({
    map: base.map,
    color: base.color.clone(),
    normalMap: base.normalMap,
    aoMap: base.aoMap,
    side: base.side,
    transparent: base.transparent,
    opacity: base.opacity,
    alphaTest: base.alphaTest,
    vertexColors: base.vertexColors,
    flatShading: base.flatShading,
    metalness: finish.metalness,
    roughness: finish.roughness,
    clearcoat: finish.clearcoat,
    clearcoatRoughness: finish.clearcoatRoughness,
    envMapIntensity: finish.envMapIntensity,
  })

  if (base.normalMap) material.normalScale.copy(base.normalScale)
  material.needsUpdate = true
  return material
}

/**
 * Charge le modèle et le normalise :
 * - centré sur X/Z, posé sur le sol
 * - chrome sur les meshes dont le nom contient « chrom » (sinon peinture)
 * - l'intensité du chrome est réglable dans le panneau « Chrome »
 */
export default function Model({ url }: { url: string }) {
  const { scene } = useGLTF(url)
  const chromeMaterials = useRef<MeshPhysicalMaterial[]>([])
  const camera = useThree((s) => s.camera as PerspectiveCamera)
  const controls = useThree((s) => s.controls as OrbitControlsImpl | undefined)
  const rootScene = useThree((s) => s.scene)
  const invalidate = useThree((s) => s.invalidate)

  const { enabled, intensity, roughness, envMapIntensity } = useControls('Chrome', {
    enabled: { value: true, label: 'Activer le chrome' },
    intensity: {
      value: 1,
      min: 0,
      max: 1,
      step: 0.01,
      label: 'Intensité',
      hint: '0 = peinture satinée, 1 = chrome complet',
      render: (get) => get('Chrome.enabled'),
    },
    roughness: {
      value: CHROME.roughness,
      min: 0.02,
      max: 0.6,
      step: 0.01,
      label: 'Rugosité',
      render: (get) => get('Chrome.enabled'),
    },
    envMapIntensity: {
      value: CHROME.envMapIntensity,
      min: 0.2,
      max: 4,
      step: 0.05,
      label: 'Reflets',
      render: (get) => get('Chrome.enabled'),
    },
  })

  const initialBounds = useRef<{ center: Vector3; minY: number } | null>(null)

  useMemo(() => {
    chromeMaterials.current = []

    scene.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return

      const isChrome = CHROME_PATTERN.test(nameChain(mesh))
      const finish = isChrome ? CHROME : PAINT

      mesh.castShadow = true
      mesh.receiveShadow = true

      const convert = (material: Material) => {
        const built = buildMaterial(material, finish)
        if (isChrome && built instanceof MeshPhysicalMaterial) {
          chromeMaterials.current.push(built)
        }
        return built
      }

      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(convert)
        : convert(mesh.material)
    })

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

  // Mise à jour en direct des matériaux chromés quand on bouge les curseurs.
  // Chrome désactivé = on retombe sur la peinture satinée (t = 0).
  useEffect(() => {
    const t = enabled ? intensity : 0
    for (const material of chromeMaterials.current) {
      material.metalness = MathUtils.lerp(PAINT.metalness, CHROME.metalness, t)
      material.roughness = MathUtils.lerp(PAINT.roughness, roughness, t)
      material.clearcoat = MathUtils.lerp(PAINT.clearcoat, CHROME.clearcoat, t)
      material.clearcoatRoughness = MathUtils.lerp(
        PAINT.clearcoatRoughness,
        CHROME.clearcoatRoughness,
        t,
      )
      material.envMapIntensity = MathUtils.lerp(PAINT.envMapIntensity, envMapIntensity, t)
    }
  }, [enabled, intensity, roughness, envMapIntensity])

  return <primitive object={scene} />
}

MODELS.forEach((m) => useGLTF.preload(m.url))
