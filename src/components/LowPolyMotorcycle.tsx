import { Shape } from 'three'

const bodyShape = new Shape()
bodyShape.moveTo(-1.28, 0.92)
bodyShape.lineTo(-0.82, 1.18)
bodyShape.lineTo(-0.28, 1.12)
bodyShape.lineTo(0.22, 0.83)
bodyShape.lineTo(0.76, 0.75)
bodyShape.lineTo(1.12, 0.92)
bodyShape.lineTo(0.95, 0.54)
bodyShape.lineTo(0.48, 0.43)
bodyShape.lineTo(-0.35, 0.53)
bodyShape.lineTo(-0.92, 0.64)
bodyShape.closePath()

const frontCowl = new Shape()
frontCowl.moveTo(0.38, 1.72)
frontCowl.lineTo(0.76, 1.61)
frontCowl.lineTo(1.05, 1.12)
frontCowl.lineTo(0.84, 0.88)
frontCowl.lineTo(0.42, 1.02)
frontCowl.lineTo(0.24, 1.35)
frontCowl.closePath()

const seatShape = new Shape()
seatShape.moveTo(-1.12, 1.34)
seatShape.lineTo(-0.88, 1.47)
seatShape.lineTo(-0.22, 1.42)
seatShape.lineTo(0.05, 1.25)
seatShape.lineTo(-0.05, 1.17)
seatShape.lineTo(-0.84, 1.22)
seatShape.closePath()

function Panel({ shape, color, z = 0.13, depth = 0.12 }: {
  shape: Shape
  color: string
  z?: number
  depth?: number
}) {
  return (
    <mesh position={[0, 0, z]} castShadow>
      <extrudeGeometry args={[shape, { depth, bevelEnabled: false, curveSegments: 1 }]} />
      <meshStandardMaterial color={color} flatShading roughness={0.78} />
    </mesh>
  )
}

function Bar({ x, y, length, angle, z = 0, color = '#252a30', thickness = 0.045 }: {
  x: number; y: number; length: number; angle: number; z?: number; color?: string; thickness?: number
}) {
  return (
    <mesh position={[x, y, z]} rotation={[0, 0, angle]}>
      <boxGeometry args={[length, thickness, thickness]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  )
}

function Wheel({ x, z = 0 }: { x: number; z?: number }) {
  const y = 0.48
  return (
    <group position={[x, y, z]}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.39, 0.085, 5, 12]} />
        <meshStandardMaterial color="#101216" roughness={1} flatShading />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.295, 0.026, 4, 10]} />
        <meshStandardMaterial color="#737b82" metalness={0.55} roughness={0.55} flatShading />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.075, 0.075, 0.18, 8]} />
        <meshStandardMaterial color="#aeb5ba" metalness={0.65} roughness={0.45} />
      </mesh>
      {Array.from({ length: 6 }, (_, i) => {
        const angle = (i / 6) * Math.PI * 2
        const mid = 0.19
        return (
          <mesh key={i} position={[Math.cos(angle) * mid, Math.sin(angle) * mid, 0.015]} rotation={[0, 0, angle]}>
            <boxGeometry args={[0.25, 0.018, 0.025]} />
            <meshStandardMaterial color="#9ba2a8" metalness={0.5} roughness={0.5} />
          </mesh>
        )
      })}
      <mesh position={[0, 0, 0.105]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.19, 0.018, 4, 12]} />
        <meshStandardMaterial color="#c1c6ca" metalness={0.7} roughness={0.4} />
      </mesh>
      {x > 0 && (
        <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.145, 0.145, 0.012, 12]} />
          <meshStandardMaterial color="#bfc5c9" metalness={0.75} roughness={0.38} />
        </mesh>
      )}
    </group>
  )
}

