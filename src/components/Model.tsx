import { useMemo } from 'react'
import { useGLTF, useTexture } from '@react-three/drei'
import {
  Box3, ClampToEdgeWrapping, DataTexture, MeshBasicMaterial, MeshMatcapMaterial, MeshStandardMaterial, MeshToonMaterial,
  NearestFilter, RedFormat, RGBAFormat, RepeatWrapping, SRGBColorSpace, Vector3,
} from 'three'
import type { Material, Mesh, Texture } from 'three'

const MODEL_PATHS = {
  moto_3: '/models/moto_3/moto_3_0.glb',
  tricycle: '/models/moto_3/tricycle.glb',
} as const

export type ModelId = keyof typeof MODEL_PATHS | 'motorcycle'
export type MaterialMode = 'basic' | 'standard' | 'toon' | 'matcap'

const TONES = [130, 180, 220]
const gradientMap = new DataTexture(new Uint8Array(TONES), TONES.length, 1, RedFormat)
gradientMap.minFilter = NearestFilter
gradientMap.magFilter = NearestFilter
gradientMap.generateMipmaps = false
gradientMap.needsUpdate = true

// Petite texture Matcap générée localement : aucun téléchargement externe nécessaire.
function createMatcapTexture() {
  const size = 128
  const data = new Uint8Array(size * size * 4)
  const light = new Vector3(-0.35, 0.45, 0.82).normalize()

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / (size - 1)) * 2 - 1
      const v = 1 - (y / (size - 1)) * 2
      const radiusSq = u * u + v * v
      const index = (y * size + x) * 4

      if (radiusSq > 1) {
        data[index + 3] = 0
        continue
      }

      const normal = new Vector3(u, v, Math.sqrt(1 - radiusSq))
      const diffuse = Math.max(0, normal.dot(light))
      const highlight = Math.pow(diffuse, 28)
      const rim = Math.pow(1 - normal.z, 2) * 0.16
      const intensity = Math.min(1, 0.2 + diffuse * 0.48 + highlight * 0.65 + rim)

      data[index] = Math.round(90 + intensity * 145)
      data[index + 1] = Math.round(105 + intensity * 140)
      data[index + 2] = Math.round(125 + intensity * 130)
      data[index + 3] = 255
    }
  }

  const texture = new DataTexture(data, size, size, RGBAFormat)
  texture.colorSpace = SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

const matcapTexture = createMatcapTexture()
const originalMaterials = new WeakMap<Mesh, Material | Material[]>()

function buildMaterial(
  source: Material,
  mode: MaterialMode,
  wireframe: boolean,
  textureOverride?: Texture,
): Material {
  if (!(source instanceof MeshStandardMaterial)) return source.clone()

  const map = textureOverride ?? source.map
  if (map) {
    map.wrapS = RepeatWrapping
    map.wrapT = RepeatWrapping
    map.needsUpdate = true
  }

  const common = {
    name: source.name,
    color: source.color.clone(),
    map,
    transparent: source.transparent,
    opacity: source.opacity,
    side: source.side,
    alphaMap: source.alphaMap,
    alphaTest: source.alphaTest,
    vertexColors: source.vertexColors,
    wireframe,
  }

  if (mode === 'basic') return new MeshBasicMaterial(common)

  if (mode === 'matcap') {
    return new MeshMatcapMaterial({ ...common, matcap: matcapTexture })
  }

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

type ModelProps = { modelId: ModelId; materialMode: MaterialMode; wireframe: boolean }

export default function Model({ modelId, materialMode, wireframe }: ModelProps) {
  const { scene } = useGLTF(MODEL_PATHS[modelId as keyof typeof MODEL_PATHS])
  const tricycleTexture = useTexture('/models/moto_3/tricycle_txt.jpg')

  // La texture du tricycle est une petite palette UV : conserver les pixels nets,
  // ne pas répéter l'image hors de ses limites et respecter l'orientation glTF.
  tricycleTexture.colorSpace = SRGBColorSpace
  tricycleTexture.flipY = false
  tricycleTexture.wrapS = ClampToEdgeWrapping
  tricycleTexture.wrapT = ClampToEdgeWrapping
  tricycleTexture.magFilter = NearestFilter
  tricycleTexture.minFilter = NearestFilter
  tricycleTexture.generateMipmaps = false
  tricycleTexture.needsUpdate = true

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
      const textureOverride = modelId === 'tricycle' ? tricycleTexture : undefined
      const convert = (material: Material) =>
        buildMaterial(material, materialMode, wireframe, textureOverride)
      mesh.material = Array.isArray(original) ? original.map(convert) : convert(original)
    })

    const box = new Box3().setFromObject(scene)
    const center = box.getCenter(new Vector3())
    scene.position.set(-center.x, -box.min.y, -center.z)
  }, [scene, modelId, materialMode, wireframe, tricycleTexture])

  return <primitive object={scene} />
}

Object.values(MODEL_PATHS).forEach((path) => useGLTF.preload(path))
