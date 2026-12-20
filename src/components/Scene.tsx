import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls, TransformControls } from '@react-three/drei'
import { button, levaStore, useControls } from 'leva'
import { DirectionalLight, Euler, Object3D, Vector3 } from 'three'
import type { Mesh } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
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
  const controls = useThree((state) => state.controls) as OrbitControlsImpl | undefined
  const invalidate = useThree((state) => state.invalidate)

  const { modelId } = useControls('Modèle', {
    modelId: {
      value: DEFAULT_MODEL.label,
      options: MODELS.map((m) => m.label),
      label: 'Choisir',
    },
  }, { collapsed: true })

  const selected: ModelEntry =
    MODELS.find((m) => m.label === modelId || m.id === modelId) ?? DEFAULT_MODEL

  const {
    intensity,
    ambient,
    fill,
    point,
    lightX,
    lightY,
    lightZ,
    rotX,
    rotY,
    rotZ,
    shadow,
    showLight,
    gizmoMode,
  } = useControls(
    'Lumière',
    {
      intensity: {
        value: 1,
        min: 0,
        max: 2,
        step: 0.05,
        label: 'Intensité',
        hint: 'Multiplie toutes les lumières directes (0 = éteintes, reflets conservés)',
      },
      ambient: {
        value: 0.25,
        min: 0,
        max: 2,
        step: 0.05,
        label: 'Ambiance',
        hint: 'Lumière globale qui éclaire aussi les ombres. Baisser = ombre plus sombre/visible.',
      },
      fill: {
        value: 0.9,
        min: 0,
        max: 3,
        step: 0.05,
        label: 'Contre-jour',
        hint: 'Remplissage bleu arrière. Baisser = ombre plus contrastée.',
      },
      point: {
        value: 8,
        min: 0,
        max: 30,
        step: 0.5,
        label: 'Point',
        hint: 'Lumière frontale ponctuelle. Baisser = ombre plus visible.',
      },
      lightX: { value: 6, min: -30, max: 30, step: 0.5, label: 'Position X' },
      lightY: { value: 12, min: 1, max: 40, step: 0.5, label: 'Position Y' },
      lightZ: { value: 8, min: -30, max: 30, step: 0.5, label: 'Position Z' },
      rotX: { value: -55, min: -180, max: 180, step: 1, label: 'Rotation X (°)' },
      rotY: { value: 35, min: -180, max: 180, step: 1, label: 'Rotation Y (°)' },
      rotZ: { value: 0, min: -180, max: 180, step: 1, label: 'Rotation Z (°)' },
      shadow: {
        value: true,
        label: 'Ombre portée',
        hint: 'Ombre réelle projetée par la lumière principale (visible sur le sol)',
      },
      showLight: {
        value: true,
        label: 'Afficher la source',
        hint: 'Affiche un cube à la position de la lumière et une ligne de direction',
      },
      gizmoMode: {
        value: 'Position',
        options: ['Position', 'Rotation'],
        label: 'Gizmo',
        hint: 'Position = déplacer la source · Rotation = orienter la lumière',
      },
      'Cadrer la source': button(() => {
        // On place la caméra « derrière » la source par rapport à la direction
        // de vue actuelle, pour que le cube et le gizmo soient au centre.
        const target = new Vector3(lightX, lightY, lightZ)
        const viewDir = new Vector3()
        camera.getWorldDirection(viewDir)
        const distance = Math.max(6, camera.position.distanceTo(target))
        camera.position.copy(target.clone().addScaledVector(viewDir, -distance))
        camera.lookAt(target)
        if (controls) {
          controls.target.copy(target)
          controls.update()
        }
        invalidate()
      }),
    }, { collapsed: true })

  const { floor, wallBack, wallLeft, wallRight, wallColor, floorColor, size, scale, wallHeight } =
    useControls('Studio', {
      floor: { value: false, label: 'Sol' },
      wallBack: { value: false, label: 'Mur fond' },
      wallLeft: { value: false, label: 'Mur gauche' },
      wallRight: { value: false, label: 'Mur droit' },
      size: { value: 60, min: 10, max: 200, step: 1, label: 'Taille sol' },
      scale: {
        value: 1,
        min: 0.25,
        max: 2,
        step: 0.05,
        label: 'Échelle sol + murs',
        hint: 'Redimensionne le sol et les murs ensemble (sans changer la hauteur des murs)',
      },
      wallHeight: { value: 30, min: 5, max: 120, step: 1, label: 'Hauteur murs' },
      floorColor: { value: '#d9d9d9', label: 'Couleur sol' },
      wallColor: { value: '#e8e8e8', label: 'Couleur murs' },
    }, { collapsed: true })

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
  }, { collapsed: true })

  const lightRef = useRef<DirectionalLight>(null!)
  const [sourceMesh, setSourceMesh] = useState<Mesh | null>(null)
  const targetObj = useMemo(() => new Object3D(), [])

  // Cible de la lumière calculée à partir de sa rotation (en degrés).
  const targetPos = useMemo(() => {
    const e = new Euler(
      (rotX * Math.PI) / 180,
      (rotY * Math.PI) / 180,
      (rotZ * Math.PI) / 180,
      'XYZ',
    )
    const dir = new Vector3(0, -1, 0).applyEuler(e).normalize()
    return new Vector3(lightX + dir.x * 15, lightY + dir.y * 15, lightZ + dir.z * 15)
  }, [lightX, lightY, lightZ, rotX, rotY, rotZ])

  useEffect(() => {
    targetObj.position.copy(targetPos)
    targetObj.updateMatrixWorld()
    if (lightRef.current) {
      lightRef.current.target = targetObj
      lightRef.current.target.updateMatrixWorld()
    }
  }, [targetObj, targetPos])

  const linePoints = useMemo(
    () => [new Vector3(lightX, lightY, lightZ), targetPos.clone()],
    [lightX, lightY, lightZ, targetPos],
  )

  // `scale` réduit/agrandit le sol et l'écartement des murs ensemble.
  const studioSize = size * scale
  const half = studioSize / 2

  // Le brouillard est normalement calibré sur le modèle ; quand le studio est
  // affiché, on l'éloigne pour que les murs aux extrémités du sol restent visibles.
  const fogBackup = useRef<{ near: number; far: number } | null>(null)
  useEffect(() => {
    fogBackup.current = null
  }, [selected.url])

  useEffect(() => {
    const fog = scene.fog as { near: number; far: number } | null
    if (!fog || !('near' in fog)) return

    if (floor || wallBack || wallLeft || wallRight) {
      if (!fogBackup.current) fogBackup.current = { near: fog.near, far: fog.far }
      fog.near = studioSize * 0.6
      fog.far = studioSize * 3
    } else if (fogBackup.current) {
      fog.near = fogBackup.current.near
      fog.far = fogBackup.current.far
      fogBackup.current = null
    }
  }, [scene, selected.url, studioSize, floor, wallBack, wallLeft, wallRight])

  return (
    <>
      <color attach="background" args={['#7a7f85']} />
      <fog attach="fog" args={['#7a7f85', 12, 24]} />

      {/* Environnement studio : nécessaire aux reflets du chrome */}
      <StudioEnvironment />

      {/* Éclairage studio */}
      <ambientLight intensity={ambient * intensity} />
      <primitive object={targetObj} />
      <directionalLight
        ref={lightRef}
        position={[lightX, lightY, lightZ]}
        intensity={2.2 * intensity}
        castShadow={shadow}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-half}
        shadow-camera-right={half}
        shadow-camera-top={half}
        shadow-camera-bottom={-half}
        shadow-camera-near={0.5}
        shadow-camera-far={120}
      />
      <directionalLight position={[-5, 3, -4]} intensity={fill * intensity} color="#7aa2ff" />
      <pointLight position={[0, 2.5, 5]} intensity={point * intensity} distance={12} />

      {/* Représentation de la source lumineuse + direction, déplaçable au gizmo */}
      {showLight && (
        <>
          {sourceMesh && (
            <TransformControls
              object={sourceMesh}
              mode={gizmoMode === 'Rotation' ? 'rotate' : 'translate'}
              size={0.8}
              onObjectChange={() => {
                const round = (v: number) => Math.round(v * 10) / 10
                if (gizmoMode === 'Rotation') {
                  const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180
                  levaStore.set(
                    {
                      'Lumière.rotX': round(wrap((sourceMesh.rotation.x * 180) / Math.PI)),
                      'Lumière.rotY': round(wrap((sourceMesh.rotation.y * 180) / Math.PI)),
                      'Lumière.rotZ': round(wrap((sourceMesh.rotation.z * 180) / Math.PI)),
                    },
                    false,
                  )
                } else {
                  const p = sourceMesh.position
                  levaStore.set(
                    {
                      'Lumière.lightX': round(p.x),
                      'Lumière.lightY': round(p.y),
                      'Lumière.lightZ': round(p.z),
                    },
                    false,
                  )
                }
              }}
            />
          )}
          <mesh
            ref={setSourceMesh}
            position={[lightX, lightY, lightZ]}
            rotation={[
              (rotX * Math.PI) / 180,
              (rotY * Math.PI) / 180,
              (rotZ * Math.PI) / 180,
            ]}
          >
            <boxGeometry args={[0.6, 0.6, 0.6]} />
            <meshBasicMaterial color="#ffd24a" />
          </mesh>
          <line>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[new Float32Array(linePoints.flatMap((p) => [p.x, p.y, p.z])), 3]}
              />
            </bufferGeometry>
            <lineBasicMaterial color="#ffd24a" />
          </line>
        </>
      )}

      {/* Studio : sol et murs (optionnels), murs placés aux extrémités du sol */}
      {floor && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]} receiveShadow>
          <planeGeometry args={[studioSize, studioSize]} />
          <meshStandardMaterial color={floorColor} roughness={0.92} metalness={0} />
        </mesh>
      )}
      {wallBack && (
        <mesh position={[0, wallHeight / 2, -half]} receiveShadow>
          <planeGeometry args={[studioSize, wallHeight]} />
          <meshStandardMaterial color={wallColor} roughness={1} metalness={0} />
        </mesh>
      )}
      {wallLeft && (
        <mesh
          position={[-half, wallHeight / 2, 0]}
          rotation={[0, Math.PI / 2, 0]}
          receiveShadow
        >
          <planeGeometry args={[studioSize, wallHeight]} />
          <meshStandardMaterial color={wallColor} roughness={1} metalness={0} />
        </mesh>
      )}
      {wallRight && (
        <mesh
          position={[half, wallHeight / 2, 0]}
          rotation={[0, -Math.PI / 2, 0]}
          receiveShadow
        >
          <planeGeometry args={[studioSize, wallHeight]} />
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
