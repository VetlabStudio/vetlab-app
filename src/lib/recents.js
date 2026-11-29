import { useSyncExternalStore } from 'react'
import { detailStatique } from '../data/registre'

/* Les 5 derniers éléments ouverts (outils, médicaments, protocoles,
   références), gardés dans ce téléphone seulement (localStorage).
   Une entrée : { type, cle, route, titre }. Le titre gardé sert pour les
   médicaments et protocoles ; outils et références reprennent le leur
   dans la langue de l'app. */

const CLE = 'adjuvet_recents'
const MAX = 5
const abonnes = new Set()

function lire() {
  try {
    const liste = JSON.parse(localStorage.getItem(CLE) || '[]')
    return Array.isArray(liste) ? liste : []
  } catch {
    return []
  }
}

let cache = lire()

function ecrire(liste) {
  cache = liste
  try { localStorage.setItem(CLE, JSON.stringify(liste)) } catch { /* stockage bloqué : la liste vit le temps de la session */ }
  abonnes.forEach(f => f())
}

export function noterRecent({ type, cle, route, titre }) {
  if (!type || !route || !titre) return
  const premier = cache[0]
  if (premier && premier.route === route && premier.titre === titre) return
  ecrire([{ type, cle, route, titre }, ...cache.filter(r => r.route !== route)].slice(0, MAX))
}

export function effacerRecents() {
  ecrire([])
}

const sAbonner = f => { abonnes.add(f); return () => abonnes.delete(f) }

// Récents prêts à afficher : [{ type, cle, route, titre, icone, pro }].
export function useRecents() {
  const liste = useSyncExternalStore(sAbonner, () => cache)
  return liste.map(r => {
    const statique = detailStatique(r.type, r.cle)
    return statique ? { ...r, ...statique } : r
  })
}
