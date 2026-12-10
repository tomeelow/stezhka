import type { Habitat, Sketch, PlantKey } from '../../src/pack/schema.ts';

/**
 * Common trees of Warsaw and central Poland, with what to look at in winter. These texts
 * belong on the species page ("how to recognise it"); they are never shown as the reason
 * for an identification.
 */
export interface TreeCuration {
  /** Picked from Wikidata's names for the species; the build checks they are among them */
  names: { en: string; uk: string };
  sketch: Sketch;
  habitats: Habitat[];
  bark: { en: string; uk: string };
  buds: { en: string; uk: string };
}

export const TREES: Record<string, TreeCuration> = {
  'Betula pendula': {
    names: { en: 'Silver Birch', uk: 'Береза бородавчата' },
    sketch: 'broadleaf',
    habitats: ['forest', 'park', 'town'],
    bark: {
      en: 'White and papery, peeling in strips; black, cracked diamonds at the base of old trees.',
      uk: 'Біла, наче папір, лущиться смужками; біля землі в старих дерев — чорні потріскані ромби.',
    },
    buds: {
      en: 'Small, pointed and slightly sticky on thin, drooping twigs dotted with warts.',
      uk: 'Дрібні, загострені, трохи липкі, на тонких звислих гілочках з бородавочками.',
    },
  },
  'Betula pubescens': {
    names: { en: 'Downy Birch', uk: 'Береза пухнаста' },
    sketch: 'broadleaf',
    habitats: ['wetland', 'forest'],
    bark: {
      en: 'White, smoother than silver birch, without the black cracked base.',
      uk: 'Біла, гладкіша, ніж у берези повислої, без чорної потрісканої основи.',
    },
    buds: {
      en: 'Small and pointed on twigs that are downy, not warty, and grow upwards.',
      uk: 'Дрібні, загострені, на опушених, а не бородавчастих гілочках, що ростуть угору.',
    },
  },
  'Quercus robur': {
    names: { en: 'Pedunculate Oak', uk: 'Дуб звичайний' },
    sketch: 'broadleaf',
    habitats: ['forest', 'park'],
    bark: {
      en: 'Grey-brown with deep vertical furrows and ridges.',
      uk: 'Сіро-бура, з глибокими поздовжніми борознами й гребенями.',
    },
    buds: {
      en: 'Rounded, brown and clustered at the twig tips; dry leaves often hang on all winter.',
      uk: 'Округлі, бурі, скупчені на кінцях гілочок; сухе листя часто висить усю зиму.',
    },
  },
  'Quercus rubra': {
    names: { en: 'Northern Red Oak', uk: 'Дуб червоний' },
    sketch: 'broadleaf',
    habitats: ['park', 'forest'],
    bark: {
      en: 'Smooth and grey on young trees; old trees have flat, shiny ridges between shallow cracks.',
      uk: 'У молодих дерев гладка й сіра; у старих — пласкі блискучі гребені між неглибокими тріщинами.',
    },
    buds: {
      en: 'Pointed, reddish-brown and clustered at the twig tips.',
      uk: 'Загострені, червонувато-бурі, скупчені на кінцях гілочок.',
    },
  },
  'Pinus sylvestris': {
    names: { en: 'Scots Pine', uk: 'Сосна звичайна' },
    sketch: 'conifer',
    habitats: ['forest', 'park'],
    bark: {
      en: 'Orange and flaking in thin plates high up the trunk; grey-brown and furrowed below.',
      uk: 'Угорі стовбура помаранчева, лущиться тонкими пластинками; внизу сіро-бура й борозниста.',
    },
    buds: {
      en: 'Resinous buds; blue-green needles in pairs, a few centimetres long.',
      uk: 'Смолисті бруньки; синьо-зелена хвоя по дві, завдовжки кілька сантиметрів.',
    },
  },
  'Picea abies': {
    names: { en: 'Norway Spruce', uk: 'Ялина європейська' },
    sketch: 'conifer',
    habitats: ['forest', 'park'],
    bark: {
      en: 'Reddish-brown, thin and flaking in small round scales.',
      uk: 'Червонувато-бура, тонка, лущиться дрібними округлими лусочками.',
    },
    buds: {
      en: 'Single short, square-sectioned needles on little pegs; long cones hang down.',
      uk: 'Поодинокі короткі чотиригранні хвоїнки на горбочках; довгі шишки звисають донизу.',
    },
  },
  'Larix decidua': {
    names: { en: 'European Larch', uk: 'Модрина європейська' },
    sketch: 'conifer',
    habitats: ['forest', 'park'],
    bark: {
      en: 'Grey-brown and scaly, reddish in the cracks.',
      uk: 'Сіро-бура, лускувата, червонувата в тріщинах.',
    },
    buds: {
      en: 'A bare conifer in winter: knobbly short shoots and small upright cones on the twigs.',
      uk: 'Взимку хвойне дерево без хвої: горбкуваті вкорочені пагони й дрібні шишки вгору.',
    },
  },
  'Fagus sylvatica': {
    names: { en: 'European Beech', uk: 'Бук лісовий' },
    sketch: 'broadleaf',
    habitats: ['forest', 'park'],
    bark: {
      en: 'Smooth and silver-grey even on old trees.',
      uk: 'Гладка, сріблясто-сіра навіть у старих дерев.',
    },
    buds: {
      en: 'Long, thin and cigar-shaped, sticking out from the twig.',
      uk: 'Довгі, тонкі, веретеноподібні, відстовбурчені від гілочки.',
    },
  },
  'Carpinus betulus': {
    names: { en: 'Common Hornbeam', uk: 'Граб звичайний' },
    sketch: 'broadleaf',
    habitats: ['forest', 'park'],
    bark: {
      en: 'Smooth and grey with paler streaks; the trunk looks fluted, like muscle.',
      uk: 'Гладка, сіра, зі світлішими смугами; стовбур ребристий, ніби м’язистий.',
    },
    buds: {
      en: 'Small, pointed and pressed against the twig.',
      uk: 'Дрібні, загострені, притиснуті до гілочки.',
    },
  },
  'Tilia cordata': {
    names: { en: 'Small-leaved Lime', uk: 'Липа серцелиста' },
    sketch: 'broadleaf',
    habitats: ['park', 'town', 'forest'],
    bark: {
      en: 'Grey with a net of shallow ridges.',
      uk: 'Сіра, з сіткою неглибоких гребенів.',
    },
    buds: {
      en: 'Rounded, red and shiny, with two visible scales, on zigzag twigs.',
      uk: 'Округлі, червоні, блискучі, з двома помітними лусками, на зигзагоподібних гілочках.',
    },
  },
  'Tilia platyphyllos': {
    names: { en: 'Large-leaved Lime', uk: 'Липа широколиста' },
    sketch: 'broadleaf',
    habitats: ['park', 'town'],
    bark: {
      en: 'Grey with a net of ridges, much like small-leaved lime.',
      uk: 'Сіра, з сіткою гребенів, дуже схожа на липу серцелисту.',
    },
    buds: {
      en: 'Red and rounded like small-leaved lime, but on hairy twigs.',
      uk: 'Червоні й округлі, як у липи серцелистої, але на опушених гілочках.',
    },
  },
  'Acer platanoides': {
    names: { en: 'Norway Maple', uk: 'Клен звичайний' },
    sketch: 'broadleaf',
    habitats: ['park', 'town', 'forest'],
    bark: {
      en: 'Dark grey with fine, regular vertical cracks; it does not flake.',
      uk: 'Темно-сіра, з дрібними рівними поздовжніми тріщинами; не лущиться.',
    },
    buds: {
      en: 'Opposite pairs, reddish; a snapped twig bleeds milky sap.',
      uk: 'Супротивні пари, червонуваті; зламана гілочка виділяє молочний сік.',
    },
  },
  'Acer pseudoplatanus': {
    names: { en: 'Sycamore', uk: 'Явір' },
    sketch: 'broadleaf',
    habitats: ['park', 'town', 'forest'],
    bark: {
      en: 'Grey-pink, flaking in plates on old trees.',
      uk: 'Сіро-рожева, у старих дерев лущиться пластинками.',
    },
    buds: {
      en: 'Opposite pairs, plump and green with dark-edged scales.',
      uk: 'Супротивні пари, пухкі, зелені, з темною облямівкою лусок.',
    },
  },
  'Acer negundo': {
    names: { en: 'Box Elder', uk: 'Американський клен' },
    sketch: 'broadleaf',
    habitats: ['town', 'water', 'park'],
    bark: {
      en: 'Light grey-brown with shallow cracks.',
      uk: 'Світло-сіро-бура, з неглибокими тріщинами.',
    },
    buds: {
      en: 'Opposite, small and white-downy on green or purple, often bloomy twigs.',
      uk: 'Супротивні, дрібні, біло-опушені, на зелених або фіолетових, часто з восковим нальотом гілочках.',
    },
  },
  'Fraxinus excelsior': {
    names: { en: 'European Ash', uk: 'Ясен звичайний' },
    sketch: 'broadleaf',
    habitats: ['forest', 'park', 'wetland'],
    bark: {
      en: 'Pale grey, smooth when young, then with a neat net of ridges.',
      uk: 'Світло-сіра, змолоду гладка, згодом з рівною сіткою гребенів.',
    },
    buds: {
      en: 'Black, velvety and opposite on stout grey twigs: the easiest winter bud to name.',
      uk: 'Чорні, оксамитові, супротивні, на товстих сірих гілочках — найлегша зимова брунька.',
    },
  },
  'Alnus glutinosa': {
    names: { en: 'Black Alder', uk: 'Вільха чорна' },
    sketch: 'broadleaf',
    habitats: ['wetland', 'water', 'forest'],
    bark: {
      en: 'Dark grey-brown and cracked into small squares.',
      uk: 'Темна сіро-бура, потріскана на дрібні квадрати.',
    },
    buds: {
      en: 'Purple and stalked; last year’s small woody cones and this year’s catkins hang together.',
      uk: 'Фіолетові, на ніжках; торішні дерев’янисті шишечки й нові сережки висять разом.',
    },
  },
  'Populus tremula': {
    names: { en: 'Eurasian Aspen', uk: 'Осика' },
    sketch: 'broadleaf',
    habitats: ['forest', 'meadow'],
    bark: {
      en: 'Smooth, grey-green with dark diamond-shaped pores.',
      uk: 'Гладка, сіро-зелена, з темними ромбоподібними сочевичками.',
    },
    buds: {
      en: 'Pointed, brown and slightly sticky, pressed to the twig.',
      uk: 'Загострені, бурі, трохи липкі, притиснуті до гілочки.',
    },
  },
  'Populus nigra': {
    names: { en: 'Black Poplar', uk: 'Тополя чорна' },
    sketch: 'broadleaf',
    habitats: ['water', 'town', 'park'],
    bark: {
      en: 'Dark grey and deeply furrowed, often with burrs on the trunk.',
      uk: 'Темно-сіра, глибоко борозниста, часто з наростами на стовбурі.',
    },
    buds: {
      en: 'Long, pointed and sticky with a balsam smell.',
      uk: 'Довгі, загострені, липкі, з бальзамічним запахом.',
    },
  },
  'Salix alba': {
    names: { en: 'White Willow', uk: 'Верба біла' },
    sketch: 'broadleaf',
    habitats: ['water', 'wetland', 'meadow'],
    bark: {
      en: 'Grey with deep crossing ridges, often on pollarded trunks by water.',
      uk: 'Сіра, з глибокими перехресними гребенями, часто на обрізаних стовбурах біля води.',
    },
    buds: {
      en: 'Each bud under a single cap-like scale, pressed to long, flexible twigs.',
      uk: 'Кожна брунька під однією лускою-ковпачком, притиснута до довгих гнучких гілок.',
    },
  },
  'Sorbus aucuparia': {
    names: { en: 'Rowan', uk: 'Горобина звичайна' },
    sketch: 'broadleaf',
    habitats: ['forest', 'park', 'town'],
    bark: {
      en: 'Smooth, shiny grey with horizontal pores.',
      uk: 'Гладка, блискуча, сіра, з поперечними сочевичками.',
    },
    buds: {
      en: 'Dark purple and woolly with white hairs; berries may hang on into winter.',
      uk: 'Темно-фіолетові, вкриті білими волосками; ягоди можуть висіти й узимку.',
    },
  },
  'Robinia pseudoacacia': {
    names: { en: 'Black Locust', uk: 'Робінія звичайна' },
    sketch: 'broadleaf',
    habitats: ['town', 'park', 'farmland'],
    bark: {
      en: 'Grey-brown with deep, rope-like interwoven ridges.',
      uk: 'Сіро-бура, з глибокими переплетеними, мов канат, гребенями.',
    },
    buds: {
      en: 'Hidden under the leaf scar, flanked by a pair of sharp thorns.',
      uk: 'Сховані під листковим рубцем, обабіч — пара гострих колючок.',
    },
  },
  'Aesculus hippocastanum': {
    names: { en: 'Horse-chestnut', uk: 'Гіркокаштан звичайний' },
    sketch: 'broadleaf',
    habitats: ['park', 'town'],
    bark: {
      en: 'Grey-brown, flaking in large plates on old trees.',
      uk: 'Сіро-бура, у старих дерев лущиться великими пластинами.',
    },
    buds: {
      en: 'Large, dark red-brown and very sticky, above horseshoe-shaped leaf scars.',
      uk: 'Великі, темно-червоно-бурі, дуже липкі, над підковоподібними листковими рубцями.',
    },
  },
  'Ulmus laevis': {
    names: { en: 'European White Elm', uk: "В'яз гладенький" },
    sketch: 'broadleaf',
    habitats: ['water', 'wetland', 'park'],
    bark: {
      en: 'Grey-brown and flaking in thin plates; old trunks have buttress roots.',
      uk: 'Сіро-бура, лущиться тонкими пластинками; старі стовбури мають дошкоподібні корені.',
    },
    buds: {
      en: 'Pointed, cone-shaped, brown with paler-edged scales, on zigzag twigs.',
      uk: 'Загострені, конусоподібні, бурі, з блідішою облямівкою лусок, на зигзагоподібних гілочках.',
    },
  },
  'Prunus padus': {
    names: { en: 'Bird Cherry', uk: 'Черемха звичайна' },
    sketch: 'broadleaf',
    habitats: ['wetland', 'forest', 'water'],
    bark: {
      en: 'Dark grey-brown with pale pores, and a bitter almond smell when scratched.',
      uk: 'Темна сіро-бура, зі світлими сочевичками; подряпана, пахне гірким мигдалем.',
    },
    buds: {
      en: 'Long, pointed, brown buds pressed to the twig.',
      uk: 'Довгі, загострені, бурі бруньки, притиснуті до гілочки.',
    },
  },
  'Prunus serotina': {
    names: { en: 'Black Cherry', uk: 'Черемха пізня' },
    sketch: 'broadleaf',
    habitats: ['forest'],
    bark: {
      en: 'Dark and smooth with pale horizontal pores; scaly like burnt potato crisps on old trees.',
      uk: 'Темна й гладка, зі світлими поперечними сочевичками; у старих дерев лускувата.',
    },
    buds: {
      en: 'Small, shiny and reddish-brown; the twig smells of bitter almond.',
      uk: 'Дрібні, блискучі, червонувато-бурі; гілочка пахне гірким мигдалем.',
    },
  },
  'Corylus avellana': {
    names: { en: 'Common Hazel', uk: 'Ліщина звичайна' },
    sketch: 'broadleaf',
    habitats: ['forest', 'park'],
    bark: {
      en: 'Smooth, shiny brown on many stems growing from one base.',
      uk: 'Гладка, блискуча, бура, на багатьох стовбурцях з одного кореня.',
    },
    buds: {
      en: 'Rounded green-brown buds; long pale catkins are already hanging in winter.',
      uk: 'Округлі зелено-бурі бруньки; довгі бліді сережки висять уже взимку.',
    },
  },
};

