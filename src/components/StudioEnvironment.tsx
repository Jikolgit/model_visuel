import { Environment, Lightformer } from '@react-three/drei'

/**
 * Studio virtuel : des « bandes » lumineuses servent de sources pour les
 * réflexions. C'est ce qui fait lire un matériau chromé (les reflets allongés
 * sur les carénages). Aucun HDR à télécharger : tout est généré localement.
 */
export default function StudioEnvironment() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#0a0d12']} />

      {/* Plafond lumineux : reflet large sur le dessus du réservoir */}
      <Lightformer
        intensity={7}
        position={[0, 7, 0]}
        rotation-x={Math.PI / 2}
        scale={[14, 14, 1]}
      />

      {/* Bandes latérales : les « néons » de studio */}
      <Lightformer
        intensity={4}
        position={[-7, 2.5, 0]}
        rotation-y={Math.PI / 2}
        scale={[12, 2.5, 1]}
        color="#dfe8ff"
      />
      <Lightformer
        intensity={4}
        position={[7, 2.5, 0]}
        rotation-y={-Math.PI / 2}
        scale={[12, 2.5, 1]}
        color="#ffffff"
      />

      {/* Contre-jour froid pour détacher la silhouette */}
      <Lightformer
        intensity={2.5}
        position={[0, 3, -8]}
        scale={[10, 6, 1]}
        color="#8aa4ff"
      />

      {/* Sol sombre : évite un reflet blanc sous la moto */}
      <Lightformer
        intensity={0.5}
        position={[0, -3, 0]}
        rotation-x={-Math.PI / 2}
        scale={[16, 16, 1]}
        color="#20242c"
      />
    </Environment>
  )
}
