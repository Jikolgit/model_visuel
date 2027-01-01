import { Suspense, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls, TransformControls } from '@react-three/drei'
import { button, levaStore, useControls } from 'leva'
import { Color, DirectionalLight, Euler, Object3D, Vector2, Vector3 } from 'three'
import type { Mesh, PerspectiveCamera } from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import Model, { DEFAULT_MODEL, MODELS, type ModelEntry } from './Model'

const VIDEO_WIDTH = 1280
const VIDEO_HEIGHT = 720
const VIDEO_FPS = 30
const VIDEO_BITRATE = 8_000_000
// H.264/MP4 passe par l'encodeur matériel sur la plupart des PC (beaucoup plus
// fluide que VP9 logiciel) ; WebM/VP9 reste en secours.
const VIDEO_MIMES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4',
  'video/webm;codecs=vp9',
  'video/webm',
]

type CanvasBackup = {
  pixelRatio: number
  width: number
  height: number
  aspect: number
}

type SceneProps = {
  onCaptureReady: (capture: () => void) => void
  onRecordingReady: (start: () => void, stop: () => void) => void
  onRecordingChange: (recording: boolean) => void
}

/**
 * Scène studio : le modèle est posé au centre, éclairé par une
 * lumière directionnelle contrôlée par le gizmo, avec une ombre douce.
 */
