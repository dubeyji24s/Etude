/*
 * Which real amazon.in listings count as each Ecology item (owner, Dec 20 2026: "when the item is clicked the link to Amazon
 * is not coming — make sure that happens for all products in all categories").
 * Spec: 'all words | at least one of | none of'. Words match whole words in the listing's name (a trailing * = prefix).
 * AVOID items never get a buy link: they point to the better choice instead (we don't sell what we tell people to avoid).
 */
export const AVOID = {
  'bamboo-fibre-melamine-tableware': 'bagasse-plates',
  'oxo-degradable-bag': 'canvas-tote',
  'conventional-acetate-frames': 'bio-acetate-frames',
  'pla-cup': 'stainless-steel-straw',
  'pla-straw': 'stainless-steel-straw',
  'sugarcane-pe-toys': 'water-based-painted-wooden-toy',
  'stone-paper': 'recycled-paper-notebook',
  'bamboo-viscose-sheets': 'linen-bed-sheets',
  'recycled-polyester-jacket': 'merino-wool-sweater',
}

/** Not things you buy as a product on their own (an ingredient or a lens type): link the everyday product instead. */
export const SEE_ALSO = {
  'soy-based-ink': 'recycled-paper-notebook',
  'algae-ink': 'recycled-paper-notebook',
  'mineral-glass-lenses': 'recycled-metal-frames',
  'cr39-lenses': 'recycled-metal-frames',
  'polycarbonate-lenses': 'recycled-metal-frames',
  'cellulose-film': 'beeswax-food-wrap',
  'mycelium-packaging': 'corrugated-cardboard-box',
}

export const GLOBAL_NOT = 'plastic,polyester,acrylic,faux,pvc,synthetic,microfiber,microfibre,polypropylene,melamine,resin,vinyl,polyresin,artificial,imitation,printed polyester'

