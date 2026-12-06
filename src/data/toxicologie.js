/* Données de la section Toxicologie : agents toxiques, antidotes,
   aide au diagnostic, décontamination et ressources.
   Gardées à part de la page pour que la recherche de l'accueil puisse
   aussi les lire (chargées seulement au besoin).

   Champs d'un toxique :
   - toxicite : texte de la source; le niveau (1 à 5) en est tiré par niveauToxicite()
   - sensibles : espèces plus sensibles, d'après le texte de la fiche
   - pasEmese : raison de ne pas faire vomir (affichée en rouge dans la fiche)
   - antidote : id d'une intoxication de INTOXICATIONS_ANTIDOTES
   - decon : id de la méthode de DECONTAMINATION à montrer en premier */

import { CLINIQUE } from './toxicologieClinique.js'

// ─── DONNÉES ─────────────────────────────────────────────

export const TOXIQUES = {
plantes: [
    { nom: 'Aloe vera', img: 'aloe-vera.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Faible à modérée',
      identification: 'Plante grasse très connue, souvent gardée sur le rebord d\'une fenêtre. Elle pousse en rosette avec de longues feuilles épaisses, charnues et vertes, légèrement dentées sur les bords. La sève intérieure est transparente et gélatineuse; le latex juste sous la peau est légèrement jaunâtre.',
      mecanisme: 'Saponines, anthraquinones (latex/sève)',
      signes: 'Vomissements, léthargie, diarrhée; urine rougeâtre possible.',
      notes: 'Le gel intérieur est comestible.' },
    { nom: 'Amanite à acide iboténique (Amanita muscaria / tue-mouches, A. pantherina / panthère)', img: 'amanita-muscaria.jpg', categorie: 'sauvage', especes: ['chien', 'chat'], toxicite: 'Modérée à élevée',
      identification: 'Champignons forestiers faciles à reconnaître : le tue-mouches a un chapeau rouge vif ou orangé couvert de points blancs (les taches peuvent disparaître après la pluie). La panthère a un chapeau brun foncé avec des verrues blanches. Ils poussent au sol dans les forêts du Québec, souvent près de conifères ou de bouleaux, de l\'été à l\'automne.',
      mecanisme: 'Acide iboténique et muscimol, action sur le SNC (GABAergique et glutamatergique)',
      signes: 'Début rapide (30 min à 3h) : alternance de dépression et d\'excitation du SNC, ataxie, désorientation, hypersalivation, mydriase, tremblements, parfois convulsions et coma fluctuant.',
      notes: 'Rarement mortel; récupération habituelle en 24-48h avec soins de support.' },
    { nom: 'Amanite à amatoxines (Amanita phalloides, virosa, ocreata, verna)', img: 'amanita-phalloides.jpg', categorie: 'sauvage', especes: ['chien', 'chat'], toxicite: 'Très élevée (mortelle)', antidote: 'amatoxines',
      identification: 'Ces champignons sont souvent blancs ou verdâtres, avec un anneau autour de la tige et une base renflée en forme de coupe (volve). Ils poussent au sol dans les forêts de feuillus et les forêts mixtes du Québec, en été et en automne. Attention : ils peuvent ressembler à des champignons comestibles.',
      mecanisme: 'Amatoxines (alpha-amanitine), inhibition de l\'ARN polymérase II',
      signes: 'Évolution en trois temps : phase digestive (6-24h : vomissements, diarrhée hémorragique, douleurs abdominales), rémission trompeuse (12-48h), puis insuffisance hépatique aiguë (ictère, hypoglycémie, coagulopathie, encéphalopathie, coma); atteinte rénale possible.',
      notes: 'Pronostic très sombre, peu d\'antidote spécifique.' },
    { nom: 'Amaryllis (Hippeastrum)', img: 'amaryllis.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée',
      identification: 'Grande fleur en entonnoir, rouge, rose, blanche ou bicolore, portée sur une longue tige creuse. Les feuilles sont longues, vertes et en forme de courroie. Le bulbe ressemble à un oignon. Souvent vendue en kit à faire fleurir à l\'intérieur en hiver.',
      mecanisme: 'Lycorine et alcaloïdes (bulbe surtout)',
      signes: 'Hypersalivation, vomissements (parfois sanglants), diarrhée, douleur abdominale, abattement, tremblements.',
      notes: 'Même famille que le narcisse; plante forcée en pot l\'hiver.' },
    { nom: 'Asclépiade (Asclepias)', img: 'asclepiade.jpg', categorie: 'sauvage', especes: ['chien', 'chat', 'cheval', 'vache', 'mouton', 'chevre'], toxicite: 'Élevée à très élevée',
      identification: 'Plante dressée aux petites fleurs rose-pourpre regroupées en petites boules rondes. Quand on casse une tige, elle libère un liquide blanc laiteux. À l\'automne, elle produit de longues gousses qui s\'ouvrent pour libérer des graines portées par de longues fibres soyeuses. Très commune dans les champs, les fossés et les bords de routes du Québec. C\'est la plante hôte du papillon monarque.',
      mecanisme: 'Glycosides cardiotoniques et résinoïdes neurotoxiques selon l\'espèce',
      signes: 'Vomissements, diarrhée, faiblesse, ataxie, tremblements, convulsions, arythmies, dépression respiratoire.' },
    { nom: 'Azalée / Rhododendron', img: 'azalee.jpg', categorie: 'jardin', especes: ['chien', 'chat', 'oiseau', 'lapin', 'cheval', 'vache', 'mouton', 'chevre'], toxicite: 'Élevée',
      identification: 'Arbuste très populaire dans les jardins, couvert de fleurs en cloche roses, rouges, blanches ou mauves au printemps. Les feuilles sont brillantes, vertes et persistantes (souvent présentes toute l\'année).',
      mecanisme: 'Grayanotoxines (toutes les parties)',
      signes: 'Hypersalivation, vomissements, diarrhée, faiblesse, bradycardie et arythmies, hypotension, dépression du SNC, convulsions.',
      notes: 'Toxique aussi pour les chevaux et ruminants au pâturage; une faible quantité de feuilles suffit.' },
    { nom: 'Canne des muets (Dieffenbachia)', img: 'dieffenbachia.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée',
      identification: 'Grande plante d\'intérieur aux larges feuilles ovales vert foncé, souvent marbrées de crème ou de jaune pâle au centre. La tige charnue ressemble à une canne de bambou. Très répandue dans les bureaux et les maisons.',
      mecanisme: 'Oxalates de calcium insolubles (sève)',
      signes: 'Irritation buccale immédiate, hypersalivation, oedème de la langue/lèvres, vomissements, difficulté à avaler.' },
    { nom: 'Cerisier de Virginie / cerisier sauvage (Prunus virginiana)', img: 'cerisier-virginie.jpg', categorie: 'sauvage', especes: ['chien', 'chat', 'cheval', 'vache', 'mouton', 'chevre'], toxicite: 'Très élevée (mortelle)', sensibles: ['cheval', 'vache', 'mouton', 'chevre'],
      identification: 'Grand arbuste ou petit arbre avec de longues grappes de petites fleurs blanches au printemps, et de petites cerises rouges foncé à noires en été. L\'écorce des jeunes branches dégage une odeur d\'amande quand on la gratte. Très commun en lisière de forêt, en bord des chemins et partout au Québec.',
      mecanisme: 'Glycosides cyanogènes, surtout dans les feuilles flétries (gel, bris de branche, sécheresse) : libération de cyanure',
      signes: 'Muqueuses rouge vif, dyspnée, tachypnée, ataxie, convulsions, mort rapide. Surtout chez les ruminants et les chevaux.' },
    { nom: 'Cicutaire maculée (carotte à Moreau, Cicuta maculata)', img: 'cicutaire.jpg', categorie: 'sauvage', especes: ['chien', 'chat', 'cheval', 'vache', 'mouton', 'chevre'], toxicite: 'Très élevée (mortelle)',
      identification: 'Plante à tige creuse et tachetée de violet à la base, avec des feuilles très découpées qui ressemblent à de la carotte sauvage. La racine ressemble à un panais ou à du céleri-rave. Pousse dans les milieux humides : bords de fossés, marécages, berges de rivières et zones inondables du Québec. Considérée comme la plante la plus toxique d\'Amérique du Nord.',
      mecanisme: 'Cicutoxine (antagoniste des récepteurs GABA), surtout dans le rhizome',
      signes: 'Hypersalivation, douleurs abdominales, spasmes musculaires, convulsions violentes, coma et mort par asphyxie, parfois en moins de 15 minutes.',
      notes: 'Les animaux de ferme s\'empoisonnent par le feuillage.' },
    { nom: 'Ciguë maculée (grande ciguë, Conium maculatum)', img: 'cigue.jpg', categorie: 'sauvage', especes: ['chien', 'chat', 'cheval', 'vache', 'mouton', 'chevre'], toxicite: 'Très élevée (mortelle)',
      identification: 'Grande plante à tige creuse, couverte de taches rouges ou violettes à la base. Les feuilles sont très découpées et ressemblent à du persil ou à de la carotte. Dégage une odeur désagréable quand on la froisse. Pousse dans les champs, les terrains vagues, les fossés et les bords de routes, surtout dans le sud du Québec.',
      mecanisme: 'Coniine et alcaloïdes neurotoxiques',
      signes: 'Hypersalivation, mydriase, tremblements, ataxie, bradycardie, faiblesse, paralysie progressive et arrêt respiratoire.',
      notes: 'Effets tératogènes chez le bétail. Confusion possible avec des plantes de la famille de la carotte.' },
    { nom: 'Colchique (Colchicum autumnale)', img: 'colchique.jpg', categorie: 'jardin', especes: ['chien', 'chat', 'oiseau', 'lapin', 'cheval', 'vache'], toxicite: 'Très élevée (mortelle)',
      identification: 'Petite fleur rose ou mauve qui pousse directement du sol en automne, sans feuilles visibles à ce moment (les feuilles apparaissent au printemps). Ressemble à un crocus. Bulbe souterrain. Plante de jardin ornementale.',
      mecanisme: 'Colchicine',
      signes: 'Vomissements et diarrhée hémorragiques, choc, atteinte hépatique/rénale, dépression médullaire, convulsions; signes parfois retardés de plusieurs jours.',
      notes: 'Toxique pour les chevaux et bovins, notamment via le foin contaminé.' },
    { nom: 'Cyclamen', img: 'cyclamen.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée à élevée',
      identification: 'Petite plante aux fleurs tombantes rose, rouge, mauve ou blanche, aux pétales recourbés vers l\'arrière. Les feuilles sont rondes ou en coeur, souvent marbrées de vert et de gris-argent. Vendue en pot à l\'automne et en hiver. Le tubercule (comme un oignon aplati) est enterré dans le pot.',
      mecanisme: 'Saponines terpénoïdes, concentrées dans le tubercule',
      signes: 'Hypersalivation, vomissements, diarrhée.',
      notes: 'Ingestion importante de tubercule : arythmies, convulsions, voire mort.' },
    { nom: 'Digitale (Digitalis purpurea)', img: 'digitale.jpg', categorie: 'jardin', especes: ['chien', 'chat', 'oiseau', 'lapin', 'cheval', 'vache'], toxicite: 'Très élevée (mortelle)',
      identification: 'Grande plante à fleurs tubulaires pendantes, rose fuchsia ou blanches, tachetées à l\'intérieur, disposées le long d\'une longue tige. Les feuilles sont grandes, douces au toucher et légèrement duveteuses. Plante de jardin ornementale, souvent biennale.',
      mecanisme: 'Glycosides cardiotoniques',
      signes: 'Hypersalivation, vomissements, diarrhée, faiblesse, arythmies, insuffisance cardiaque.',
      notes: 'Toxique même via l\'eau du vase. Les chevaux et bovins y sont aussi sensibles.' },
    { nom: 'Érable rouge (Acer rubrum)', img: 'erable-rouge.jpg', categorie: 'sauvage', especes: ['cheval'], toxicite: 'Très élevée (mortelle chez le cheval)',
      identification: 'Grand arbre commun dans tout le Québec, reconnaissable à ses feuilles à cinq lobes qui virent au rouge écarlate à l\'automne. Les graines (samares) tournent en tombant comme des hélicoptères. Très présent dans les forêts, les parcs et les bords de routes de toute la province.',
      mecanisme: 'Toxicité propre aux équidés : les feuilles flétries ou séchées causent une anémie hémolytique sévère (corps de Heinz, méthémoglobinémie)',
      signes: 'Faiblesse, muqueuses pâles ou ictériques, urine brun-rouge, tachypnée, détresse respiratoire.',
      notes: 'Risque surtout en fin d\'été et à l\'automne, ou après une chute de branches.' },
    { nom: 'Fougère-aigle (Pteridium aquilinum)', img: 'fougere-aigle.jpg', categorie: 'sauvage', especes: ['cheval', 'vache', 'mouton', 'chevre'], toxicite: 'Modérée à élevée',
      identification: 'Grande fougère aux longues frondes divisées en forme de triangle. Pousse en colonies denses dans les clairières, les lisières de forêt et les terrains découverts, partout au Québec. C\'est l\'une des fougères les plus communes et les plus envahissantes de la province.',
      mecanisme: 'Thiaminase (carence en vitamine B1) chez le cheval; aplasie médullaire et effet cancérigène chez les bovins à ingestion chronique',
      signes: 'Chez le cheval : ataxie, signes neurologiques. Chez les bovins : hémorragies, aplasie médullaire.' },
    { nom: 'Gui (Viscum album / Phoradendron spp.)', img: 'gui.jpg', categorie: 'sauvage', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée',
      identification: 'Plante parasite qui pousse en boule verte sur les branches d\'autres arbres (pommiers, peupliers, etc.). Les feuilles sont épaisses, vertes et persistantes; les baies sont blanches et collantes. Présent dans certaines régions du Québec, surtout dans les vergers et sur les arbres feuillus.',
      mecanisme: 'Lectines, phoratoxines',
      signes: 'Vomissements, diarrhée, hypotension, bradycardie, dyspnée (forte ingestion).',
      notes: 'Les feuilles sont plus toxiques que les baies.' },
    { nom: 'Houblon (Humulus lupulus)', img: 'houblon.jpg', categorie: 'jardin', especes: ['chien'], toxicite: 'Très élevée (mortelle)',
      identification: 'Plante grimpante vigoureuse aux grandes feuilles découpées à trois ou cinq lobes. Elle produit des cônes verts ressemblant à de petits ananas, utilisés pour fabriquer la bière. Cultivée dans les jardins comme plante ornementale ou pour la brasserie maison.',
      mecanisme: 'Mécanisme exact inconnu; réaction propre au chien (surtout lévriers)',
      signes: 'Hyperthermie maligne (>40,6 °C), tachypnée, tachycardie, tremblements, convulsions.',
      notes: 'Décès possible en moins de 6h sans traitement.' },
    { nom: 'Houx (Ilex spp.)', img: 'houx.jpg', categorie: 'jardin', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Faible',
      identification: 'Arbuste aux feuilles brillantes, vert foncé, aux bords dentés et épineux. Porte de petites baies rondes rouges (ou parfois jaunes) très décoratives en hiver. Utilisé comme décoration de Noël.',
      mecanisme: 'Saponines (baies et feuilles)',
      signes: 'Vomissements, diarrhée, abattement, claquement des lèvres, hypersalivation.',
      notes: 'Toxicité généralement légère.' },
    { nom: 'If (Taxus)', img: 'if.jpg', categorie: 'jardin', especes: ['chien', 'chat', 'oiseau', 'lapin', 'cheval', 'vache', 'mouton', 'chevre'], toxicite: 'Très élevée (mortelle)',
      identification: 'Conifère aux aiguilles plates, vert foncé dessus et plus pâles dessous, disposées en deux rangées le long des rameaux. En automne, il porte de petites baies rouges en forme de coupe avec une graine foncée au centre. Très courant dans les haies et les jardins paysagers.',
      mecanisme: 'Taxines (aiguilles, écorce, graines; les baies charnues sont moins toxiques mais la graine l\'est)',
      signes: 'Vomissements, tremblements, dyspnée, convulsions, arythmies; mort subite par insuffisance cardiaque aiguë possible sans signes prodromiques.',
      notes: 'Tueur classique des chevaux et ruminants : une très faible quantité de feuilles (fraîches ou sèches) suffit.' },
    { nom: 'Jonquille / Narcisse (Narcissus spp.)', img: 'jonquille.jpg', categorie: 'jardin', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée à élevée',
      identification: 'Fleur bien connue du printemps, à pétales jaunes ou blancs entourant une trompette centrale. Les feuilles sont longues, plates et vert-bleu. Le bulbe ressemble à un oignon. Très plantée dans les jardins et les plates-bandes.',
      mecanisme: 'Lycorine et alcaloïdes (bulbe surtout)',
      signes: 'Hypersalivation, vomissements, diarrhée; fortes ingestions : hypotension, tremblements, arythmies, convulsions.' },
    { nom: 'Kalanchoé', img: 'kalanchoe.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée à élevée',
      identification: 'Petite plante grasse très vendue avec des grappes de petites fleurs rouge, orange, jaune ou rose. Les feuilles sont charnues, épaisses et luisantes. Souvent offerte en cadeau.',
      mecanisme: 'Bufadiénolides (glycosides cardiotoniques)',
      signes: 'Vomissements, diarrhée, hypersalivation; à forte ingestion, troubles du rythme cardiaque, faiblesse, voire collapsus.' },
    { nom: 'Langue de belle-mère (Sansevieria)', img: 'sansevieria.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Faible à modérée',
      identification: 'Plante d\'intérieur facile à reconnaître : longues feuilles dressées, rigides, vert foncé avec des bandes horizontales jaunes ou grises. Les bords peuvent avoir une ligne jaune ou orange. Pousse dans les pots sans beaucoup d\'eau ni de soin.',
      mecanisme: 'Saponines',
      signes: 'Nausées, vomissements, diarrhée, hypersalivation. Toxicité généralement légère.' },
    { nom: 'Laurier-rose (Nerium oleander)', img: 'laurier-rose.jpg', categorie: 'jardin', especes: ['chien', 'chat', 'oiseau', 'lapin', 'cheval', 'vache', 'mouton', 'chevre'], toxicite: 'Très élevée (mortelle)',
      identification: 'Grand arbuste méditerranéen aux longues feuilles étroites, épaisses et vert foncé, disposées par trois. Les fleurs, simples ou doubles, sont rose vif, blanches ou rouges. Souvent en pot sur les terrasses et balcons, parfois planté dans les jardins dans les régions chaudes.',
      mecanisme: 'Glycosides cardiotoniques (toutes les parties)',
      signes: 'Hypersalivation, vomissements, diarrhée, ulcérations buccales, arythmies, hypotension, insuffisance cardiaque.',
      notes: 'Toxique aussi pour les chevaux et ruminants; une faible quantité de feuilles peut être mortelle.' },
    { nom: 'Lis de la paix (Spathiphyllum)', img: 'lis-de-la-paix.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée',
      identification: 'Plante d\'intérieur aux feuilles vert foncé brillantes et aux fleurs blanches en forme de voile avec un long piton blanc au centre. Très appréciée pour filtrer l\'air et souvent offerte en cadeau.',
      mecanisme: 'Oxalates de calcium insolubles (malgré son nom, ce n\'est pas un vrai lis mais une aracée)',
      signes: 'Irritation buccale, hypersalivation, oedème de la langue et des lèvres, vomissements, dysphagie.',
      notes: 'Ne cause PAS l\'insuffisance rénale des vrais Lilium chez le chat; à bien distinguer.' },
    { nom: 'Lys (toutes espèces de Lilium)', img: 'lys.jpg', categorie: 'jardin', especes: ['chat'], toxicite: 'Très élevée (mortelle)',
      identification: 'Grandes fleurs élégantes à six pétales, souvent mouchetées, dans les tons rose, rouge, orangé, jaune ou blanc, portées sur une haute tige garnie de feuilles étroites. Très populaires dans les bouquets et les jardins.',
      mecanisme: 'Néphrotoxicité propre au chat; principe actif inconnu (toutes les parties, y compris le pollen)',
      signes: 'Abattement, hypersalivation, vomissements, perte d\'appétit (0-12h), puis polyurie/déshydratation (12-24h) et insuffisance rénale aiguë avec anurie possible (24-72h).',
      notes: 'Ingestion minime suffisante. La toxicité est propre au chat (le chien ne fait qu\'un trouble digestif léger).' },
    { nom: 'Monstera (faux philodendron, plante gruyère)', img: 'monstera.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée',
      identification: 'Grande plante d\'intérieur très tendance aux larges feuilles vert foncé brillantes, percées de trous et de fentes caractéristiques qui lui donnent son surnom de plante gruyère. Les jeunes feuilles sont entières et deviennent découpées en grandissant.',
      mecanisme: 'Oxalates de calcium insolubles (même famille que le Dieffenbachia et le philodendron)',
      signes: 'Irritation buccale, hypersalivation, oedème buccal, vomissements, difficulté à avaler.' },
    { nom: 'Muguet (Convallaria majalis)', img: 'muguet.jpg', categorie: 'jardin', especes: ['chien', 'chat', 'oiseau', 'lapin', 'cheval'], toxicite: 'Très élevée (mortelle)',
      identification: 'Petite plante de sous-bois et de jardin aux petites clochettes blanches pendantes, très parfumées, disposées en grappe. Les feuilles sont larges, ovales et vert tendre. Pousse en tapis dans les jardins à l\'ombre et en forêt. Fleurit au printemps.',
      mecanisme: 'Glycosides cardiotoniques (convallatoxine)',
      signes: 'Hypersalivation, vomissements, diarrhée, bradycardie, arythmies, hypotension, convulsions.',
      notes: 'Toxique même via l\'eau du vase. Plante de plate-bande très commune.' },
    { nom: 'Palmier de Sago (Cycas revoluta)', img: 'palmier-sago.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Très élevée (mortelle)', antidote: 'hepato',
      identification: 'Plante qui ressemble à un petit palmier avec des feuilles rigides disposées en couronne autour d\'une tige centrale épaisse. Ce n\'est pas un vrai palmier mais une cycas, une plante très ancienne. Souvent en pot à l\'intérieur ou sur les terrasses.',
      mecanisme: 'Cycasine',
      signes: 'Vomissements (parfois hémorragiques), selles noires, ictère, polydipsie, troubles de la coagulation, insuffisance hépatique aiguë.',
      notes: 'Jusqu\'à 50% de mortalité; 1-2 graines peuvent être fatales.' },
    { nom: 'Philodendron', img: 'philodendron.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée',
      identification: 'Plante grimpante ou buissonnante avec de grandes feuilles en forme de coeur, vert foncé et luisantes. La tige produit souvent de petites racines aériennes. Très résistante et facile à cultiver, présente dans de nombreux foyers.',
      mecanisme: 'Oxalates de calcium insolubles (toutes les parties)',
      signes: 'Irritation buccale immédiate, hypersalivation, oedème de la langue et des lèvres, vomissements, dysphagie.',
      notes: 'De rares signes neurologiques sont rapportés chez le chat à forte ingestion.' },
    { nom: 'Plante de jade (Crassula)', img: 'plante-jade.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Faible à modérée', sensibles: ['chat'],
      identification: 'Petite plante grasse en forme d\'arbrisseau miniature avec de petites feuilles rondes, épaisses, charnues et vert vif, parfois bordées de rouge. La tige devient brune et ligneuse avec l\'âge.',
      mecanisme: 'Mécanisme inconnu',
      signes: 'Vomissements, diarrhée, dépression, incoordination (ataxie); rarement tremblements.',
      notes: 'Le chat semble plus sensible que le chien.' },
    { nom: 'Plante maïs (Dracaena)', img: 'dracaena.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée',
      identification: 'Grande plante d\'intérieur avec une longue tige souvent courbée au bout qui porte une touffe de longues feuilles arquées, souvent striées de jaune ou de blanc au centre. Ressemble à un petit tronc de palmier ou de maïs.',
      mecanisme: 'Saponines',
      signes: 'Vomissements, dépression, perte d\'appétit, hypersalivation, incoordination.',
      notes: 'Chez le chat, dilatation pupillaire et tachycardie possibles.' },
    { nom: 'Poinsettia (étoile de Noël)', img: 'poinsettia.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Faible',
      identification: 'Plante de Noël par excellence, avec de grandes bractées rouge vif (parfois blanches ou roses) qui ressemblent à des fleurs. Les véritables petites fleurs sont jaunes et discrètes au centre. Les feuilles sont vert foncé et légèrement veloutées.',
      mecanisme: 'Irritation buccale et gastrique par les diterpènes et la sève laiteuse',
      signes: 'Irritation buccale, vomissements, hypersalivation, rarement diarrhée; irritation cutanée possible au contact de la sève.',
      notes: 'Signes généralement légers et spontanément résolutifs.' },
    { nom: 'Pothos / lierre du diable (Epipremnum)', img: 'pothos.jpg', categorie: 'interieur', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée',
      identification: 'Plante grimpante très populaire avec de grandes feuilles en forme de coeur, vert brillant, souvent marbrées ou panachées de jaune, de blanc ou de crème. Elle pousse rapidement et tombe en cascade des tablettes et des pots suspendus.',
      mecanisme: 'Oxalates de calcium insolubles',
      signes: 'Irritation buccale immédiate, hypersalivation, oedème de la langue et des lèvres, vomissements, difficulté à avaler.',
      notes: 'Une des plantes d\'intérieur les plus répandues; signes habituellement locaux et spontanément résolutifs.' },
    { nom: 'Rhubarbe (feuilles)', img: 'rhubarbe.jpg', categorie: 'jardin', especes: ['chien', 'chat', 'cheval', 'vache', 'mouton', 'chevre'], toxicite: 'Modérée',
      identification: 'Plante de jardin aux très larges feuilles vert foncé portées par de longues tiges rouges ou roses (ce sont les tiges que l\'on mange). Les feuilles sont très grandes, nervurées et légèrement ondulées. Cultivée dans les potagers.',
      mecanisme: 'Oxalates solubles dans les feuilles (les tiges sont comestibles)',
      signes: 'Hypersalivation, vomissements; à forte dose, hypocalcémie et atteinte rénale par cristaux d\'oxalate de calcium.',
      notes: 'À distinguer des oxalates insolubles des aracées, qui n\'atteignent pas le rein.' },
    { nom: 'Tulipe (Tulipa spp.)', img: 'tulipe.jpg', categorie: 'jardin', especes: ['chien', 'chat', 'oiseau', 'lapin'], toxicite: 'Modérée',
      identification: 'Fleur printanière bien connue aux pétales simples ou doubles, dans toutes les couleurs, portée sur une tige droite avec deux ou trois larges feuilles vert-bleu. Le bulbe ressemble à un oignon et peut être facilement déterré par les chiens.',
      mecanisme: 'Tulipaline (bulbe surtout)',
      signes: 'Hypersalivation, vomissements, diarrhée, dépression; fortes ingestions : tachycardie, dyspnée, tremblements, convulsions.' },
    { nom: 'Algues bleu-vert (cyanobactéries)', categorie: 'sauvage', especes: ['chien', 'chat', 'cheval', 'vache'], toxicite: 'Très élevée (souvent mortelle)', sensibles: ['chien'],
      identification: 'Pas une plante : des bactéries qui forment des floraisons dans les lacs, étangs et fossés chauds et peu profonds, surtout en été. Eau verte ou bleu-vert, écume ressemblant à de la peinture renversée, parfois des amas ou des grumeaux en bordure.',
      mecanisme: 'Hépatotoxines (microcystines : nécrose hépatique aiguë) et neurotoxines (anatoxines : stimulation cholinergique massive). Une même floraison peut contenir plusieurs toxines.',
      signes: 'Neurotoxines : raideur, tremblements, hypersalivation, larmoiement, diarrhée, convulsions, paralysie, en quelques minutes. Hépatotoxines : diarrhée, faiblesse, muqueuses pâles, choc en quelques heures.',
      notes: 'Le chien est le plus exposé (baignade, eau bue, léchage du pelage). Risque aussi pour l\'humain : signaler la floraison aux autorités.' },
  ],
  aliments: [
    { nom: 'Alcool', img: 'alcool.jpg', especes: ['chien', 'chat', 'furet', 'oiseau'], toxicite: 'Élevée', sensibles: ['furet', 'oiseau'],
      mecanisme: 'Ethanol, dépresseur du SNC',
      signes: 'Vomissements, diarrhée, incoordination, dépression, difficulté respiratoire, tremblements, changements du pH sanguin, coma.',
      notes: 'Le furet et les oiseaux y sont très sensibles vu leur petite taille; quelques gorgées suffisent.' },
    { nom: 'Avocat', img: 'avocat.jpg', especes: ['chien', 'chat', 'furet', 'oiseau', 'lapin', 'rongeur'], toxicite: 'Variable selon l\'espèce (très élevée chez oiseaux, lapin, furet)', sensibles: ['oiseau', 'lapin', 'furet', 'rongeur'],
      mecanisme: 'Persine, présente dans tout le fruit, le noyau, l\'écorce et les feuilles',
      signes: 'Chez le chien et le chat : risque faible, surtout trouble digestif léger, plus le noyau (obstruction) et le gras (pancréatite). Chez les oiseaux, le lapin, le furet et les petits rongeurs : toxicité élevée à mortelle, nécrose du myocarde, oedème, détresse respiratoire, mort subite parfois en 24 à 48h.',
      notes: 'Ne jamais en donner aux oiseaux ni aux petits mammifères.' },
    { nom: 'Chocolat', img: 'chocolat.jpg', especes: ['chien', 'chat', 'furet', 'oiseau', 'lapin', 'rongeur'], toxicite: 'Élevée',
      mecanisme: 'Méthylxanthines (théobromine, caféine des fèves de cacao)',
      signes: 'Vomissements, diarrhée, halètement, soif et miction excessives, hyperactivité, rythme cardiaque anormal, tremblements, convulsions.',
      notes: 'Toxique pour la plupart des espèces (furet, lapin, oiseaux, rongeurs); le chocolat noir et la poudre de cacao sont les plus concentrés.' },
    { nom: 'Agrumes', img: 'agrumes.jpg', especes: ['chien', 'chat'], toxicite: 'Faible',
      mecanisme: 'Acide citrique et huiles essentielles irritantes dans les tiges, feuilles, écorces, fruits et graines',
      signes: 'Irritation digestive légère; de petites doses ne causent généralement qu\'un léger trouble digestif.' },
    { nom: 'Noix de coco et huile de coco', img: 'coconut.jpg', especes: ['chien', 'chat'], toxicite: 'Faible',
      mecanisme: 'Huiles pouvant causer un trouble digestif en grande quantité',
      signes: 'Trouble digestif, selles molles et diarrhée.' },
    { nom: 'Raisins et raisins secs', img: 'raisins.jpg', especes: ['chien', 'chat', 'furet'], toxicite: 'Élevée',
      mecanisme: 'L\'acide tartrique est aujourd\'hui identifié comme le principe toxique probable',
      signes: 'Insuffisance rénale possible chez certains animaux; la sensibilité varie beaucoup d\'un chien à l\'autre.',
      notes: 'Des atteintes rénales sont aussi rapportées chez le furet; à éviter.' },
    { nom: 'Noix de macadamia', img: 'noix-macadame.jpg', especes: ['chien'], toxicite: 'Modérée',
      mecanisme: 'Mécanisme inconnu; toxicité documentée uniquement chez le chien',
      signes: 'Faiblesse, dépression, vomissements, tremblements et hyperthermie. Signes généralement dans les 12h suivant l\'ingestion, durant environ 12 à 48h.' },
    { nom: 'Lait et produits laitiers', img: 'produit-laitier.jpg', especes: ['chien', 'chat', 'furet'], toxicite: 'Faible',
      mecanisme: 'Déficit en lactase (enzyme qui dégrade le lactose)',
      signes: 'Diarrhée ou autres troubles digestifs.',
      notes: 'Le furet, carnivore strict, ne tolère pas non plus les produits laitiers.' },
    { nom: 'Noix (amandes, pacanes, noix de Grenoble, etc.)', img: 'noix.jpg', especes: ['chien', 'chat', 'furet'], toxicite: 'Faible à modérée',
      mecanisme: 'Riches en huiles et matières grasses',
      signes: 'Vomissements, diarrhée et potentiellement une pancréatite.',
      notes: 'À éviter chez le furet (carnivore strict, risque digestif et d\'obstruction).' },
    { nom: 'Oignon, ail et ciboulette', img: 'oignons.jpg', especes: ['chien', 'chat', 'furet', 'oiseau', 'rongeur'], toxicite: 'Modérée à élevée', sensibles: ['chat', 'furet'],
      mecanisme: 'Irritation gastro-intestinale et dommages oxydatifs aux globules rouges (corps de Heinz)',
      signes: 'Anémie hémolytique possible. Le chat est plus sensible, mais le chien est aussi à risque selon la quantité.',
      notes: 'Le furet y est très sensible; des cas d\'anémie hémolytique sont documentés chez les oiseaux.' },
    { nom: 'Viande, œufs et os crus ou insuffisamment cuits', img: 'os-cru.jpg', especes: ['chien', 'chat'], toxicite: 'Faible à modérée',
      mecanisme: 'Bactéries (Salmonella, E. coli) et protéines antinutritives (avidine dans les oeufs crus)',
      signes: 'La viande et les oeufs crus peuvent contenir des bactéries dangereuses pour l\'animal comme pour l\'humain. Les oeufs crus contiennent aussi une protéine (avidine) nuisant à l\'absorption de la biotine (problèmes de peau/pelage).',
      notes: 'Les os crus présentent un risque de blessure ou d\'obstruction du tube digestif.' },
    { nom: 'Sel', img: 'sel.jpg', especes: ['chien', 'chat', 'oiseau', 'furet'], toxicite: 'Modérée à élevée', sensibles: ['oiseau'],
      mecanisme: 'Intoxication aux ions sodium en grande quantité',
      signes: 'Soif et miction excessives, vomissements, diarrhée, dépression, tremblements, hyperthermie, convulsions.',
      notes: 'Les oiseaux sont particulièrement sensibles au sel vu leur petite taille.' },
    { nom: 'Xylitol', img: 'xylitol.jpg', especes: ['chien'], toxicite: 'Très élevée', antidote: 'hepato',
      mecanisme: 'Édulcorant présent dans la gomme, les bonbons, les produits de boulangerie et le dentifrice. Libération massive d\'insuline provoquant une hypoglycémie sévère.',
      signes: 'Faiblesse, ataxie, convulsions; à plus forte dose, atteinte hépatique aiguë possible.',
      notes: 'Sensibilité moindre chez le lapin; données limitées chez le chat.' },
    { nom: 'Pâte à pain crue (levure)', img: 'pate-a-pain.jpg', especes: ['chien', 'chat', 'furet'], toxicite: 'Élevée',
      mecanisme: 'La levure fermente dans le système digestif et produit des gaz et de l\'éthanol',
      signes: 'Ballonnement douloureux de l\'estomac pouvant évoluer en torsion (urgence vitale). La fermentation produit aussi de l\'éthanol, donc hypoglycémie et dépression du SNC en parallèle.' },
  ],
  medicaments: [
    { nom: 'AINS (ibuprofène, naproxène, aspirine)', especes: ['chien', 'chat'], toxicite: 'Élevée', sensibles: ['chat'],
      mecanisme: 'Inhibition des prostaglandines (COX)',
      signes: 'Vomissements (parfois sanglants), ulcères gastriques et hémorragie digestive, douleur abdominale, puis insuffisance rénale aiguë. À forte dose, signes neurologiques (ataxie, convulsions, coma) et acidose. Le chat y est plus sensible que le chien (glucuronidation limitée). Le naproxène a une longue demi-vie, donc une toxicité prolongée et un risque accru.',
      notes: 'Pas d\'antidote spécifique : décontamination, protecteurs gastriques, fluidothérapie.' },
    { nom: 'Acétaminophène (paracétamol / Tylenol)', especes: ['chien', 'chat', 'furet'], toxicite: 'Très élevée (mortelle chez le chat)', sensibles: ['chat', 'furet'], antidote: 'acetaminophene',
      mecanisme: 'Métabolite toxique (NAPQI) qui épuise le glutathion',
      signes: 'Chez le chat et le furet, dose toxique très basse (dès 10 mg/kg) : méthémoglobinémie (sang brun, muqueuses cyanosées), corps de Heinz et anémie hémolytique, oedème de la face et des pattes, dyspnée. Chez le chien, surtout hépatotoxicité (nécrose centrolobulaire, ictère); néphrotoxicité possible à forte dose.',
      notes: 'Antidote : N-acétylcystéine (NAC); bleu de méthylène et vitamine C contre la méthémoglobinémie.' },
    { nom: 'Antidépresseurs (ISRS, IRSN, tricycliques)', especes: ['chien', 'chat'], toxicite: 'Modérée à élevée', sensibles: ['chat'], antidote: 'serotonine',
      mecanisme: 'ISRS (fluoxétine, sertraline), IRSN et tricycliques (amitriptyline, clomipramine). Le chat est plus sensible que le chien.',
      signes: 'Petits surdosages : sédation ou agitation, hypersalivation, vomissements, mydriase, tremblements, hyperthermie. Forts surdosages : ataxie, dysphorie, nystagmus, convulsions, et syndrome sérotoninergique (rigidité, hyperthermie, tachycardie).',
      notes: 'Antidote du syndrome sérotoninergique : cyproheptadine.' },
    { nom: 'Stimulants (amphétamines, médicaments pour le TDAH)', especes: ['chien', 'chat'], toxicite: 'Élevée à très élevée', antidote: 'serotonine',
      mecanisme: 'Amphétamines et dérivés (Adderall, Vyvanse, Ritalin / méthylphénidate), sympathomimétiques',
      signes: 'Début souvent rapide (30 min à 2h; plus tardif pour les formes à libération prolongée) : agitation, hyperactivité, halètement, mydriase, tremblements, convulsions, tachycardie, hypertension, hyperthermie. Risque de syndrome sérotoninergique.',
      notes: 'Soins : sédation (acépromazine ou chlorpromazine), refroidissement, cyproheptadine, contrôle des convulsions.' },
    { nom: 'Décongestionnants (pseudoéphédrine, éphédrine)', especes: ['chien', 'chat'], toxicite: 'Élevée',
      mecanisme: 'Sympathomimétiques présents dans les médicaments contre le rhume et certains suppléments',
      signes: 'Agitation, halètement, mydriase, tremblements, tachycardie, hypertension, hyperthermie, convulsions. Tableau stimulant proche des amphétamines; marge de sécurité étroite chez le chien et le chat.' },
    { nom: 'Benzodiazépines et somnifères (zolpidem, etc.)', especes: ['chien', 'chat'], toxicite: 'Modérée à élevée', antidote: 'benzo',
      mecanisme: 'Diazépam, alprazolam, zolpidem (Ambien) et apparentés',
      signes: 'Le plus souvent : dépression du SNC, sédation, ataxie, faiblesse, hypotension; parfois excitation paradoxale (agitation, vocalises), surtout avec le zolpidem. Dépression respiratoire possible à forte dose.',
      notes: 'Le flumazénil peut servir d\'antidote dans certains cas.' },
    { nom: 'Médicaments cardiaques (bêta-bloquants, bloqueurs calciques)', especes: ['chien', 'chat'], toxicite: 'Élevée', antidote: 'lipides',
      mecanisme: 'Bêta-bloquants (aténolol, propranolol) et bloqueurs des canaux calciques (amlodipine, diltiazem)',
      signes: 'Bradycardie, hypotension parfois sévère et réfractaire, faiblesse, effondrement, troubles du rythme. Les formes à libération prolongée retardent et allongent les signes.',
      notes: 'Prise en charge en soins intensifs (fluides, calcium, vasopresseurs, parfois émulsion lipidique IV).' },
    { nom: 'Vitamine D et analogues (cholécalciférol, calcipotriène)', especes: ['chien', 'chat'], toxicite: 'Très élevée', antidote: 'vitamine-d',
      mecanisme: 'Suppléments de vitamine D, multivitamines, rodenticides au cholécalciférol et crèmes pour le psoriasis (calcipotriène)',
      signes: 'Hypercalcémie et hyperphosphatémie : vomissements, diarrhée, abattement, faiblesse, polyuro-polydipsie, puis minéralisation des tissus mous et insuffisance rénale aiguë. Signes parfois retardés de 12 à 72h.',
      notes: 'Lapins, oiseaux et chevaux y sont aussi sensibles. Marge étroite; surveillance du calcium et du phosphore sur plusieurs jours.' },
    { nom: '5-Fluorouracile (crème anticancéreuse)', especes: ['chien', 'chat'], toxicite: 'Très élevée (souvent mortelle chez le chien)', sensibles: ['chien'],
      mecanisme: 'Crème ou lotion dermatologique utilisée contre les kératoses et certains cancers cutanés',
      signes: 'Même une faible exposition est dramatique chez le chien : vomissements et diarrhée sévères, convulsions réfractaires en moins d\'une heure, puis aplasie médullaire. Pronostic réservé à sombre; urgence absolue.' },
    { nom: 'Baclofène (myorelaxant)', especes: ['chien', 'chat'], toxicite: 'Très élevée', antidote: 'lipides',
      mecanisme: 'Myorelaxant humain à marge de sécurité très étroite',
      signes: 'Vocalises, désorientation, hypersalivation, vomissements, faiblesse, puis dépression marquée du SNC, dépression respiratoire, bradycardie, convulsions, coma.',
      notes: 'Soins intensifs prolongés souvent nécessaires.' },
    { nom: 'Antibiotiques chez les herbivores et petits rongeurs (risque iatrogène)', especes: ['lapin', 'cobaye', 'chinchilla', 'rongeur'], toxicite: 'Très élevée (mortelle)',
      mecanisme: 'Risque iatrogène, pas une ingestion accidentelle. Les antibiotiques qui ciblent le Gram positif (pénicillines, céphalosporines, lincosamides comme la clindamycine, macrolides comme l\'érythromycine) détruisent la flore intestinale et laissent proliférer Clostridium difficile : entérotoxémie souvent mortelle.',
      signes: 'Anorexie, diarrhée, déshydratation, hypothermie, abattement (signes 6 à 48h après le début du traitement). La streptomycine et la dihydrostreptomycine sont en plus directement toxiques chez la gerbille, le cobaye, le hamster et la souris.',
      notes: 'Privilégier un spectre Gram négatif (ex. fluoroquinolones) et la voie parentérale. Risque plus élevé par voie orale.' },
    { nom: 'Cannabis (THC : comestibles, huiles, fleurs, concentrés)', especes: ['chien', 'chat'], toxicite: 'Modérée',
      mecanisme: 'Le THC agit sur les récepteurs cannabinoïdes du cerveau. Les comestibles peuvent aussi contenir du chocolat ou du xylitol.',
      signes: 'Abattement, ataxie, hyperesthésie, incontinence urinaire, mydriase, vomissements, hypersalivation, bradycardie, hypothermie, tremblements; agitation et vocalises chez certains.',
      notes: 'Beaucoup d\'animaux malades, très peu de décès. Le chien est de loin le plus souvent touché.' },
    { nom: 'Lactones macrocycliques (ivermectine, moxidectine, milbémycine)', especes: ['chien', 'chat'], toxicite: 'Modérée à élevée (très élevée chez les chiens porteurs de la mutation MDR1)', sensibles: ['chien'],
      mecanisme: 'Stimulent les récepteurs GABA du cerveau. La glycoprotéine P empêche normalement leur entrée dans le cerveau; elle est absente chez les chiens porteurs de la mutation MDR1 (colley, berger australien, berger shetland et autres).',
      signes: 'Mydriase, cécité, hypersalivation, vomissements, ataxie, désorientation, tremblements, convulsions, coma, hypoventilation, bradycardie.',
      notes: 'Cause la plus fréquente : un chien qui mâchouille un tube de vermifuge pour chevaux.' },
    { nom: 'Isoxazolines (fluralaner, afoxolaner, sarolaner, lotilaner)', especes: ['chien', 'chat'], toxicite: 'Faible à modérée',
      mecanisme: 'Antiparasitaires externes qui bloquent les canaux chlorure des insectes; à forte dose, effets nerveux chez le mammifère.',
      signes: 'Vomissements, ataxie, fasciculations, tremblements, convulsions souvent brèves, hyperesthésie, vocalises; hypothermie chez le chat.',
      notes: 'Prudence chez les animaux épileptiques, même aux doses thérapeutiques.' },
    { nom: 'Nicotine et tabac (cigarettes, gommes, timbres, liquides de vapoteuse)', especes: ['chien', 'chat'], toxicite: 'Élevée',
      mecanisme: 'Stimule puis bloque les récepteurs nicotiniques (système nerveux, ganglions, jonction neuromusculaire).',
      signes: 'Hypersalivation, vomissements, diarrhée, excitation, tremblements, tachycardie et hypertension, puis faiblesse, paralysie, bradycardie et arrêt respiratoire dans les cas graves.',
      notes: 'Les liquides de vapoteuse sont très concentrés et s\'absorbent très vite.' },
  ],
  produits_menagers: [
    { nom: 'Antigel (éthylène glycol)', img: 'ethylene-glycol.jpg', especes: ['chien', 'chat', 'furet', 'oiseau'], toxicite: 'Très élevée (mortelle)', sensibles: ['chat'], antidote: 'antigel',
      mecanisme: 'Éthylène glycol métabolisé en acide oxalique; goût sucré très attirant. Le chat est extrêmement sensible - une très faible dose suffit.',
      signes: 'Évolution en trois temps : phase d\'ébriété neurologique (30 min à 12h : ataxie, dépression, vomissements, polyuro-polydipsie, convulsions), phase cardiopulmonaire (12-24h), puis insuffisance rénale aiguë par cristaux d\'oxalate de calcium (chat : 12-24h, chien : 36-72h), souvent irréversible.',
      notes: 'Urgence absolue : l\'antidote (fomépizole ou éthanol) n\'est efficace que s\'il est administré tôt, avant l\'atteinte rénale.' },
    { nom: 'Piles et batteries', img: 'batterie.jpg', especes: ['chien', 'chat', 'furet', 'oiseau'], toxicite: 'Modérée à élevée', sensibles: ['oiseau'], pasEmese: 'Caustique; une pile bouton peut se loger dans l\'oesophage et le brûler.',
      mecanisme: 'Piles alcalines : brûlures caustiques par fuite du contenu alcalin. Piles boutons (lithium surtout) : nécrose des tissus par courant électrique si logées dans l\'oesophage. Rétention prolongée : intoxication aux métaux lourds (zinc, plomb).',
      signes: 'Brûlures chimiques et ulcères de la bouche et du tube digestif, perforations possibles (piles boutons). Signes métalliques si rétention. Risque d\'obstruction digestive.',
      notes: 'Les oiseaux sont particulièrement sensibles aux métaux lourds.' },
    { nom: 'Huiles essentielles', img: 'huiles.jpg', especes: ['chien', 'chat', 'oiseau', 'furet'], toxicite: 'Élevée', sensibles: ['chat', 'oiseau'], pasEmese: 'Risque d\'aspiration pulmonaire.', decon: 'cutanee',
      mecanisme: 'Phénols et terpènes (arbre à thé, gaulthérie, pin, agrumes, eucalyptus, cannelle, menthe, etc.). Le chat métabolise mal ces composés (déficit de glucuronidation hépatique). Voies d\'exposition : ingestion, cutanée ou inhalation (diffuseurs).',
      signes: 'Hypersalivation, vomissements, ataxie, tremblements, dépression du SNC, atteinte hépatique, irritation cutanée.',
      notes: 'Les oiseaux sont extrêmement sensibles par inhalation : détresse respiratoire possible même à faible concentration.' },
    { nom: 'Eau de Javel (bleach)', img: 'javel.jpg', especes: ['chien', 'chat', 'oiseau'], toxicite: 'Faible à modérée', sensibles: ['oiseau'], pasEmese: 'Caustique non diluée : elle brûlerait l\'oesophage une deuxième fois.',
      mecanisme: 'Hypochlorite de sodium, agent oxydant et caustique à concentration élevée',
      signes: 'Non diluée : brûlures chimiques de la bouche et de l\'oesophage, irritation des muqueuses, vomissements. Diluée, rincée et sans odeur résiduelle, elle est sans danger pour les animaux.',
      notes: 'Les oiseaux sont extrêmement sensibles aux vapeurs; éviter tout usage dans les pièces où ils se trouvent.' },
    { nom: 'Vinaigre et eau', img: 'vinaigre.jpg', especes: ['chien', 'chat'], toxicite: 'Faible',
      mecanisme: 'Acide acétique dilué, irritant léger',
      signes: 'Irritation légère des muqueuses, léger trouble digestif si ingéré en grande quantité. Sans risque si dilué, rincé et séché avant le retour de l\'animal.' },
    { nom: 'Nettoyants enzymatiques', img: 'enzyme.jpg', especes: ['chien', 'chat', 'oiseau'], toxicite: 'Faible', sensibles: ['oiseau'],
      mecanisme: 'Enzymes protéolytiques et surfactants à faible concentration',
      signes: 'Léger trouble digestif si ingéré. Laisser sécher complètement avant de laisser l\'animal accéder à la zone traitée.',
      notes: 'Prudence avec les oiseaux, sensibles aux vapeurs de nettoyants.' },
    { nom: 'Cosmétiques (rouge à lèvres, brillant, fond de teint, mascara, fard)', img: 'cosmetic.jpg', especes: ['chien', 'chat', 'furet'], toxicite: 'Faible',
      mecanisme: 'Divers composés (pigments, cires, émollients, parfums) selon le produit',
      signes: 'Trouble digestif léger. Les produits hydratants (ex. beurre de karité) ont un effet laxatif et peuvent causer de la diarrhée.',
      notes: 'Le principal risque vient de l\'emballage ingéré : corps étranger et obstruction digestive possibles (urgence).' },
    { nom: 'Lotions hydratantes', img: 'lotion.jpg', especes: ['chien', 'chat'], toxicite: 'Faible à modérée',
      mecanisme: 'Émollients, propylène glycol et parfums selon la formulation',
      signes: 'Petite quantité léchée : trouble digestif léger. Grande quantité : trouble plus marqué.',
      notes: 'En cas de vomissement, risque de pneumonie par aspiration.' },
    { nom: 'Vaseline (gelée de pétrole)', img: 'vaseline.jpg', especes: ['chien', 'chat'], toxicite: 'Faible', pasEmese: 'Produit pétrolier : risque de pneumonie par aspiration.',
      mecanisme: 'Gelée de pétrole, hydrocarbure minéral non absorbé',
      signes: 'Effet laxatif : trouble digestif et diarrhée, plus marqué si grande quantité absorbée.',
      notes: 'Risque de pneumonie par aspiration en cas de vomissement.' },
    { nom: 'Savon en barre', img: 'savon.jpg', especes: ['chien', 'chat'], toxicite: 'Faible',
      mecanisme: 'Savon anionique, irritant digestif léger',
      signes: 'Trouble digestif léger, hypersalivation. Les chiens en raffolent souvent; à garder hors de portée.',
      notes: 'Des bulles peuvent sortir du nez au vomissement, sans gravité.' },
    { nom: 'Dentifrice', img: 'pate-dent.jpg', especes: ['chien', 'chat', 'furet'], toxicite: 'Variable selon la composition',
      mecanisme: 'Peut contenir du fluorure ou du xylitol selon la marque',
      signes: 'Fluorure en grande quantité : trouble digestif sévère, arythmies, hypotension et déséquilibres électrolytiques graves. Xylitol : hypoglycémie et atteinte hépatique.',
      notes: 'La teneur en agents actifs varie beaucoup d\'une marque à l\'autre; vérifier la composition.' },
    { nom: 'Capsules et détergent à lessive liquide', img: 'detergent.jpg', especes: ['chien', 'chat', 'furet'], toxicite: 'Modérée à élevée', pasEmese: 'Mousse et tensioactifs : risque d\'aspiration pulmonaire.',
      mecanisme: 'Détergents anioniques et non-ioniques concentrés, agents tensioactifs',
      signes: 'Trouble digestif, irritation de la bouche et de la gorge. Dans certains cas, signes graves voire mortels.' },
    { nom: 'Feuilles d\'assouplissant (dryer sheets)', img: 'feuille-assouplisseur.jpg', especes: ['chien', 'chat', 'furet'], toxicite: 'Élevée', pasEmese: 'Détergents cationiques caustiques : risque de brûlure de l\'oesophage.',
      mecanisme: 'Détergents cationiques (surtout dans les feuilles neuves), agents tensioactifs très irritants',
      signes: 'Brûlures chimiques et ulcères sévères de la bouche, de l\'oesophage et de l\'estomac.',
      notes: 'Risque aussi de corps étranger et d\'obstruction digestive si la feuille est ingérée.' },
    { nom: 'Assouplissant liquide', img: 'assouplisseur-liquide.jpg', especes: ['chien', 'chat', 'furet'], toxicite: 'Élevée', pasEmese: 'Détergents cationiques caustiques : risque de brûlure de l\'oesophage.',
      mecanisme: 'Détergents cationiques concentrés, agents tensioactifs très irritants',
      signes: 'Brûlures chimiques et ulcères sévères de la bouche, de l\'oesophage et de l\'estomac.' },
  ],
  metaux: [
    { nom: 'Plomb (plombs de pêche, balles, batteries, vieilles peintures, poussières de rénovation, tuyaux anciens)', especes: ['chien', 'chat', 'furet', 'oiseau', 'cheval', 'vache'], toxicite: 'Élevée à très élevée', sensibles: ['oiseau', 'vache'], antidote: 'plomb',
      mecanisme: 'Sources variées : plombs de pêche et de chasse, batteries, jouets, vieilles peintures, poussières de rénovation, soudures, tuyaux anciens. Perturbe de nombreux systèmes enzymatiques par chélation des groupes thiol.',
      signes: 'Atteinte digestive (vomissements, douleur abdominale, constipation ou diarrhée), neurologique (ataxie, hyperexcitabilité, convulsions, cécité corticale) et hématologique. À la formule : ponctuations basophiles et nombreux globules rouges nucléés sans anémie sévère, très évocateurs.',
      notes: 'Les oiseaux y sont particulièrement sensibles (sauvagine avalant des plombs, perroquets qui rongent), de même que les bovins (batteries, peinture, vieux équipements). Antidotes : chélation (CaEDTA, succimer/DMSA, parfois D-pénicillamine).' },
    { nom: 'Zinc (pièces de 1 cent, boulons galvanisés, écrous de cages, crèmes à l\'oxyde de zinc, fermetures éclair)', especes: ['chien', 'chat', 'furet', 'oiseau'], toxicite: 'Élevée',
      mecanisme: 'Ingestion de pièces de monnaie, boulons galvanisés ou écrous de cages. Au Canada, les pièces de 1 cent de la fin des années 1990 et du début des années 2000 ont une très forte teneur en zinc.',
      signes: 'Phase digestive d\'abord (anorexie, vomissements, diarrhée), puis hémolyse intravasculaire : anémie, ictère, hémoglobinurie, parfois insuffisance rénale, pancréatite et CIVD. Peut être confondu avec une anémie hémolytique à médiation immune - la radiographie révèle l\'objet métallique.',
      notes: 'Le furet présente les mêmes signes plus des saignements digestifs; chez l\'oiseau : respiration superficielle, plumes ébouriffées, yeux fermés. Traitement : retrait de l\'objet et soins de soutien; la chélation est controversée.' },
    { nom: 'Mercure (poissons contaminés, thermomètres brisés, désinfectants anciens)', especes: ['chien', 'chat'], toxicite: 'Modérée à élevée', sensibles: ['chat'], antidote: 'mercure',
      mecanisme: 'Le mercure organique (méthylmercure, accumulé dans les gros poissons) est très neurotoxique et bien absorbé. Le mercure élémentaire d\'un thermomètre brisé est mal absorbé par voie orale et présente un risque bien moindre.',
      signes: 'Signes neurologiques surtout : ataxie, tremblements, incoordination, cécité, parfois convulsions. Troubles digestifs et atteinte rénale possibles. Exposition chronique surtout.',
      notes: 'Le chat est l\'espèce classique (maladie du chat fou).' },
    { nom: 'Arsenic (rodenticides anciens, herbicides, bois traité, produits agricoles obsolètes)', especes: ['chien', 'chat', 'cheval', 'vache'], toxicite: 'Très élevée', antidote: 'arsenic',
      mecanisme: 'Vieux rodenticides, herbicides, cendres de bois traité (arséniate de cuivre chromaté), produits agricoles périmés. Inhibe les enzymes mitochondriaux et perturbe la phosphorylation oxydative.',
      signes: 'Gastro-entérite hémorragique violente : vomissements sanglants, diarrhée profuse parfois sanglante, douleur abdominale, déshydratation rapide, puis collapsus cardiovasculaire, atteinte hépatique et rénale, coma. Évolution souvent rapide.',
      notes: 'Le bétail au pâturage est aussi exposé. Antidote : chélation (dimercaprol/BAL, succimer).' },
    { nom: 'Insecticides organophosphorés et carbamates (malathion, diazinon, chlorpyrifos, carbaryl)', especes: ['chien', 'chat', 'oiseau', 'cheval', 'vache'], toxicite: 'Très élevée', sensibles: ['chat', 'oiseau'], antidote: 'organophosphores',
      mecanisme: 'Inhibition de l\'acétylcholinestérase : accumulation d\'acétylcholine aux synapses muscariniques et nicotiniques, provoquant une crise cholinergique.',
      signes: 'Hypersalivation, larmoiement, mictions et défécations involontaires (syndrome SLUD), myosis, bradycardie, fasciculations musculaires, bronchospasme et hypersécrétion bronchique, dyspnée, convulsions. La mort survient surtout par défaillance respiratoire.',
      notes: 'Antidotes : atropine (signes muscariniques) et pralidoxime (2-PAM, surtout pour les organophosphorés, à donner tôt). Le chat et les oiseaux y sont très sensibles; intoxications fréquentes en milieu agricole.' },
    { nom: 'Pyréthrinoïdes (perméthrine) : antipuces pour chien appliqués au chat', especes: ['chien', 'chat'], toxicite: 'Élevée à très élevée (chez le chat)', sensibles: ['chat'], antidote: 'pyrethrinoides', decon: 'cutanee',
      mecanisme: 'Cause classique et évitable : un antipuce concentré pour chien (perméthrine) appliqué sur un chat, ou un chat en contact étroit avec un chien fraîchement traité. Agit sur les canaux sodiques en les maintenant ouverts, causant une hyperexcitation neuronale prolongée.',
      signes: 'Tremblements, fasciculations, hyperesthésie, hypersalivation, mydriase, hyperthermie, ataxie, cécité temporaire, convulsions. La durée des tremblements est souvent longue (24 à 79h).',
      notes: 'Pas d\'antidote : décontamination (bain à l\'eau tiède et savon à vaisselle), méthocarbamol pour les tremblements, anticonvulsivants au besoin. L\'atropine n\'est PAS indiquée et est contre-indiquée - ce n\'est pas une crise cholinergique, contrairement aux organophosphorés.' },
    { nom: 'Rodenticides anticoagulants (warfarine, bromadiolone, brodifacoum, diphacinone)', especes: ['chien', 'chat', 'furet', 'oiseau'], toxicite: 'Très élevée', antidote: 'anticoagulants',
      mecanisme: 'Inhibition de la vitamine K époxyde réductase, donc baisse des facteurs de coagulation II, VII, IX et X. Les signes sont retardés : saignements typiquement 3 à 7 jours après l\'ingestion, le temps d\'épuiser les facteurs en circulation.',
      signes: 'Abattement, faiblesse, muqueuses pâles, épistaxis, toux, hémoptysie, dyspnée (hémothorax), hématomes, saignements de tout site.',
      notes: 'Antidote : vitamine K1 (phytoménadione) pendant 2 à 4 semaines (plus longtemps pour les molécules de 2e génération), avec transfusion de plasma ou de sang si saignement grave. La vitamine K1 orale s\'absorbe mieux avec un repas gras. Risque d\'empoisonnement relais (chat ou rapace mangeant un rongeur intoxiqué).' },
    { nom: 'Brométhaline (rodenticide neurotoxique)', especes: ['chien', 'chat'], toxicite: 'Très élevée',
      mecanisme: 'De plus en plus utilisée depuis le resserrement de la réglementation des anticoagulants. Découple la phosphorylation oxydative dans le SNC, provoquant un oedème cérébral. Délai de quelques heures à quelques jours.',
      signes: 'Faible dose : abattement, parésie ou paralysie des postérieurs, ataxie. Forte dose : tremblements, hyperexcitabilité, hyperesthésie, vomissements, convulsions.',
      notes: 'Aucun antidote; soins de soutien et contrôle de l\'oedème cérébral. Empoisonnement relais possible chez le chat bon chasseur.' },
    { nom: 'Métaldéhyde (appâts à limaces et escargots)', especes: ['chien', 'chat'], toxicite: 'Très élevée',
      mecanisme: 'Granulés de jardin contre limaces et escargots, parfois attirants (souvent à base de son). Diminue le GABA et la sérotonine dans le cerveau et augmente la perméabilité de la barrière hémato-encéphalique.',
      signes: 'Début rapide : tremblements intenses et continus, hyperthermie marquée, tachycardie, hypersalivation, ataxie, convulsions (surnommé "shake and bake").',
      notes: 'Aucun antidote spécifique : décontamination, myorelaxants (méthocarbamol), contrôle des convulsions et de l\'hyperthermie, soins intensifs.' },
    { nom: 'Fer (suppléments, vitamines prénatales, engrais, chaufferettes)', especes: ['chien', 'chat'], toxicite: 'Modérée à élevée',
      mecanisme: 'Corrosif pour le tube digestif, puis toxique pour les cellules (foie surtout) une fois les protéines de transport saturées. Calculer selon le fer élémentaire du produit.',
      signes: 'Vomissements, diarrhée, saignement digestif, abattement, puis amélioration trompeuse, puis choc, acidose et atteinte hépatique.',
      notes: 'Les comprimés de fer sont visibles à la radiographie.' },
  ],
}

