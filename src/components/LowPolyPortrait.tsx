import { useMemo } from 'react'
import { BufferAttribute, BufferGeometry, Color, DoubleSide } from 'three'

function makeFaceGeometry() {
  const positions: number[] = []
  const colors: number[] = []
  const indices: number[] = []
  const nx = 18
  const ny = 22
  const skin = new Color('#874d3e')
  const light = new Color('#bd8068')
  const shadow = new Color('#57372f')

  for (let j = 0; j <= ny; j++) {
    const v = j / ny
    const y = 0.98 - v * 1.9
    const jaw = 0.76 + 0.24 * Math.min(1, v * 1.8)
    const width = 0.66 * jaw * (0.96 + 0.04 * Math.sin(v * Math.PI))
    for (let i = 0; i <= nx; i++) {
      const u = i / nx
      const x = (u * 2 - 1) * width
      const eyeY = 0.25
      const eyeZ = Math.exp(-((Math.abs(x) - 0.27) ** 2 / 0.018 + (y - eyeY) ** 2 / 0.012))
      const cheek = Math.exp(-((Math.abs(x) - 0.39) ** 2 / 0.045 + (y + 0.05) ** 2 / 0.08))
      const nose = Math.exp(-(x * x / 0.012 + (y + 0.02) ** 2 / 0.12))
      const mouth = Math.exp(-(x * x / 0.045 + (y + 0.42) ** 2 / 0.008))
      const z = 0.24 + nose * 0.16 + cheek * 0.045 + eyeZ * -0.035 + mouth * 0.018
      positions.push(x, y, z)

      const tone = skin.clone()
      tone.lerp(light, Math.max(0, Math.min(0.42, 0.18 + y * 0.12 + cheek * 0.17 + nose * 0.16)))
      tone.lerp(shadow, Math.max(0, eyeZ * 0.2 + mouth * 0.08))
      colors.push(tone.r, tone.g, tone.b)
    }
  }

  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i
      const b = a + 1
      const c = a + nx + 1
      const d = c + 1
      if ((i + j) % 2 === 0) indices.push(a, c, b, b, c, d)
      else indices.push(a, c, d, a, d, b)
    }
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function Facet({ position, scale, color, rotation = [0, 0, 0] }: {
  position: [number, number, number]
  scale: [number, number, number]
  color: string
  rotation?: [number, number, number]
}) {
  return (
    <mesh position={position} scale={scale} rotation={rotation}>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color={color} flatShading roughness={0.92} />
    </mesh>
  )
}

export default function LowPolyPortrait() {
  const faceGeometry = useMemo(() => makeFaceGeometry(), [])

  return (
    <group position={[0, 1.45, 0]} rotation={[0, 0.12, 0]}>
      {/* Neck and black shirt silhouette */}
      <Facet position={[0, -1.05, -0.02]} scale={[0.36, 0.62, 0.32]} color="#925b4b" />
      <mesh position={[0, -1.58, -0.02]} scale={[1.18, 0.48, 0.42]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#10141b" flatShading roughness={1} />
      </mesh>

      {/* Low-poly face surface with triangular color facets */}
      <mesh geometry={faceGeometry}>
        <meshStandardMaterial vertexColors flatShading side={DoubleSide} roughness={0.96} />
      </mesh>

      {/* Ears */}
      <Facet position={[-0.68, -0.02, 0.12]} scale={[0.16, 0.25, 0.11]} color="#925b4b" />
      <Facet position={[0.68, -0.02, 0.12]} scale={[0.16, 0.25, 0.11]} color="#925b4b" />

      {/* Short dark haircut */}
      <mesh position={[0, 0.72, -0.015]} scale={[0.67, 0.34, 0.31]} rotation={[0, 0, -0.05]}>
        <icosahedronGeometry args={[1, 2]} />
        <meshStandardMaterial color="#101014" flatShading roughness={1} />
      </mesh>
      <mesh position={[-0.47, 0.55, 0.045]} scale={[0.19, 0.35, 0.2]} rotation={[0, 0, 0.18]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#111116" flatShading />
      </mesh>

      {/* Eye sockets, whites and dark irises */}
      {[-0.27, 0.27].map((x) => (
        <group key={x} position={[x, 0.25, 0.29]}>
          <Facet position={[0, 0, 0]} scale={[0.17, 0.085, 0.055]} color="#3d2926" />
          <Facet position={[0, -0.005, 0.045]} scale={[0.115, 0.052, 0.035]} color="#eee4d7" />
          <Facet position={[0.012, -0.005, 0.078]} scale={[0.043, 0.047, 0.025]} color="#171719" />
          <Facet position={[0.02, 0.005, 0.098]} scale={[0.012, 0.014, 0.009]} color="#ffffff" />
          <Facet position={[0, 0.105, 0.005]} scale={[0.19, 0.045, 0.06]} color="#30201e" rotation={[0, 0, x < 0 ? -0.12 : 0.12]} />
        </group>
      ))}

      {/* Nose bridge and tip */}
      <Facet position={[0, 0.02, 0.37]} scale={[0.105, 0.25, 0.13]} color="#a96d58" />
      <Facet position={[0, -0.12, 0.43]} scale={[0.14, 0.085, 0.1]} color="#bd8068" />
      <Facet position={[-0.095, -0.15, 0.39]} scale={[0.055, 0.035, 0.045]} color="#59372f" />
      <Facet position={[0.095, -0.15, 0.39]} scale={[0.055, 0.035, 0.045]} color="#59372f" />

      {/* Lips and short chin beard */}
      <Facet position={[0, -0.43, 0.285]} scale={[0.2, 0.055, 0.045]} color="#603b37" />
      <Facet position={[0, -0.475, 0.29]} scale={[0.16, 0.035, 0.04]} color="#b97870" />
      <Facet position={[0, -0.72, 0.19]} scale={[0.28, 0.09, 0.12]} color="#171719" />
      <Facet position={[0, -0.79, 0.18]} scale={[0.19, 0.055, 0.09]} color="#171719" />
    </group>
  )
}