const Scene = memo(function Scene({
  onCaptureReady,
  onRecordingReady,
  onRecordingChange,
}: SceneProps) {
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

  // Repères d'aide : panneau « Affichage » de la barre latérale.
  const { axes, axesSize, grid } = useControls('Affichage', {
    axes: { value: true, label: 'Axes XYZ' },
    axesSize: {
      value: 2,
      min: 0.5,
      max: 20,
      step: 0.5,
      label: 'Taille axes',
      render: (get) => get('Affichage.axes'),
    },
    grid: { value: false, label: 'Grille' },
  }, { collapsed: true })

  // Actions sur la vue (panneau « Action »).
  const { autoRotate, autoRotateSpeed } = useControls('Action', {
    autoRotate: { value: false, label: 'Rotation automatique' },
    autoRotateSpeed: {
      value: 2,
      min: -10,
      max: 10,
      step: 0.1,
      label: 'Vitesse rotation',
      render: (get) => get('Action.autoRotate'),
    },
  }, { collapsed: true })

  // Capture et enregistrement : panneau « Enregistrement » de la barre latérale.
  const { transparentBg, recordHd } = useControls('Enregistrement', {
    transparentBg: { value: true, label: 'Fond transparent' },
    recordHd: {
      value: true,
      label: 'Enregistrement HD',
      hint: '1280×720 (16/9) ; désactivé = taille de la fenêtre',
    },
  }, { collapsed: true })

  const transparentBgRef = useRef(transparentBg)
  transparentBgRef.current = transparentBg
  const recordHdRef = useRef(recordHd)
  recordHdRef.current = recordHd
  const selectedIdRef = useRef(selected.id)
  selectedIdRef.current = selected.id

  const {
    intensity,
    ambientIntensity,
    lightX,
    lightY,
    lightZ,
    rotX,
    rotY,
    rotZ,
    shadow,
    shadowDensity,
    shadowSoftness,
    shadowResolution,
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
        hint: 'Multiplie la lumière directionnelle du gizmo (0 = éteinte)',
      },
      ambientIntensity: {
        value: 1.2,
        min: 0,
        max: 2,
        step: 0.05,
        label: 'Intensité ambiante',
        hint: 'Lumière ambiante uniforme qui éclaire les zones à l’ombre',
      },
      lightX: { value: 3, min: -30, max: 30, step: 0.5, label: 'Position X' },
      lightY: { value: 6, min: 1, max: 40, step: 0.5, label: 'Position Y' },
      lightZ: { value: 4, min: -30, max: 30, step: 0.5, label: 'Position Z' },
      rotX: { value: 34, min: -180, max: 180, step: 1, label: 'Rotation X (°)' },
      rotY: { value: 0, min: -180, max: 180, step: 1, label: 'Rotation Y (°)' },
      rotZ: { value: -23, min: -180, max: 180, step: 1, label: 'Rotation Z (°)' },
      shadow: {
        value: false,
        label: 'Ombre portée',
        hint: 'Ombre réelle projetée par la lumière principale (visible sur le sol)',
      },
      shadowDensity: {
        value: 0,
        min: 0,
        max: 1,
        step: 0.05,
        label: 'Densité ombre',
        hint: 'Opacité de l’ombre de contact quand aucun sol réel n’est affiché',
      },
      shadowSoftness: {
        value: 2.4,
        min: 0,
        max: 10,
        step: 0.1,
        label: 'Douceur ombre',
        hint: '0 = bord net · valeur élevée = bord plus diffus',
      },
      shadowResolution: {
        value: 2048,
        options: [512, 1024, 2048, 4096],
        label: 'Résolution ombre',
        hint: 'Plus élevé = ombre plus précise, mais plus coûteuse',
      },
      showLight: {
        value: false,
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

  const {
    floor,
    wallBack,
    wallLeft,
    wallRight,
    wallColor,
    floorColor,
    size,
    scale,
    wallHeight,
  } = useControls('Studio', {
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

  useEffect(() => {
    onCaptureReady(() => {
        const prevBackground = scene.background
        const prevFog = scene.fog

        if (transparentBgRef.current) {
          scene.background = null
          scene.fog = null
        } else {
          // Même avec un canvas alpha, une capture non transparente doit
          // toujours avoir le fond studio gris.
          scene.background = new Color('#7a7f85')
        }

      gl.render(scene, camera)
      const dataUrl = gl.domElement.toDataURL('image/png')

      scene.background = prevBackground
      scene.fog = prevFog
      gl.render(scene, camera)

      const link = document.createElement('a')
      link.href = dataUrl
      link.download = `${selectedIdRef.current}_${Date.now()}.png`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    })
  }, [camera, gl, onCaptureReady, scene])

  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const canvasBackupRef = useRef<CanvasBackup | null>(null)
  const frameTimerRef = useRef<number | null>(null)

  // Restaure la taille du canvas et l'aspect de la caméra après l'enregistrement.
  const restoreCanvas = useCallback(() => {
    const prev = canvasBackupRef.current
    if (!prev) return
    gl.setPixelRatio(prev.pixelRatio)
    gl.setSize(prev.width, prev.height, false)
    const persp = camera as PerspectiveCamera
    if ('aspect' in persp) {
      persp.aspect = prev.aspect
      persp.updateProjectionMatrix()
    }
    gl.render(scene, camera)
    canvasBackupRef.current = null
  }, [camera, gl, scene])

  const startRecording = useCallback(() => {
    if (recorderRef.current) return
    const canvas = gl.domElement as HTMLCanvasElement
    const size = gl.getSize(new Vector2())
    canvasBackupRef.current = {
      pixelRatio: gl.getPixelRatio(),
      width: size.x,
      height: size.y,
      aspect: (camera as PerspectiveCamera).aspect,
    }

    // En HD, rendu fixe en 1280x720 ; sinon on garde la taille de la fenêtre.
    // Dans les deux cas le CSS du canvas n'est pas touché (pas de ResizeObserver R3F).
    const hd = recordHdRef.current
    gl.setPixelRatio(1)
    gl.setSize(hd ? VIDEO_WIDTH : size.x, hd ? VIDEO_HEIGHT : size.y, false)
    const persp = camera as PerspectiveCamera
    if ('aspect' in persp) {
      persp.aspect = hd ? VIDEO_WIDTH / VIDEO_HEIGHT : (canvasBackupRef.current?.aspect ?? persp.aspect)
      persp.updateProjectionMatrix()
    }
    gl.render(scene, camera)

    // captureStream(0) + requestFrame() impose une cadence régulière à 30 fps :
    // le fichier n'hérite pas des à-coups du rendu (durées de frame variables).
    const stream = canvas.captureStream(0)
    const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined
    const mime = VIDEO_MIMES.find((candidate) => MediaRecorder.isTypeSupported(candidate)) ?? ''
    const recorder = new MediaRecorder(stream, {
      ...(mime ? { mimeType: mime } : {}),
      videoBitsPerSecond: VIDEO_BITRATE,
    })
    const extension = mime.startsWith('video/mp4') ? 'mp4' : 'webm'
    chunksRef.current = []
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data)
    }
    recorder.onstop = () => {
      if (frameTimerRef.current !== null) {
        window.clearInterval(frameTimerRef.current)
        frameTimerRef.current = null
      }
      stream.getTracks().forEach((t) => t.stop())
      restoreCanvas()
      const blob = new Blob(chunksRef.current, { type: mime || 'video/webm' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `${selectedIdRef.current}_${Date.now()}.${extension}`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      recorderRef.current = null
      chunksRef.current = []
      onRecordingChange(false)
    }
    recorder.start()
    // R3F rend déjà la scène en continu : on ne fait que demander une capture
    // à cadence fixe, sans ajouter un rendu GPU supplémentaire par image.
    frameTimerRef.current = window.setInterval(() => {
      track?.requestFrame()
    }, 1000 / VIDEO_FPS)
    recorderRef.current = recorder
    onRecordingChange(true)
  }, [camera, gl, onRecordingChange, restoreCanvas, scene])

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  }, [])

  useEffect(() => {
    onRecordingReady(startRecording, stopRecording)
  }, [onRecordingReady, startRecording, stopRecording])

  useEffect(() => {
    return () => {
      if (frameTimerRef.current !== null) {
        window.clearInterval(frameTimerRef.current)
        frameTimerRef.current = null
      }
      const recorder = recorderRef.current
      if (recorder && recorder.state !== 'inactive') recorder.stop()
      restoreCanvas()
    }
  }, [restoreCanvas])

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

      {/* Éclairage studio : mêmes lumières que le visualiseur de CTN Race */}
      <hemisphereLight args={[0xffffff, 0x444444]} intensity={ambientIntensity} />
      <directionalLight position={[-4, 2, -3]} intensity={0.6} />
      <primitive object={targetObj} />
      <directionalLight
        ref={lightRef}
        position={[lightX, lightY, lightZ]}
        intensity={2 * intensity}
        castShadow={shadow}
        shadow-mapSize={[shadowResolution, shadowResolution]}
        shadow-radius={shadowSoftness}
        shadow-bias={-0.0005}
        shadow-camera-left={-half}
        shadow-camera-right={half}
        shadow-camera-top={half}
        shadow-camera-bottom={-half}
        shadow-camera-near={0.5}
        shadow-camera-far={120}
      />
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

      {/* Repère XYZ (X rouge, Y vert, Z bleu) */}
      {axes && <axesHelper args={[axesSize]} position={[0, 0.004, 0]} />}

      {/* Grille de 8 m, une case tous les 50 cm */}
      {grid && <gridHelper args={[8, 16, '#33383e', '#4b5158']} position={[0, 0.002, 0]} />}

      {/* Modèle */}
      <Suspense fallback={null}>
        <Model key={selected.url} url={selected.url} />
      </Suspense>

      {/* Ombre douce au sol (masquée quand le vrai sol + ombre portée sont actifs) */}
      {!floor && shadowDensity > 0 && (
        <ContactShadows
          position={[0, 0, 0]}
          opacity={shadowDensity}
          scale={8}
          blur={shadowSoftness}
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
        autoRotate={autoRotate}
        autoRotateSpeed={autoRotateSpeed}
      />
    </>
  )
})

export default Scene
