import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ShaderMaterial } from 'three'

const vertexShader = `
  varying vec2 vLocal;
  void main() {
    vLocal = (uv - 0.5) * vec2(2.35, 3.1);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = `
  uniform float uTime;
  varying vec2 vLocal;

  void main() {
    vec2 p = vLocal;
    vec2 halfSize = vec2(1.02, 1.38);

    // Rectangle à angles droits : tout l'intérieur reste transparent.
    vec2 edgeDistance = halfSize - abs(p);
    float inside = step(0.0, min(edgeDistance.x, edgeDistance.y));

    // Liseré lumineux rectangulaire, avec une légère lueur extérieure.
    float distanceToBorder = min(abs(edgeDistance.x), abs(edgeDistance.y));
    float border = (1.0 - smoothstep(0.018, 0.035, distanceToBorder)) * inside;
    float outerGlow = exp(-max(-min(edgeDistance.x, edgeDistance.y), 0.0) * 35.0)
                    * (1.0 - inside);

    vec3 green = vec3(0.12, 1.0, 0.24);
    vec3 cyan = vec3(0.04, 0.88, 1.0);
    float borderMix = smoothstep(-halfSize.y, halfSize.y, p.y) * 0.35
                    + smoothstep(-halfSize.x, halfSize.x, p.x) * 0.3;
    vec3 borderColor = mix(green, cyan, clamp(borderMix, 0.0, 1.0));

    // Une onde circulaire apparaît au centre toutes les secondes.
    float phase = mod(uTime, 1.0);
    float radius = phase * 1.05;
    float radialDistance = length(p);
    float ringWidth = 0.026;
    float ring = exp(-pow((radialDistance - radius) / ringWidth, 2.0));
    float fade = 1.0 - smoothstep(0.78, 1.0, phase);
    float wave = ring * fade * inside;

    vec3 waveColor = mix(green, cyan, phase);
    vec3 color = borderColor * (border * 2.0 + outerGlow * 0.45)
               + waveColor * wave * 2.2;

    // Aucun aplat : seuls l'onde et le contour sont visibles.
    float alpha = max(border, max(wave * 0.9, outerGlow * 0.22));
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

export default function Portal() {
  const materialRef = useRef<ShaderMaterial>(null!)

  useFrame(({ clock }) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = clock.elapsedTime
    }
  })

  return (
    <group position={[0, 1.55, 0]}>
      <mesh>
        <planeGeometry args={[2.35, 3.1, 1, 1]} />
        <shaderMaterial
          ref={materialRef}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={{ uTime: { value: 0 } }}
          transparent
          depthWrite={false}
          side={2}
        />
      </mesh>
    </group>
  )
}
