import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  ShaderMaterial,
  SpriteMaterial,
  Vector3,
} from 'three'
import type { MutableRefObject } from 'react'

export type HeadlightPlacement = {
  /** Centre de la face avant du phare. */
  position: Vector3
  /** Direction du faisceau (normalisée). */
  direction: Vector3
  /** Demi-largeur du phare. */
  radius: number
}

/** Halo rond qui fait toujours face à la caméra. */
function haloTexture(color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')!
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, `${color}ff`)
  gradient.addColorStop(0.25, `${color}8c`)
  gradient.addColorStop(1, `${color}00`)
  context.fillStyle = gradient
  context.fillRect(0, 0, 128, 128)
  return new CanvasTexture(canvas)
}

/** Faisceau : bords flous, qui s'estompe en s'éloignant du feu. */
function beamMaterial(color: string) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: { strength: { value: 0.55 }, tint: { value: new Color(color) } },
    vertexShader: /* glsl */ `
      attribute float along;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vAlong;
      void main() {
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = -viewPosition.xyz;
        vAlong = along; // 1 au feu, 0 au bout du faisceau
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
        float soft = pow(abs(dot(normalize(vNormal), normalize(vView))), 2.0);
        gl_FragColor = vec4(tint, strength * soft * pow(vAlong, 1.3));
        #include <colorspace_fragment>
      }
    `,
  })
}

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
        // Les faces du cône sont vues de travers face au phare : on garde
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

type BeamProps = {
  /** Cône modélisé dans Blender, en coordonnées de la scène. */
  cone: BufferGeometry
  /** Point de départ de la lumière et direction dans laquelle elle part. */
  origin: Vector3
  direction: Vector3
  color: string
  strength: number
  /** 1 = longueur du cône modélisé. */
  length?: number
  /** Niveau d'intensité animé (0 → 1), pour un allumage/extinction progressif. */
  level?: MutableRefObject<number>
}

export function Beam({ cone, origin, direction, color, strength, length = 1, level }: BeamProps) {
  const geometry = useMemo(
    () => coneAlongGeometry(cone, origin, direction),
    [cone, origin, direction],
  )
  const material = useMemo(() => beamMaterial(color), [color])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  material.uniforms.strength.value = level ? strength * level.current : strength
  useFrame(() => {
    if (level) material.uniforms.strength.value = strength * level.current
  })

  return (
    <group position={origin}>
      {/* Le véhicule est orienté selon Z : on allonge le faisceau sur cet axe. */}
      <mesh geometry={geometry} material={material} scale={[1, 1, length]} />
    </group>
  )
}

/** Glow du phare avant, construit à partir du cône `*_light` du modèle. */
export function TorchGlow({
  cone,
  origin,
  direction,
  color,
  strength,
  length = 1,
}: Omit<BeamProps, 'level'>) {
  const geometry = useMemo(
    () => coneAlongGeometry(cone, origin, direction),
    [cone, origin, direction],
  )
  const material = useMemo(() => torchGlowMaterial(color), [color])
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  material.uniforms.strength.value = strength

  return (
    <group position={origin}>
      <mesh geometry={geometry} material={material} scale={[1, 1, length]} />
    </group>
  )
}

/** Halo lumineux autour d’un feu (couleur au format #rrggbb). */
export function Halo({
  position,
  size,
  color,
  level,
}: {
  position: Vector3
  size: number
  color: string
  level?: MutableRefObject<number>
}) {
  const texture = useMemo(() => haloTexture(color), [color])
  const material = useRef<SpriteMaterial>(null!)
  useEffect(() => () => texture.dispose(), [texture])
  useFrame(() => {
    if (level) material.current.opacity = level.current
  })
  return (
    <sprite position={position} scale={size}>
      <spriteMaterial
        ref={material}
        map={texture}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        opacity={level ? 0 : 1}
      />
    </sprite>
  )
}