export const INTOXICATIONS_ANTIDOTES = [
  {
    id: 'acetaminophene',
    intoxication: 'Acétaminophène (paracétamol)',
    icone: 'ti-pill',
    antidotes: [
      { generique: 'N-Acétylcystéine (NAC)', notes: 'Antidote principal : donneur de glutathion, neutralise le métabolite toxique NAPQI. Plus efficace dans les 4-8 premières heures, mais un bénéfice reste possible plus tardivement. Administrée IV ou PO.' },
      { generique: 'Bleu de méthylène', notes: 'Contre la méthémoglobinémie (sang brun, muqueuses cyanosées). Surtout utile chez le chat. Prudence : à forte dose, il peut lui-même provoquer une hémolyse chez le chat - utiliser à faible dose (1-1,5 mg/kg IV).' },
      { generique: 'Vitamine C (acide ascorbique)', notes: 'Adjuvant réducteur contre la méthémoglobinémie, souvent associé au bleu de méthylène.' },
    ],
  },
  {
    id: 'antigel',
    intoxication: 'Antigel (éthylène glycol)',
    icone: 'ti-droplet',
    antidotes: [
      { generique: 'Fomépizole (4-MP)', notes: 'Antidote de choix - inhibiteur de l\'alcool déshydrogénase. Efficace chez le chien et le chat (dose plus élevée chez le chat : 125 mg/kg charge puis 31,25 mg/kg). À donner le plus tôt possible, avant l\'insuffisance rénale. Bien supérieur à l\'éthanol.' },
      { generique: 'Éthanol', notes: 'Alternative si le fomépizole est indisponible - compétition sur l\'alcool déshydrogénase. Moins préféré : provoque dépression du SNC, acidose et hyperosmolalité.' },
    ],
  },
  {
    id: 'arsenic',
    intoxication: 'Arsenic',
    icone: 'ti-flask',
    antidotes: [
      { generique: 'Dimercaprol (BAL)', notes: 'Chélateur de référence pour l\'arsenic aigu - administré IM. Toxicité propre notable.' },
      { generique: 'Succimer (DMSA)', notes: 'Alternative orale, mieux tolérée, de plus en plus préférée pour les formes moins sévères.' },
    ],
  },
  {
    id: 'lipides',
    intoxication: 'Baclofène / Bloqueurs calciques / Bêta-bloquants',
    icone: 'ti-heart-rate-monitor',
    antidotes: [
      { generique: 'Émulsion lipidique IV (Intralipid)', notes: 'Piège lipidique pour les molécules lipophiles (baclofène, diltiazem, vérapamil, propranolol). Adjuvant aux soins intensifs (fluides, vasopresseurs, gluconate de calcium pour les bloqueurs calciques).' },
    ],
  },
  {
    id: 'benzo',
    intoxication: 'Benzodiazépines / Zolpidem',
    icone: 'ti-zzz',
    antidotes: [
      { generique: 'Flumazénil', notes: 'Antagoniste des récepteurs aux benzodiazépines - réverse la sédation. Effet court (30-60 min), à répéter si la dépression du SNC revient. À éviter si ingestion mixte avec un proconvulsivant (ex. tricycliques), car il peut abaisser le seuil convulsif.' },
    ],
  },
  {
    id: 'amatoxines',
    intoxication: 'Champignons à amatoxines (Amanita)',
    icone: 'ti-mushroom',
    antidotes: [
      { generique: 'Silibinine / Silymarine', notes: 'Bloque la captation hépatique des amatoxines par les hépatocytes. Antidote le plus reconnu pour ce type d\'empoisonnement - à débuter le plus tôt possible. Traitement de soutien hépatique intensif en parallèle.' },
    ],
  },
  {
    id: 'mercure',
    intoxication: 'Mercure',
    icone: 'ti-thermometer',
    antidotes: [
      { generique: 'Dimercaprol (BAL)', notes: 'Pour le mercure inorganique et les expositions aiguës - administré IM.' },
      { generique: 'Succimer (DMSA)', notes: 'Option orale pour le mercure organique et les expositions moins sévères. Mieux toléré que le BAL.' },
    ],
  },
  {
    id: 'methemoglobine',
    intoxication: 'Méthémoglobinémie (agents oxydants)',
    icone: 'ti-droplet-half-2',
    antidotes: [
      { generique: 'Bleu de méthylène', notes: 'Antidote de la méthémoglobinémie - réduit la méthémoglobine en hémoglobine fonctionnelle. Prudence chez le chat : peut lui-même causer hémolyse et corps de Heinz à forte dose. Utiliser à 1-1,5 mg/kg IV lent.' },
      { generique: 'Vitamine C (acide ascorbique)', notes: 'Réducteur adjuvant, moins puissant que le bleu de méthylène mais sans risque hémolytique.' },
    ],
  },
  {
    id: 'organophosphores',
    intoxication: 'Organophosphorés / Carbamates',
    icone: 'ti-bug',
    antidotes: [
      { generique: 'Atropine', notes: 'Contre les signes muscariniques (hypersalivation, mictions, défécations, bradycardie, bronchospasme - syndrome SLUD). À titrer jusqu\'à l\'assèchement des sécrétions bronchiques, pas jusqu\'à la mydriase. Doses élevées souvent nécessaires.' },
      { generique: 'Pralidoxime (2-PAM)', notes: 'Réactivateur de la cholinestérase - pour les organophosphorés seulement (inefficace contre les carbamates). D\'autant plus efficace qu\'il est donné tôt, avant le "vieillissement" irréversible de l\'enzyme. S\'associe à l\'atropine, ne la remplace pas.' },
    ],
  },
  {
    id: 'hepato',
    intoxication: 'Palmier de Sago / Xylitol (hépatotoxicité)',
    icone: 'ti-plant-2',
    antidotes: [
      { generique: 'N-Acétylcystéine (NAC)', notes: 'Hépatoprotecteur adjuvant - restaure le glutathion intrahépatique. Pas un antidote spécifique, mais réduit les dommages oxydatifs hépatiques.' },
      { generique: 'Silibinine / Silymarine', notes: 'Hépatoprotecteur adjuvant - soutient la fonction hépatique. Rôle plus marginal ici que pour les amatoxines.' },
    ],
  },
  {
    id: 'plomb',
    intoxication: 'Plomb',
    icone: 'ti-fish',
    antidotes: [
      { generique: 'Succimer (DMSA)', notes: 'Chélateur oral préféré en première intention chez l\'animal ambulatoire - bien toléré. Ne chélate pas le zinc, le cuivre ni le fer.' },
      { generique: 'CaEDTA (EDTA de calcium)', notes: 'Chélateur IV/SC du plomb, souvent utilisé en milieu hospitalier. Parfois associé au succimer ou au dimercaprol pour les cas graves.' },
      { generique: 'Dimercaprol (BAL)', notes: 'Réservé aux formes graves - administré IM, toxicité propre notable. Chélateur de référence historique pour le plomb, arsenic et mercure.' },
    ],
  },
  {
    id: 'pyrethrinoides',
    intoxication: 'Pyréthrinoïdes / Perméthrine',
    icone: 'ti-paw',
    antidotes: [
      { generique: 'Méthocarbamol', notes: 'Myorelaxant central pour contrôler les tremblements et fasciculations - traitement symptomatique principal chez le chat intoxiqué. Anticonvulsivants (diazépam, phénobarbital) si convulsions. Décontamination (bain eau tiède + savon vaisselle) en priorité.' },
      { generique: 'Émulsion lipidique IV (Intralipid)', notes: 'Adjuvant en cas de signes sévères réfractaires - séquestre les molécules lipophiles dans un compartiment lipidique sanguin. Pas un antidote spécifique. NOTE : l\'atropine est CONTRE-INDIQUÉE (ce n\'est pas une crise cholinergique).' },
    ],
  },
  {
    id: 'anticoagulants',
    intoxication: 'Rodenticides anticoagulants',
    icone: 'ti-skull',
    antidotes: [
      { generique: 'Vitamine K1 (phytoménadione)', notes: 'Antidote spécifique. Traitement prolongé : 2 semaines minimum pour les molécules de 1re génération (warfarine), 4 à 6 semaines pour les 2e génération (bromadiolone, brodifacoum, diphacinone). Mieux absorbée PO avec un repas gras. Transfusion de plasma ou de sang complet si saignement actif ou anémie sévère.' },
    ],
  },
  {
    id: 'serotonine',
    intoxication: 'Syndrome sérotoninergique',
    icone: 'ti-brain',
    antidotes: [
      { generique: 'Cyproheptadine', notes: 'Antagoniste des récepteurs 5-HT2A. Indiqué lors de surdosage d\'ISRS, IRSN, antidépresseurs tricycliques, amphétamines ou 5-HTP. Administrée par voie orale ou en lavement rectal; à répéter selon les signes. Traitement adjuvant : sédation, refroidissement, fluidothérapie.' },
    ],
  },
  {
    id: 'vitamine-d',
    intoxication: 'Vitamine D (cholécalciférol)',
    icone: 'ti-sun',
    antidotes: [
      { generique: 'Pamidronate', notes: 'Bisphosphonate contre l\'hypercalcémie - inhibe la résorption osseuse par les ostéoclastes. S\'associe aux fluides salins IV, diurèse forcée, et parfois calcitonine ou corticostéroïdes. Surveiller la calcémie et la phosphatémie sur plusieurs jours.' },
    ],
  },
]

