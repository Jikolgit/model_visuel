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

/** Halo rond qui fait toujours face à la caméra. */
function haloTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const context = canvas.getContext('2d')!
  const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(255,255,255,1)')
  gradient.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  gradient.addColorStop(1, 'rgba(255,255,255,0)')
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

export default function Headlight({ position, direction, radius }: HeadlightPlacement) {
  const halo = useMemo(haloTexture, [])
  const beam = useMemo(beamMaterial, [])
  useEffect(() => () => {
    halo.dispose()
    beam.dispose()
  }, [halo, beam])

  // Le cylindre de three.js est vertical : on l'oriente dans l'axe du faisceau.
  const rotation = useMemo(
    () => new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), direction),
    [direction],
  )
  const length = radius * 12

  return (
    <group position={position}>
      <group quaternion={rotation}>
        <mesh position={[0, -length / 2, 0]} material={beam}>
          <cylinderGeometry args={[radius * 0.8, radius * 4, length, 48, 1, true]} />
        </mesh>
      </group>
      <sprite position={direction.clone().multiplyScalar(radius * 0.3)} scale={radius * 5}>
        <spriteMaterial map={halo} transparent depthWrite={false} blending={AdditiveBlending} />
      </sprite>
    </group>
  )
}
