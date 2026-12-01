import { Suspense } from 'react'
import { OrbitControls } from '@react-three/drei'
import Model from './Model'

/** Éclairage repris du visualisateur /modeles de CTNRACER. */
export default function Scene() {
  return (
    <>
      <color attach="background" args={['#7a7f85']} />
      <fog attach="fog" args={['#7a7f85', 12, 24]} />

      {/* Lumière ambiante diffuse : même intensité et mêmes couleurs que CTNRACER. */}
      <hemisphereLight args={[0xffffff, 0x444444, 1.2]} />

      {/* Lumière principale : même position et même intensité que le visualisateur CTNRACER. */}
      <directionalLight
        color={0xffffff}
        intensity={2}
        position={[3, 6, 4]}
      />

      {/* Lumière secondaire de remplissage : éclaire les faces moins exposées. */}
      <directionalLight
        color={0xffffff}
        intensity={0.6}
        position={[-4, 2, -3]}
      />

      <Suspense fallback={null}>
        <Model />
      </Suspense>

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
