import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Box3, Vector3 } from 'three'
import type { Mesh } from 'three'

export const MODEL_URL = '/models/moto_3/moto_3.glb'

/**
 * Charge le modèle et le normalise :
 * - centré sur X/Z
 * - posé sur le sol (bas du bounding box à y = 0)
 * - ombres activées sur tous les meshes
 */
export default function Model() {
  const { scene } = useGLTF(MODEL_URL)

  useMemo(() => {
    scene.traverse((object) => {
      const mesh = object as Mesh
      if (mesh.isMesh) {
        mesh.castShadow = true
        mesh.receiveShadow = true
      }
    })

    const box = new Box3().setFromObject(scene)
    const center = box.getCenter(new Vector3())
    scene.position.set(-center.x, -box.min.y, -center.z)
  }, [scene])

  return <primitive object={scene} />
}

useGLTF.preload(MODEL_URL)
