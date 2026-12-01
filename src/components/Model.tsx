import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import {
  Box3, DataTexture, MeshBasicMaterial, MeshStandardMaterial, MeshToonMaterial,
  NearestFilter, RedFormat, RepeatWrapping, Vector3,
} from 'three'
import type { Material, Mesh } from 'three'

export const MODEL_URL = '/models/moto_3/moto_3_0.glb'
export type MaterialMode = 'basic' | 'standard' | 'toon'

const TONES = [130, 180, 220]
const gradientMap = new DataTexture(new Uint8Array(TONES), TONES.length, 1, RedFormat)
gradientMap.minFilter = NearestFilter
gradientMap.magFilter = NearestFilter
gradientMap.generateMipmaps = false
gradientMap.needsUpdate = true

// Garde les matériaux d'origine pour permettre de changer de type à volonté.
const originalMaterials = new WeakMap<Mesh, Material | Material[]>()

function buildMaterial(source: Material, mode: MaterialMode, wireframe: boolean): Material {
  if (!(source instanceof MeshStandardMaterial)) return source.clone()

  // Les UV de la moto dépassent [0, 1], comme dans CTNRACER.
  if (source.map) {
    source.map.wrapS = RepeatWrapping
    source.map.wrapT = RepeatWrapping
    source.map.needsUpdate = true
  }

  const common = {
    name: source.name,
    color: source.color.clone(),
    map: source.map,
    transparent: source.transparent,
    opacity: source.opacity,
    side: source.side,
    alphaMap: source.alphaMap,
    alphaTest: source.alphaTest,
    vertexColors: source.vertexColors,
    wireframe,
  }

  if (mode === 'basic') return new MeshBasicMaterial(common)

  if (mode === 'standard') {
    return new MeshStandardMaterial({
      ...common,
      emissive: source.emissive.clone(),
      emissiveMap: source.emissiveMap,
      roughness: source.roughness,
      metalness: source.metalness,
      roughnessMap: source.roughnessMap,
      metalnessMap: source.metalnessMap,
      normalMap: source.normalMap,
      normalScale: source.normalScale.clone(),
      aoMap: source.aoMap,
      aoMapIntensity: source.aoMapIntensity,
    })
  }

  return new MeshToonMaterial({
    ...common,
    emissive: source.emissive.clone(),
    emissiveMap: source.emissiveMap,
    gradientMap,
  })
}

type ModelProps = { materialMode: MaterialMode; wireframe: boolean }

export default function Model({ materialMode, wireframe }: ModelProps) {
  const { scene } = useGLTF(MODEL_URL)

  useMemo(() => {
    scene.traverse((object) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = false
      mesh.receiveShadow = false

      if (!originalMaterials.has(mesh)) {
        originalMaterials.set(mesh, mesh.material as Material | Material[])
      }
      const original = originalMaterials.get(mesh)!
      const convert = (material: Material) => buildMaterial(material, materialMode, wireframe)
      mesh.material = Array.isArray(original) ? original.map(convert) : convert(original)
    })

    const box = new Box3().setFromObject(scene)
    const center = box.getCenter(new Vector3())
    scene.position.set(-center.x, -box.min.y, -center.z)
  }, [scene, materialMode, wireframe])

  return <primitive object={scene} />
}

useGLTF.preload(MODEL_URL)
