import { useEffect, useRef, useState } from 'react'
import { t } from '../lib/i18n'
import { contenuEtape } from '../lib/etapes'
import { ChampMinuteur } from './ChampsEtape'

/* Personnaliser / modifier un protocole du Labo, en plein écran :
   titre, matériel, étapes en accordéon (une ouverte à la fois),
   encadré attention et minuteur ajoutés à la demande.
   Rien n'est écrit avant « Enregistrer » ; « Annuler » ou le X
   abandonnent tout, étapes supprimées comprises. */

export default function EditeurProtocole({
  titre, sousTitre,
  protocole, setProtocole, materiel, setMateriel, etapes, setEtapes,
  onAnnuler, onEnregistrer, onRetirerEtape, onSupprimerProtocole,
}) {
  const [ouverte, setOuverte] = useState(null)          // id de l'étape dépliée
  const [reorganiser, setReorganiser] = useState(false)
  const [menu, setMenu] = useState(null)                // id de l'étape dont le menu « ... » est ouvert
  const [champsAjoutes, setChampsAjoutes] = useState({}) // { [id]: { attention, minuteur } } ouverts par les boutons
  const [enregistrement, setEnregistrement] = useState(false)
  const champsMateriel = useRef([])
  const materielAFocaliser = useRef(null)
  const etapeAFocaliser = useRef(null)
  // Les étapes ajoutées gardent un id « new-… » jusqu'à l'enregistrement.
  const prochainId = useRef(1)

  // La page dessous ne défile pas pendant l'édition.
  useEffect(() => {
    const avant = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = avant }
  }, [])

  // Un élément de matériel ajouté reçoit le curseur.
  useEffect(() => {
    if (materielAFocaliser.current == null) return
    champsMateriel.current[materielAFocaliser.current]?.focus()
    materielAFocaliser.current = null
  })

  const modifierEtape = (id, champs) => setEtapes(prev => prev.map(e => (e.id === id ? { ...e, ...champs } : e)))
  const renumeroter = liste => liste.map((e, i) => ({ ...e, ordre: i }))

  function ajouterMateriel(apres = materiel.length - 1) {
    setMateriel(prev => [...prev.slice(0, apres + 1), '', ...prev.slice(apres + 1)])
    materielAFocaliser.current = apres + 1
  }

  function ouvrir(id) {
    setOuverte(id)
    setMenu(null)
  }

  function ajouterEtape() {
    const id = `new-${prochainId.current++}`
    setEtapes(prev => [...prev, {
      id, titre: t('Étape {n}', { n: prev.length + 1 }), description: '', attention: '', minuteur: 0,
      visible: true, ordre: prev.length, isNew: true,
    }])
    etapeAFocaliser.current = id
    ouvrir(id)
  }

  function dupliquerEtape(index) {
    const id = `new-${prochainId.current++}`
    const copie = { ...etapes[index], id, isNew: true, mod_id: undefined }
    setEtapes(prev => renumeroter([...prev.slice(0, index + 1), copie, ...prev.slice(index + 1)]))
    ouvrir(id)
  }

  function supprimerEtape(etape) {
    setEtapes(prev => renumeroter(prev.filter(e => e.id !== etape.id)))
    onRetirerEtape?.(etape)
    setMenu(null)
    setOuverte(null)
  }

  function deplacer(index, sens) {
    const cible = index + sens
    if (cible < 0 || cible >= etapes.length) return
    const liste = [...etapes]
    ;[liste[index], liste[cible]] = [liste[cible], liste[index]]
    setEtapes(renumeroter(liste))
  }

  function ajouterChamp(id, champ) {
    setChampsAjoutes(prev => ({ ...prev, [id]: { ...prev[id], [champ]: true } }))
  }
  function retirerChamp(id, champ) {
    setChampsAjoutes(prev => ({ ...prev, [id]: { ...prev[id], [champ]: false } }))
    modifierEtape(id, champ === 'attention' ? { attention: '' } : { minuteur: 0 })
  }

  async function enregistrer() {
    setEnregistrement(true)
    try { await onEnregistrer() } finally { setEnregistrement(false) }
  }

  const nbMateriel = materiel.filter(m => m.trim()).length
  const titreValide = !!protocole?.titre?.trim()

  return (
    <div className="perso-editeur" role="dialog" aria-modal="true" aria-labelledby="perso-titre-editeur">
      <div className="perso-entete">
        <button type="button" className="perso-fermer" onClick={onAnnuler} aria-label={t('Fermer')} disabled={enregistrement}>
          <i className="ti ti-x" aria-hidden="true"></i>
        </button>
        <div className="perso-entete-textes">
          <h1 id="perso-titre-editeur" className="perso-titre">{titre}</h1>
          {sousTitre && <p className="perso-sous-titre">{sousTitre}</p>}
        </div>
      </div>

      <div className="perso-contenu">
        {/* ─── Titre ─── */}
        <div className="perso-groupe">
          <label htmlFor="perso-titre-protocole" className="gabarit-groupe-titre perso-etiquette">{t('Titre')}</label>
          <input
            id="perso-titre-protocole"
            className="perso-champ"
            value={protocole?.titre || ''}
            onChange={e => setProtocole(prev => ({ ...prev, titre: e.target.value }))}
            placeholder={t('Titre du protocole')}
          />
        </div>

        {/* ─── Matériel ─── */}
        <section className="perso-groupe">
          <div className="gabarit-groupe-entete perso-groupe-entete">
            <h2 className="gabarit-groupe-titre">{t('Matériel')} · {nbMateriel}</h2>
            <button type="button" className="gabarit-action" onClick={() => ajouterMateriel()}>
              <i className="ti ti-plus" aria-hidden="true"></i>
              {t('Ajouter')}
            </button>
          </div>
          {materiel.length > 0 && (
            <div className="perso-materiel">
              {materiel.map((item, i) => (
                <div key={i} className="perso-materiel-ligne">
                  <input
                    ref={el => { champsMateriel.current[i] = el }}
                    value={item}
                    onChange={e => setMateriel(prev => prev.map((m, j) => (j === i ? e.target.value : m)))}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); ajouterMateriel(i) } }}
                    placeholder={t('Nouvel élément')}
                    aria-label={t('Matériel')}
                  />
                  <button type="button" className="perso-icone" onClick={() => setMateriel(prev => prev.filter((_, j) => j !== i))} aria-label={t('Retirer')}>
                    <i className="ti ti-x" aria-hidden="true"></i>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ─── Étapes ─── */}
        <section className="perso-groupe">
          <div className="gabarit-groupe-entete perso-groupe-entete">
            <h2 className="gabarit-groupe-titre">{t('Étapes')} · {etapes.length}</h2>
            {etapes.length > 1 && (
              <button type="button" className="gabarit-action" onClick={() => { setReorganiser(r => !r); setOuverte(null); setMenu(null) }}>
                <i className={`ti ${reorganiser ? 'ti-check' : 'ti-arrows-sort'}`} aria-hidden="true"></i>
                {reorganiser ? t('Terminé') : t('Réorganiser')}
              </button>
            )}
          </div>

          <div className="perso-etapes">
            {etapes.map((etape, index) => {
              const estOuverte = ouverte === etape.id && !reorganiser
              const masquee = etape.visible === false
              const minutes = etape.minuteur > 0 ? etape.minuteur : null
              const aAttention = contenuEtape(etape).attentions.length > 0
              const ajoutes = champsAjoutes[etape.id] || {}
              const voirAttention = !!etape.attention || ajoutes.attention
              const voirMinuteur = !!minutes || ajoutes.minuteur
              const idAttention = `perso-attention-${etape.id}`
              return (
                <div key={etape.id} className={`perso-etape${estOuverte ? ' ouverte' : ''}${masquee ? ' masquee' : ''}`}>
                  <div className="perso-etape-entete">
                    {estOuverte ? (
                      <>
                        <button type="button" className="perso-etape-num" onClick={() => setOuverte(null)} aria-label={t('Replier l\'étape')}>
                          {index + 1}
                        </button>
                        <input
                          ref={el => {
                            if (el && etapeAFocaliser.current === etape.id) { el.focus(); el.select(); etapeAFocaliser.current = null }
                          }}
                          className="perso-etape-titre-input"
                          value={etape.titre}
                          onChange={e => modifierEtape(etape.id, { titre: e.target.value })}
                          placeholder={t('Titre de l\'étape')}
                          aria-label={t('Titre de l\'étape')}
                        />
                        <button
                          type="button"
                          className="perso-icone"
                          onClick={() => modifierEtape(etape.id, { visible: masquee })}
                          aria-label={masquee ? t('Afficher l\'étape') : t('Masquer l\'étape')}
                          title={masquee ? t('Afficher l\'étape') : t('Masquer l\'étape')}
                        >
                          <i className={`ti ${masquee ? 'ti-eye-off' : 'ti-eye'}`} aria-hidden="true"></i>
                        </button>
                        <div className="perso-menu-ancre">
                          <button
                            type="button"
                            className="perso-icone"
                            onClick={() => setMenu(m => (m === etape.id ? null : etape.id))}
                            aria-label={t('Autres actions')}
                            aria-expanded={menu === etape.id}
                          >
                            <i className="ti ti-dots" aria-hidden="true"></i>
                          </button>
                          {menu === etape.id && (
                            <>
                              <button type="button" className="perso-menu-fond" aria-label={t('Fermer')} onClick={() => setMenu(null)}></button>
                              <div className="perso-menu" role="menu">
                                <button type="button" role="menuitem" onClick={() => dupliquerEtape(index)}>
                                  <i className="ti ti-copy" aria-hidden="true"></i>
                                  {t('Dupliquer l\'étape')}
                                </button>
                                <button type="button" role="menuitem" className="perso-menu-danger" onClick={() => supprimerEtape(etape)}>
                                  <i className="ti ti-trash" aria-hidden="true"></i>
                                  {t('Supprimer l\'étape')}
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <button type="button" className="perso-etape-ouvrir" onClick={() => ouvrir(etape.id)} disabled={reorganiser}>
                          <span className="perso-etape-num">{index + 1}</span>
                          <span className="perso-etape-titre">{etape.titre || t('Titre de l\'étape')}</span>
                          {!reorganiser && (
                            <span className="perso-puces">
                              {minutes && <span className="perso-puce"><i className="ti ti-clock" aria-hidden="true"></i>{t('{n} min', { n: minutes })}</span>}
                              {aAttention && <span className="perso-puce"><i className="ti ti-alert-triangle" aria-hidden="true"></i>{t('Attention')}</span>}
                              {masquee && <span className="perso-puce">{t('Masquée')}</span>}
                            </span>
                          )}
                          {!reorganiser && <i className="ti ti-chevron-down perso-chevron" aria-hidden="true"></i>}
                        </button>
                        {reorganiser && (
                          <>
                            <button type="button" className="perso-icone" onClick={() => deplacer(index, -1)} disabled={index === 0} aria-label={t('Monter')}>
                              <i className="ti ti-arrow-up" aria-hidden="true"></i>
                            </button>
                            <button type="button" className="perso-icone" onClick={() => deplacer(index, 1)} disabled={index === etapes.length - 1} aria-label={t('Descendre')}>
                              <i className="ti ti-arrow-down" aria-hidden="true"></i>
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>

                  {estOuverte && (
                    <div className="perso-etape-corps">
                      <textarea
                        className="perso-champ"
                        rows={3}
                        value={etape.description || ''}
                        onChange={e => modifierEtape(etape.id, { description: e.target.value })}
                        placeholder={t('Description de l\'étape...')}
                        aria-label={t('Description de l\'étape...')}
                      />

                      {voirAttention && (
                        <div className="champ-attention perso-attention">
                          <div className="perso-champ-entete">
                            <label htmlFor={idAttention}>
                              <i className="ti ti-alert-triangle" aria-hidden="true"></i>
                              {t('Encadré attention')}
                            </label>
                            <button type="button" className="perso-icone perso-icone--petit" onClick={() => retirerChamp(etape.id, 'attention')} aria-label={t('Retirer')}>
                              <i className="ti ti-x" aria-hidden="true"></i>
                            </button>
                          </div>
                          <textarea
                            id={idAttention}
                            className="perso-champ"
                            rows={2}
                            autoFocus={ajoutes.attention && !etape.attention}
                            value={etape.attention || ''}
                            onChange={e => modifierEtape(etape.id, { attention: e.target.value })}
                            placeholder={t('Facultatif. Ex. : Le ménisque doit bomber, sans bulles d\'air.')}
                          />
                        </div>
                      )}

                      {voirMinuteur && (
                        <div className="perso-minuteur">
                          <ChampMinuteur
                            valeur={etape.minuteur}
                            onChange={n => modifierEtape(etape.id, { minuteur: n })}
                            autoFocus={ajoutes.minuteur && !minutes}
                          />
                          <button type="button" className="perso-icone perso-icone--petit" onClick={() => retirerChamp(etape.id, 'minuteur')} aria-label={t('Retirer')}>
                            <i className="ti ti-x" aria-hidden="true"></i>
                          </button>
                        </div>
                      )}

                      {(!voirAttention || !voirMinuteur) && (
                        <div className="perso-ajouts">
                          {!voirAttention && (
                            <button type="button" className="perso-ajout" onClick={() => ajouterChamp(etape.id, 'attention')}>
                              <i className="ti ti-alert-triangle" aria-hidden="true"></i>
                              {t('Encadré attention')}
                            </button>
                          )}
                          {!voirMinuteur && (
                            <button type="button" className="perso-ajout" onClick={() => ajouterChamp(etape.id, 'minuteur')}>
                              <i className="ti ti-clock" aria-hidden="true"></i>
                              {t('Minuteur')}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {!reorganiser && (
            <button type="button" className="gabarit-action perso-ajouter-etape" onClick={ajouterEtape}>
              <i className="ti ti-plus" aria-hidden="true"></i>
              {t('Ajouter une étape')}
            </button>
          )}
        </section>

        {onSupprimerProtocole && (
          <button type="button" className="perso-supprimer" onClick={onSupprimerProtocole}>
            <i className="ti ti-trash" aria-hidden="true"></i>
            {t('Supprimer ce protocole')}
          </button>
        )}
      </div>

      <div className="perso-pied">
        <button type="button" className="perso-annuler" onClick={onAnnuler} disabled={enregistrement}>
          {t('Annuler')}
        </button>
        <button type="button" className="perso-enregistrer" onClick={enregistrer} disabled={enregistrement || !titreValide}>
          {enregistrement ? t('Enregistrement...') : t('Enregistrer')}
        </button>
      </div>
    </div>
  )
}
