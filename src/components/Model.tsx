import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import {
  Box3,
  DataTexture,
  MeshStandardMaterial,
  MeshToonMaterial,
  NearestFilter,
  RedFormat,
  RepeatWrapping,
  Vector3,
} from 'three'
import type { Material, Mesh } from 'three'

export const MODEL_URL = '/models/moto_3/moto_3_0.glb'

// Même dégradé cartoon que CTNRACER : ombre, mi-ombre et lumière.
const TONES = [130, 180, 220]
const gradientMap = new DataTexture(
  new Uint8Array(TONES),
  TONES.length,
  1,
  RedFormat,
)
gradientMap.minFilter = NearestFilter
gradientMap.magFilter = NearestFilter
gradientMap.generateMipmaps = false
gradientMap.needsUpdate = true

/** Convertit les matériaux PBR du GLB en MeshToonMaterial, comme toToon() dans CTNRACER. */
function buildMaterial(source: Material): Material {
  if (!(source instanceof MeshStandardMaterial)) return source

  // CTNRACER répète la texture (motoAtlas : RepeatWrapping) car les UV de la moto
  // dépassent [0, 1]. Le GLB l'exporte en CLAMP_TO_EDGE : sans ce réglage, les zones
  // hors de [0, 1] prennent la couleur du bord de la texture.
  if (source.map) {
    source.map.wrapS = RepeatWrapping
    source.map.wrapT = RepeatWrapping
    source.map.needsUpdate = true
  }

  return new MeshToonMaterial({
    name: source.name,
    color: source.color.clone(),
    map: source.map,
    emissive: source.emissive.clone(),
    emissiveMap: source.emissiveMap,
    transparent: source.transparent,
    opacity: source.opacity,
    side: source.side,
    alphaMap: source.alphaMap,
    alphaTest: source.alphaTest,
    vertexColors: source.vertexColors,
    wireframe: source.wireframe,
    gradientMap,
  })
}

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
