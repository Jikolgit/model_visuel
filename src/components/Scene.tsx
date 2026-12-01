import { Suspense } from 'react'
import { OrbitControls } from '@react-three/drei'
import Model, { type MaterialMode } from './Model'

/** Éclairage identique à celui du jeu CTNRACER (src/main.js : hémisphère 1,2 + soleil 2 en (5, 10, 5)). */
type SceneProps = { materialMode: MaterialMode; wireframe: boolean }\n\nexport default function Scene({ materialMode, wireframe }: SceneProps) {
  return (
    <>
      <color attach="background" args={['#7a7f85']} />
      <fog attach="fog" args={['#7a7f85', 12, 24]} />

      {/* Lumière ambiante diffuse : mêmes intensité et couleurs que dans le jeu. */}
      <hemisphereLight args={[0xffffff, 0x444444, 1.2]} />

      {/* Lumière principale : même position et même intensité que dans le jeu. */}
      <directionalLight
        color={0xffffff}
        intensity={2}
        position={[5, 10, 5]}
      />

      <Suspense fallback={null}>
        <Model materialMode={materialMode} wireframe={wireframe} />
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
