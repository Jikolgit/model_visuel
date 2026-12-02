import { Suspense } from 'react'
import { OrbitControls } from '@react-three/drei'
import Model, { type MaterialMode, type ModelId } from './Model'

/** Éclairage studio équilibré pour comparer les matériaux des différents modèles. */
type SceneProps = { modelId: ModelId; materialMode: MaterialMode; wireframe: boolean }

export default function Scene({ modelId, materialMode, wireframe }: SceneProps) {
  return (
    <>
      <color attach="background" args={['#7a7f85']} />
      <fog attach="fog" args={['#7a7f85', 12, 24]} />

      {/* Lumière ambiante : débouche les zones qui ne font pas face à la lumière principale. */}
      <hemisphereLight
        color={0xffffff}
        groundColor={0x777777}
        intensity={1.6}
      />

      {/* Lumière principale, en hauteur et à l'avant du modèle. */}
      <directionalLight
        color={0xffffff}
        intensity={3}
        position={[5, 8, 5]}
      />

      {/* Remplissage opposé pour éviter des faces trop sombres. */}
      <directionalLight
        color={0xffffff}
        intensity={1.2}
        position={[-5, 4, -3]}
      />

      {/* Contre-jour léger pour mieux détacher les contours. */}
      <directionalLight
        color={0xffffff}
        intensity={0.8}
        position={[0, 5, -6]}
      />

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
