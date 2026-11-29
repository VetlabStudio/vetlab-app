import { t } from '../lib/i18n'
import Tiroir from './Tiroir'

/* Tiroir de choix d'espèce : liste par groupe sur deux colonnes
   (tient sans défiler).
   options : [{ id, label, icone }] ; valeur : un id, ou un tableau si multiple.
   Choix unique : un toucher choisit et ferme.
   Choix multiple : chaque toucher coche ou décoche, « Confirmer » ferme. */

const GROUPES = [
  { titre: 'Animaux de compagnie', ids: ['chien', 'chat', 'lapin', 'furet', 'hamster', 'rat', 'souris', 'rongeur', 'cobaye', 'chinchilla', 'herisson'] },
  { titre: 'Animaux de ferme',     ids: ['cheval', 'vache', 'mouton', 'chevre', 'lama', 'cochon'] },
  { titre: 'Animaux exotiques',    ids: ['oiseau', 'serpent', 'lezard', 'tortue', 'amphibien', 'poisson'] },
]

export default function TiroirEspeces({ titre, options, valeur, multiple = false, onChange, onFermer }) {
  const connus = GROUPES.flatMap(g => g.ids)
  const groupes = [
    ...GROUPES.map(g => ({
      titre: t(g.titre),
      items: g.ids.map(id => options.find(o => o.id === id)).filter(Boolean),
    })),
    { titre: t('Autres espèces'), items: options.filter(o => !connus.includes(o.id)) },
  ].filter(g => g.items.length)

  return (
    <TiroirListe
      titre={titre || t('Choisir une espèce')}
      groupes={groupes}
      estChoisi={id => (multiple ? valeur.includes(id) : valeur === id)}
      multiple={multiple}
      onChange={onChange}
      onFermer={onFermer}
    />
  )
}

/* Liste à deux colonnes, groupée, dans un tiroir.
   groupes : [{ titre, items: [{ id, label, icone? }] }]. */
export function TiroirListe({ titre, groupes, estChoisi, multiple = false, onChange, onFermer }) {
  function choisir(id) {
    onChange(id)
    if (!multiple) onFermer()
  }

  return (
    <Tiroir titre={titre} onFermer={onFermer} className="tiroir-especes">
      {groupes.map(g => (
        <section key={g.titre ?? 'liste'} className="tiroir-especes-groupe">
          {g.titre && <h3>{g.titre}</h3>}
          <div className="tiroir-especes-grille">
            {g.items.map(item => (
              <button
                key={item.id}
                type="button"
                className={`tiroir-espece${estChoisi(item.id) ? ' actif' : ''}`}
                aria-pressed={estChoisi(item.id)}
                onClick={() => choisir(item.id)}
              >
                {item.icone && <img src={item.icone} alt="" />}
                <span className="tiroir-espece-nom">{item.label}</span>
                {estChoisi(item.id) && <i className="ti ti-check" aria-hidden="true"></i>}
              </button>
            ))}
          </div>
        </section>
      ))}

      {multiple && (
        <button type="button" className="fluido-btn-copier tiroir-especes-confirmer" onClick={onFermer}>
          {t('Confirmer')}
        </button>
      )}
    </Tiroir>
  )
}
