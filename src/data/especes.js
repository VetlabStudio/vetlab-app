import { t } from '../lib/i18n'
// Icône et nom de chaque espèce (IconesEspeces, chartes radio, monitoring).
export const ESPECES_CONFIG = {
  chien:      { icone: '/icone-chien.svg', label: t('Chien') },
  chat:       { icone: '/icone-chat.svg',  label: t('Chat')  },
  cheval:     { icone: '/icone-cheval.svg', label: t('Cheval') },
  vache:      { icone: '/icone-vache.svg', label: t('Vache') },
  mouton:     { icone: '/icone-mouton.svg', label: t('Mouton') },
  lama:       { icone: '/icone-lama.svg', label: t('Lama') },
  chevre:     { icone: '/icone-chevre.svg', label: t('Chèvre') },
  cochon:     { icone: '/icone-cochon.svg', label: t('Cochon') },
  lapin:      { icone: '/icone-lapin.svg', label: t('Lapin') },
  furet:      { icone: '/icone-furet.svg', label: t('Furet') },
  oiseau:     { icone: '/icone-oiseau.svg', label: t('Oiseau') },
  serpent:    { icone: '/icone-serpent.svg', label: t('Serpent') },
  lezard:     { icone: '/icone-lezard.svg', label: t('Lézard') },
  tortue:     { icone: '/icone-tortue.svg', label: t('Tortue') },
  poisson:    { icone: '/icone-poisson.svg', label: t('Poisson') },
  amphibien:  { icone: '/icone-grenouille.svg', label: t('Amphibien') },
  rongeur:    { icone: '/icone-rongeurs.svg', label: t('Rongeur') },
  chinchilla: { icone: '/icone-chinchilla.svg', label: t('Chinchilla') },
  cobaye:     { icone: '/icone-cobaye.svg', label: t('Cochon d\'Inde') },
  herisson:   { icone: '/icone-herisson.svg', label: t('Hérisson') },
}

/* Espèces d'un médicament, pour l'étiquette à côté de son nom :
   « Chien, Chat », ou « Lapin » pour une fiche d'exotique. Au-delà de
   deux espèces : « Chien, Chat +2 ». */
export function libelleEspeces(especes = []) {
  const noms = especes.map(e => ESPECES_CONFIG[e]?.label || e)
  if (noms.length <= 2) return noms.join(', ')
  return `${noms.slice(0, 2).join(', ')} +${noms.length - 2}`
}
