import { Canvas } from '@react-three/fiber'
import { useState } from 'react'\nimport type { MaterialMode } from './components/Model'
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

  return (
    <div className="app">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [3.2, 1.9, 3.6], fov: 42 }}
      >
        <Scene materialMode={materialMode} wireframe={wireframe} />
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
        <div className="gui-heading"><span className="gui-indicator" />Rendu 3D</div>
        <label className="wireframe-control">
          <input type="checkbox" checked={wireframe} onChange={(event) => setWireframe(event.target.checked)} />
          <span className="custom-check" />
          Wireframe
        </label>
        <label className="material-control">
          <span>Matériau</span>
          <select value={materialMode} onChange={(event) => setMaterialMode(event.target.value as MaterialMode)}>
            <option value="basic">MeshBasic</option>
            <option value="standard">MeshStandard</option>
            <option value="toon">MeshToon</option>
          </select>
        </label>
      </section>
    </div>
  )
}
