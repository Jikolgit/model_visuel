import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import type { Mesh } from 'three'

/**
 * Scène de démonstration : un cube au centre, éclairage studio
 * et caméra orbitale. Les futurs modèles 3D viendront remplacer
 * le cube (chargement GLTF/GLB via useGLTF de drei).
 */
export default function Scene() {
  const cube = useRef<Mesh>(null)

  useFrame((_, delta) => {
    if (cube.current) cube.current.rotation.y += delta * 0.35
  })

  return (
    <>
      <color attach="background" args={['#0a0d12']} />
      <fog attach="fog" args={['#0a0d12', 14, 26]} />

      {/* Éclairage studio */}
      <ambientLight intensity={0.45} />
      <directionalLight
        position={[5, 8, 5]}
        intensity={2.4}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-6, 4, -5]} intensity={0.8} color="#7aa2ff" />
      <pointLight position={[0, 4, 6]} intensity={10} distance={14} />

      {/* Cube central */}
      <group position={[0, 0.9, 0]}>
        <mesh ref={cube} castShadow receiveShadow>
          <boxGeometry args={[1.5, 1.5, 1.5]} />
          <meshStandardMaterial color="#8aa4ff" metalness={0.35} roughness={0.22} />
        </mesh>
      </group>

      {/* Ombre douce au sol */}
      <ContactShadows
        position={[0, 0, 0]}
        opacity={0.55}
        scale={14}
        blur={2.8}
        far={6}
        resolution={512}
        color="#000000"
      />

      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={3}
        maxDistance={14}
        minPolarAngle={0.2}
        maxPolarAngle={Math.PI / 2 - 0.05}
        enableDamping
      />
    </>
  )
}