// ─── AIDE AU DIAGNOSTIC ───────────────────────────────────

export const DEMARCHE_DIAGNOSTIC = [
  { titre: 'Stabiliser (ABCD)', detail: 'Avant tout test : voies aériennes, respiration, circulation, état neurologique. On corrige l\'urgence vitale en premier.' },
  { titre: 'Anamnèse et examen ciblés', detail: 'Accès aux toxiques et quantité estimée, moment de l\'exposition. Prendre la température et la répéter souvent (certains toxiques donnent une hyperthermie sévère). Auscultation cardiaque, puis ECG si anomalie. Radiographie pour les corps radio-opaques.' },
  { titre: 'Reconnaître le toxidrome', detail: 'Apparier le tableau clinique à l\'un des quatre syndromes pour cibler une classe de toxique avant même les analyses. C\'est le raccourci diagnostique le plus rapide.' },
  { titre: 'Confirmer par des tests ciblés', detail: 'Base de données minimale (NFS, biochimie, gaz et électrolytes) plus tests spécifiques selon la suspicion. Deux combinaisons clés : acidose + trou osmolaire élevé + montée du BUN et de la créatinine oriente vers l\'antigel; hypoglycémie précoce sévère + montée des enzymes hépatiques oriente vers le xylitol (chien).' },
  { titre: 'Antipoison, décontamination, traitement', detail: 'Appeler un centre antipoison animal le plus tôt possible. Décontaminer (cutanée, oculaire ou digestive selon le cas) en se protégeant. Traiter selon le toxique et l\'antidote.' },
]

