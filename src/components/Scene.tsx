import { Suspense } from 'react'
import { OrbitControls } from '@react-three/drei'
import Model, { type MaterialMode, type ModelId } from './Model'

/** Éclairage identique à celui du jeu CTNRACER. */
type SceneProps = { modelId: ModelId; materialMode: MaterialMode; wireframe: boolean }

export default function Scene({ modelId, materialMode, wireframe }: SceneProps) {
  return (
    <>
      <color attach="background" args={['#7a7f85']} />
      <fog attach="fog" args={['#7a7f85', 12, 24]} />

      <hemisphereLight args={[0xffffff, 0x444444, 1.2]} />
      <directionalLight color={0xffffff} intensity={2} position={[5, 10, 5]} />

      <Suspense fallback={null}>
        <Model key={modelId} modelId={modelId} materialMode={materialMode} wireframe={wireframe} />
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
