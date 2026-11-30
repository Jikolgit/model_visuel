import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Box3, MeshPhysicalMaterial, Vector3 } from 'three'
import type { Material, Mesh, MeshStandardMaterial } from 'three'

export const MODEL_URL = '/models/moto_3/moto_3.glb'

/**
 * Finition « chrome verni » :
 * - base métallique (le métal colore les reflets)
 * - couche de vernis (clearcoat) qui ajoute des reflets blancs nets,
 *   comme une peinture neuve sortie de concession
 */
const FINISH = {
  metalness: 0.9,
  roughness: 0.18,
  clearcoat: 1,
  clearcoatRoughness: 0.03,
  envMapIntensity: 2.2,
}

function toChromePaint(source: Material): Material {
  const base = source as MeshStandardMaterial
  if (!('metalness' in base)) return source

  const paint = new MeshPhysicalMaterial({
    map: base.map,
    color: base.color.clone(),
    normalMap: base.normalMap,
    aoMap: base.aoMap,
    emissive: base.emissive.clone(),
    emissiveMap: base.emissiveMap,
    side: base.side,
    transparent: base.transparent,
    opacity: base.opacity,
    alphaTest: base.alphaTest,
    vertexColors: base.vertexColors,
    flatShading: base.flatShading,
  })

  if (base.normalMap) paint.normalScale.copy(base.normalScale)

  paint.metalness = FINISH.metalness
  paint.roughness = FINISH.roughness
  paint.clearcoat = FINISH.clearcoat
  paint.clearcoatRoughness = FINISH.clearcoatRoughness
  paint.envMapIntensity = FINISH.envMapIntensity
  paint.needsUpdate = true
  return paint
}

/**
 * Charge le modèle et le normalise :
 * - centré sur X/Z
 * - posé sur le sol (bas du bounding box à y = 0)
 * - ombres activées sur tous les meshes
 * - finition chrome verni appliquée à tous les matériaux
 */
export default function Model() {
  const { scene } = useGLTF(MODEL_URL)

  useMemo(() => {
    scene.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return

      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(toChromePaint)
        : toChromePaint(mesh.material)
    })

    const box = new Box3().setFromObject(scene)
    const center = box.getCenter(new Vector3())
    scene.position.set(-center.x, -box.min.y, -center.z)
  }, [scene])

  return <primitive object={scene} />
}

useGLTF.preload(MODEL_URL)
