import { useEffect, useSyncExternalStore } from 'react'
import { supabase } from './supabase'
import { enLangue } from './i18n'
import { detailStatique } from '../data/registre'

/* Favoris de la personne connectée, tous types confondus (table favoris).
   Un favori : { type, cle } pour un outil, un protocole ou une référence ;
   { type: 'medicament', medicament_id | custom_medicament_id } pour un
   médicament (ce sont les favoris d'avant, gardés tels quels).
   L'état est partagé : l'étoile d'une page, l'accueil et l'onglet Favoris
   se mettent à jour ensemble. */

let etat = { statut: 'vide', lignes: [], details: {} }
const abonnes = new Set()
let chargement = null

function publier(changements) {
  etat = { ...etat, ...changements }
  abonnes.forEach(f => f())
}

const typeDe = ligne => ligne.type || 'medicament'

// Identifiant unique d'un favori (ou d'un élément qu'on veut épingler).
export function cleUnique(el) {
  if (typeDe(el) === 'medicament') return `medicament:${el.custom_medicament_id || el.medicament_id || el.cle}`
  return `${el.type}:${el.cle}`
}

function trier(lignes) {
  return [...lignes].sort((a, b) =>
    (a.ordre ?? Infinity) - (b.ordre ?? Infinity) ||
    String(a.created_at ?? '').localeCompare(String(b.created_at ?? '')) ||
    String(a.id).localeCompare(String(b.id)))
}

// Titres des médicaments et protocoles épinglés (les autres viennent du registre).
async function chargerDetails(lignes) {
  const ids = type => lignes.filter(l => typeDe(l) === type)
  const meds = ids('medicament')
  const idsBase = meds.map(l => l.medicament_id).filter(Boolean)
  const idsCustom = meds.map(l => l.custom_medicament_id).filter(Boolean)
  const protos = ids('protocole').map(l => l.cle.split(':'))
  const idsProtoBase = protos.filter(([k]) => k === 'base').map(([, id]) => id)
  const idsProtoPerso = protos.filter(([k]) => k === 'perso').map(([, id]) => id)
  const vide = Promise.resolve({ data: [] })

  const [{ data: base }, { data: custom }, { data: protoBase }, { data: protoPerso }] = await Promise.all([
    idsBase.length ? supabase.from('medicaments').select('id, nom').in('id', idsBase) : vide,
    idsCustom.length ? supabase.from('medicaments_custom').select('id, nom').in('id', idsCustom) : vide,
    idsProtoBase.length ? supabase.from('labo_protocoles').select('*').in('id', idsProtoBase) : vide,
    idsProtoPerso.length ? supabase.from('labo_protocoles_user').select('id, titre').in('id', idsProtoPerso) : vide,
  ])

  const details = {}
  for (const m of base || []) details[`medicament:${m.id}`] = { titre: m.nom, route: `/drogues/fiche/${m.id}` }
  for (const m of custom || []) details[`medicament:${m.id}`] = { titre: m.nom, route: `/drogues/fiche/${m.id}` }
  for (const p of protoBase || []) details[`protocole:base:${p.id}`] = { titre: enLangue(p, ['titre']).titre, route: `/labo/protocole/${p.id}?type=base` }
  for (const p of protoPerso || []) details[`protocole:perso:${p.id}`] = { titre: p.titre, route: `/labo/protocole/${p.id}?type=user` }
  return details
}

export async function chargerFavoris({ force = false } = {}) {
  if (chargement && !force) return chargement
  chargement = (async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { publier({ statut: 'pret', lignes: [], details: {} }); return }
    const { data, error } = await supabase.from('favoris').select('*').eq('user_id', user.id)
    if (error) { publier({ statut: 'erreur' }); return }
    const lignes = trier(data || [])
    publier({ statut: 'pret', lignes })
    publier({ details: await chargerDetails(lignes) })
  })()
  return chargement
}

// À appeler après une modification faite ailleurs (anciennes pages des médicaments).
export function invaliderFavoris() {
  chargement = null
  if (abonnes.size) chargerFavoris({ force: true })
}

function sAbonner(f) {
  abonnes.add(f)
  return () => abonnes.delete(f)
}

/* Favoris prêts à afficher, dans l'ordre choisi :
   [{ cle, type, titre, icone, route, pro, ligne }].
   Un favori dont la cible n'existe plus (protocole supprimé) est omis. */
