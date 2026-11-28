import { t } from '../lib/i18n'

/* Sections du Labo, par identifiant de catégorie : couleur des icônes
   de procédure (domaine) et références de la section. Partagé par la
   page de la section et la page d'un protocole de cette section. */
export const SECTIONS_LABO = {
  // Parasitologie
  '2e0222f2-5733-4d01-bc99-8c380bec5abe': {
    domaine: 'vert',
    references: [
      { id: 'oeufs', label: t('Œufs de parasites'), icone: 'ti-egg', route: '/labo/parasitologie/oeufs' },
      { id: 'hotes', label: t('Hôtes et espèces touchées'), icone: 'ti-paw', route: '/labo/parasitologie/hotes', pro: true },
    ],
  },
  // Urologie
  'aeac9309-185f-4f2c-81b2-dfed3d4e55aa': {
    domaine: 'jaune',
    references: [
      { id: 'valeurs', label: t('Valeurs de référence'), icone: 'ti-clipboard-list', route: '/labo/urologie/valeurs', pro: true },
      { id: 'sediments', label: t('Sédiment urinaire'), icone: 'ti-microscope', route: '/labo/urologie/sediments', pro: true },
    ],
  },
  // Biochimie
  '4efe71ce-bfa9-4ea9-a8af-ecbd6dc97320': {
    domaine: 'bleu',
    references: [
      { id: 'tubes', label: t('Choix du tube'), icone: 'ti-test-pipe', route: '/labo/biochimie/tubes', pro: true },
      { id: 'valeurs', label: t('Valeurs normales'), icone: 'ti-clipboard-list', route: '/labo/biochimie/valeurs', pro: true },
      { id: 'organes', label: t('Tests par organe'), icone: 'ti-heart-rate-monitor', route: '/labo/biochimie/organes', pro: true },
    ],
  },
  // Cytologie
  '173fb58a-988c-4202-8b14-bfcd15c4a16f': {
    domaine: 'lavande',
    references: [
      { id: 'prelevement', label: t('Guide de prélèvement'), svg: '/lame-microscope.svg', route: '/labo/cytologie/prelevement', pro: true },
      { id: 'cellules', label: t('Types cellulaires'), svg: '/icone-microscope.svg', route: '/labo/cytologie/cellules', pro: true },
    ],
  },
  // Microbiologie
  'e216b2ee-59c8-4ea8-a06e-92c0f6f05ee5': {
    domaine: 'rose',
    references: [
      { id: 'prelevement', label: t('Guide de prélèvement'), icone: 'ti-test-pipe', route: '/labo/microbiologie/prelevement', pro: true },
      { id: 'cultures', label: t('Interprétation des cultures'), icone: 'ti-flask', route: '/labo/microbiologie/cultures', pro: true },
      { id: 'antibiogramme', label: t('Antibiogramme'), icone: 'ti-circle-check', route: '/labo/microbiologie/antibiogramme', pro: true },
      { id: 'bacteries', label: t('Bactéries courantes'), icone: 'ti-bug', route: '/labo/microbiologie/bacteries', pro: true },
      { id: 'levures', label: t('Caractéristiques des levures'), icone: 'ti-circle-dotted', route: '/labo/microbiologie/levures', pro: true },
    ],
  },
  // Radiologie
  'af3ffd7b-ac2f-4e43-adf0-7108bf79099c': {
    domaine: 'gris',
    references: [
      // Gratuite : c'est de la sécurité au travail, pas une fonction Pro.
      { id: 'radioprotection', label: t('Radioprotection'), icone: 'ti-shield-check', route: '/labo/radiologie/radioprotection', pro: false },
      { id: 'notions-base', label: t('Notions de base : mA, kVp et distance'), icone: 'ti-radioactive', route: '/labo/radiologie/notions-base', pro: true },
      { id: 'charte', label: t('Charte radiographique personnalisée'), icone: 'ti-notebook', route: '/labo/radiologie/charte', pro: true },
    ],
  },
}

// Catégorie ajoutée (clinique, personnelle) : bleu, sans référence.
export const SECTION_LABO_DEFAUT = { domaine: 'bleu', references: [] }
