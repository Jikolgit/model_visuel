import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Box3, MeshStandardMaterial, Vector3 } from 'three'
import type { Material, Mesh } from 'three'

export const MODEL_URL = '/models/moto_3/moto_3.glb'

/**
 * Convertit les matériaux PBR du modèle en MeshStandardMaterial.
 * Les textures et les propriétés standard (couleur, métallicité,
 * rugosité, normales, transparence...) sont conservées.
 * Les propriétés spécifiques à MeshPhysicalMaterial, comme le clearcoat,
 * ne sont pas reprises.
 */
function buildMaterial(source: Material): Material {
  if (source instanceof MeshStandardMaterial) {
    return new MeshStandardMaterial().copy(source)
  }

  return source
}

/**
 * Charge le modèle et le normalise :
 * - centré sur X/Z
 * - posé sur le sol
 * - matériaux MeshStandardMaterial, sans finition chromée
 */
export default function Model() {
  const { scene } = useGLTF(MODEL_URL)

  useMemo(() => {
    scene.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return

      mesh.castShadow = true
      mesh.receiveShadow = true

      const convert = (material: Material) => buildMaterial(material)

      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(convert)
        : convert(mesh.material)
    })

    const box = new Box3().setFromObject(scene)
    const center = box.getCenter(new Vector3())
    scene.position.set(-center.x, -box.min.y, -center.z)
  }, [scene])

  return <primitive object={scene} />
}

useGLTF.preload(MODEL_URL)
