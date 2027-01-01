import { useEffect, useReducer, useState } from 'react'
import { levaStore } from 'leva'

/** Panneaux de la barre latérale : dossier Leva → titre affiché. */
const PANELS = [
  { folder: 'Modèle', title: 'Modèles' },
  { folder: 'Lumière', title: 'Lumière' },
  { folder: 'Matériau', title: 'Matériau' },
  { folder: 'Chrome', title: 'Chrome' },
  { folder: 'Studio', title: 'Studio' },
  { folder: 'Affichage', title: 'Affichage' },
  { folder: 'Options', title: 'Options' },
  { folder: 'Action', title: 'Action' },
  { folder: 'Enregistrement', title: 'Enregistrement' },
]

/** Redessine la barre à chaque changement du store (réglages, gizmo, changement de modèle). */
function useLevaRefresh() {
  const [, refresh] = useReducer((n: number) => n + 1, 0)
  useEffect(() => {
    const unsubscribe = levaStore.useStore.subscribe(refresh)
    refresh() // réglages enregistrés avant l'abonnement
    return unsubscribe
  }, [])
}

function Control({ path }: { path: string }) {
  const input = levaStore.getData()[path] as any
  const key = path.slice(path.indexOf('.') + 1)
  const label = typeof input.label === 'string' ? input.label : key
  const set = (value: unknown) => levaStore.setValueAtPath(path, value, true)

  if (input.type === 'BUTTON') {
    return (
      <button type="button" className="option-button" onClick={() => input.onClick(levaStore.get)}>
        {key}
      </button>
    )
  }

  let field
  switch (input.type) {
    case 'SELECT': {
      const { keys, values } = input.settings
      field = (
        <select
          id={path}
          value={values.indexOf(input.value)}
          onChange={(e) => set(values[Number(e.target.value)])}
        >
          {keys.map((name: string, i: number) => (
            <option key={name} value={i}>
              {name}
            </option>
          ))}
        </select>
      )
      break
    }
    case 'BOOLEAN':
      field = (
        <input id={path} type="checkbox" checked={input.value} onChange={(e) => set(e.target.checked)} />
      )
      break
    case 'COLOR':
      field = <input id={path} type="color" value={input.value} onChange={(e) => set(e.target.value)} />
      break
    case 'NUMBER': {
      const { min, max, step } = input.settings
      field = (
        <span className="option-range">
          <input
            id={path}
            type="range"
            min={min}
            max={max}
            step={step}
            value={input.value}
            onChange={(e) => set(Number(e.target.value))}
          />
          <output>{Math.round(input.value * 100) / 100}</output>
        </span>
      )
      break
    }
    default:
      return null
  }

  return (
    <div className={input.type === 'BOOLEAN' ? 'option option-inline' : 'option'} title={input.hint}>
      <label htmlFor={path}>{label}</label>
      {field}
    </div>
  )
}

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 720px)').matches)
  // Un seul panneau ouvert à la fois.
  const [openPanel, setOpenPanel] = useState<string | null>(null)
  useLevaRefresh()

  const paths = levaStore.getVisiblePaths()

  return (
    <aside className={collapsed ? 'sidebar is-collapsed' : 'sidebar'}>
      <div className="sidebar-head">
        <button
          type="button"
          className="sidebar-toggle"
          onClick={() => setCollapsed(!collapsed)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Agrandir la barre latérale' : 'Réduire la barre latérale'}
          title={collapsed ? 'Agrandir' : 'Réduire'}
        />
      </div>

      {!collapsed && (
        <div className="sidebar-panels">
          {PANELS.map(({ folder, title }) => {
            const items = paths.filter((p) => p.startsWith(`${folder}.`))
            if (items.length === 0) return null
            const open = openPanel === folder
            return (
              <section key={folder} className="panel">
                <button
                  type="button"
                  className="panel-title"
                  aria-expanded={open}
                  onClick={() => setOpenPanel(open ? null : folder)}
                >
                  {title}
                  <span className="panel-arrow" aria-hidden="true" />
                </button>
                {open && (
                  <div className="panel-body">
                    {items.map((path) => (
                      <Control key={path} path={path} />
                    ))}
                  </div>
                )}
              </section>
            )
          })}
        </div>
      )}
    </aside>
  )
}
