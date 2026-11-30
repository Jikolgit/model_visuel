import { Canvas } from '@react-three/fiber'
import Scene from './components/Scene'
import ProductPanel from './components/ProductPanel'

export default function App() {
  return (
    <div className="app">
      <Canvas shadows="percentage" dpr={[1, 2]} camera={{ position: [4, 3, 6], fov: 45 }}>
        <Scene />
      </Canvas>

      <header className="topbar">
        <div className="brand">
          <span className="brand-dot" />
          Model&nbsp;Visuel
        </div>
        <span className="tag">Aperçu 3D interactif</span>
      </header>

      <ProductPanel />

      <footer className="hint">
        <span><kbd>Glisser</kbd> tourner</span>
        <span><kbd>Molette</kbd> zoomer</span>
      </footer>
    </div>
  )
}