export const TOXIDROMES = [
  {
    nom: 'Cholinergique',
    couleur: '#2563a8',
    signes: 'Signes muscariniques : hypersalivation, larmoiement, mictions (goutte à goutte), défécation, troubles digestifs (syndrome SLUDGE), myosis, toux et dyspnée (hypersécrétions bronchiques). Signes nicotiniques : tremblements et fasciculations musculaires (de la tête vers la queue), raideur ou tétanie généralisée, faiblesse pouvant aller jusqu\'à la parésie ou la paralysie.',
    classes: 'Organophosphorés et carbamates, champignons muscariniques (Inocybe, Clitocybe), médicaments cholinergiques (pilocarpine, carbachol, béthanéchol), plantes cholinergiques.',
    tests: 'Activité cholinestérase (abaissée). Reste normale avec les pyréthrinoïdes, ce qui les distingue.',
    traitement: 'Atropine pour les signes muscariniques (0,1 à 2,0 mg/kg, 1/4 IV et le reste SQ ou IM, à répéter aux 1 à 2h jusqu\'au contrôle des sécrétions). Pralidoxime / 2-PAM pour les signes nicotiniques (20 mg/kg IV sur 15 à 30 min, idéalement dans les premières 24h).',
  },
  {
    nom: 'Anticholinergique',
    couleur: '#7a5ca8',
    signes: 'Mnémonique : comportement bizarre (fou), mydriase marquée (aveugle), bouche sèche et soif intense (sec), érythème (rouge), hyperthermie (chaud). Aussi : ralentissement du transit, constipation, rétention urinaire, agitation, secousses musculaires, pouvant évoluer vers incoordination, paralysie, délire et paralysie respiratoire.',
    classes: 'Antihistaminiques (diphénhydramine), anti-nauséeux (scopolamine, dimenhydrinate, méclizine), médicaments pour vessie hyperactive (toltérodine), antipsychotiques, plantes (Datura / stramoine, belladone, liseron), atropine et glycopyrrolate.',
    tests: 'Surtout clinique. ECG si tachycardie ou arythmie; surveiller la température.',
    traitement: 'Surtout des soins de soutien (fluides, diazépam, refroidissement). Physostigmine (1 mg au total par chien, pas par kg, aux 12h) réservée à l\'agitation extrême ou à la tachycardie réfractaire. La pyridostigmine ne pénètre pas le SNC : à éviter ici.',
  },
  {
    nom: 'Sympathomimétique',
    couleur: '#c2691c',
    signes: 'Hypertension, agitation et hyperactivité, tachycardie, mydriase. Cas graves : mouvements de balancement de la tête, nausées et vomissements, tachyarythmies (TSV, TV), bradycardie réflexe sur hypertension sévère, hémorragie intracrânienne ou insuffisance rénale, rhabdomyolyse, hyperthermie. Hypokaliémie marquée avec les bêta-2 agonistes.',
    classes: 'Amphétamines et médicaments pour le TDAH, décongestionnants (pseudoéphédrine, phényléphrine), chocolat et caféine, cocaïne, phénylpropanolamine, bronchodilatateurs (albutérol).',
    tests: 'ECG (arythmies), électrolytes (hypokaliémie si bêta-agoniste), température, tension artérielle.',
    traitement: 'Pas d\'antidote. Sédation (acépromazine avec ou sans butorphanol, puis dexmédétomidine); l\'acépromazine aide aussi à baisser la tension. Esmolol pour la tachycardie. Refroidir si hyperthermie, mais cesser à 39,7 °C pour éviter l\'hypothermie. Éviter les benzodiazépines (excitation paradoxale).',
  },
  {
    nom: 'Sérotoninergique',
    couleur: '#b03a5b',
    signes: 'Agitation, vocalises, tremblements, rigidité musculaire, tachycardie, hypertension, hyperthermie sévère. Aussi : douleur abdominale, diarrhée, hypersalivation, hyperréflexie, ataxie, myoclonies, frissons, augmentation de la fréquence respiratoire, cécité transitoire, convulsions, coma, voire décès. Les récepteurs 5-HT1A donnent surtout l\'hyperactivité et l\'anxiété, les 5-HT2A l\'hyperthermie et l\'excitation neuromusculaire.',
    classes: 'ISRS, IRSN, tricycliques, tramadol, fentanyl, dextrométhorphane, millepertuis, amphétamines, cocaïne, lithium, buspirone, IMAO.',
    tests: 'Surtout clinique. ECG, électrolytes, température.',
    traitement: 'Cyproheptadine (antagoniste sérotoninergique : 1,1 mg/kg chez le chien, 2 à 4 mg au total chez le chat, PO ou en lavement rectal aux 4 à 6h). Lévétiracétam ou phénobarbital préférés aux benzodiazépines pour les convulsions. Éviter les benzodiazépines (excitation paradoxale).',
  },
]