/**
 * Each tree's place in the plant key (src/pack/schema.ts PLANT_KEY), as seen on grown
 * trees: bark lists every state an observer may meet (smooth when young, furrowed or
 * flaking when old). Twigs and bark compiled by hand from the texts above; leaves and
 * flowers from the standard descriptions of each species. Wind-pollinated flowers that
 * are not catkins (ash, elm, box elder) give only their colour; conifers give no flowers.
 */
export const TREE_KEYS: Record<string, PlantKey> = {
  'Acer negundo': {
    form: ['tree'],
    needles: ['no'],
    buds: ['opposite'],
    budScales: ['several'],
    bark: ['smooth', 'furrowed'],
    leaves: ['opposite'],
    leafShape: ['compound'],
    leafEdge: ['toothed'],
    flowerColour: ['green'],
  },
  'Acer platanoides': {
    form: ['tree'],
    needles: ['no'],
    buds: ['opposite'],
    budScales: ['several'],
    bark: ['furrowed'],
    leaves: ['opposite'],
    leafShape: ['lobed'],
    leafEdge: ['smooth'],
    flowerShape: ['regular'],
    petals: ['five'],
    flowerColour: ['yellow', 'green'],
  },
  'Acer pseudoplatanus': {
    form: ['tree'],
    needles: ['no'],
    buds: ['opposite'],
    budScales: ['several'],
    bark: ['smooth', 'peeling'],
    leaves: ['opposite'],
    leafShape: ['lobed'],
    leafEdge: ['toothed'],
    flowerShape: ['regular'],
    petals: ['five'],
    flowerColour: ['yellow', 'green'],
  },
  'Aesculus hippocastanum': {
    form: ['tree'],
    needles: ['no'],
    buds: ['opposite'],
    budScales: ['several'],
    bark: ['smooth', 'peeling'],
    leaves: ['opposite'],
    leafShape: ['compound'],
    leafEdge: ['toothed'],
    flowerShape: ['lipped'],
    petals: ['four', 'five'],
    flowerColour: ['white'],
  },
  'Alnus glutinosa': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['furrowed'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['catkin'],
    flowerColour: ['yellow', 'purple'],
  },
  'Betula pendula': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['peeling', 'furrowed'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['catkin'],
    flowerColour: ['yellow', 'green'],
  },
  'Betula pubescens': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['peeling', 'smooth'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['catkin'],
    flowerColour: ['yellow', 'green'],
  },
  'Carpinus betulus': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['smooth'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['catkin'],
    flowerColour: ['yellow', 'green'],
  },
  'Corylus avellana': {
    form: ['tree', 'shrub'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['smooth'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['catkin'],
    flowerColour: ['yellow', 'red'],
  },
  'Fagus sylvatica': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['smooth'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['smooth'],
    flowerShape: ['catkin'],
    flowerColour: ['green', 'yellow'],
  },
  'Fraxinus excelsior': {
    form: ['tree'],
    needles: ['no'],
    buds: ['opposite'],
    budScales: ['several'],
    bark: ['smooth', 'furrowed'],
    leaves: ['opposite'],
    leafShape: ['compound'],
    leafEdge: ['toothed'],
    flowerColour: ['purple'],
  },
  'Larix decidua': {
    form: ['tree'],
    needles: ['no'],
    bark: ['peeling', 'furrowed'],
    leafShape: ['needle'],
  },
  'Picea abies': {
    form: ['tree'],
    needles: ['yes'],
    bark: ['peeling'],
    leafShape: ['needle'],
  },
  'Pinus sylvestris': {
    form: ['tree'],
    needles: ['yes'],
    bark: ['peeling', 'furrowed'],
    leafShape: ['needle'],
  },
  'Populus nigra': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['furrowed'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['catkin'],
    flowerColour: ['red'],
  },
  'Populus tremula': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['smooth'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['catkin'],
    flowerColour: ['purple', 'red'],
  },
  'Prunus padus': {
    form: ['tree', 'shrub'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['smooth'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['regular'],
    petals: ['five'],
    flowerColour: ['white'],
  },
  'Prunus serotina': {
    form: ['tree', 'shrub'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['smooth', 'peeling'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['regular'],
    petals: ['five'],
    flowerColour: ['white'],
  },
  'Quercus robur': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['furrowed'],
    leaves: ['alternate'],
    leafShape: ['lobed'],
    leafEdge: ['smooth'],
    flowerShape: ['catkin'],
    flowerColour: ['green', 'yellow'],
  },
  'Quercus rubra': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['smooth', 'furrowed'],
    leaves: ['alternate'],
    leafShape: ['lobed'],
    leafEdge: ['smooth', 'toothed'],
    flowerShape: ['catkin'],
    flowerColour: ['green', 'yellow'],
  },
  // Its buds hide under the leaf scar: nothing to count
  'Robinia pseudoacacia': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    bark: ['furrowed'],
    leaves: ['alternate'],
    leafShape: ['compound'],
    leafEdge: ['smooth'],
    flowerShape: ['lipped'],
    petals: ['five'],
    flowerColour: ['white'],
  },
  'Salix alba': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['one'],
    bark: ['furrowed'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['catkin'],
    flowerColour: ['yellow', 'green'],
  },
  'Sorbus aucuparia': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['smooth'],
    leaves: ['alternate'],
    leafShape: ['compound'],
    leafEdge: ['toothed'],
    flowerShape: ['regular'],
    petals: ['five'],
    flowerColour: ['white'],
  },
  'Tilia cordata': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['furrowed', 'smooth'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['regular'],
    petals: ['five'],
    flowerColour: ['yellow', 'white'],
  },
  'Tilia platyphyllos': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['furrowed', 'smooth'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerShape: ['regular'],
    petals: ['five'],
    flowerColour: ['yellow', 'white'],
  },
  'Ulmus laevis': {
    form: ['tree'],
    needles: ['no'],
    buds: ['alternate'],
    budScales: ['several'],
    bark: ['peeling', 'furrowed'],
    leaves: ['alternate'],
    leafShape: ['simple'],
    leafEdge: ['toothed'],
    flowerColour: ['red', 'purple'],
  },
};
