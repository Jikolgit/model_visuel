import { Suspense, useEffect, useRef } from 'react'
import { OrbitControls, useHelper } from '@react-three/drei'
import {
  DirectionalLightHelper,
  HemisphereLightHelper,
  type DirectionalLight,
  type HemisphereLight,
} from 'three'
import Model, { type MaterialMode, type ModelId } from './Model'

type SceneProps = {
  modelId: ModelId
  materialMode: MaterialMode
  wireframe: boolean
  lightsEnabled: boolean
  lightDebug: boolean
}

function StudioLights({ enabled, debug }: { enabled: boolean; debug: boolean }) {
  const hemisphereRef = useRef<HemisphereLight>(null!)
  const keyRef = useRef<DirectionalLight>(null!)
  const fillRef = useRef<DirectionalLight>(null!)
  const rimRef = useRef<DirectionalLight>(null!)

  const hemisphereHelper = useHelper(hemisphereRef, HemisphereLightHelper, 1)
  const keyHelper = useHelper(keyRef, DirectionalLightHelper, 1, '#fff0a6')
  const fillHelper = useHelper(fillRef, DirectionalLightHelper, 1, '#8ab4ff')
  const rimHelper = useHelper(rimRef, DirectionalLightHelper, 1, '#ff9b72')

  useEffect(() => {
    ;[hemisphereHelper, keyHelper, fillHelper, rimHelper].forEach((helper) => {
      if (helper.current) helper.current.visible = enabled && debug
    })
  }, [enabled, debug, hemisphereHelper, keyHelper, fillHelper, rimHelper])

  return (
    <>
      <hemisphereLight
        ref={hemisphereRef}
        color={0xffffff}
        groundColor={0x777777}
        intensity={enabled ? 1.6 : 0}
      />
      <directionalLight
        ref={keyRef}
        color={0xffffff}
        intensity={enabled ? 3 : 0}
        position={[5, 8, 5]}
      />
      <directionalLight
        ref={fillRef}
        color={0xffffff}
        intensity={enabled ? 1.2 : 0}
        position={[-5, 4, -3]}
      />
      <directionalLight
        ref={rimRef}
        color={0xffffff}
        intensity={enabled ? 0.8 : 0}
        position={[0, 5, -6]}
      />
    </>
  )
}

export default function Scene({
  modelId,
  materialMode,
  wireframe,
  lightsEnabled,
  lightDebug,
}: SceneProps) {
  return (
    <>
      <color attach="background" args={['#7a7f85']} />
      <fog attach="fog" args={['#7a7f85', 12, 24]} />

      <StudioLights enabled={lightsEnabled} debug={lightDebug} />

      {modelId === 'cube' ? (
        <mesh position={[0, 0.65, 0]} castShadow>
          <boxGeometry args={[1.3, 1.3, 1.3]} />
          {materialMode === 'basic' && <meshBasicMaterial color="#4f83ff" wireframe={wireframe} />}
          {materialMode === 'standard' && (
            <meshStandardMaterial color="#4f83ff" roughness={0.65} metalness={0.1} wireframe={wireframe} />
          )}
          {materialMode === 'toon' && <meshToonMaterial color="#4f83ff" wireframe={wireframe} />}
          {materialMode === 'matcap' && <meshMatcapMaterial color="#4f83ff" wireframe={wireframe} />}
        </mesh>
      ) : (
        <Suspense fallback={null}>
          <Model key={modelId} modelId={modelId} materialMode={materialMode} wireframe={wireframe} />
        </Suspense>
      )}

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