export const SPECS = {
  'organic-cotton-tshirt': 't-shirt*,tshirt*,tee | organic | polo,blend',
  'hemp-shirt': 'hemp | shirt*,kurta* |',
  'linen-shirt': 'linen+shirt | | look,blend,linen-look,cotton linen blend',
  'tencel-lyocell-dress': 'dress | tencel,lyocell,modal |',
  'merino-wool-sweater': 'wool | sweater*,pullover*,cardigan*,jumper* | blend,woolen look,acrylic',
  'organic-cotton-jeans': 'jeans | organic |',
  'wool-socks': 'socks | wool,woolen,woollen,merino |',
  'silk-scarf': 'scarf*,stole*,dupatta* | silk | art silk,satin,like,touch,feel,kurta,blend,set',
  'canvas-sneakers-natural-rubber': 'canvas | sneaker*,shoes | ',
  'khadi-cotton-kurta': 'khadi | kurta*,shirt* |',
  'corozo-buttons': 'buttons | corozo,tagua,coconut,wooden,wood |',
  'bamboo-toothbrush': 'toothbrush* | bamboo,neem | holder,stand',
  'bamboo-utensil-set': 'bamboo | cutlery,utensil*,spoon*,fork* | holder,stand,organizer,organiser',
  'bamboo-cutting-board': 'bamboo | chopping,cutting | stand',
  'bamboo-serving-tray': 'bamboo+tray | | organizer',
  'bamboo-planter': 'bamboo | planter*,pot* | plant,live',
  'bamboo-dish-brush': 'brush | dish,cleaning,scrub*,kitchen | toilet,hair,paint,tooth*,makeup,shoe | wooden,bamboo,coconut,coir,sisal',
  'bamboo-comb': 'comb* | neem,bamboo,wooden,wood | oil,combo',
  'bamboo-charcoal-bag': 'charcoal | bag*,purifying,freshener* |',
  'bamboo-steamer-basket': 'steamer | bamboo |',
  'bamboo-roller-blinds': 'blind*,chik*,curtain* | bamboo |',
  'gots-organic-cotton-towel': 'towel* | organic | ',
  'linen-bed-sheets': null, // shelf has no true match: research only
  'hemp-sheets': 'hemp | bedsheet*,sheet* |',
  'bamboo-lyocell-sheets': 'lyocell,tencel | bedsheet*,sheet* |',
  'organic-cotton-duvet-cover': 'organic | duvet*,quilt cover*,comforter cover* |',
  'wool-filled-comforter': 'wool | comforter*,quilt*,duvet* | blend',
  'kapok-pillow': 'pillow* | kapok,silk cotton,semal |',
  'natural-latex-pillow': 'latex | pillow* |',
  'buckwheat-hull-pillow': 'buckwheat | pillow* |',
  'linen-waffle-towel': null, // shelf has no true match: research only
  'soapnuts-reetha': 'reetha,soapnut*,soap nut* | |',
  'castile-soap': 'castile | |',
  'vinegar-citrus-cleaner': null, // shelf has no true match: research only
  'coir-broom': 'broom*,jhadu,jharu | coconut,coir,grass,phool | plastic',
  'cotton-mop-pads': 'mop | cotton | ',
  'glass-spray-bottle': 'spray+bottle* | glass |',
  'wool-dryer-balls': 'dryer+ball* | wool |',
  'laundry-detergent-sheets': 'detergent | sheet*,strip* |',
  'paper-stem-cotton-swabs': 'cotton | bud*,swab* | | paper,bamboo,biodegradable',
  'reusable-cotton-rounds': 'reusable | pad*,round* | | makeup,cotton,bamboo',
  'cotton-twine': null, // shelf has no true match: research only
  'canvas-tote': 'tote* | canvas,cotton,jute |',
  'cotton-bath-mat': 'bath | mat* | | cotton',
  'cotton-mesh-produce-bags': 'bags | mesh,produce,vegetable,fruit | | cotton,jute',
  'cotton-dish-cloth': 'cloth* | kitchen,dish | | cotton',
  'cotton-handkerchief': 'handkerchief*,hanky,hankies | cotton |',
  'cotton-coffee-filter': null, // shelf has no true match: research only
  'organic-cotton-period-pads': 'pad* | cloth,reusable,washable | | sanitary,period,menstrual',
  'bio-acetate-frames': null, // shelf has no true match: research only
  'wood-frame-glasses': null, // shelf has no true match: research only
  'bamboo-sunglasses': 'sunglasses | bamboo,wooden,wood |',
  'recycled-metal-frames': 'eyeglass*,spectacle*,optical | titanium,metal,stainless | bed',
  'castor-nylon-frames': 'frame*,eyeglass* | castor |',
  'wooden-cutlery': null, // shelf has no true match: research only
  'bagasse-plates': 'plate*,bowl* | bagasse,sugarcane |',
  'paper-plates': 'paper | plate*,cup* |',
  'areca-palm-leaf-plates': 'plate*,bowl* | areca,palm leaf |',
  'sal-leaf-pattal': 'plate*,pattal,dona | sal,leaf,banana |',
  'moulded-pulp-tray': 'tray*,egg | pulp |',
  'kraft-paper-bag': 'paper | bag*,carry bag*,pouch* | | kraft,brown',
  'home-compostable-bin-liner': 'garbage,dustbin,bin,trash | compostable,biodegradable | | bag*,liner*',
  'corrugated-cardboard-box': 'box*,carton* | corrugated,cardboard |',
  'starch-packing-peanuts': 'packing | peanut*,starch |',
  'coir-pots': 'pot*,planter* | coir,coco |',
  'peat-free-compost': null, // shelf has no true match: research only
  'jute-garden-twine': 'jute | twine,rope,thread |',
  'biochar-soil-amendment': 'biochar | |',
  'wooden-plant-labels': 'plant | label*,tag*,marker* | | wooden,wood,bamboo',
  'terracotta-olla': 'olla | |',
  'bamboo-garden-canes': 'bamboo | stick*,cane*,stake* | | garden,plant*',
  'burlap-sacks': null, // shelf has no true match: research only
  'soil-biodegradable-mulch-film': 'mulch* | biodegradable |',
  'wooden-worm-bin': 'compost* | bin*,composter* | | wooden,wood',
  'seed-balls': 'seed ball*,seedball* | |',
  'newspaper-seed-pots': 'pot* | paper,newspaper | | seed*,nursery,seedling*',
  'rattan-basket': 'basket* | rattan,cane,wicker | ',
  'seagrass-basket': 'basket* | seagrass,sea grass |',
  'water-hyacinth-basket': 'basket* | hyacinth,kauna,water hyacinth |',
  'jute-rug': 'jute | rug*,carpet*,runner*,mat* | doormat,door mat',
  'sisal-rug': 'sisal | rug*,carpet*,mat* |',
  'wool-rug': 'wool,woolen,woollen | rug*,carpet* | blend',
  'terracotta-planter': null, // shelf has no true match: research only
  'ceramic-planter': null, // shelf has no true match: research only
  'cork-coasters': 'coaster* | cork | base',
  'beeswax-candle': 'candle* | beeswax,bees wax |',
  'soy-wax-candle': 'candle* | soy | making,kit,10kg',
  'dried-botanicals': 'dried,dry | flower*,grass*,pampas,bunny tail*,lagurus |',
  'linen-cushion-cover': 'linen | cushion*,pillow cover* | look',
  'wool-throw': 'throw*,blanket* | wool,woolen,woollen | blend',
  'reclaimed-wood-frame': 'frame* | wooden,wood,reclaimed | digital,smart | photo,picture',
  'fsc-solid-wood-furniture': 'solid wood,sheesham,mango wood,teak | table*,chair*,bed,stool*,shelf,bench*,cabinet*,bookshelf,bookcase,sofa*,drawer*,stand | engineered',
  'recycled-glass-vase': 'vase* | recycled glass,glass |',
  'macrame-wall-hanging': 'macrame | wall hanging*,hanging* |',
  'coir-doormat': 'mat* | coir,coconut | | door,doormat,entrance',
  'paper-lantern-lamp': null, // shelf has no true match: research only
  'jute-basket-pouf': 'jute | basket*,pouf*,ottoman* |',
  'rattan-cane-furniture': 'chair*,table*,sofa*,stool*,swing*,furniture | rattan,cane | walking',
  'linen-upholstered-furniture': null, // shelf has no true match: research only
  'cotton-home-textiles': 'cotton | bedsheet*,throw*,pouf*,quilt*,dohar*,blanket* | blend',
  'linen-lamp-shade': 'shade* | linen,cotton,fabric | | lamp*',
  'beeswax-food-wrap': 'wrap* | beeswax,bees wax |',
  'cast-iron-pan': 'cast iron | pan*,kadhai*,kadai*,skillet*,tawa*,dosa* |',
  'stainless-lunchbox': 'lunch box*,lunchbox*,tiffin* | steel,stainless |',
  'glass-jars-bamboo-lids': 'jar*,container* | glass | | bamboo,wooden',
  'coconut-coir-scrubber': 'scrub*,scourer* | coconut,coir |',
  'swedish-dishcloth': 'sponge cloth*,swedish,cellulose | |',
  'silicone-food-bags': 'silicone | bag*,pouch* | | food,reusable,storage',
  'compost-caddy': 'compost* | bin*,caddy |',
  'linen-bread-bag': 'bread | bag* | | linen,cotton',
  'clay-water-pot-matka': 'matka,surahi,water pot,clay bottle | clay,mitti,terracotta,earthen |',
  'copper-bottle': 'copper | bottle* |',
  'shampoo-bar': null, // shelf has no true match: research only
  'safety-razor': 'safety razor* | |',
  'menstrual-cup': 'menstrual cup* | |',
  'organic-cotton-tampons': 'tampon* | organic,cotton |',
  'loofah-sponge': 'loofah*,luffa | natural |',
  'konjac-sponge': 'konjac | |',
  'wooden-hairbrush': 'hair brush*,hairbrush* | wooden,wood,bamboo,boar |',
  'silk-dental-floss': 'floss | silk,bamboo,charcoal | | dental',
  'toothpaste-tablets': 'toothpaste | tablet*,tabs |',
  'deodorant-cardboard-tube': 'deodorant | paper,cardboard,stick | | natural',
  'refillable-metal-pen': 'pen | metal,brass,steel | | refill*',
  'fountain-pen-bottled-ink': 'fountain pen*,ink bottle* | |',
  'wooden-ballpoint-pen': 'pen* | wooden,wood,bamboo | | ball*',
  'cardboard-kraft-pen': 'pen* | paper,eco | | recycled,plantable,seed',
  'seed-paper-pencil': 'pencil* | seed,plantable |',
  'fsc-graphite-pencil': 'pencil* | wooden,graphite,hb | eraser only,sharpener only',
  'recycled-paper-notebook': 'notebook*,diary,journal* | recycled,kraft,handmade paper |',
  'kraft-envelopes': 'envelope* | kraft,brown |',
  'natural-rubber-eraser': 'eraser* | natural rubber,rubber |',
  'paper-washi-tape': 'tape | washi,kraft,paper |',
  'wheat-rye-stem-straw': 'straw* | wheat,rye,grass,hay |',
  'bamboo-straw': 'straw* | bamboo |',
  'pha-straw': 'straw* | pha |',
  'paper-straw': 'straw* | paper |',
  'stainless-steel-straw': 'straw* | steel,stainless,metal | tumbler,bottle,cup,mug',
  'glass-straw': null, // shelf has no true match: research only
  'rice-pasta-straw': 'straw* | rice,pasta,edible |',
  'bagasse-straw': 'straw* | bagasse,sugarcane |',
  'fsc-hardwood-blocks': null, // shelf has no true match: research only
  'water-based-painted-wooden-toy': 'toy* | wooden,wood | ',
  'natural-rubber-teether': null, // shelf has no true match: research only
  'organic-cotton-plush': 'soft toy*,plush*,stuffed | organic,cotton,handmade,crochet* |',
  'wooden-puzzle': 'puzzle* | wooden,wood |',
  'wooden-stacking-rings': null, // shelf has no true match: research only
  'beeswax-crayons': 'crayon* | beeswax,bees wax,wax,natural |',
  'felted-wool-balls': 'ball* | felt*,wool |',
  'cardboard-playhouse': 'playhouse,play house,house | cardboard | | kids,children',
}

// Researched on amazon.in and nothing honest was found: point to the nearest everyday product instead (or null = none).
export const NEAREST = {
  'organic-cotton-jeans': 'organic-cotton-tshirt',
  'hemp-sheets': 'linen-bed-sheets',
  'castor-nylon-frames': 'recycled-metal-frames',
  'soil-biodegradable-mulch-film': 'jute-garden-twine',
  'wooden-worm-bin': 'compost-caddy',
}
