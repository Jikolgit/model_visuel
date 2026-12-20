import { Suspense } from 'react'
import { useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { button, useControls } from 'leva'
import Model, { DEFAULT_MODEL, MODELS, type ModelEntry } from './Model'
import StudioEnvironment from './StudioEnvironment'

/**
 * Scène studio : le modèle est posé au centre, éclairé par une
 * lumière principale + un contre-jour froid, avec une ombre douce.
 */
export default function Scene() {
  const gl = useThree((state) => state.gl)
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)

  const { modelId } = useControls('Modèle', {
    modelId: {
      value: DEFAULT_MODEL.label,
      options: MODELS.map((m) => m.label),
      label: 'Choisir',
    },
  })

  const selected: ModelEntry =
    MODELS.find((m) => m.label === modelId || m.id === modelId) ?? DEFAULT_MODEL

  const { intensity, lightX, lightY, lightZ, shadow } = useControls('Lumière', {
    intensity: {
      value: 1,
      min: 0,
      max: 2,
      step: 0.05,
      label: 'Intensité',
      hint: '0 = lumières directes éteintes (reflets conservés)',
    },
    lightX: { value: 4, min: -30, max: 30, step: 0.5, label: 'Position X' },
    lightY: { value: 8, min: 1, max: 40, step: 0.5, label: 'Position Y' },
    lightZ: { value: 6, min: -30, max: 30, step: 0.5, label: 'Position Z' },
    shadow: {
      value: true,
      label: 'Ombre portée',
      hint: 'Ombre réelle projetée par la lumière principale (visible sur le sol)',
    },
  })

  const { floor, wallBack, wallSide, wallColor, floorColor } = useControls('Studio', {
    floor: { value: false, label: 'Sol' },
    wallBack: { value: false, label: 'Mur fond' },
    wallSide: { value: false, label: 'Mur côté' },
    floorColor: { value: '#d9d9d9', label: 'Couleur sol' },
    wallColor: { value: '#e8e8e8', label: 'Couleur murs' },
  })

  const { transparentBg } = useControls('Capture', {
    transparentBg: {
      value: true,
      label: 'Fond transparent',
      hint: 'Désactive le fond gris pour un PNG transparent (idéal CGTrader)',
    },
    'Prendre une photo': button(() => {
      const prevBackground = scene.background
      const prevFog = scene.fog

      if (transparentBg) {
        scene.background = null
        scene.fog = null
      }

      gl.render(scene, camera)
      const dataUrl = gl.domElement.toDataURL('image/png')

      scene.background = prevBackground
      scene.fog = prevFog
      gl.render(scene, camera)

      const link = document.createElement('a')
      link.href = dataUrl
      link.download = `${selected.id}_${Date.now()}.png`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }),
  })

  return (
    <>
      <color attach="background" args={['#7a7f85']} />
      <fog attach="fog" args={['#7a7f85', 12, 24]} />

      {/* Environnement studio : nécessaire aux reflets du chrome */}
      <StudioEnvironment />

      {/* Éclairage studio */}
      <ambientLight intensity={0.25 * intensity} />
      <directionalLight
        position={[lightX, lightY, lightZ]}
        intensity={2.2 * intensity}
        castShadow={shadow}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-camera-near={0.5}
        shadow-camera-far={80}
      />
      <directionalLight
        position={[-5, 3, -4]}
        intensity={0.9 * intensity}
        color="#7aa2ff"
      />
      <pointLight position={[0, 2.5, 5]} intensity={8 * intensity} distance={12} />

      {/* Studio : sol et murs (optionnels) */}
      {floor && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow>
          <planeGeometry args={[120, 120]} />
          <meshStandardMaterial color={floorColor} roughness={0.92} metalness={0} />
        </mesh>
      )}
      {wallBack && (
        <mesh position={[0, 20, -12]} receiveShadow castShadow>
          <planeGeometry args={[120, 80]} />
          <meshStandardMaterial color={wallColor} roughness={1} metalness={0} />
        </mesh>
      )}
      {wallSide && (
        <mesh position={[-12, 20, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow castShadow>
          <planeGeometry args={[120, 80]} />
          <meshStandardMaterial color={wallColor} roughness={1} metalness={0} />
        </mesh>
      )}

      {/* Modèle */}
      <Suspense fallback={null}>
        <Model key={selected.url} url={selected.url} />
      </Suspense>

      {/* Ombre douce au sol (masquée quand le vrai sol + ombre portée sont actifs) */}
      {!floor && (
        <ContactShadows
          position={[0, 0, 0]}
          opacity={0.6}
          scale={8}
          blur={2.4}
          far={3}
          resolution={512}
          color="#000000"
        />
      )}

      <OrbitControls
        makeDefault
        target={[0, 0.55, 0]}
        enablePan
        minDistance={0.5}
        maxDistance={200}
        minPolarAngle={0.05}
        maxPolarAngle={Math.PI / 2 - 0.01}
        enableDamping
      />
    </>
  )
}
