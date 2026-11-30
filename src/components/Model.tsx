import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Box3, MeshPhysicalMaterial, Vector3 } from 'three'
import type { Material, Mesh, MeshStandardMaterial, Object3D } from 'three'

export const MODEL_URL = '/models/moto_3/moto_3.glb'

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

/** Reste de la moto : peinture classique, légèrement satinée. */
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

function toFinish(source: Material, finish: Finish): Material {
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
  })

  if (base.normalMap) material.normalScale.copy(base.normalScale)

  material.metalness = finish.metalness
  material.roughness = finish.roughness
  material.clearcoat = finish.clearcoat
  material.clearcoatRoughness = finish.clearcoatRoughness
  material.envMapIntensity = finish.envMapIntensity
  material.needsUpdate = true
  return material
}

/**
 * Charge le modèle et le normalise :
 * - centré sur X/Z
 * - posé sur le sol (bas du bounding box à y = 0)
 * - ombres activées sur tous les meshes
 * - chrome sur `moto_3_body_chrom`, peinture satinée ailleurs
 */
export default function Model() {
  const { scene } = useGLTF(MODEL_URL)

  useMemo(() => {
    scene.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return

      const isChrome = CHROME_PATTERN.test(nameChain(mesh))
      const finish = isChrome ? CHROME : PAINT

      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map((material) => toFinish(material, finish))
        : toFinish(mesh.material, finish)
    })

    const box = new Box3().setFromObject(scene)
    const center = box.getCenter(new Vector3())
    scene.position.set(-center.x, -box.min.y, -center.z)
  }, [scene])

  return <primitive object={scene} />
}

useGLTF.preload(MODEL_URL)