export const NOTE_TOXIDROMES = 'Le toxidrome opioïde, bien décrit chez l\'humain, n\'est pas retenu ici : chez les animaux, ses signes varient trop d\'une espèce à l\'autre pour servir de repère fiable. En cas de suspicion d\'intoxication aux opioïdes, la réponse à la naloxone reste le meilleur indice.'

export const DECONTAMINATION = [
  {
    id: 'oculaire',
    methode: 'Décontamination oculaire',
    objectif: 'Réduire les lésions en retirant le produit de l\'oeil.',
    points: [
      'Rincer à l\'eau tiède ou au sérum physiologique pendant 15 à 20 minutes, avec des pauses au besoin pour la coopération de l\'animal.',
      'Éviter les jets à haute pression.',
      'Poser un collier élisabéthain pour éviter que l\'animal ne se traumatise l\'oeil.',
      'Après un rinçage fait à la maison, faire évaluer la cornée par un vétérinaire (recherche d\'ulcère).',
    ],
  },
  {
    id: 'cutanee',
    methode: 'Décontamination cutanée',
    objectif: 'Empêcher l\'ingestion orale et l\'absorption transcutanée du toxique.',
    points: [
      'Porter un équipement de protection (gants, lunettes, masque, tablier) : certains toxiques sont dangereux pour l\'humain.',
      'Toxique huileux : bain à l\'eau tiède avec un savon à vaisselle dégraissant, répété plusieurs fois. Les shampooings ordinaires sont insuffisants.',
      'Substance sèche : aspirer ou brosser le pelage avant le bain.',
      'Substance irritante ou corrosive : rincer abondamment à l\'eau tiède 15 à 20 minutes, sans frotter ni utiliser de jet à haute pression.',
    ],
  },
  {
    id: 'emese',
    methode: 'Induction du vomissement (émèse)',
    objectif: 'Vider l\'estomac quand l\'ingestion est récente. Plus efficace dans les 1 à 2 heures.',
    points: [
      'Contre-indications : incapacité à protéger les voies aériennes (conscience altérée, paralysie laryngée, mégaoesophage), produits caustiques ou corrosifs, produits pétroliers (risque d\'aspiration), objets tranchants, animal en convulsions ou épileptique.',
      'Chien : apomorphine (0,02 à 0,04 mg/kg IV ou IM) ou ropinirole en gouttes oculaires (Clevor). À la maison, le peroxyde d\'hydrogène 3% (1 à 2 mL/kg PO, maximum 2 doses) est l\'option la plus acceptable, mais peut léser l\'estomac.',
      'Chat : dexmédétomidine (5 à 7 mcg/kg IM, à réverser avec l\'atipamézole) ou xylazine (0,22 à 0,44 mg/kg IM, à réverser avec la yohimbine). Le peroxyde d\'hydrogène n\'est PAS recommandé chez le chat (peu efficace, gastrite nécrosante grave rapportée).',
      'Ne jamais utiliser de sel de table (hypernatrémie) ni de sirop d\'ipéca (inefficace, potentiellement cardiotoxique).',
    ],
  },
  {
    id: 'charbon',
    methode: 'Charbon activé (adsorbant)',
    objectif: 'Adsorber le toxique dans le tube digestif pour empêcher son absorption. Décontamination de premier choix.',
    points: [
      'Dose : 1 à 2 g/kg PO, la première dose avec un cathartique (accélère le transit et limite la désorption).',
      'Inefficace sur les métaux lourds (zinc, fer) et les alcools (éthylène glycol, xylitol, éthanol, méthanol).',
      'Doses multiples (sans cathartique dès la 2e) pour les toxiques à recirculation entérohépatique (théobromine du chocolat, brométhaline), à longue demi-vie (naproxène) ou à libération prolongée.',
      'Prudence avec un cathartique au magnésium chez le chat, et chez les patients déshydratés.',
    ],
  },
  {
    id: 'lavage',
    methode: 'Lavage gastrique',
    objectif: 'Vider l\'estomac quand l\'émèse est contre-indiquée ou inefficace, ou lors d\'une ingestion massive récente.',
    points: [
      'À faire rapidement après l\'exposition, sous anesthésie, avec une sonde endotrachéale gonflée pour protéger les voies aériennes.',
      'Permet de vider l\'estomac chez un animal sédaté, puis d\'administrer du charbon activé directement.',
    ],
  },
]

