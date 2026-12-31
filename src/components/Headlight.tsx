import { useEffect, useMemo } from 'react'
import { AdditiveBlending, CanvasTexture, DoubleSide, Quaternion, ShaderMaterial, Vector3 } from 'three'

export type HeadlightPlacement = {
  /** Centre de la face avant du phare. */
  position: Vector3
  /** Direction du faisceau (normalisée). */
  direction: Vector3
  /** Demi-largeur du phare. */
  radius: number
}

type HeadlightProps = HeadlightPlacement & {
  length: number
  strength: number
  haloSize: number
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

/** Faisceau de lampe torche : un cône aux bords flous qui s'estompe avec la distance. */
function beamMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: { strength: { value: 0.55 } },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vAlong;
      void main() {
        vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = -viewPosition.xyz;
        vAlong = uv.y; // 1 au phare, 0 au bout du faisceau
        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float strength;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vAlong;
      void main() {
        float soft = pow(abs(dot(normalize(vNormal), normalize(vView))), 2.0);
        gl_FragColor = vec4(vec3(1.0), strength * soft * pow(vAlong, 2.0));
      }
    `,
  })
}

/** Halo lumineux autour d’un feu (couleur au format #rrggbb). */
export function Halo({ position, size, color }: { position: Vector3; size: number; color: string }) {
  const texture = useMemo(() => haloTexture(color), [color])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <sprite position={position} scale={size}>
      <spriteMaterial map={texture} transparent depthWrite={false} blending={AdditiveBlending} />
    </sprite>
  )
}

export default function Headlight({
  position,
  direction,
  radius,
  length,
  strength,
  haloSize,
}: HeadlightProps) {
  const beam = useMemo(beamMaterial, [])
  useEffect(() => () => beam.dispose(), [beam])
  beam.uniforms.strength.value = strength

  // Le cylindre de three.js est vertical : on l'oriente dans l'axe du faisceau.
  const rotation = useMemo(
    () => new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), direction),
    [direction],
  )

  return (
    <group position={position}>
      <group quaternion={rotation}>
        <mesh position={[0, -length / 2, 0]} material={beam}>
          <cylinderGeometry args={[radius * 0.8, radius * 4, length, 48, 1, true]} />
        </mesh>
      </group>
      <Halo
        position={direction.clone().multiplyScalar(radius * 0.3)}
        size={haloSize}
        color="#ffffff"
      />
    </group>
  )
}