export function useFavoris() {
  const e = useSyncExternalStore(sAbonner, () => etat)
  useEffect(() => { if (e.statut === 'vide') chargerFavoris() }, [e.statut])
  const elements = e.lignes.map(ligne => {
    const cle = cleUnique(ligne)
    const type = typeDe(ligne)
    const detail = type === 'outil' || type === 'reference' ? detailStatique(type, ligne.cle) : e.details[cle]
    return detail ? { cle, type, ligne, ...detail } : null
  }).filter(Boolean)
  return { statut: e.statut, elements, estFavori: el => e.lignes.some(l => cleUnique(l) === cleUnique(el)) }
}

/* Épingle ou retire un élément.
   el : { type, cle } ou { type: 'medicament', medicament_id | custom_medicament_id }.
   Retourne false si l'enregistrement a échoué (hors ligne, forfait). */
export async function basculerFavori(el) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false
  const cle = cleUnique(el)
  const existant = etat.lignes.find(l => cleUnique(l) === cle)

  if (existant) {
    publier({ lignes: etat.lignes.filter(l => l !== existant) })
    const requete = supabase.from('favoris').delete().eq('user_id', user.id)
    const { error } = existant.id
      ? await requete.eq('id', existant.id)
      : await (el.type === 'medicament'
        ? requete.eq(el.custom_medicament_id ? 'custom_medicament_id' : 'medicament_id', el.custom_medicament_id || el.medicament_id)
        : requete.eq('type', el.type).eq('cle', el.cle))
    if (error) { publier({ lignes: trier([...etat.lignes, existant]) }); return false }
    return true
  }

  /* Médicament donné par l'id de sa fiche : d'Adjuvet (medicament_id)
     ou personnalisé (custom_medicament_id) ? */
  if (el.type === 'medicament' && !el.medicament_id && !el.custom_medicament_id) {
    const { data: base, error } = await supabase.from('medicaments').select('id').eq('id', el.cle).maybeSingle()
    if (error) return false
    el = base ? { type: 'medicament', medicament_id: el.cle } : { type: 'medicament', custom_medicament_id: el.cle }
  }

  const ordre = Math.max(-1, ...etat.lignes.map(l => l.ordre ?? -1)) + 1
  const nouvelle = el.type === 'medicament'
    ? { user_id: user.id, type: 'medicament', ordre, ...(el.custom_medicament_id ? { custom_medicament_id: el.custom_medicament_id } : { medicament_id: el.medicament_id }) }
    : { user_id: user.id, type: el.type, cle: el.cle, ordre }
  const provisoire = { ...nouvelle, id: `provisoire-${cle}` }
  publier({ lignes: [...etat.lignes, provisoire] })
  const { data, error } = await supabase.from('favoris').insert(nouvelle).select().single()
  if (error) {
    publier({ lignes: etat.lignes.filter(l => l !== provisoire) })
    return false
  }
  publier({ lignes: etat.lignes.map(l => (l === provisoire ? data : l)) })
  if (el.type === 'medicament' || el.type === 'protocole') {
    publier({ details: { ...etat.details, ...(await chargerDetails([data])) } })
  }
  return true
}

// Nouvel ordre : la liste des clés uniques, de la première à la dernière.
export async function reordonnerFavoris(cles) {
  const parCle = new Map(etat.lignes.map(l => [cleUnique(l), l]))
  const lignes = cles.map((c, i) => ({ ...parCle.get(c), ordre: i })).filter(l => l.id)
  const reste = etat.lignes.filter(l => !cles.includes(cleUnique(l)))
  publier({ lignes: [...lignes, ...reste] })
  const aChanger = lignes.filter(l => parCle.get(cleUnique(l))?.ordre !== l.ordre)
  const resultats = await Promise.all(aChanger.map(l => supabase.from('favoris').update({ ordre: l.ordre }).eq('id', l.id)))
  if (resultats.some(r => r.error)) { invaliderFavoris(); return false }
  return true
}

// Au changement de compte, on repart de zéro.
supabase.auth.onAuthStateChange(evenement => {
  if (evenement === 'SIGNED_OUT') {
    chargement = null
    publier({ statut: 'vide', lignes: [], details: {} })
  }
})
