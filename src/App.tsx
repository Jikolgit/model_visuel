import { Canvas } from '@react-three/fiber'
import { useState } from 'react'
import type { MaterialMode, ModelId } from './components/Model'
import { useProgress } from '@react-three/drei'
import Scene from './components/Scene'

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

export default function App() {
  const [wireframe, setWireframe] = useState(false)
  const [materialMode, setMaterialMode] = useState<MaterialMode>('toon')
  const [modelId, setModelId] = useState<ModelId>('moto_3')
  const [lightsEnabled, setLightsEnabled] = useState(true)
  const [lightDebug, setLightDebug] = useState(false)

  return (
    <div className="app">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [3.2, 1.9, 3.6], fov: 42 }}
      >
        <Scene
          modelId={modelId}
          materialMode={materialMode}
          wireframe={wireframe}
          lightsEnabled={lightsEnabled}
          lightDebug={lightDebug}
        />
      </Canvas>

      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          Model&nbsp;Visuel
        </div>
        <span className="tag">Aperçu 3D interactif</span>
      </header>

      <footer className="hint">
        <span><kbd>Glisser</kbd> tourner</span>
        <span><kbd>Molette</kbd> zoomer</span>
      </footer>

      <LoadingScreen />

      <section className="model-gui" aria-label="Réglages du modèle 3D">
        <div className="model-switcher" role="group" aria-label="Choisir un modèle">
          <button
            type="button"
            className={modelId === 'moto_3' ? 'model-button active' : 'model-button'}
            aria-pressed={modelId === 'moto_3'}
            onClick={() => setModelId('moto_3')}
          >
            Moto 3
          </button>
          <button
            type="button"
            className={modelId === 'tricycle' ? 'model-button active' : 'model-button'}
            aria-pressed={modelId === 'tricycle'}
            onClick={() => setModelId('tricycle')}
          >
            Tricycle
          </button>
          <button
            type="button"
            className={modelId === 'motorcycle' ? 'model-button active' : 'model-button'}
            aria-pressed={modelId === 'motorcycle'}
            onClick={() => setModelId('motorcycle')}
          >
            Moto low-poly
          </button>
        </div>

        <label className="wireframe-control">
          <input type="checkbox" checked={wireframe} onChange={(event) => setWireframe(event.target.checked)} />
          <span className="custom-check" />
          Wireframe
        </label>
        <label className="wireframe-control">
          <input type="checkbox" checked={lightsEnabled} onChange={(event) => setLightsEnabled(event.target.checked)} />
          <span className="custom-check" />
          Lumières
        </label>
        <label className="wireframe-control">
          <input type="checkbox" checked={lightDebug} onChange={(event) => setLightDebug(event.target.checked)} disabled={!lightsEnabled} />
          <span className="custom-check" />
          Debug lumières
        </label>
        <label className="material-control">
          <span>Matériau</span>
          <select value={materialMode} onChange={(event) => setMaterialMode(event.target.value as MaterialMode)}>
            <option value="basic">MeshBasic</option>
            <option value="standard">MeshStandard</option>
            <option value="toon">MeshToon</option>
            <option value="matcap">MeshMatcap</option>
          </select>
        </label>
      </section>
    </div>
  )
}