export const TESTS_DIAG = [
  { test: 'Bilan biochimique complet', utilite: 'Évalue la fonction hépatique, rénale, les électrolytes, le glucose, le calcium et le phosphore.', toxiques: 'Antigel (azotémie, hypocalcémie), xylitol, AINS, lys, paracétamol, raisins, vitamine D (calcium et phosphore élevés), glycosides cardiotoniques (hyperkaliémie : oléandre, digitale).' },
  { test: 'Numération formule sanguine (NFS) et frottis sanguin', utilite: 'Recherche d\'anémie et de troubles hématologiques. Le frottis révèle des indices clés : corps de Heinz, ponctuations basophiles, globules rouges nucléés.', toxiques: 'Plomb (ponctuations basophiles, GR nucléés), zinc (anémie hémolytique, parfois ponctuations basophiles), oignon et ail (corps de Heinz), paracétamol (corps de Heinz), arsenic, anticoagulants (anémie par saignement).' },
  { test: 'Analyse d\'urine (BU + sédiment)', utilite: 'Recherche de cristaux, pigmenturie (hémoglobine/myoglobine), densité urinaire, anomalies rénales.', toxiques: 'Antigel (cristaux d\'oxalate de calcium), lys, AINS, plomb, zinc (hémoglobinurie).' },
  { test: 'Gaz sanguins et lactates', utilite: 'Évalue l\'équilibre acido-basique, la perfusion tissulaire, l\'oxygénation.', toxiques: 'Antigel (acidose métabolique à trou anionique élevé), salicylés, paracétamol, arsenic.' },
  { test: 'Osmolalité et trou osmolaire', utilite: 'Un trou osmolaire élevé est le changement le plus précoce de l\'intoxication à l\'antigel (souvent dès 1h), avant l\'acidose et l\'atteinte rénale.', toxiques: 'Antigel (éthylène glycol), éthanol, propylène glycol, salicylés.' },
  { test: 'Glycémie rapide (glucomètre)', utilite: 'Dépistage immédiat d\'une hypoglycémie au chevet du patient.', toxiques: 'Xylitol (hypoglycémie), pâte à pain crue et alcool (éthanol).' },
  { test: 'Co-oxymétrie (fraction de méthémoglobine)', utilite: 'Mesure la méthémoglobine quand le sang paraît brun et les muqueuses cyanosées.', toxiques: 'Paracétamol (surtout chez le chat), agents oxydants.' },
  { test: 'Activité cholinestérase (sang)', utilite: 'Diminuée lors d\'intoxication aux organophosphorés ou carbamates; reste normale avec les pyréthrinoïdes, ce qui aide à les distinguer.', toxiques: 'Organophosphorés, carbamates.' },
  { test: 'Créatine kinase (CK)', utilite: 'S\'élève quand un toxique provoque tremblements ou convulsions (dommage musculaire secondaire).', toxiques: 'Métaldéhyde, pyréthrinoïdes (perméthrine), stimulants et drogues illicites, mycotoxines trémorigènes.' },
  { test: 'Temps de coagulation (PT/PTT)', utilite: 'Vérifie la cascade de coagulation. Le PT s\'allonge en premier avec les anticoagulants (facteur VII, demi-vie courte).', toxiques: 'Rodenticides anticoagulants (warfarine, bromadiolone, brodifacoum), champignons à amatoxines.' },
  { test: 'Bilan hépatique spécifique (ALT, AST, ALP, bilirubine)', utilite: 'Détection précoce d\'atteinte hépatique.', toxiques: 'Paracétamol, xylitol, palmier de Sago, champignons à amatoxines, arsenic.' },
  { test: 'Ammoniémie', utilite: 'Confirme une atteinte hépatique avancée (insuffisance hépatique).', toxiques: 'Champignons à amatoxines, palmier de Sago, xylitol.' },
  { test: 'Fer sérique et capacité de fixation (TIBC)', utilite: 'Confirme une intoxication au fer et aide à en évaluer la sévérité.', toxiques: 'Fer (suppléments, vitamines prénatales, engrais). Les comprimés de fer sont radio-opaques.' },
  { test: 'Radiographie abdominale', utilite: 'Visualisation de corps étrangers métalliques radio-opaques. Attention : la plupart des comprimés ne sont PAS radio-opaques (exceptions : fer, certains comprimés enrobés).', toxiques: 'Plomb, zinc (pièces de monnaie), piles, objets métalliques.' },
  { test: 'Échographie abdominale', utilite: 'Évaluation hépatique, rénale, pancréatique (ex. reins augmentés de volume avec l\'antigel).', toxiques: 'Palmier de Sago, xylitol, champignons, lys, antigel.' },
  { test: 'Électrocardiogramme (ECG)', utilite: 'Détection d\'arythmies et de troubles de conduction.', toxiques: 'Chocolat, glycosides cardiotoniques (laurier-rose, digitale, muguet), organophosphorés, bêta-bloquants et bloqueurs calciques, stimulants.' },
  { test: 'Dosage de toxiques spécifiques', utilite: 'Quantifie l\'exposition à certaines molécules (souvent en laboratoire externe, rarement sur place).', toxiques: 'Paracétamol (taux sérique), éthylène glycol, plombémie, zincémie, activité cholinestérase.' },
  { test: 'Tests de drogue urinaires (bandelettes humaines)', utilite: 'Dépistage rapide, mais conçus pour l\'humain et peu fiables chez l\'animal. Un résultat positif oriente; un négatif n\'exclut rien.', toxiques: 'Amphétamines, benzodiazépines, opiacés (assez détectables); THC très peu fiable.' },
]

