import { Suspense } from 'react'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import Model from './Model'
import StudioEnvironment from './StudioEnvironment'

/**
 * Scène studio : le modèle est posé au centre, éclairé par une
 * lumière principale + un contre-jour froid, avec une ombre douce.
 */
export default function Scene() {
  return (
    <>
      <color attach="background" args={['#0a0d12']} />
      <fog attach="fog" args={['#0a0d12', 12, 24]} />

      {/* Environnement studio : nécessaire aux reflets du chrome */}
      <StudioEnvironment />

      {/* Éclairage studio */}
      <ambientLight intensity={0.25} />
      <directionalLight
        position={[4, 6, 4]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-5, 3, -4]} intensity={0.9} color="#7aa2ff" />
      <pointLight position={[0, 2.5, 5]} intensity={8} distance={12} />

      {/* Modèle */}
      <Suspense fallback={null}>
        <Model />
      </Suspense>

      {/* Ombre douce au sol */}
      <ContactShadows
        position={[0, 0, 0]}
        opacity={0.6}
        scale={8}
        blur={2.4}
        far={3}
        resolution={512}
        color="#000000"
      />

      <OrbitControls
        makeDefault
        target={[0, 0.55, 0]}
        enablePan={false}
        minDistance={2.5}
        maxDistance={9}
        minPolarAngle={0.15}
        maxPolarAngle={Math.PI / 2 - 0.04}
        enableDamping
      />
    </>
  )
}