export default function LowPolyMotorcycle() {
  return (
    <group position={[0, 0, 0]} rotation={[0, 0.04, 0]}>
      <Wheel x={-1.05} />
      <Wheel x={1.05} />

      {/* Main frame and lower chassis */}
      <Bar x={-0.02} y={0.72} length={1.55} angle={-0.08} z={-0.08} thickness={0.09} />
      <Bar x={0.48} y={0.68} length={0.82} angle={-0.7} z={-0.08} thickness={0.075} />
      <Bar x={-0.66} y={0.75} length={0.75} angle={0.85} z={-0.08} thickness={0.07} />
      <Bar x={0.88} y={0.94} length={0.95} angle={1.28} z={-0.02} thickness={0.075} />
      <Bar x={0.98} y={0.75} length={0.62} angle={1.28} z={0.02} color="#4c555c" thickness={0.055} />

      {/* Angular underbone bodywork */}
      <Panel shape={bodyShape} color="#292e34" />
      <Panel shape={frontCowl} color="#353b42" z={0.28} depth={0.1} />
      <Panel shape={seatShape} color="#111317" z={0.25} depth={0.18} />

      {/* Rear tail and front fender */}
      <Bar x={-1.02} y={1.19} length={0.62} angle={0.18} z={0.22} color="#c3cbd0" thickness={0.065} />
      <Bar x={-1.27} y={1.05} length={0.22} angle={0.5} z={0.27} color="#e32932" thickness={0.11} />
      <mesh position={[1.13, 0.91, 0.2]} rotation={[0, 0, -0.12]}>
        <boxGeometry args={[0.72, 0.09, 0.22]} />
        <meshStandardMaterial color="#20252b" flatShading />
      </mesh>

      {/* Engine block, exhaust and footrest */}
      <mesh position={[-0.03, 0.62, 0.28]} rotation={[0, 0, -0.08]}>
        <icosahedronGeometry args={[0.31, 1]} />
        <meshStandardMaterial color="#555d64" metalness={0.55} roughness={0.72} flatShading />
      </mesh>
      <mesh position={[-0.12, 0.62, 0.47]}>
        <cylinderGeometry args={[0.16, 0.19, 0.08, 8]} />
        <meshStandardMaterial color="#252a2f" metalness={0.55} roughness={0.65} />
      </mesh>
      <Bar x={-0.75} y={0.57} length={0.82} angle={0} z={0.25} color="#171a1e" thickness={0.13} />
      <mesh position={[-0.78, 0.66, 0.25]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.075, 0.075, 0.66, 7]} />
        <meshStandardMaterial color="#737b82" metalness={0.6} roughness={0.5} />
      </mesh>
      <Bar x={0.05} y={0.38} length={0.52} angle={0} z={0.2} color="#171a1e" thickness={0.045} />

      {/* Rear red shock absorber */}
      <Bar x={-0.7} y={0.79} length={0.52} angle={1.15} z={0.34} color="#c92b32" thickness={0.055} />
      {Array.from({ length: 5 }, (_, i) => (
        <Bar key={i} x={-0.79 + i * 0.045} y={0.76 + i * 0.085} length={0.16} angle={1.15} z={0.38} color="#e23b42" thickness={0.025} />
      ))}

      {/* Front fork, headlamp and amber indicator */}
      <Bar x={0.95} y={0.98} length={0.92} angle={1.28} z={0.31} color="#252a30" thickness={0.075} />
      <mesh position={[0.77, 1.53, 0.4]} rotation={[0, 0, -0.38]}>
        <boxGeometry args={[0.32, 0.22, 0.12]} />
        <meshStandardMaterial color="#dce5e9" emissive="#66747a" emissiveIntensity={0.15} flatShading />
      </mesh>
      <mesh position={[0.91, 1.13, 0.43]}>
        <sphereGeometry args={[0.075, 6, 5]} />
        <meshStandardMaterial color="#ff9d18" emissive="#8d4200" emissiveIntensity={0.2} flatShading />
      </mesh>

      {/* Handlebar and mirrors */}
      <Bar x={0.55} y={1.72} length={0.62} angle={0.22} z={0.25} color="#171a1e" thickness={0.055} />
      <Bar x={0.79} y={1.9} length={0.42} angle={1.08} z={0.25} color="#171a1e" thickness={0.035} />
      <Bar x={0.91} y={2.08} length={0.3} angle={0.15} z={0.25} color="#171a1e" thickness={0.03} />
      <mesh position={[0.93, 2.17, 0.25]} rotation={[0, 0, 0.1]}>
        <icosahedronGeometry args={[0.12, 1]} />
        <meshStandardMaterial color="#16191e" flatShading />
      </mesh>
      <mesh position={[0.37, 1.99, 0.25]} rotation={[0, 0, 0.2]}>
        <icosahedronGeometry args={[0.105, 1]} />
        <meshStandardMaterial color="#171a1e" flatShading />
      </mesh>
      <Bar x={0.36} y={1.84} length={0.35} angle={1.2} z={0.24} color="#171a1e" thickness={0.025} />

      {/* Small red brand accent */}
      <Bar x={0.58} y={1.29} length={0.22} angle={-0.65} z={0.4} color="#df3038" thickness={0.055} />
    </group>
  )
}
