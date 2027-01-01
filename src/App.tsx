import { Canvas } from '@react-three/fiber'
import { Leva } from 'leva'
import { useProgress } from '@react-three/drei'
import { useCallback, useEffect, useState } from 'react'
import Scene from './components/Scene'
import Sidebar from './components/Sidebar'

function LoadingScreen() {
  const { active, progress } = useProgress()
  if (!active) return null

  const value = Math.round(progress)
  return (
    <div className="loading" role="status" aria-live="polite">
      <div className="loading-card">
        <div className="loading-track">
          <span className="loading-bar" style={{ width: `${value}%` }} />
        </div>
        <span className="loading-text">Chargement du modèle · {value} %</span>
      </div>
    </div>
  )
}

function formatTime(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

/** Composant isolé : le tick du chronomètre ne re-rend jamais App ni la scène. */
function RecordingTimer({ active }: { active: boolean }) {
  const [seconds, setSeconds] = useState(0)

  useEffect(() => {
    if (!active) {
      setSeconds(0)
      return
    }
    const start = Date.now()
    setSeconds(0)
    const id = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - start) / 1000))
    }, 250)
    return () => window.clearInterval(id)
  }, [active])

  if (!active) return null
  return (
    <div className="recording-timer" aria-live="polite">
      <span className="recording-dot" aria-hidden="true" />
      {formatTime(seconds)}
    </div>
  )
}

// Références stables : évite de reconfigurer le Canvas à chaque rendu de App.
const CAMERA_CONFIG = { position: [3.2, 1.9, 3.6] as [number, number, number], fov: 42 }
const GL_CONFIG = { preserveDrawingBuffer: true, alpha: true }

export default function App() {
  const [transparentBg, setTransparentBg] = useState(true)
  const [capture, setCapture] = useState<(() => void) | null>(null)
  const [recordControls, setRecordControls] = useState<{ start: () => void; stop: () => void } | null>(null)
  const [recording, setRecording] = useState(false)

  const registerCapture = useCallback((handler: () => void) => {
    setCapture(() => handler)
  }, [])

  const registerRecording = useCallback((start: () => void, stop: () => void) => {
    setRecordControls({ start, stop })
  }, [])

  const handleRecordingChange = useCallback((value: boolean) => {
    setRecording(value)
  }, [])

  return (
    <div className="app">
      <main className={`viewport${recording ? ' is-recording' : ''}`}>
        <Canvas flat shadows="percentage" dpr={[1, 2]} camera={CAMERA_CONFIG} gl={GL_CONFIG}>
          <Scene
            transparentBg={transparentBg}
            onCaptureReady={registerCapture}
            onRecordingReady={registerRecording}
            onRecordingChange={handleRecordingChange}
          />
        </Canvas>

        <RecordingTimer active={recording} />

        <LoadingScreen />

        <div className="capture-controls" aria-label="Capture et enregistrement">
          <button
            type="button"
            className="capture-button"
            onClick={() => capture?.()}
            aria-label="Prendre une photo PNG"
            title="Prendre une photo PNG"
            disabled={!capture}
          >
            <svg viewBox="0 0 512 512" aria-hidden="true">
              <path
                className="camera-body"
                d="M30 180c0-32 26-58 58-58h60l22-48c8-18 26-30 46-30h80c20 0 38 12 46 30l22 48h60c32 0 58 26 58 58v238c0 32-26 58-58 58H88c-32 0-58-26-58-58z"
              />
              <path className="camera-top" d="M30 180h452v62H30z" />
              <circle className="camera-ring" cx="256" cy="294" r="112" />
              <circle className="camera-lens" cx="256" cy="294" r="72" />
              <circle className="camera-glint" cx="226" cy="264" r="20" />
              <rect className="camera-viewfinder" x="300" y="98" width="92" height="48" rx="16" />
              <circle className="camera-small-lens" cx="102" cy="388" r="30" />
            </svg>
          </button>

          <button
            type="button"
            className="record-button"
            onClick={() => {
              if (recording) recordControls?.stop()
              else recordControls?.start()
            }}
            aria-label={recording ? "Arrêter l'enregistrement" : 'Enregistrer une vidéo'}
            title={recording ? "Arrêter l'enregistrement" : 'Enregistrer une vidéo'}
            aria-pressed={recording}
            disabled={!recordControls}
          >
            <img src={recording ? '/stop.png' : '/play.png'} alt="" aria-hidden="true" />
          </button>

          <label className="capture-transparent">
            <input
              type="checkbox"
              checked={transparentBg}
              onChange={(event) => setTransparentBg(event.target.checked)}
            />
            <span>Fond transparent</span>
          </label>
        </div>
      </main>

      <Sidebar />
      {/* Leva ne sert plus qu’à stocker les réglages : son panneau flottant est masqué. */}
      <Leva hidden />
    </div>
  )
}
