import { Suspense } from 'react'
import { OrbitControls } from '@react-three/drei'
import Model from './Model'

/**
 * Scène sans éclairage : MeshBasicMaterial affiche directement
 * les couleurs et textures du modèle sans dépendre des lumières.
 */
export default function Scene() {
  return (
    <>
      <color attach="background" args={['#7a7f85']} />
      <fog attach="fog" args={['#7a7f85', 12, 24]} />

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
