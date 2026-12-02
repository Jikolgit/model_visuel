import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ShaderMaterial } from 'three'

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = `
  uniform float uTime;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amplitude = 0.5;
    for (int i = 0; i < 5; i++) {
      value += noise(p) * amplitude;
      p *= 2.03;
      amplitude *= 0.5;
    }
    return value;
  }

  // Signed distance to a rounded rectangle.
  float roundedBox(vec2 p, vec2 halfSize, float radius) {
    vec2 q = abs(p) - halfSize + radius;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
  }

  void main() {
    vec2 p = (vUv - 0.5) * vec2(1.0, 1.0);
    float d = roundedBox(p, vec2(0.39, 0.47), 0.12);
    float inner = 1.0 - smoothstep(-0.008, 0.012, d);
    float outer = 1.0 - smoothstep(0.025, 0.075, d);
    float rim = 1.0 - smoothstep(-0.018, 0.012, d) * outer;

    vec2 flowUv = p * vec2(3.0, 3.8);
    float t = uTime * 0.16;
    float warp = fbm(flowUv * 2.0 + vec2(t, -t * 0.7));
    vec2 warped = flowUv + vec2(warp * 1.4, -warp * 0.9);
    float clouds = fbm(warped * 2.2 + vec2(-t * 1.7, t));
    float veins = fbm(warped * 5.0 - t * 0.55);
    float pulse = 0.5 + 0.5 * sin(uTime * 1.4 + warp * 8.0);

    // Une onde circulaire part du centre toutes les secondes.
    float wavePhase = mod(uTime, 1.0);
    float waveRadius = wavePhase * 0.58;
    float radialDistance = length(p * vec2(0.92, 0.92));
    float waveWidth = 0.018;
    float waveRing = exp(-pow((radialDistance - waveRadius) / waveWidth, 2.0));
    float waveFade = 1.0 - smoothstep(0.72, 1.0, wavePhase);
    float circularWave = waveRing * waveFade * inner;

    vec3 deep = vec3(0.005, 0.035, 0.025);
    vec3 emerald = vec3(0.015, 0.48, 0.12);
    vec3 lime = vec3(0.32, 1.0, 0.12);
    vec3 cyan = vec3(0.02, 0.85, 0.62);

    vec3 energy = mix(deep, emerald, smoothstep(0.18, 0.78, clouds));
    energy = mix(energy, lime, smoothstep(0.62, 0.88, veins) * 0.72);
    energy = mix(energy, cyan, smoothstep(0.72, 0.96, warp) * 0.58);
    float centerShade = 1.0 - smoothstep(0.05, 0.72, length(p * vec2(0.9, 0.75)));
    energy += vec3(0.025, 0.13, 0.035) * centerShade;
    energy *= 0.78 + pulse * 0.22;

    float edgeGlow = exp(-abs(d) * 42.0);
    vec3 rimColor = mix(lime, cyan, smoothstep(-0.35, 0.45, p.x));
    vec3 color = energy * inner;
    color += rimColor * (edgeGlow * 1.8 + outer * 0.12);
    color += mix(vec3(0.12, 1.0, 0.28), vec3(0.08, 0.95, 0.9), wavePhase) * circularWave * 1.7;
    float alpha = max(inner * 0.98, outer * edgeGlow * 0.95);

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
