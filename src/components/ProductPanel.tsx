/**
 * Panneau produit provisoire.
 * Servira de fiche modèle : nom, description, polycount, format, prix
 * et bouton d'achat une fois le catalogue branché.
 */
export default function ProductPanel() {
  return (
    <aside className="panel">
      <p className="panel-eyebrow">Modèle 3D</p>
      <h1 className="panel-title">Cube de démonstration</h1>
      <p className="panel-desc">
        Scène de test. Faites glisser pour tourner autour du modèle et utilisez
        la molette pour zoomer.
      </p>

      <dl className="panel-meta">
        <div>
          <dt>Format</dt>
          <dd>GLB</dd>
        </div>
        <div>
          <dt>Polys</dt>
          <dd>12</dd>
        </div>
        <div>
          <dt>Version</dt>
          <dd>v0.1</dd>
        </div>
      </dl>

      <div className="panel-buy">
        <span className="price">—</span>
        <button className="buy" type="button" disabled title="Boutique bientôt disponible">
          Acheter
        </button>
      </div>
      <p className="panel-note">Boutique en préparation</p>
    </aside>
  )
}