export const TABLE_LABO = [
  { anomalie: 'Ammoniémie élevée', toxiques: 'Encéphalopathie hépatique (nombreux hépatotoxiques)' },
  { anomalie: 'Anémie aplasique', toxiques: 'Phénylbutazone, chloramphénicol, essence, solvants pétroliers, mycotoxines (trichothécènes)' },
  { anomalie: 'AST, ALT, LDH élevées', toxiques: 'Aflatoxine, algues bleu-vert, amatoxines, palmier de Sago, xylitol, alcaloïdes pyrrolizidiniques' },
  { anomalie: 'Azotémie (BUN, créatinine)', toxiques: 'Antigel, arsenic, cadmium, mercure, oxalates (lys), AINS, raisins, IECA, bêta-bloquants, bloqueurs calciques' },
  { anomalie: 'Ponctuations basophiles', toxiques: 'Plomb, zinc' },
  { anomalie: 'Bilirubine élevée', toxiques: 'Zinc, aflatoxine, hépatotoxiques (amatoxines, xylitol)' },
  { anomalie: 'Carboxyhémoglobine', toxiques: 'Monoxyde de carbone, inhalation de fumée' },
  { anomalie: 'Cholinestérase abaissée', toxiques: 'Organophosphorés, carbamates, algues bleu-vert, plantes du genre Solanum' },
  { anomalie: 'CK (créatine kinase) élevée', toxiques: 'Ionophores (monensin), toxiques causant tremblements ou convulsions (métaldéhyde, pyréthrinoïdes, drogues illicites, mycotoxines trémorigènes)' },
  { anomalie: 'Coagulopathie (PT, PTT)', toxiques: 'Rodenticides anticoagulants, hépatotoxiques, CIVD par hyperthermie (houblon, amphétamines, ISRS)' },
  { anomalie: 'Cristallurie', toxiques: 'Antigel, plantes à oxalates' },
  { anomalie: 'Hémolyse', toxiques: 'Cuivre, ail, oignon, érable rouge, zinc, vermifuges à la phénothiazine' },
  { anomalie: 'Hypercalcémie', toxiques: 'Vitamine D3, calcipotriène, suppléments de calcium' },
  { anomalie: 'Hyperkaliémie', toxiques: 'Glycosides cardiotoniques (digitale, oléandre), néphrotoxiques (antigel, AINS, raisins, oxalates)' },
  { anomalie: 'Hyperosmolarité (trou osmolaire)', toxiques: 'Antigel, aspirine, éthanol, propylène glycol' },
  { anomalie: 'Hypocalcémie', toxiques: 'Antigel, intoxication aux oxalates, néphrotoxiques' },
  { anomalie: 'Fer sérique et TIBC', toxiques: 'Intoxication au fer' },
  { anomalie: 'Méthémoglobine', toxiques: 'Paracétamol, cuivre, nitrites, chlorates, bleu de méthylène, inhalation de fumée' },
  { anomalie: 'Cylindres urinaires', toxiques: 'Néphrotoxiques (aminosides, AINS, antigel, raisins, lys, bêta-bloquants), arsenic, cadmium, mercure' },
]

