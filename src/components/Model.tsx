import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Box3, MeshBasicMaterial, Vector3 } from 'three'
import type { Material, Mesh, MeshStandardMaterial } from 'three'

export const MODEL_URL = '/models/moto_3/moto_3.glb'

/**
 * Remplace les matériaux PBR du GLB par MeshBasicMaterial.
 * Les textures et propriétés visuelles compatibles sont conservées.
 * MeshBasicMaterial n'est pas affecté par les lumières de la scène.
 */
function buildMaterial(source: Material): Material {
  if (!(source instanceof MeshStandardMaterial)) return source

  return new MeshBasicMaterial({
    map: source.map,
    color: source.color.clone(),
    alphaMap: source.alphaMap,
    aoMap: source.aoMap,
    side: source.side,
    transparent: source.transparent,
    opacity: source.opacity,
    alphaTest: source.alphaTest,
    vertexColors: source.vertexColors,
    wireframe: source.wireframe,
    toneMapped: source.toneMapped,
  })
}

/**
 * Charge le modèle et le normalise :
 * - centré sur X/Z
 * - posé sur le sol
 * - matériaux MeshBasicMaterial, sans éclairage ni effet chromé
 */
export default function Model() {
  const { scene } = useGLTF(MODEL_URL)

  useMemo(() => {
    scene.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return

      mesh.castShadow = false
      mesh.receiveShadow = false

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
