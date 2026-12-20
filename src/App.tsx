import { Canvas } from '@react-three/fiber'
import { Leva } from 'leva'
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
  return (
    <div className="app">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [3.2, 1.9, 3.6], fov: 42 }}
        gl={{ preserveDrawingBuffer: true, alpha: true }}
      >
        <Scene />
      </Canvas>

      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          Model&nbsp;Visuel
        </div>
        <span className="tag">Aperçu 3D interactif</span>
      </header>

      <footer className="hint">
        <span><kbd>Clic gauche</kbd> tourner</span>
        <span><kbd>Clic droit</kbd> déplacer</span>
        <span><kbd>Molette</kbd> zoomer</span>
      </footer>

      <LoadingScreen />

      <div className="leva-host">
        <Leva fill titleBar={{ title: 'Studio' }} />
      </div>
    </div>
  )
}
