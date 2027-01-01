import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  ShaderMaterial,
  Vector3,
} from 'three'
import type { MutableRefObject } from 'react'

/** Glow « lampe torche » : cœur incandescent au feu, estompe douce vers l'avant. */
function torchGlowMaterial(color: string) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: { strength: { value: 1 }, tint: { value: new Color(color) } },
    vertexShader: /* glsl */ `
      attribute float along;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vAlong;
      void main() {
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = -viewPosition.xyz;
        vAlong = along;
        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float strength;
      uniform vec3 tint;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vAlong;
      void main() {
        // Les faces du cône sont vues de travers face au feu : on garde
        // une luminosité minimale pour que le glow reste visible de face.
        float soft = mix(0.45, 1.0, pow(abs(dot(normalize(vNormal), normalize(vView))), 1.2));
        float core = pow(vAlong, 3.0);   // point chaud devant l'ampoule
        float cone = pow(vAlong, 1.2);   // lueur qui s'éteint en avançant
        gl_FragColor = vec4(tint, strength * soft * (cone * 0.55 + core * 1.1));
        #include <colorspace_fragment>
      }
    `,
  })
}

/** Géométrie du cône recentrée sur le feu, avec la distance normalisée à chaque sommet. */
function coneAlongGeometry(cone: BufferGeometry, origin: Vector3, direction: Vector3) {
  const copy = cone.clone().translate(-origin.x, -origin.y, -origin.z)
  const position = copy.getAttribute('position')
  const distances = Array.from({ length: position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(position, i).dot(direction),
  )
  const max = Math.max(...distances, 0.001)
  const along = distances.map((d) => 1 - Math.min(Math.max(d / max, 0), 1))
  copy.setAttribute('along', new Float32BufferAttribute(along, 1))
  return copy
}

export type GlowLamp = { position: Vector3; direction: Vector3 }

/**
 * Pour un cône regroupant plusieurs feux éloignés (ex. 4 clignotants), chaque
 * sommet est rattaché au feu le plus proche : la portée s'applique autour de
 * chaque feu, sans décaler les autres.
 */
function multiLampGlowGeometry(cone: BufferGeometry, lamps: GlowLamp[], length: number) {
  const copy = cone.clone()
  const position = copy.getAttribute('position')
  const v = new Vector3()
  const nearest = new Int32Array(position.count)
  const distances = new Float32Array(position.count)
  const maxDist = lamps.map(() => 0.001)

  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i)
    let best = 0
    let bestSq = Infinity
    for (let j = 0; j < lamps.length; j++) {
      const sq = v.distanceToSquared(lamps[j].position)
      if (sq < bestSq) {
        bestSq = sq
        best = j
      }
    }
    const d = Math.max(v.clone().sub(lamps[best].position).dot(lamps[best].direction), 0)
    nearest[i] = best
    distances[i] = d
    if (d > maxDist[best]) maxDist[best] = d
  }

  const along = new Float32Array(position.count)
  for (let i = 0; i < position.count; i++) {
    const lamp = lamps[nearest[i]]
    const shift = distances[i] * (length - 1)
    position.setXYZ(
      i,
      position.getX(i) + lamp.direction.x * shift,
      position.getY(i) + lamp.direction.y * shift,
      position.getZ(i) + lamp.direction.z * shift,
    )
    along[i] = 1 - Math.min(distances[i] / maxDist[nearest[i]], 1)
  }
  position.needsUpdate = true
  copy.setAttribute('along', new Float32BufferAttribute(along, 1))
  return copy
}

type TorchGlowProps = {
  /** Cône modélisé dans Blender (`*_light`), en coordonnées de la scène. */
  cone: BufferGeometry
  /** Point de départ de la lumière et direction dans laquelle elle part. */
  origin: Vector3
  direction: Vector3
  /** Plusieurs feux distincts dans un même cône (clignotants avant/arrière). */
  lamps?: GlowLamp[]
  color: string
  strength: number
  /** 1 = longueur du cône modélisé. */
  length?: number
  /** Niveau d'intensité animé (0 → 1), pour un allumage/extinction progressif. */
  level?: MutableRefObject<number>
}

/** Glow construit à partir d'un cône `*_light` du modèle (phare, feu arrière, clignotants). */
export function TorchGlow({
  cone,
  origin,
  direction,
  lamps,
  color,
  strength,
  length = 1,
  level,
}: TorchGlowProps) {
  const geometry = useMemo(
    () =>
      lamps
        ? multiLampGlowGeometry(cone, lamps, length)
        : coneAlongGeometry(cone, origin, direction),
    [cone, origin, direction, lamps, length],
  )
  const material = useMemo(() => torchGlowMaterial(color), [color])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  material.uniforms.strength.value = level ? strength * level.current : strength
  useFrame(() => {
    if (level) material.uniforms.strength.value = strength * level.current
  })

  if (lamps) return <mesh geometry={geometry} material={material} />

  return (
    <group position={origin}>
      {/* Le véhicule est orienté selon Z : on allonge le glow sur cet axe. */}
      <mesh geometry={geometry} material={material} scale={[1, 1, length]} />
    </group>
  )
}