// ─── CHECKLIST D'ANAMNÈSE ────────────────────────────────

export const CHECKLIST_ANAMNESE = [
  { categorie: 'Propriétaire', items: ['Date et coordonnées (nom, adresse, téléphone, courriel)'] },
  { categorie: 'Antécédents médicaux', items: ['Maladie dans les 6 derniers mois', 'Contact avec d\'autres animaux (30 jours)', 'Vaccination à jour', 'Médicaments récents : sprays, bains antiparasitaires, hormones, minéraux, vermifuges (par le propriétaire ou le vétérinaire?)', 'Dernier examen vétérinaire'] },
  { categorie: 'Environnement', items: ['Lieu : pâturage, bois, près d\'un cours d\'eau, intérieur; changements récents', 'Type de logement (intérieur, extérieur, mixte)', 'Âge et type de construction (bois, métal, béton)', 'Accès récent aux ordures, pesticides, jardin, bois traité, vieux matériaux; brûlage récent?', 'Cour clôturée, animal en liberté, toujours supervisé?', 'Structures commerciales accessibles?'] },
  { categorie: 'Patient', items: ['Espèce, race, sexe, gestation, poids, âge'] },
  { categorie: 'Histoire actuelle', items: ['Nourriture ou eau commune si plusieurs animaux atteints', 'Si groupe : morbidité et mortalité', 'Depuis quand malade? Dernière fois vu en santé?', 'Menaces malveillantes récentes?', 'Pertes d\'animaux récentes dans le voisinage?', 'Pesticides utilisés (insecticides, rodenticides, herbicides) : noms si possible', 'Matériaux de construction ou de rénovation', 'Services récents : pelouse, ensemencement, fertilisation, extermination', 'Accès aux produits automobiles, nettoyants, matériel de loisir, jardin, arbres ornementaux?', 'Médicaments en vente libre et sur ordonnance à la maison?', 'Interactions avec la faune?'] },
  { categorie: 'Alimentation', items: ['Type de diète (sèche, humide, mixte), collations, restes de table; numéro de lot', 'Changements récents; suppléments', 'Mode d\'alimentation (à la main, à volonté, supervisé, bol dehors?)', 'Accès à de la nourriture moisie, champignons, bulbes, plantes de jardin ou d\'intérieur', 'Source d\'eau (ruisseau, étang, puits, aqueduc)'] },
  { categorie: 'Signes cliniques observés', items: ['Nerveux : ataxie, salivation, cécité ou pupilles anormales, dépression, excitation, convulsions, parésie', 'Digestif : anorexie, coliques, vomissements, diarrhée, méléna, constipation', 'Urinaire et rénal : polydipsie, polyurie, hématurie', 'Cardiovasculaire : arythmie, bradycardie, tachycardie, hypotension', 'Sang : anémie, hémorragie, ictère, hémoglobinurie, méthémoglobinémie', 'Pulmonaire : cyanose, dyspnée, tachypnée, râles', 'Autres : fièvre, faiblesse, ténesme'] },
]

// ─── RESSOURCES ───────────────────────────────────────────

export const RESSOURCES = [
  {
    nom: 'CAPAEQ',
    description: 'Centre antipoison pour animaux de l\'Est du Québec',
    type: 'Centre vétérinaire toxico',
    pourQui: 'Vétérinaires seulement',
    langue: 'Français (réseau pro)',
    telephone: 'Fourni aux cliniques abonnées seulement (pas public)',
    web: null,
  },
  {
    nom: 'MAPAQ',
    description: 'Ministère de l\'Agriculture, des Pêcheries et de l\'Alimentation du Québec',
    type: 'Gouvernement provincial',
    pourQui: 'Grand public',
    langue: 'Français',
    telephone: '1 800 463-5023',
    web: 'mapaq.gouv.qc.ca',
  },
  {
    nom: 'ASPCA Animal Poison Control Center',
    description: 'Centre antipoison 24/7 (États-Unis)',
    type: 'Centre 24/7 USA',
    pourQui: 'Public et vétérinaires',
    langue: 'Anglais (payant)',
    telephone: '1 888 426-4435 (frais env. 75 à 95 USD)',
    web: 'aspca.org/apcc',
  },
  {
    nom: 'Pet Poison Helpline',
    description: 'Ligne d\'aide antipoison 24/7 (États-Unis)',
    type: 'Centre 24/7 USA',
    pourQui: 'Public et vétérinaires',
    langue: 'Anglais (payant)',
    telephone: '1 855 764-7661 (frais env. 85 à 95 USD)',
    web: 'petpoisonhelpline.com',
  },
]

// ─── CATÉGORIES D'AGENTS ─────────────────────────────────
// 3 tuiles sur la première ligne, 2 plus larges sur la deuxième.
export const CATEGORIES_AGENTS = [
  { id: 'plantes', label: 'Plantes', svg: '/icone-tox-plantes.svg', dossier: 'plantes', icone: 'ti-plant' },
  { id: 'aliments', label: 'Aliments', svg: '/icone-tox-aliments.svg', dossier: 'aliments', icone: 'ti-apple' },
  { id: 'medicaments', label: 'Médicaments', svg: '/icone-tox-medicaments.svg', dossier: null, icone: 'ti-pill' },
  { id: 'produits_menagers', label: 'Produits ménagers', svg: '/icone-tox-menagers.svg', dossier: 'menagers', icone: 'ti-spray' },
  { id: 'metaux', label: 'Métaux et pesticides', svg: '/icone-tox-metaux.svg', dossier: null, icone: 'ti-flask' },
]

export const MILIEUX_PLANTES = { interieur: 'Intérieur', jardin: 'Jardin', sauvage: 'Sauvage' }

// ─── NIVEAU DE TOXICITÉ ──────────────────────────────────
/* 5 niveaux fixes, tirés du texte de la source :
   1 faible, 2 modérée, 3 élevée, 4 très élevée, 5 mortelle.
   Les fourchettes (« Modérée à élevée ») prennent le niveau du haut
   sauf « Faible à modérée » (2) et « Élevée à très élevée » (4). */
export function niveauToxicite(texte = '') {
  const t = texte.toLowerCase()
  if (t.includes('mortelle')) return 5
  if (t.startsWith('variable selon l\'esp')) return 4
  if (t.includes('très élevée')) return 4
  if (t.includes('élevée')) return 3
  if (t.includes('modérée') || t.startsWith('variable')) return 2
  return 1
}

// Texte affiché : « Très élevée (mortelle) » devient « Très élevée, mortelle ».
export function libelleToxicite(texte = '') {
  if (/^variable/i.test(texte)) return texte.split(' (')[0]
  return texte
    .replace(/ \((chez [^)]*)\)/, ' $1')
    .replace(/ \(([^)]*)\)/, ', $1')
}

// « Amaryllis (Hippeastrum) » : titre « Amaryllis », sous-titre « Hippeastrum ».
export function decouperNom(nom) {
  const m = nom.match(/^(.*?) \(([^)]*)\)(.*)$/)
  if (!m) return { titre: nom, sous: '' }
  return { titre: (m[1] + m[3]).trim(), sous: m[2] }
}

function slugifier(texte) {
  return texte
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

/* Tous les toxiques à plat, avec leur catégorie, leur niveau, leur titre
   découpé et un identifiant stable pour les liens (?fiche=...). */
let cacheTous = null
export function tousLesToxiques() {
  if (cacheTous) return cacheTous
  const vus = new Set()
  cacheTous = CATEGORIES_AGENTS.flatMap(cat => (TOXIQUES[cat.id] || []).map(t => {
    const { titre, sous } = decouperNom(t.nom)
    let slug = t.img ? t.img.replace(/\.[a-z]+$/i, '') : slugifier(titre.split(' : ')[0])
    while (vus.has(slug)) slug += '-2'
    vus.add(slug)
    return {
      ...t,
      slug,
      titre,
      sous,
      agent: cat.id,
      dossier: cat.dossier,
      niveau: niveauToxicite(t.toxicite),
      libelle: libelleToxicite(t.toxicite),
      clinique: CLINIQUE[slug] || null,
    }
  }))
  return cacheTous
}
