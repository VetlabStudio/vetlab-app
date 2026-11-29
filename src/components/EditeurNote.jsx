import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { t } from '../lib/i18n'
import { cleRecherche } from '../lib/recherche'
import { PALETTE, COULEUR_AUTO, estCouleurManuelle, couleurNote, couleurAEnregistrer, couleurTexte, etiquetteSemblable, dateModification } from '../lib/notes'
import AvisRenseignementsClients from './AvisRenseignementsClients'

/* Éditeur plein écran d'une note (notes personnelles et babillard).
   - Titre en grand, texte qui grandit avec le contenu.
   - Étiquette à choisir en puces ; « + Nouvelle » en crée une (si elle
     ressemble à une étiquette existante, c'est celle-là qui est choisie).
   - « … » : couleur choisie à la main, actions en plus (épingler,
     archiver), suppression avec confirmation.
   - « Enregistrer » reste en bas de l'écran.
   note : la note, ou null pour une nouvelle note.
   etiquettes : noms des étiquettes existantes ; carte : leurs couleurs.
   Babillard : sousTitre (auteur et date), lectureSeule (note d'un
   collègue), actions, peutSupprimer, membres (suggestions après @),
   rendu (texte avec les mentions en couleur), libelleEnregistrer. */
export default function EditeurNote({
  note, etiquettes, carte, onFermer, onEnregistrer, onSupprimer,
  sousTitre, lectureSeule = false, actions = [], peutSupprimer = !!note,
  membres = null, rendu = null, libelleEnregistrer,
}) {
  const [depart] = useState(() => ({
    titre: note?.titre || '',
    contenu: note?.contenu || '',
    categorie: note?.categorie || '',
    couleur: estCouleurManuelle(note?.couleur) ? note.couleur : COULEUR_AUTO,
  }))
  const [valeurs, setValeurs] = useState(depart)
  const [nouvelle, setNouvelle] = useState(null) // texte de « + Nouvelle » en cours
  const [menu, setMenu] = useState(false)
  const [confirmation, setConfirmation] = useState(null) // 'supprimer' | 'quitter'
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState('')
  const [mention, setMention] = useState(null) // { debut, fin, texte } du @ en cours
  const texteRef = useRef(null)
  const curseurRef = useRef(null) // position du curseur à remettre après une mention

  const modifie = !lectureSeule && Object.keys(depart).some(k => depart[k] !== valeurs[k])
  const vide = !valeurs.titre.trim() && !valeurs.contenu.trim()
  const listeEtiquettes = valeurs.categorie && !etiquettes.includes(valeurs.categorie)
    ? [...etiquettes, valeurs.categorie]
    : etiquettes
  const changer = (champ, valeur) => setValeurs(v => ({ ...v, [champ]: valeur }))
  const menuVisible = !lectureSeule || actions.length > 0 || (note && peutSupprimer)

  /* Le texte grandit avec son contenu. Après une mention insérée, le
     curseur est remis juste après, avant que la personne tape la suite. */
  useLayoutEffect(() => {
    const el = texteRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
    if (curseurRef.current !== null) {
      el.focus()
      el.setSelectionRange(curseurRef.current, curseurRef.current)
      curseurRef.current = null
    }
  }, [valeurs.contenu])

  function fermer() {
    if (modifie) setConfirmation('quitter')
    else onFermer()
  }

  useEffect(() => {
    const touche = e => {
      if (e.key !== 'Escape') return
      if (confirmation) setConfirmation(null)
      else if (mention) setMention(null)
      else if (menu) setMenu(false)
      else fermer()
    }
    document.addEventListener('keydown', touche)
    return () => document.removeEventListener('keydown', touche)
  })

  // Mentions : un @ suivi d'un mot juste avant le curseur ouvre les suggestions.
  function suivreMention(el) {
    if (!membres) return
    const pos = el.selectionStart
    const avant = el.value.slice(0, pos)
    const a = avant.lastIndexOf('@')
    const mot = a === -1 ? null : avant.slice(a + 1)
    if (mot === null || /\s/.test(mot) || (a > 0 && /[\p{L}\p{N}]/u.test(avant[a - 1]))) setMention(null)
    else setMention({ debut: a, fin: pos, texte: mot })
  }

  function insererMention(nom) {
    const { debut, fin } = mention
    const texte = valeurs.contenu
    const insere = `@${nom} `
    curseurRef.current = debut + insere.length
    changer('contenu', texte.slice(0, debut) + insere + texte.slice(fin))
    setMention(null)
  }

  const suggestions = mention && membres
    ? [
        ...('equipe'.includes(cleRecherche(mention.texte)) ? [{ id: 'equipe', nom: 'equipe', tous: true }] : []),
        ...membres.filter(m => m.nom && cleRecherche(m.nom).includes(cleRecherche(mention.texte))),
      ].slice(0, 6)
    : []

  function ajouterEtiquette() {
    const nom = (nouvelle || '').trim()
    if (nom) changer('categorie', etiquetteSemblable(nom, listeEtiquettes) || nom)
    setNouvelle(null)
  }

  async function enregistrer() {
    if (vide || enCours) return
    setEnCours(true)
    setErreur('')
    const ok = await onEnregistrer({
      titre: valeurs.titre.trim() || null,
      contenu: valeurs.contenu.trim(),
      categorie: valeurs.categorie.trim() || null,
      couleur: couleurAEnregistrer({ ...valeurs, categorie: valeurs.categorie.trim() }, carte),
    })
    setEnCours(false)
    if (!ok) setErreur(t('La note n\'a pas pu être enregistrée. Vérifie ta connexion et réessaie.'))
  }

  async function supprimer() {
    setEnCours(true)
    const ok = await onSupprimer()
    setEnCours(false)
    if (!ok) { setConfirmation(null); setErreur(t('La note n\'a pas pu être supprimée.')) }
  }

  async function lancerAction(action) {
    setMenu(false)
    setErreur('')
    const ok = await action.onClick()
    if (ok === false) setErreur(t('L\'action n\'a pas pu être faite. Vérifie ta connexion et réessaie.'))
  }

  const couleurAuto = couleurNote({ categorie: valeurs.categorie, couleur: COULEUR_AUTO }, carte)
  const couleurActuelle = couleurNote(valeurs, carte)

  return (
    <div className="nt-editeur" role="dialog" aria-modal="true" aria-label={note ? (lectureSeule ? (note.titre || t('Note')) : t('Modifier une note')) : t('Nouvelle note')}>
      <div className="nt-ed-entete">
        <button type="button" className="nt-ed-fermer" onClick={fermer} aria-label={t('Fermer')}>
          <i className="ti ti-x" aria-hidden="true"></i>
        </button>
        <span className="nt-ed-modif">{sousTitre || (note ? dateModification(note.updated_at || note.created_at) : t('Nouvelle note'))}</span>
        {menuVisible && (
          <div className="nt-ed-menu-zone">
            <button
              type="button"
              className="nt-ed-menu-bouton"
              aria-label={t('Plus d\'options')}
              aria-expanded={menu}
              onClick={() => setMenu(m => !m)}
            >
              <i className="ti ti-dots" aria-hidden="true"></i>
            </button>
            {menu && (
              <div className="nt-ed-menu" role="menu">
                {!lectureSeule && (
                  <>
                    <p className="nt-ed-menu-titre">{t('Couleur')}</p>
                    <div className="nt-ed-couleurs">
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={!estCouleurManuelle(valeurs.couleur)}
                        className={`nt-ed-pastille nt-ed-pastille--auto${!estCouleurManuelle(valeurs.couleur) ? ' actif' : ''}`}
                        style={{ background: couleurAuto }}
                        onClick={() => changer('couleur', COULEUR_AUTO)}
                        title={t('Couleur de l\'étiquette')}
                        aria-label={t('Couleur de l\'étiquette')}
                      >
                        <i className="ti ti-tag" aria-hidden="true"></i>
                      </button>
                      {PALETTE.map(c => (
                        <button
                          key={c.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={valeurs.couleur === c.hex}
                          className={`nt-ed-pastille${valeurs.couleur === c.hex ? ' actif' : ''}`}
                          style={{ background: c.hex }}
                          onClick={() => changer('couleur', c.hex)}
                          title={t(c.nom)}
                          aria-label={t(c.nom)}
                        />
                      ))}
                    </div>
                    <p className="nt-ed-menu-aide">
                      {estCouleurManuelle(valeurs.couleur)
                        ? t('Couleur choisie à la main : elle ne suit plus l\'étiquette.')
                        : t('La couleur suit l\'étiquette.')}
                    </p>
                  </>
                )}
                {actions.map(a => (
                  <button key={a.id} type="button" role="menuitem" className="nt-ed-menu-action" onClick={() => lancerAction(a)}>
                    <i className={`ti ${a.icone}`} aria-hidden="true"></i>
                    {a.label}
                  </button>
                ))}
                {note && peutSupprimer && (
                  <button type="button" role="menuitem" className="nt-ed-menu-supprimer" onClick={() => { setMenu(false); setConfirmation('supprimer') }}>
                    <i className="ti ti-trash" aria-hidden="true"></i>
                    {t('Supprimer la note')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="nt-ed-contenu" onClick={() => menu && setMenu(false)}>
        {lectureSeule ? (
          <>
            <h2 className={`nt-ed-titre nt-ed-titre--lecture${note?.titre ? '' : ' nt-carte-titre--vide'}`}>{note?.titre || t('Sans titre')}</h2>
            <span className="nt-ed-trait" aria-hidden="true" style={{ background: couleurActuelle }}></span>
            {valeurs.categorie && (
              <span className="nt-ed-etiquette-lecture" style={{ color: couleurTexte(couleurActuelle) }}>{valeurs.categorie}</span>
            )}
            <div className="nt-ed-texte nt-ed-texte--lecture">{rendu ? rendu(note?.contenu) : note?.contenu}</div>
          </>
        ) : (
          <>
            <input
              className="nt-ed-titre"
              value={valeurs.titre}
              onChange={e => changer('titre', e.target.value)}
              placeholder={t('Titre')}
              aria-label={t('Titre')}
              autoFocus={!note}
            />
            <span className="nt-ed-trait" aria-hidden="true" style={{ background: couleurActuelle }}></span>
            <textarea
              ref={texteRef}
              className="nt-ed-texte"
              value={valeurs.contenu}
              onChange={e => { changer('contenu', e.target.value); suivreMention(e.target) }}
              onSelect={e => suivreMention(e.target)}
              placeholder={membres ? t('Écris ta note... (@ pour mentionner un membre)') : t('Écris ta note...')}
              aria-label={t('Contenu de la note')}
              rows={4}
            />
            {suggestions.length > 0 && (
              <div className="nt-ed-mentions" role="listbox" aria-label={t('Membres à mentionner')}>
                {suggestions.map(m => (
                  <button key={m.id} type="button" role="option" aria-selected="false" className="nt-ed-mention" onMouseDown={e => e.preventDefault()} onClick={() => insererMention(m.nom)}>
                    <span className="nt-ed-mention-nom">@{m.nom}</span>
                    {m.tous && <span className="nt-ed-mention-detail">{t('Avertir toute l\'équipe')}</span>}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        <div className="nt-ed-bas">
          {!lectureSeule && (
            <div className="nt-ed-groupe">
              <span className="nt-ed-libelle" id="nt-ed-etiquette">{t('Étiquette')}</span>
              <div className="nt-ed-puces" role="group" aria-labelledby="nt-ed-etiquette">
                {listeEtiquettes.map(nom => {
                  const choisie = valeurs.categorie === nom
                  return (
                    <button
                      key={nom}
                      type="button"
                      className={`nt-ed-puce${choisie ? ' actif' : ''}`}
                      aria-pressed={choisie}
                      onClick={() => changer('categorie', choisie ? '' : nom)}
                    >
                      {choisie
                        ? <i className="ti ti-check" aria-hidden="true"></i>
                        : <span className="nt-point" style={{ background: couleurNote({ categorie: nom }, carte) }} aria-hidden="true"></span>}
                      {nom}
                    </button>
                  )
                })}
                {nouvelle === null ? (
                  <button type="button" className="nt-ed-puce nt-ed-puce--nouvelle" onClick={() => setNouvelle('')}>
                    <i className="ti ti-plus" aria-hidden="true"></i>
                    {t('Nouvelle')}
                  </button>
                ) : (
                  <span className="nt-ed-nouvelle">
                    <input
                      value={nouvelle}
                      onChange={e => setNouvelle(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); ajouterEtiquette() } }}
                      onBlur={ajouterEtiquette}
                      placeholder={t('Nom de l\'étiquette')}
                      aria-label={t('Nom de la nouvelle étiquette')}
                      maxLength={30}
                      autoFocus
                    />
                  </span>
                )}
              </div>
            </div>
          )}
          {!lectureSeule && <AvisRenseignementsClients />}
          {erreur && <p className="form-erreur" role="alert">{erreur}</p>}
        </div>
      </div>

      <div className="nt-ed-pied">
        {lectureSeule ? (
          <button type="button" className="nt-ed-enregistrer" onClick={onFermer}>{t('Fermer')}</button>
        ) : (
          <>
            <button type="button" className="nt-ed-annuler" onClick={fermer}>{t('Annuler')}</button>
            <button type="button" className="nt-ed-enregistrer" onClick={enregistrer} disabled={vide || enCours}>
              {enCours ? t('Enregistrement...') : (libelleEnregistrer || t('Enregistrer'))}
            </button>
          </>
        )}
      </div>

      {confirmation && (
        <div className="popup-overlay nt-ed-confirmation" onClick={() => setConfirmation(null)}>
          <div className="popup-card" role="alertdialog" aria-modal="true" onClick={e => e.stopPropagation()}>
            <p className="nt-ed-conf-titre">
              {confirmation === 'supprimer' ? t('Supprimer cette note ?') : t('Quitter sans enregistrer ?')}
            </p>
            <p className="nt-ed-conf-texte">
              {confirmation === 'supprimer' ? t('Cette action est irréversible.') : t('Tes modifications seront perdues.')}
            </p>
            <div className="popup-actions-centrees">
              <button type="button" className="labo-btn-secondary" style={{ flex: 1 }} onClick={() => setConfirmation(null)}>
                {confirmation === 'supprimer' ? t('Annuler') : t('Continuer')}
              </button>
              {confirmation === 'supprimer' ? (
                <button type="button" className="btn-supprimer-medicament" style={{ flex: 1 }} onClick={supprimer} disabled={enCours}>{t('Supprimer')}</button>
              ) : (
                <button type="button" className="btn-supprimer-medicament" style={{ flex: 1 }} onClick={onFermer}>{t('Quitter')}</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
