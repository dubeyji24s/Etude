/**
 * Expanded "Catalog Finds" — every family renders as its own procedural 3D model (cat + shape).
 * Prices are INTERNAL ESTIMATES only (used to keep a room inside the customer's budget);
 * the customer always pays Amazon's live price + their setup crew's quote.
 *
 * Family: { g: group, cat, shape, size [w,h,d] metres, brand, price, kw (search keywords), finish, items: [[name, colour, priceDelta?]] }
 */
const F = (g, cat, shape, size, brand, price, kw, items, finish) => ({ g, cat, shape, size, brand, price, kw, items, finish })

export const FAMILIES = [
  /* ---------------- CHAIRS ---------------- */
  F('Chairs', 'chair', 'wing', [0.82, 1.08, 0.86], 'Hearth Home', 449, 'wingback chair armchair accent chair', [
    ['Classic Wingback Chair — Oatmeal Linen', '#d8ccb8'], ['Wingback Chair — Emerald Velvet', '#2f5d4a', 40], ['Channel-Tufted Wingback — Blush Velvet', '#d9a6a0', 60],
    ['Modern Wingback — Charcoal Bouclé', '#4a4744', 30], ['Wingback Reading Chair — Navy Twill', '#27324f'],
  ]),
  F('Chairs', 'chair', 'wing', [0.82, 1.08, 0.86], 'Chester & Vale', 899, 'leather wingback chair', [['Leather Wingback Chair — Cognac', '#8a4b2a'], ['Leather Wingback Chair — Oxblood', '#5e1f1d']], 'leather'),
  F('Chairs', 'chair', 'barrel', [0.76, 0.74, 0.74], 'Atelier Commons', 379, 'barrel chair channel tufted accent chair', [
    ['Bouclé Barrel Chair — Ivory', '#ece5d8'], ['Channel Barrel Chair — Sage', '#9aaa8e'], ['Velvet Barrel Chair — Mustard', '#c9962e', 20], ['Barrel Chair — Terracotta Velvet', '#b86a47', 20],
  ]),
  F('Chairs', 'chair', 'barrel', [0.76, 0.74, 0.74], 'Chester & Vale', 649, 'leather barrel chair', [['Leather Barrel Chair — Tobacco', '#6b4128']], 'leather'),
  F('Chairs', 'chair', 'swivel', [0.86, 0.76, 0.82], 'Hearth Home', 529, 'swivel chair cuddle chair round oversized', [
    ['Round Swivel Cuddle Chair — Cream Sherpa', '#efe8dc'], ['Oversized Swivel Chair — Taupe', '#9c8d7e'], ['Swivel Accent Chair — Olive Velvet', '#6d7346'], ['Swivel Chair — Dusty Blue Bouclé', '#8ea2b8'],
  ]),
  F('Chairs', 'chair', 'slipper', [0.62, 0.84, 0.72], 'Maison Commons', 229, 'armless slipper chair accent chair', [
    ['Armless Slipper Chair — Terracotta', '#b86a47'], ['Velvet Slipper Chair — Navy', '#27324f'], ['Linen Slipper Chair — Stone', '#c9c0b1'], ['Slipper Chair — Leopard Velvet', '#b48a54'],
  ]),
  F('Chairs', 'chair', 'club', [0.86, 0.76, 0.9], 'Chester & Vale', 749, 'club chair leather armchair', [
    ['Leather Club Chair — Vintage Brown', '#6a3f24'], ['Leather Club Chair — Black', '#1f1d1c'], ['Tub Club Chair — Camel Leather', '#b07a45'],
  ], 'leather'),
  F('Chairs', 'chair', 'club', [0.86, 0.76, 0.9], 'Hearth Home', 499, 'club chair velvet armchair', [['Velvet Club Chair — Bottle Green', '#2c4a3a'], ['Club Chair — Oatmeal Performance Fabric', '#cfc4b2']]),
  F('Chairs', 'chair', 'lounge', [0.8, 0.8, 0.82], 'Atelier Commons', 589, 'lounge chair accent chair like in room reading chair', [
    ['Curved Bouclé Lounge Chair — Ivory (as in our Bedroom)', '#ebe3d5'], ['Scandinavian Lounge Chair — Sheepskin', '#f1ece2'], ['Teak-Frame Lounge Chair — Olive', '#6e7351'],
    ['Low Lounge Chair — Rust Corduroy', '#a9542f'], ['Lounge Chair — Charcoal Felt', '#3d3c3b'],
  ]),
  F('Chairs', 'chair', 'lounge', [0.8, 0.8, 0.82], 'Chester & Vale', 980, 'leather lounge chair', [['Low Lounge Chair — Camel Leather', '#a56b3a']], 'leather'),
  F('Chairs', 'chair', 'rocker', [0.66, 1.0, 0.9], 'Nordhaus', 329, 'rocking chair rocker nursery glider', [
    ['Mid-Century Rocking Chair — Walnut & Linen', '#d6ccbb'], ['Nursery Rocking Chair — Pebble Grey', '#b7b3ad', 40], ['Spindle Rocking Chair — Black Oak', '#2b2622'], ['Bentwood Rocker — Natural Cane', '#c8a77c'],
  ]),
  F('Chairs', 'chair', 'dining', [0.5, 0.88, 0.55], 'Nordhaus', 139, 'dining chair upholstered kitchen chair', [
    ['Upholstered Dining Chair — Greige', '#bdb2a3'], ['Velvet Dining Chairs (Set of 2) — Rust', '#a5532f', 120], ['Bouclé Dining Chair — Ivory', '#ece5d8', 30], ['Leather Dining Chair — Cognac', '#8a4b2a', 90],
  ]),
  F('Chairs', 'chair', 'wishbone', [0.55, 0.76, 0.52], 'Nordhaus', 189, 'wishbone chair dining chair oak paper cord', [['Wishbone-Style Dining Chair — Natural Oak', '#c49a6c'], ['Wishbone-Style Chair — Black Ash', '#2a2725']]),
  F('Chairs', 'chair', 'shell', [0.47, 0.82, 0.55], 'Maison Commons', 79, 'moulded shell chair eiffel dining chair plastic', [
    ['Moulded Shell Chair — White', '#eeeae4'], ['Moulded Shell Chair — Sage', '#9aaa8e'], ['Moulded Shell Chair — Terracotta', '#b86a47'], ['Moulded Shell Chairs (Set of 4) — Black', '#222222', 180],
  ]),
  F('Chairs', 'chair', 'windsor', [0.52, 0.92, 0.52], 'Nordhaus', 169, 'windsor spindle chair dining', [['Spindle Windsor Chair — Black', '#222222'], ['Spindle Windsor Chair — Natural Ash', '#cfae84']]),
  F('Chairs', 'chair', 'cane', [0.6, 0.82, 0.6], 'Kiln & Co.', 259, 'cane chair rattan accent chair', [['Cane & Oak Accent Armchair', '#c19a68'], ['Cane-Back Dining Chair — Walnut', '#5a3a24'], ['Rattan Peacock Chair', '#b08454', 140]]),
  F('Chairs', 'chair', 'egg', [0.95, 1.95, 0.85], 'Verdant & Co.', 349, 'hanging egg chair swing stand rattan', [['Hanging Egg Chair with Stand — Natural Rattan', '#b8946a'], ['Hanging Egg Chair — Black Wicker', '#2a2725'], ['Hanging Egg Chair — White Wicker', '#e9e4da']]),
  F('Chairs', 'chair', 'pedegg', [0.8, 1.05, 0.78], 'Atelier Commons', 690, 'egg chair pedestal swivel', [['Pedestal Egg Chair — Cream Bouclé', '#ece4d6'], ['Swivel Egg Chair — Teal Velvet', '#2f6b6b']]),
  F('Chairs', 'chair', 'papasan', [1.05, 0.88, 1.0], 'Kiln & Co.', 229, 'papasan chair rattan bowl', [['Papasan Chair — Natural Rattan / Oat Cushion', '#cfc2a8'], ['Papasan Chair — Charcoal Cushion', '#3a3a3c']]),
  F('Chairs', 'chair', 'beanbag', [0.95, 0.82, 0.95], 'Cloud Nine', 159, 'bean bag chair foam lounger', [
    ['Giant Foam Bean Bag — Sherpa Ivory', '#efe9df', 140], ['Bean Bag Chair — Corduroy Rust', '#a9542f'], ['Kids Bean Bag — Sky Blue', '#8fb3d6', -60], ['Velvet Bean Bag Lounger — Plum', '#5c3550'], ['Bean Bag — Faux Leather Black', '#202020'],
  ]),
  F('Chairs', 'chair', 'sling', [0.7, 0.86, 0.85], 'Nordhaus', 299, 'sling chair butterfly chair leather canvas', [['Leather Sling Chair — Saddle', '#7a4a2a'], ['Butterfly Chair — Black Canvas', '#222222', -120], ['Butterfly Chair — Cream Canvas', '#e9e1d3', -120]], 'leather'),
  F('Chairs', 'chair', 'office', [0.66, 1.15, 0.66], 'Ergo Lab', 299, 'office chair ergonomic task chair desk chair mesh like in room', [
    ['Ergonomic Mesh Task Chair (as in our Office)', '#2a2b2e', 120], ['Bouclé Swivel Desk Chair — Ivory', '#ece5d8'], ['Armless Vanity Desk Chair — Blush', '#e0b4ac', -120], ['Ergonomic Chair — Grey Knit', '#7d7f84'],
  ]),
  F('Chairs', 'chair', 'office', [0.66, 1.2, 0.68], 'Ergo Lab', 549, 'executive leather office chair', [['Executive Leather Office Chair — Black', '#1d1d1f'], ['Executive Leather Office Chair — Cognac', '#8a4b2a']], 'leather'),
  F('Chairs', 'chair', 'gaming', [0.7, 1.32, 0.7], 'Respawn Gear', 279, 'gaming chair racing chair footrest', [['Racing-Style Gaming Chair — Black/Red', '#1c1c1e'], ['Fabric Gaming Chair — Grey', '#6b6d71'], ['Gaming Chair with Footrest — White/Pink', '#f0e8ea']]),
  F('Chairs', 'chair', 'barstool', [0.44, 0.98, 0.44], 'Nordhaus', 129, 'bar stool counter stool kitchen', [
    ['Counter Stool — Walnut & Leather', '#5a3a24'], ['Counter Stools (Set of 2) — Black Metal', '#222222', 60], ['Bouclé Counter Stool — Ivory', '#ece5d8'], ['Rattan Bar Stool', '#b8946a'],
  ]),

  /* ---------------- RECLINERS ---------------- */
  F('Recliners', 'recliner', 'power', [0.95, 1.05, 1.0], 'Comfort Craft', 799, 'power recliner electric usb reclining chair', [
    ['Power Recliner with USB — Charcoal Fabric', '#4a4a4c'], ['Power Recliner — Oatmeal', '#cbbfae'], ['Zero-Gravity Power Recliner — Sand', '#cbb89c', 200], ['Massage & Heat Power Recliner — Grey', '#75767a', 100],
  ]),
  F('Recliners', 'recliner', 'power', [0.95, 1.05, 1.0], 'Comfort Craft', 1199, 'leather power recliner', [['Power Recliner — Cognac Leather', '#8a4b2a'], ['Push-Back Leather Recliner — Black', '#1e1d1d', -300]], 'leather'),
  F('Recliners', 'recliner', 'lift', [0.98, 1.08, 1.0], 'Comfort Craft', 899, 'power lift recliner elderly seniors lift chair', [['Power Lift Recliner — Taupe', '#9d8f80'], ['Power Lift Recliner — Navy', '#2c3550']]),
  F('Recliners', 'recliner', 'rocker', [0.92, 1.02, 0.98], 'Comfort Craft', 549, 'rocker recliner rocking reclining chair', [['Rocker Recliner — Oatmeal Microfiber', '#c8bba7'], ['Rocker Recliner — Chocolate Corduroy', '#4f3527']]),
  F('Recliners', 'recliner', 'glider', [0.9, 1.02, 0.95], 'Little Nest', 649, 'nursery glider recliner swivel', [['Nursery Swivel Glider Recliner — Dove Grey', '#b5b1ac'], ['Swivel Glider Recliner — Ivory Bouclé', '#ebe3d5']]),
  F('Recliners', 'recliner', 'wallhugger', [0.82, 1.0, 0.95], 'Comfort Craft', 499, 'wall hugger recliner space saving small', [['Wall-Hugger Recliner — Navy', '#2c3550'], ['Wall-Hugger Recliner — Mocha', '#6b5040']]),
  F('Recliners', 'recliner', 'modern', [0.86, 0.98, 0.95], 'Atelier Commons', 999, 'modern recliner track arm mid century', [['Modern Track-Arm Recliner — Ivory Bouclé', '#ebe3d5'], ['Mid-Century Recliner — Saddle Leather', '#9a5d31', 300], ['Modern Recliner — Olive Velvet', '#6d7346']]),
  F('Recliners', 'recliner', 'theater', [1.95, 1.05, 1.0], 'Comfort Craft', 1890, 'home theater recliners pair console', [['Home Theater Recliners (Row of 2) — Black Leather', '#1e1d1d'], ['Home Theater Recliners (Row of 2) — Grey Fabric', '#6b6d71', -300]], 'leather'),

  /* ---------------- SOFAS ---------------- */
  F('Sofas', 'sofa', 'chesterfield', [2.2, 0.76, 0.95], 'Chester & Vale', 1890, 'chesterfield sofa tufted rolled arm', [['Chesterfield Sofa — Oxblood Leather', '#5e1f1d'], ['Chesterfield Sofa — Cognac Leather', '#8a4b2a']], 'leather'),
  F('Sofas', 'sofa', 'chesterfield', [2.2, 0.76, 0.95], 'Chester & Vale', 1490, 'velvet chesterfield sofa', [['Velvet Chesterfield — Emerald', '#2f5d4a'], ['Velvet Chesterfield — Midnight Blue', '#232c48'], ['Chesterfield Loveseat — Blush Velvet', '#d9a6a0', -500]]),
  F('Sofas', 'sofa', 'lawson', [2.15, 0.82, 0.98], 'Hearth Home', 1190, 'sofa couch track arm deep seat performance', [
    ['Classic Track-Arm Sofa — Oatmeal', '#cfc4b2'], ['Performance Fabric Sofa — Slate', '#5e6670'], ['Deep-Seat Sofa — Ivory Linen', '#ece6da', 300], ['Queen Sleeper Sofa — Grey', '#8c8d90', 200], ['Pull-Out Sleeper Sofa — Navy', '#2b3550', 150], ['Apartment Sofa — Mustard Velvet', '#c9962e', -300],
  ]),
  F('Sofas', 'sofa', 'lawson', [1.55, 0.8, 0.92], 'Hearth Home', 790, 'loveseat small sofa two seater', [['Velvet Loveseat — Dusty Rose', '#c99a96'], ['Mid-Century Loveseat — Teal', '#2f6b6b'], ['Linen Loveseat — Sand', '#d8c7a8']]),
  F('Sofas', 'sofa', 'camel', [2.1, 0.9, 0.95], 'Chester & Vale', 1390, 'camelback sofa traditional', [['Camelback Sofa — Ivory', '#ece4d6'], ['Camelback Sofa — Sage Velvet', '#9aaa8e']]),
  F('Sofas', 'sofa', 'reclining', [2.1, 1.0, 1.0], 'Comfort Craft', 1590, 'power reclining sofa recliner couch', [['Power Reclining Sofa — Charcoal', '#3d3d40'], ['Reclining Sofa — Brown Leather', '#5b3a26', 400], ['Reclining Loveseat — Taupe', '#9d8f80', -400]]),
  F('Sofas', 'sofa', 'futon', [1.95, 0.82, 0.9], 'Cloud Nine', 349, 'futon sofa bed convertible', [['Futon Sofa Bed — Black', '#2a2a2c'], ['Wood-Frame Futon — Natural / Linen', '#d2c6b2', 100], ['Futon — Mustard', '#c9962e']]),
  F('Sofas', 'sofa', 'daybed', [2.0, 0.78, 0.9], 'Hearth Home', 899, 'daybed upholstered trundle', [['Upholstered Daybed — Sand', '#cbbca3'], ['Velvet Daybed — Moss', '#5f6b48']]),

  /* ---------------- OTTOMANS & BENCHES ---------------- */
  F('Ottomans & Benches', 'ottoman', 'round', [0.55, 0.42, 0.55], 'Kiln & Co.', 149, 'pouf ottoman footstool round', [
    ['Moroccan Leather Pouf — Tan', '#b07a45'], ['Chunky Knit Pouf — Grey', '#9a9a9a', -70], ['Round Storage Ottoman — Emerald Velvet', '#2f5d4a'], ['Jute Pouf — Natural', '#b8a07a', -40], ['Velvet Pouf — Blush', '#d9a6a0', -30],
  ]),
  F('Ottomans & Benches', 'ottoman', 'square', [0.8, 0.44, 0.8], 'Hearth Home', 299, 'cocktail ottoman square tufted footstool', [['Tufted Cocktail Ottoman — Linen', '#d8ccb8'], ['Leather Ottoman — Cognac', '#8a4b2a', 150]]),
  F('Ottomans & Benches', 'bench', 'storage', [1.2, 0.48, 0.42], 'Hearth Home', 249, 'storage bench entryway shoe bench', [['Entryway Bench with Shoe Storage — Oak', '#a07a52'], ['Tufted Storage Ottoman Bench — Grey Linen', '#a9a7a2'], ['Rattan Bench', '#b8946a']]),

  /* ---------------- BEDS ---------------- */
  F('Beds & Bedding', 'bed', 'platform', [1.7, 1.05, 2.15], 'Hearth Home', 799, 'bed frame queen upholstered platform', [['Upholstered Platform Bed — Queen, Grey', '#8c8d90'], ['Channel-Tufted Bed — Queen, Blush', '#d9a6a0', 200], ['Linen Platform Bed — Queen, Oat', '#d8ccb8']]),
  F('Beds & Bedding', 'bed', 'wood', [1.7, 1.0, 2.15], 'Nordhaus', 1090, 'solid wood bed walnut oak', [['Solid Wood Bed — Queen, Walnut', '#5a3a24'], ['Solid Wood Bed — Queen, White Oak', '#c49a6c']]),
  F('Beds & Bedding', 'bed', 'cane', [1.7, 1.15, 2.15], 'Kiln & Co.', 990, 'cane bed rattan headboard', [['Cane Headboard Bed — Queen', '#b8946a']]),
  F('Beds & Bedding', 'bed', 'canopy', [1.7, 2.0, 2.15], 'Nordhaus', 690, 'canopy bed four poster metal', [['Metal Canopy Bed — Queen, Black', '#2a2725'], ['Metal Canopy Bed — Queen, Brass', '#b8925a']]),
  F('Beds & Bedding', 'bed', 'kids', [1.05, 0.95, 2.0], 'Little Nest', 399, 'kids twin bed house bed toddler', [['Kids Twin Bed — White', '#eeeae4'], ['Kids House Bed — Natural Pine', '#d8b98c']]),

  /* ---------------- TABLES & DESKS ---------------- */
  F('Tables & Desks', 'table', 'round', [0.9, 0.4, 0.9], 'Nordhaus', 329, 'round coffee table drum', [['Round Oak Coffee Table', '#c49a6c'], ['Marble Coffee Table — Calacatta', '#ece7df', 300], ['Round Coffee Table — Black Ash', '#2a2725'], ['Travertine Drum Coffee Table', '#d8c7a8', 400]]),
  F('Tables & Desks', 'table', 'waterfall', [1.1, 0.4, 0.55], 'Atelier Commons', 249, 'glass waterfall coffee table acrylic', [['Glass Waterfall Coffee Table', '#cfe3e6'], ['Acrylic Waterfall Coffee Table', '#e8eef0']]),
  F('Tables & Desks', 'table', 'lift', [1.15, 0.46, 0.6], 'Hearth Home', 279, 'lift top coffee table storage', [['Lift-Top Coffee Table — Rustic Oak', '#8a6a4a'], ['Lift-Top Coffee Table — White', '#eeeae4']]),
  F('Tables & Desks', 'table', 'console', [1.2, 0.8, 0.35], 'Nordhaus', 289, 'console table entryway sofa table', [['Slim Console Table — Walnut', '#5a3a24'], ['Fluted Console Table — Oak', '#c49a6c', 120], ['Metal & Glass Console — Brass', '#b8925a']]),
  F('Tables & Desks', 'table', 'dining', [1.8, 0.75, 0.9], 'Nordhaus', 899, 'dining table six seat kitchen', [['Dining Table — Solid Oak, 6-Seat', '#c49a6c'], ['Dining Table — Walnut, 6-Seat', '#5a3a24', 200], ['Trestle Dining Table — Black', '#2a2725']]),
  F('Tables & Desks', 'table', 'pedestal', [1.1, 0.75, 1.1], 'Atelier Commons', 690, 'round pedestal dining table tulip', [['Round Pedestal Dining Table — White', '#eeeae4'], ['Round Pedestal Dining Table — Travertine', '#d8c7a8', 500]]),
  F('Tables & Desks', 'table', 'cart', [0.75, 0.85, 0.42], 'Lumière Maison', 199, 'bar cart serving trolley brass', [['Bar Cart — Brass & Glass', '#b8925a'], ['Bar Cart — Black & Oak', '#2a2725']]),
  F('Tables & Desks', 'sidetable', 'ctable', [0.45, 0.62, 0.36], 'Maison Commons', 89, 'c table side table laptop table', [['C-Shaped Side Table — Black', '#222222'], ['C-Table — Natural Oak', '#c49a6c'], ['C-Table — Brushed Brass', '#b8925a', 40]]),
  F('Tables & Desks', 'sidetable', 'square', [0.48, 0.55, 0.48], 'Nordhaus', 129, 'end table square nightstand with shelf', [['Square End Table with Shelf — Walnut', '#5a3a24'], ['End Table — White Oak', '#c49a6c'], ['Two-Drawer Nightstand — White', '#eeeae4', 40]]),
  F('Tables & Desks', 'sidetable', 'cube', [0.42, 0.45, 0.42], 'Atelier Commons', 199, 'cube side table travertine plinth', [['Travertine Cube Side Table', '#d8c7a8'], ['Lacquer Cube Side Table — Cherry Red', '#9b2a24'], ['Fluted Plinth Side Table — Plaster', '#e9e1d3']]),
  F('Tables & Desks', 'sidetable', 'drum', [0.45, 0.5, 0.45], 'Kiln & Co.', 149, 'drum side table rattan garden stool ceramic', [['Rattan Drum Side Table', '#b8946a'], ['Ceramic Garden Stool — Blue & White', '#c9d6e6'], ['Ceramic Garden Stool — Green Glaze', '#5f7f5a']]),
  F('Tables & Desks', 'sidetable', 'nesting', [0.55, 0.55, 0.55], 'Lumière Maison', 179, 'nesting side tables set of two', [['Nesting Side Tables (Set of 2) — Gold', '#b8925a'], ['Nesting Side Tables (Set of 2) — Black Marble', '#2a2a2c', 80]]),
  F('Tables & Desks', 'desk', 'standing', [1.4, 0.75, 0.7], 'Ergo Lab', 449, 'standing desk sit stand electric adjustable', [['Electric Standing Desk — White', '#eeeae4'], ['Electric Standing Desk — Walnut Top', '#5a3a24', 120], ['Standing Desk — Black', '#222222']]),
  F('Tables & Desks', 'desk', 'base', [1.1, 0.76, 0.55], 'Nordhaus', 249, 'writing desk small desk home office vanity', [['Small Writing Desk — White Oak', '#c49a6c'], ['Vanity Desk — White', '#eeeae4'], ['Rattan Writing Desk', '#b8946a']]),

  /* ---------------- LIGHTING ---------------- */
  F('Lighting', 'tablelamp', 'ceramic', [0.32, 0.55, 0.32], 'Lumière Maison', 129, 'table lamp ceramic bedside lamp', [['Ceramic Table Lamp — Cream', '#efe7da'], ['Ceramic Table Lamp — Sage Glaze', '#9aaa8e'], ['Gourd Table Lamp — Terracotta', '#b86a47'], ['Ceramic Table Lamp — Cobalt', '#2f4a8a']]),
  F('Lighting', 'tablelamp', 'mushroom', [0.3, 0.38, 0.3], 'Lumière Maison', 149, 'mushroom table lamp opal glass', [['Mushroom Table Lamp — Opal', '#f2ece2'], ['Mushroom Table Lamp — Amber Glass', '#c9893a'], ['Mushroom Lamp — Travertine', '#d8c7a8', 80]]),
  F('Lighting', 'tablelamp', 'rattan', [0.32, 0.5, 0.32], 'Kiln & Co.', 99, 'rattan table lamp woven shade', [['Rattan Table Lamp', '#b8946a'], ['Pleated Shade Table Lamp — Sage', '#9aaa8e'], ['Linen Drum Table Lamp — White', '#efe9df']]),
  F('Lighting', 'tablelamp', 'brass', [0.26, 0.45, 0.26], 'Lumière Maison', 119, 'brass table lamp task reading lamp cordless', [['Brass Task Table Lamp', '#b8925a'], ['Cordless Rechargeable Lamp — Black', '#222222', -40], ['Cordless Rechargeable Lamp — Chrome', '#c9ccd1', -40]]),
  F('Lighting', 'lamp', 'arc', [1.4, 2.0, 0.42], 'Lumière Maison', 299, 'arc floor lamp marble base', [['Arc Floor Lamp — Brass & Marble', '#b8925a'], ['Arc Floor Lamp — Black', '#222222', -100], ['Arc Floor Lamp — Chrome', '#c9ccd1', -60]]),
  F('Lighting', 'lamp', 'tripod', [0.6, 1.6, 0.6], 'Nordhaus', 159, 'tripod floor lamp linen shade walnut', [['Tripod Floor Lamp — Walnut & Linen', '#5a3a24'], ['Tripod Floor Lamp — Black & White', '#222222'], ['Tripod Spotlight Floor Lamp — Black', '#1d1d1f', 40]]),
  F('Lighting', 'lamp', 'lantern', [0.45, 1.55, 0.45], 'Lumière Maison', 179, 'paper lantern floor lamp rice paper', [['Paper Lantern Floor Lamp — Tall', '#f3ecdf'], ['Pleated Paper Floor Lamp', '#efe7da']]),
  F('Lighting', 'lamp', 'globe', [0.4, 1.6, 0.4], 'Lumière Maison', 199, 'globe floor lamp opal mushroom', [['Opal Globe Floor Lamp', '#efe7da'], ['RGB Smart Floor Lamp — Corner', '#20242b', -100]]),
  F('Lighting', 'candle', 'pillar', [0.26, 0.24, 0.16], 'Hearth & Wick', 29, 'pillar candles set unscented ivory', [['Pillar Candles (Set of 3) — Ivory', '#efe7da'], ['Flameless LED Pillar Candles (Set of 6)', '#f1ece2', 10], ['Pillar Candles (Set of 3) — Terracotta', '#b86a47']]),
  F('Lighting', 'candle', 'jar', [0.12, 0.13, 0.12], 'Hearth & Wick', 34, 'scented candle jar luxury three wick', [['Scented Candle — Amber Jar, Fig & Cedar', '#c9893a'], ['Three-Wick Candle — Smoke Glass, Tobacco', '#4a4440', 20], ['Scented Candle — White Tea, Frosted', '#efe9df']]),
  F('Lighting', 'candle', 'taper', [0.3, 0.4, 0.12], 'Hearth & Wick', 49, 'taper candles brass holders candlesticks', [['Taper Candles & Brass Holders (Set of 3)', '#b8925a'], ['Travertine Candlesticks with Tapers', '#d8c7a8', 20], ['Black Iron Candlesticks with Tapers', '#222222']]),
  F('Lighting', 'candle', 'diffuser', [0.12, 0.32, 0.12], 'Hearth & Wick', 39, 'reed diffuser home fragrance aroma', [['Reed Diffuser — Fig', '#c9893a'], ['Reed Diffuser — Black Amber', '#2a2725'], ['Ultrasonic Aroma Diffuser — Stone', '#d8ccb8', 10]]),

  /* ---------------- STORAGE ---------------- */
  F('Storage', 'bookcase', 'base', [0.9, 1.9, 0.34], 'Nordhaus', 349, 'bookcase bookshelf tall with books', [['Tall Oak Bookcase (styled with books)', '#c49a6c'], ['Walnut Bookcase (styled with books)', '#5a3a24', 150], ['White Bookcase (styled with books)', '#eeeae4', -100]]),
  F('Storage', 'bookcase', 'arch', [0.9, 1.95, 0.34], 'Atelier Commons', 449, 'arched bookcase cabinet', [['Arched Bookcase — Plaster White', '#ece7df'], ['Arched Bookcase — Sage', '#9aaa8e']]),
  F('Storage', 'bookcase', 'etagere', [0.8, 1.8, 0.38], 'Lumière Maison', 229, 'etagere open shelving metal glass', [['Black Metal Étagère', '#222222'], ['Brass & Glass Étagère', '#b8925a', 60]]),
  F('Storage', 'cube', 'base', [1.1, 1.1, 0.33], 'Maison Commons', 119, 'cube storage organizer bins kallax', [['Cube Storage Organizer 3×3 with Bins — White', '#eeeae4'], ['Cube Shelf 3×3 — Walnut', '#5a3a24', 40], ['Cube Organizer with Fabric Bins — Black', '#222222']]),
  F('Storage', 'cabinet', 'base', [1.5, 0.78, 0.42], 'Nordhaus', 590, 'sideboard media console credenza', [['Fluted Media Console — Oak', '#c49a6c'], ['Rattan Storage Cabinet', '#b8946a', -100], ['6-Drawer Dresser — White Oak', '#c9a57a', 100], ['Lacquer Sideboard — Forest Green', '#2f4a3a', 200]]),
  F('Storage', 'cabinet', 'tall', [0.8, 1.6, 0.42], 'Nordhaus', 449, 'tall cabinet armoire wardrobe pantry', [['Tall Storage Cabinet — White', '#eeeae4'], ['Cane-Door Armoire — Walnut', '#5a3a24', 300]]),
  F('Storage', 'basket', 'base', [0.42, 0.42, 0.42], 'Kiln & Co.', 49, 'woven storage basket seagrass blanket basket', [
    ['Woven Seagrass Basket — Large', '#b8946a'], ['Cotton Rope Blanket Basket', '#ece4d6'], ['Jute Storage Basket with Handles', '#a68a64'], ['Black Wire Basket', '#222222', -20],
  ]),
  F('Storage', 'basket', 'blanket', [0.45, 0.5, 0.45], 'Kiln & Co.', 89, 'blanket basket with throw', [['Blanket Basket with Chunky Throw', '#b8946a']]),
  F('Storage', 'wallshelf', 'base', [0.8, 0.8, 0.22], 'Nordhaus', 79, 'floating wall shelves set of three', [['Floating Wall Shelves (Set of 3) — Oak', '#c49a6c'], ['Floating Wall Shelves (Set of 3) — Black', '#222222']]),

  /* ---------------- BOOKS ---------------- */
  F('Books', 'books', 'stack', [0.34, 0.14, 0.26], 'Assouline-style', 85, 'coffee table books stack hardcover art design', [
    ['Coffee-Table Book Stack — Interior Design (3 books)', '#2f3a4a'], ['Art & Architecture Book Bundle (3)', '#b8463a'], ['Fashion Coffee-Table Books (Set of 3)', '#e6c2c4'], ['Travel Photography Book Set (3)', '#3f6d5a'],
    ['Black & White Photo Books (Set of 3)', '#1e1e20'], ['Botanical Illustration Books (Set of 3)', '#7f9a6a'], ['Iconic Chairs — Design Book Set', '#c9962e'], ['Cookbook Collection (Set of 4)', '#c9893a', -20],
  ]),
  F('Books', 'books', 'stack', [0.3, 0.12, 0.22], 'Linen Library', 49, 'decorative books faux books neutral linen bundle', [['Decorative Linen Books (Set of 5) — Neutral', '#d8ccb8'], ['Decorative Books (Set of 4) — Black & White', '#2a2a2a'], ['Decorative Books (Set of 4) — Pastel', '#d9c0d6']]),
  F('Books', 'books', 'row', [0.46, 0.27, 0.18], 'Linen Library', 120, 'book set hardcover classics bookends novels', [
    ['Classic Novels Set with Marble Bookends', '#8a3b2e'], ['Clothbound Classics (Set of 8)', '#2f5d4a'], ['Hardcover Books — Rainbow Spines (Set of 10)', '#7a5ea8'], ['Vintage Leather-Bound Books (Set of 6)', '#6a3f24', 60],
    ['Sci-Fi & Fantasy Box Set (7)', '#3a3f6e'], ['Kids Picture Books Set (10)', '#e0a33a', -40], ['Poetry Collection with Brass Bookends', '#b8925a'], ['Design & Architecture Library (8)', '#d6d2c8', 40],
  ]),
  F('Books', 'books', 'open', [0.34, 0.3, 0.24], 'Assouline-style', 95, 'oversized art book on stand display', [['Oversized Art Book on Acrylic Stand', '#ece4d6'], ['Atlas of the World — Display Edition', '#2f4a6a']]),

  /* ---------------- DECOR ---------------- */
  F('Decor', 'vase', 'bud', [0.24, 0.3, 0.12], 'Kiln & Co.', 39, 'bud vases set glass small vase', [['Bud Vase Set (3) — Amber Glass', '#c9893a'], ['Bud Vase Set (3) — Smoke Glass', '#5a5550'], ['Bud Vases with Dried Stems — Ceramic', '#e9e1d3']]),
  F('Decor', 'vase', 'bubble', [0.22, 0.24, 0.22], 'Kiln & Co.', 49, 'bubble vase ceramic round sculptural', [['Ceramic Bubble Vase — White', '#eeeae4'], ['Travertine Vase', '#d8c7a8', 40], ['Glazed Bubble Vase — Cobalt', '#2f4a8a']]),
  F('Decor', 'vase', 'stems', [0.2, 0.6, 0.2], 'Verdant & Co.', 59, 'faux eucalyptus stems vase greenery', [['Faux Eucalyptus Stems in Glass Vase', '#8aa094'], ['Olive Branches in Terracotta Vase', '#7d8a63']]),
  F('Decor', 'vase', 'pampas', [0.24, 0.85, 0.24], 'Verdant & Co.', 69, 'pampas grass dried flowers boho vase', [['Dried Pampas Grass in Floor Vase', '#e0cfae'], ['Bunny-Tail Dried Grass Bouquet', '#efe6d4', -20]]),
  F('Decor', 'vase', 'floor', [0.32, 0.7, 0.32], 'Kiln & Co.', 129, 'floor vase tall ceramic', [['Ribbed Floor Vase — Charcoal', '#3a3836'], ['Amphora Floor Vase — Terracotta', '#b86a47'], ['Tall Fluted Floor Vase — White', '#eeeae4']]),
  F('Decor', 'sculpture', 'loop', [0.24, 0.3, 0.1], 'Galerie Commons', 69, 'abstract sculpture decor object loop', [['Abstract Loop Sculpture — Black', '#222222'], ['Abstract Ring Sculpture — Brass', '#b8925a']]),
  F('Decor', 'sculpture', 'cairn', [0.18, 0.28, 0.18], 'Galerie Commons', 49, 'stacked stone cairn sculpture zen', [['Stacked Stone Cairn Sculpture', '#a8a39a'], ['Stacked Travertine Orbs', '#d8c7a8']]),
  F('Decor', 'sculpture', 'bust', [0.2, 0.36, 0.16], 'Galerie Commons', 89, 'classical bust statue plaster head', [['Classical Bust — Plaster', '#eeeae4'], ['Classical Bust — Matte Black', '#222222']]),
  F('Decor', 'sculpture', 'knot', [0.2, 0.24, 0.2], 'Galerie Commons', 59, 'knot sculpture modern object', [['Brass Knot Object', '#b8925a'], ['Ceramic Knot — Sage', '#9aaa8e']]),
  F('Decor', 'tray', 'base', [0.42, 0.12, 0.28], 'Kiln & Co.', 45, 'decorative tray coffee table styling', [['Marble Tray (styled)', '#ece7df'], ['Rattan Tray (styled)', '#b8946a', -15], ['Black Lacquer Tray (styled)', '#222222'], ['Brass Mirror Tray', '#b8925a']]),
  F('Decor', 'bowl', 'base', [0.38, 0.14, 0.38], 'Kiln & Co.', 49, 'decorative bowl dough bowl orbs fruit bowl', [['Wooden Dough Bowl with Moss Orbs', '#8a6a4a'], ['Ceramic Fruit Bowl — Speckled', '#d9cfc1'], ['Travertine Bowl', '#d8c7a8', 30]]),
  F('Decor', 'globe', 'base', [0.28, 0.42, 0.28], 'Galerie Commons', 79, 'desk globe antique world', [['Antique Desk Globe — Brass Stand', '#b8925a'], ['Black Desk Globe', '#222222']]),
  F('Decor', 'frame', 'base', [0.42, 0.24, 0.1], 'Galerie Commons', 39, 'picture frames photo frames set tabletop', [['Brass Photo Frames (Set of 3)', '#b8925a'], ['Oak Photo Frames (Set of 3)', '#c49a6c'], ['Black Photo Frames (Set of 3)', '#222222']]),

  /* ---------------- WALL DECOR ---------------- */
  F('Wall Decor', 'wallart', 'canvas', [0.9, 1.2, 0.04], 'Galerie Commons', 189, 'abstract canvas wall art painting large', [
    ['Abstract Canvas 90×120 — Terracotta', '#b86a47'], ['Abstract Canvas 90×120 — Sage & Sand', '#9aaa8e'], ['Abstract Canvas 90×120 — Midnight', '#27324f'], ['Abstract Canvas 90×120 — Blush', '#d9a6a0'], ['Minimal Line Canvas — Black on Cream', '#222222'],
  ]),
  F('Wall Decor', 'wallart', 'arch', [0.7, 1.0, 0.04], 'Galerie Commons', 129, 'arch wall art boho print framed', [['Arched Wall Art — Sand Tones', '#d8c7a8'], ['Arched Wall Art — Sunset', '#d9894a']]),
  F('Wall Decor', 'wallart', 'gallery', [1.2, 0.9, 0.03], 'Galerie Commons', 149, 'gallery wall frame set prints', [['Gallery Wall Frame Set (7) — Black', '#222222'], ['Botanical Print Set (6) — Oak Frames', '#7f9a6a'], ['Vintage Poster Set (6) — Brass Frames', '#b8925a']]),
  F('Wall Decor', 'wallart', 'macrame', [0.7, 0.9, 0.03], 'Kiln & Co.', 59, 'macrame wall hanging boho tapestry', [['Macramé Wall Hanging — Natural', '#ece4d6'], ['Woven Tapestry — Rust & Cream', '#a9542f']]),
  F('Wall Decor', 'wallart', 'plates', [1.0, 0.7, 0.04], 'Kiln & Co.', 79, 'woven wall baskets plates boho set', [['Woven Wall Basket Set (5)', '#b8946a'], ['Ceramic Wall Plates (5) — Blue & White', '#c9d6e6']]),
  F('Wall Decor', 'wallart', 'neon', [0.8, 0.45, 0.03], 'Aura Systems', 99, 'led neon sign wall light', [['LED Neon Sign — Pink Wave', '#ff5fa2'], ['LED Neon Sign — Warm White Script', '#ffd9a8'], ['LED Neon Sign — Electric Blue', '#4fb3ff']]),
  F('Wall Decor', 'wallmirror', 'round', [0.75, 0.75, 0.04], 'Lumière Maison', 149, 'round wall mirror brass frame', [['Round Wall Mirror — Brass', '#b8925a'], ['Round Wall Mirror — Black', '#222222'], ['Round Wall Mirror — Oak Frame', '#c49a6c']]),
  F('Wall Decor', 'wallmirror', 'sun', [0.85, 0.85, 0.04], 'Lumière Maison', 199, 'sunburst mirror gold starburst', [['Sunburst Mirror — Gold', '#c9a24a'], ['Rattan Sunburst Mirror', '#b8946a', -60]]),
  F('Wall Decor', 'wallmirror', 'scallop', [0.75, 0.75, 0.04], 'Kiln & Co.', 129, 'scalloped mirror rattan wavy', [['Scalloped Rattan Mirror', '#b8946a'], ['Wavy Mirror — Pink', '#e6b7b0']]),
  F('Wall Decor', 'clock', 'base', [0.45, 0.45, 0.04], 'Galerie Commons', 59, 'wall clock minimal modern', [['Minimal Wall Clock — Oak', '#c49a6c'], ['Oversized Wall Clock — Black', '#222222', 40], ['Wall Clock — Brass', '#b8925a', 20]]),
  F('Wall Decor', 'curtain', 'base', [1.4, 2.5, 0.1], 'Hearth & Loom', 89, 'linen curtains drapes pair blackout', [['Linen Curtains (Pair) — White', '#efe9df'], ['Velvet Curtains (Pair) — Emerald', '#2f5d4a', 60], ['Blackout Curtains (Pair) — Charcoal', '#3d3c3b'], ['Linen Curtains (Pair) — Terracotta', '#b86a47']]),

  /* ---------------- TEXTILES & RUGS ---------------- */
  F('Textiles & Rugs', 'pillow', 'pair', [0.9, 0.45, 0.4], 'Hearth & Loom', 49, 'throw pillows cushions covers set', [
    ['Throw Pillows (Set of 2) — Bouclé Ivory', '#ece5d8'], ['Velvet Pillows (Set of 2) — Mustard', '#c9962e'], ['Linen Pillows (Set of 2) — Sage', '#9aaa8e'], ['Faux Fur Pillows (Set of 2) — White', '#f3efe8'],
    ['Mudcloth Pillows (Set of 2) — Black/Cream', '#2a2a2a'], ['Leather Pillows (Set of 2) — Cognac', '#8a4b2a', 30], ['Velvet Pillows (Set of 2) — Navy', '#27324f'], ['Velvet Pillows (Set of 2) — Blush', '#d9a6a0'],
  ]),
  F('Textiles & Rugs', 'pillow', 'lumbar', [0.65, 0.32, 0.3], 'Hearth & Loom', 39, 'lumbar pillow long cushion', [['Lumbar Pillow — Terracotta Stripe', '#b86a47'], ['Lumbar Pillow — Oat Linen', '#d8ccb8']]),
  F('Textiles & Rugs', 'throw', 'base', [0.5, 0.12, 0.38], 'Hearth & Loom', 59, 'throw blanket knit sofa blanket', [
    ['Chunky Knit Throw — Cream', '#ece4d6'], ['Waffle Cotton Throw — Rust', '#a9542f', -20], ['Faux Fur Throw — Grey', '#a6a39f'], ['Wool Plaid Throw — Red & Brown', '#7a4a3a'], ['Heated Electric Throw — Beige', '#cbbca3'],
  ]),
  F('Textiles & Rugs', 'rug', 'round', [2.0, 0.01, 2.0], 'Hearth & Loom', 229, 'round rug jute wool', [['Round Jute Rug 6 ft', '#b8a07a'], ['Round Wool Rug 6 ft — Terracotta', '#b86a47', 80], ['Round Shag Rug 6 ft — Ivory', '#efe9df']]),
  F('Textiles & Rugs', 'rug', 'shag', [2.3, 0.03, 1.6], 'Hearth & Loom', 199, 'shag rug fluffy plush area rug', [['Shag Rug 5×8 — Ivory', '#efe9df'], ['Shag Rug 5×8 — Grey', '#9a9a9a']]),
  F('Textiles & Rugs', 'rug', 'pattern', [2.3, 0.01, 1.6], 'Hearth & Loom', 249, 'area rug washable moroccan trellis persian vintage', [['Washable Moroccan Trellis Rug 5×8', '#e8e0d2'], ['Vintage Persian-Style Rug 5×8 — Red', '#8a3b2e'], ['Vintage Persian-Style Rug 5×8 — Blue', '#2f4a6a']]),
  F('Textiles & Rugs', 'rug', 'runner', [0.75, 0.01, 2.4], 'Hearth & Loom', 99, 'runner rug hallway', [['Vintage Runner Rug 2.5×8 — Rust', '#a9542f'], ['Jute Runner Rug 2.5×8', '#b8a07a']]),
  F('Textiles & Rugs', 'rug', 'hide', [1.7, 0.01, 2.0], 'Hearth & Loom', 199, 'cowhide rug sheepskin faux', [['Faux Cowhide Rug', '#6a4a34'], ['Sheepskin Rug — Ivory', '#f3efe8', -100]]),

  /* ---------------- PLANTS ---------------- */
  F('Plants', 'plant', 'monstera', [0.9, 1.2, 0.9], 'Verdant & Co.', 89, 'monstera deliciosa plant split leaf', [['Monstera Deliciosa 3 ft in Ceramic Pot', '#3f6b45'], ['Faux Monstera 4 ft', '#4a7550', 20]]),
  F('Plants', 'plant', 'snake', [0.4, 0.95, 0.4], 'Verdant & Co.', 59, 'snake plant sansevieria low light', [['Snake Plant in Ceramic Pot', '#4f6f3e'], ['Snake Plant — Tall, Terracotta Pot', '#5a7a46', 30]]),
  F('Plants', 'plant', 'olive', [0.8, 1.85, 0.8], 'Verdant & Co.', 149, 'olive tree faux indoor tree', [['Faux Olive Tree 6 ft', '#7d8a63'], ['Live Olive Tree 5 ft', '#71805a', 40]]),
  F('Plants', 'plant', 'palm', [1.0, 1.7, 1.0], 'Verdant & Co.', 129, 'kentia palm parlor palm indoor', [['Kentia Palm 5 ft', '#4f6f3e'], ['Faux Areca Palm 5 ft', '#5a7a46']]),
  F('Plants', 'plant', 'bird', [0.7, 1.5, 0.7], 'Verdant & Co.', 169, 'bird of paradise fiddle leaf fig', [['Fiddle Leaf Fig 5 ft', '#4a6b3e'], ['Faux Bird of Paradise 5 ft', '#6f8f6a']]),
  F('Plants', 'plant', 'cactus', [0.3, 0.3, 0.18], 'Verdant & Co.', 39, 'cactus succulents small potted plants', [['Cactus Trio in Terracotta Pots', '#6f8f5a'], ['Succulent Garden Bowl', '#7f9a6a']]),
  F('Plants', 'plant', 'trailing', [0.22, 0.5, 0.22], 'Verdant & Co.', 35, 'pothos trailing plant ivy hanging', [['Trailing Pothos in Ceramic Pot', '#4f7a3e'], ['String of Pearls Plant', '#6f9a5a']]),
  F('Plants', 'plant', 'bonsai', [0.3, 0.3, 0.22], 'Verdant & Co.', 59, 'bonsai tree juniper', [['Juniper Bonsai', '#4f6f3e'], ['Faux Bonsai — Pine', '#5a7a46']]),

  /* ---------------- TECH ---------------- */
  F('Electronics', 'tech', 'speaker', [0.12, 0.18, 0.12], 'Aura Systems', 99, 'smart speaker voice assistant fabric', [['Smart Speaker — Charcoal Fabric', '#4a4a4c'], ['Smart Speaker — Chalk', '#e9e6e1']]),
  F('Electronics', 'tech', 'bookspeakers', [0.5, 0.25, 0.2], 'Aura Systems', 249, 'bookshelf speakers powered pair', [['Powered Bookshelf Speakers (Pair) — Walnut', '#5a3a24'], ['Powered Bookshelf Speakers (Pair) — White', '#eeeae4']]),
  F('Electronics', 'tech', 'turntable', [0.45, 0.14, 0.36], 'Aura Systems', 279, 'turntable record player vinyl', [['Turntable Record Player — Walnut', '#5a3a24'], ['Turntable — Matte Black', '#222222', -60]]),
  F('Electronics', 'tech', 'smartdisplay', [0.26, 0.18, 0.12], 'Aura Systems', 129, 'smart display digital photo frame', [['Smart Display 10"', '#eeeae4'], ['Digital Art Frame 15"', '#222222', 120]]),
  F('Electronics', 'tech', 'purifier', [0.3, 0.75, 0.3], 'Aura Systems', 229, 'air purifier hepa tower quiet', [['HEPA Air Purifier — Tower, White', '#eeeae4'], ['HEPA Air Purifier — Tower, Black', '#2a2b2e']]),
  F('Electronics', 'tech', 'projector', [0.2, 0.12, 0.2], 'Aura Systems', 349, 'mini projector 4k home cinema', [['Mini 4K Projector', '#e9e6e1'], ['Portable Projector — Grey', '#6b6d71', -100]]),
  /* ---------------- TVs & ELECTRONICS ---------------- */
  F('Electronics', 'tv', 'stand', [1.45, 0.9, 0.3], 'LG', 1799, 'oled tv 4k smart tv television 65 inch best picture gaming 120hz', [
    ['LG C-Series 65" OLED 4K Smart TV', '#151515'], ['LG C-Series 55" OLED 4K Smart TV', '#151515', -500], ['LG C-Series 77" OLED 4K Smart TV', '#151515', 1200],
  ]),
  F('Electronics', 'tv', 'stand', [1.45, 0.9, 0.3], 'Samsung', 1499, 'qled neo qled mini led tv 4k smart tv bright room', [
    ['Samsung 65" Neo QLED Mini-LED 4K TV', '#1c1c1e'], ['Samsung 75" Neo QLED Mini-LED 4K TV', '#1c1c1e', 700], ['Samsung 55" QLED 4K TV', '#1c1c1e', -700],
  ]),
  F('Electronics', 'tv', 'stand', [1.45, 0.9, 0.3], 'Sony', 1999, 'sony bravia tv oled mini led movies', [['Sony BRAVIA 65" Mini-LED 4K TV', '#111111'], ['Sony BRAVIA 65" OLED 4K TV', '#111111', 500]]),
  F('Electronics', 'tv', 'stand', [1.45, 0.9, 0.3], 'TCL', 699, 'budget tv mini led qled google tv value', [['TCL 65" QD-Mini LED 4K Google TV', '#1a1a1a'], ['TCL 55" QLED 4K Google TV', '#1a1a1a', -300], ['TCL 85" QD-Mini LED 4K TV', '#1a1a1a', 900]]),
  F('Electronics', 'tv', 'stand', [1.45, 0.9, 0.3], 'Hisense', 649, 'budget tv uled mini led google tv', [['Hisense 65" ULED Mini-LED 4K TV', '#1a1a1a'], ['Hisense 100" ULED 4K TV', '#1a1a1a', 1800]]),
  F('Electronics', 'tv', 'wall', [1.45, 0.84, 0.05], 'Samsung', 1499, 'art tv frame tv wall mounted tv matte display', [['Samsung The Frame 65" Art Mode TV', '#2a2a2a'], ['Samsung The Frame 55" Art Mode TV', '#d8cbb5', -300]]),
  F('Electronics', 'tv', 'easel', [1.3, 1.5, 0.6], 'Sanus', 249, 'tv easel stand floor tv stand', [['Easel TV Floor Stand (55–75") — Walnut', '#5a3a24'], ['Easel TV Floor Stand — Black', '#222222']]),
  F('Electronics', 'gadget', 'soundbar', [0.95, 0.07, 0.11], 'Sonos', 899, 'soundbar dolby atmos home theater audio', [['Sonos Arc Ultra Soundbar — Black', '#1b1b1b'], ['Sonos Beam Soundbar — White', '#eeeae4', -400]]),
  F('Electronics', 'gadget', 'soundbar', [0.95, 0.07, 0.11], 'Samsung', 999, 'soundbar subwoofer dolby atmos surround', [['Samsung Q-Series Atmos Soundbar + Sub', '#1b1b1b'], ['Bose Smart Soundbar', '#1b1b1b', -500]]),
  F('Electronics', 'gadget', 'console', [0.16, 0.3, 0.27], 'Sony', 499, 'game console playstation 4k gaming', [['PlayStation 5 Slim Console', '#eeeeee'], ['PlayStation 5 Pro Console', '#eeeeee', 200]]),
  F('Electronics', 'gadget', 'console', [0.15, 0.3, 0.15], 'Microsoft', 499, 'game console xbox gaming', [['Xbox Series X Console', '#121212'], ['Xbox Series S Console', '#f0f0f0', -150]]),
  F('Electronics', 'gadget', 'handheld', [0.27, 0.11, 0.1], 'Nintendo', 449, 'nintendo switch handheld console family gaming kids', [['Nintendo Switch 2 Console', '#2a2a2a'], ['Steam Deck OLED Handheld', '#1e1e1e', 100]]),
  F('Electronics', 'gadget', 'monitor', [0.62, 0.5, 0.22], 'Dell', 379, 'computer monitor 27 inch 4k ips display', [['Dell 27" 4K USB-C Monitor', '#1e1e1e'], ['LG 27" 4K IPS Monitor', '#e9e6e1', -60], ['Samsung Odyssey 32" OLED Gaming Monitor', '#1e1e1e', 520]]),
  F('Electronics', 'gadget', 'aio', [0.62, 0.5, 0.17], 'Apple', 1299, 'all in one desktop computer imac', [['Apple iMac 24" — Blue', '#8fb1d6'], ['Apple iMac 24" — Silver', '#dfe1e3'], ['Apple iMac 24" — Green', '#a9c9a4']]),
  F('Electronics', 'gadget', 'mini', [0.13, 0.05, 0.13], 'Apple', 599, 'mini desktop computer mac mini', [['Apple Mac mini', '#dfe1e3'], ['Apple Mac Studio', '#dfe1e3', 1400]]),
  F('Electronics', 'gadget', 'tower', [0.23, 0.47, 0.45], 'Corsair', 1899, 'gaming pc desktop tower rtx graphics', [['Gaming Desktop PC — RTX, Glass Tower', '#151515'], ['Gaming Desktop PC — White Glass Tower', '#eeeeee', 100], ['Creator Workstation Tower', '#2a2a2a', 800]]),
  F('Electronics', 'gadget', 'laptop', [0.31, 0.21, 0.22], 'Apple', 1199, 'laptop macbook notebook', [['MacBook Air 13" — Midnight', '#2b3038'], ['MacBook Air 15" — Starlight', '#e6ddd0', 200], ['MacBook Pro 14"', '#7d8085', 800]]),
  F('Electronics', 'gadget', 'laptop', [0.33, 0.22, 0.23], 'Dell', 999, 'windows laptop xps thinkpad ultrabook', [['Dell XPS 14 Laptop', '#c6c8cc'], ['Lenovo ThinkPad X1 Carbon', '#222222', 300], ['ASUS ROG Gaming Laptop', '#222222', 500]]),
  F('Electronics', 'gadget', 'tablet', [0.25, 0.18, 0.1], 'Apple', 599, 'tablet ipad', [['iPad Air 11" on Stand', '#9aa7b8'], ['iPad Pro 13" on Stand', '#5f6266', 700], ['Samsung Galaxy Tab S10', '#5f6266', 200]]),
  F('Electronics', 'gadget', 'printer', [0.42, 0.2, 0.36], 'HP', 229, 'printer all in one wireless home office', [['HP Wireless All-in-One Printer', '#eeeeee'], ['Brother Laser Printer', '#d8d8d8', -40]]),
  F('Electronics', 'gadget', 'router', [0.12, 0.2, 0.12], 'Eero', 299, 'mesh wifi router network', [['Mesh Wi-Fi 7 System (3-pack)', '#f2f2f2'], ['TP-Link Deco Mesh Wi-Fi (3-pack)', '#f2f2f2', -150]]),
  F('Electronics', 'gadget', 'hub', [0.2, 0.15, 0.1], 'Amazon', 249, 'smart home hub smart display echo show alexa google', [['Echo Show 10 Smart Display', '#2a2a2a'], ['Google Nest Hub Max', '#e8e6e1', -20], ['Echo Show 8', '#d8d4cc', -100]]),
  F('Electronics', 'gadget', 'speaker', [0.11, 0.17, 0.11], 'Sonos', 219, 'smart speaker wifi speaker multiroom', [['Sonos Era 100 Speaker', '#1b1b1b'], ['Apple HomePod', '#e9e9e9', 80], ['Echo Dot Smart Speaker', '#3a4a5a', -170]]),
  F('Electronics', 'gadget', 'headphones', [0.18, 0.22, 0.1], 'Sony', 399, 'noise cancelling headphones wireless', [['Sony WH-1000X Noise-Cancelling Headphones', '#1f1f1f'], ['AirPods Max', '#c9ccd1', 150], ['Bose QuietComfort Ultra', '#e9e4dc', 30]]),
  F('Electronics', 'gadget', 'camera', [0.07, 0.1, 0.07], 'Google', 179, 'indoor security camera smart home', [['Google Nest Cam (Indoor)', '#f2f2f2'], ['Ring Indoor Camera', '#1b1b1b', -100]]),
  F('Electronics', 'gadget', 'vr', [0.2, 0.12, 0.2], 'Meta', 499, 'vr headset virtual reality', [['Meta Quest 3 VR Headset', '#eeeeee'], ['Meta Quest 3S VR Headset', '#eeeeee', -200]]),
  F('Electronics', 'gadget', 'robotvac', [0.35, 0.1, 0.35], 'Roborock', 899, 'robot vacuum mop self emptying', [['Robot Vacuum & Mop with Dock', '#1b1b1b'], ['iRobot Roomba Combo', '#2a2a2a', -300], ['Robot Vacuum — White', '#f2f2f2', -500]]),
  F('Electronics', 'gadget', 'fan', [0.3, 1.05, 0.3], 'Dyson', 549, 'tower fan bladeless fan heater purifier', [['Dyson Purifier Cool Tower Fan', '#cfd1d4'], ['Bladeless Tower Fan', '#eeeeee', -400]]),

  /* ---------------- KITCHEN APPLIANCES ---------------- */
  F('Kitchen', 'appliance', 'microwave', [0.5, 0.3, 0.4], 'Panasonic', 229, 'microwave oven countertop inverter', [['Countertop Inverter Microwave — Stainless', '#bcbec2'], ['Microwave — Matte Black', '#222222']]),
  F('Kitchen', 'appliance', 'airfryer', [0.3, 0.34, 0.35], 'Ninja', 149, 'air fryer dual basket', [['Dual-Basket Air Fryer', '#2a2a2a'], ['Air Fryer Oven — Stainless', '#bcbec2', 100], ['Compact Air Fryer — Cream', '#ece5d6', -60]]),
  F('Kitchen', 'appliance', 'toaster', [0.3, 0.2, 0.18], 'Smeg', 199, 'toaster 2 slice retro', [['Retro 2-Slice Toaster — Cream', '#efe6d3'], ['Retro Toaster — Pastel Green', '#b9d2b6'], ['Toaster — Brushed Steel', '#bcbec2', -100]]),
  F('Kitchen', 'appliance', 'kettle', [0.22, 0.26, 0.17], 'Fellow', 165, 'electric kettle gooseneck pour over tea', [['Gooseneck Electric Kettle — Matte Black', '#222222'], ['Retro Electric Kettle — Cream', '#efe6d3', 10]]),
  F('Kitchen', 'appliance', 'blender', [0.2, 0.45, 0.2], 'Vitamix', 449, 'blender high speed smoothie', [['High-Speed Blender', '#222222'], ['Personal Smoothie Blender', '#e9e6e1', -370]]),
  F('Kitchen', 'appliance', 'espresso', [0.32, 0.4, 0.34], 'Breville', 699, 'espresso machine coffee grinder latte', [['Espresso Machine with Grinder — Brushed Steel', '#bcbec2'], ['Espresso Machine — Black Truffle', '#2a2a2a', 50]]),
  F('Kitchen', 'appliance', 'coffeemaker', [0.24, 0.36, 0.3], 'OXO', 199, 'drip coffee maker 12 cup', [['12-Cup Drip Coffee Maker', '#bcbec2'], ['Pod Coffee Maker', '#222222', -100]]),
  F('Kitchen', 'appliance', 'cooker', [0.32, 0.32, 0.3], 'Instant Pot', 129, 'pressure cooker multicooker rice cooker slow cooker', [['Instant Pot 6-qt Multicooker', '#bcbec2'], ['Fuzzy-Logic Rice Cooker', '#efe6d3', 40]]),
  F('Kitchen', 'appliance', 'mixer', [0.22, 0.36, 0.36], 'KitchenAid', 449, 'stand mixer baking', [['Artisan Stand Mixer — Empire Red', '#a02a2a'], ['Artisan Stand Mixer — Sage', '#9aaa8e'], ['Artisan Stand Mixer — White', '#f2f0eb']]),
  F('Kitchen', 'appliance', 'minifridge', [0.5, 0.85, 0.5], 'Frigidaire', 299, 'mini fridge beverage cooler wine fridge', [['Retro Mini Fridge — Cream', '#efe6d3'], ['Glass-Door Beverage Fridge', '#222222', 150], ['Dual-Zone Wine Fridge', '#222222', 300]]),

  /* ---------------- KIDS ---------------- */
  F('Kids', 'gadget', 'tablet', [0.22, 0.16, 0.1], 'Amazon', 199, 'kids tablet fire kids pro case', [['Kids Tablet 10" with Bumper Case — Blue', '#5d8fd0'], ['Kids Tablet 8" with Case — Purple', '#9a7bc9', -50]]),
  F('Kids', 'gadget', 'kidspeaker', [0.13, 0.13, 0.13], 'Yoto', 99, 'kids audio player story speaker screen free', [['Screen-Free Kids Audio Player', '#e0644c'], ['Kids Story Speaker — Mint', '#9fd3c1']]),
  F('Kids', 'gadget', 'nightlight', [0.16, 0.2, 0.16], 'Hatch', 69, 'kids sound machine night light sleep trainer', [['Sound Machine & Night Light', '#f2efe9'], ['Bunny Night Light', '#f2d8d8', -40]]),
  F('Kids', 'gadget', 'karaoke', [0.4, 1.2, 0.4], 'Singing Machine', 89, 'kids karaoke machine microphone stand', [['Karaoke Machine with Mic Stand', '#d94f7a'], ['Karaoke Machine — Blue', '#4f7ad9']]),
  F('Kids', 'gadget', 'piano', [0.9, 0.75, 0.35], 'Casio', 199, 'keyboard piano kids digital piano stand', [['61-Key Keyboard on Stand', '#222222'], ['Kids Mini Piano — White', '#f2f2f2', -120]]),
  F('Kids', 'gadget', 'robot', [0.2, 0.3, 0.18], 'LEGO', 159, 'coding robot stem toy kids', [['Coding Robot STEM Kit', '#f2c94c'], ['Build-a-Robot Kit', '#5d8fd0', -40]]),
  F('Kids', 'chair', 'beanbag', [0.7, 0.6, 0.7], 'Cloud Nine', 69, 'kids bean bag gaming chair', [['Kids Bean Bag — Dino Green', '#7fae6a'], ['Kids Bean Bag — Sky Blue', '#8ec3e6']]),

  /* ---------------- FLOWERS (luxury → minimal) ---------------- */
  F('Flowers', 'flower', 'orchid', [0.3, 0.6, 0.3], 'Atelier Fleur', 189, 'luxury orchid phalaenopsis double stem ceramic pot', [
    ['Double-Stem White Phalaenopsis Orchid in Celadon Pot', '#f6f3ee'], ['Triple-Stem Blush Orchid in Gold Cachepot', '#f2c7d0', 90], ['Mini Purple Orchid in Glass', '#9a5bb5', -120],
  ]),
  F('Flowers', 'flower', 'peony', [0.4, 0.55, 0.4], 'Atelier Fleur', 149, 'luxury fresh flower arrangement peonies roses vase', [
    ['Blush Peony Arrangement in Alabaster Vase', '#f0b9c2'], ['White Garden Roses & Peonies Centrepiece', '#f5f1ea', 40], ['Preserved Roses Box — Red (lasts a year)', '#b3202f', 60], ['Faux Peony Stems in Stone Vase', '#f2cfd4', -90],
  ]),
  F('Flowers', 'flower', 'tulips', [0.3, 0.45, 0.3], 'Atelier Fleur', 79, 'tulips bouquet vase spring', [['White Tulips in Ribbed Vase', '#f4f1ea'], ['Pink Tulips Bouquet', '#f08aa4'], ['Faux Tulips — Yellow', '#f2c14e', -40]]),
  F('Flowers', 'flower', 'hydrangea', [0.8, 1.0, 0.8], 'Verdant & Co.', 159, 'hydrangea shrub planter outdoor flowers', [['Blue Hydrangea Shrub in Tall Planter', '#9db7e8'], ['White Annabelle Hydrangea in Planter', '#f2f0ea'], ['Pink Hydrangea in Terracotta', '#f0a8c0', -40]]),
  F('Flowers', 'flower', 'roses', [0.7, 1.05, 0.7], 'Verdant & Co.', 129, 'rose bush garden roses planter', [['David-Austin-Style Garden Rose Bush — Blush', '#f2b8b8'], ['Red Knock-Out Rose Bush', '#c42a3a', -30], ['Bougainvillea in Glazed Pot — Magenta', '#c2307e', 20]]),
  F('Flowers', 'flower', 'lavender', [1.0, 0.65, 0.32], 'Verdant & Co.', 89, 'lavender planter herb flowers fragrant', [['Lavender Trough Planter', '#9b87c9'], ['Rosemary & Lavender Box', '#8a7bbd', 10]]),
  F('Flowers', 'flower', 'planterbox', [1.0, 0.55, 0.3], 'Verdant & Co.', 69, 'balcony railing flower box petunia geranium', [['Petunia Railing Box — Hot Pink', '#e05a6b'], ['Geranium Railing Box — Red', '#c8323c'], ['Marigold Box — Golden', '#f2a93b', -20]]),
  F('Flowers', 'flower', 'topiary', [0.45, 1.2, 0.45], 'Verdant & Co.', 199, 'boxwood topiary ball planter entrance', [['Boxwood Ball Topiary in Stone Urn', '#5a7a46'], ['Faux Boxwood Topiary (pair)', '#5a7a46', 40]]),

  /* ---------------- OXYGEN / AIR-PURIFYING PLANTS ---------------- */
  F('Plants', 'plant', 'snake', [0.4, 0.9, 0.4], 'Verdant & Co.', 45, 'snake plant sansevieria oxygen air purifying low light minimal', [['Snake Plant in Matte White Pot', '#4f7a4a'], ['Tall Snake Plant in Terracotta', '#5a7a46', 30]]),
  F('Plants', 'plant', 'areca', [0.9, 1.7, 0.9], 'Verdant & Co.', 89, 'areca palm oxygen air purifying tall plant', [['Areca Palm 5 ft in Woven Basket', '#5f8a4f'], ['Kentia Palm 6 ft in Ceramic', '#4f7a43', 110]]),
  F('Plants', 'plant', 'peacelily', [0.6, 0.75, 0.6], 'Verdant & Co.', 39, 'peace lily oxygen air purifying flowering low light', [['Peace Lily in Ceramic Pot', '#3f6a3a'], ['Large Peace Lily — Floor Size', '#3f6a3a', 40]]),
  F('Plants', 'plant', 'zz', [0.5, 0.8, 0.5], 'Verdant & Co.', 49, 'zz plant zamioculcas oxygen low maintenance minimal', [['ZZ Plant in Concrete Pot', '#2f5a2a'], ['Raven ZZ Plant (Black)', '#1f2a1c', 30]]),

  /* ---------------- OUTDOOR ---------------- */
  F('Outdoor', 'outdoor', 'chaise', [0.7, 0.85, 1.95], 'Nordhaus', 649, 'outdoor chaise lounge teak sun lounger pool', [['Teak Chaise Lounge — Natural Cushion', '#e9e1d2'], ['Aluminium Chaise — Charcoal', '#3a3b3d', -250]]),
  F('Outdoor', 'outdoor', 'umbrella', [3, 2.6, 3], 'Shade Co.', 449, 'cantilever patio umbrella shade', [['Cantilever Umbrella — Sand', '#d9ccb2'], ['Cantilever Umbrella — Navy', '#27324f']]),
  F('Outdoor', 'outdoor', 'firepit', [0.95, 0.38, 0.95], 'Solo Stove', 399, 'fire pit smokeless outdoor', [['Smokeless Fire Pit', '#9a9590'], ['Concrete Gas Fire Pit Table', '#8a8278', 600]]),
  F('Outdoor', 'outdoor', 'lantern', [0.28, 0.6, 0.28], 'Lumière Maison', 69, 'outdoor lantern candle', [['Metal Floor Lantern — Black', '#2a2a2a'], ['Teak Lantern', '#8a6a48', 20]]),
  F('Outdoor', 'outdoor', 'bistro', [1.4, 0.74, 0.9], 'Fermob', 690, 'bistro set balcony table chairs', [['Folding Bistro Set — Cactus Green', '#5d7a5a'], ['Folding Bistro Set — Cotton White', '#f0ede6'], ['Bistro Set — Black (value)', '#222222', -560]]),
  F('Outdoor', 'outdoor', 'hammock', [2.6, 1.3, 1.0], 'Verdant & Co.', 249, 'hammock with stand garden', [['Hammock with Wood Stand', '#e9e1d2']]),
  F('Outdoor', 'sofa', 'lawson', [2.1, 0.72, 0.9], 'Atelier Commons', 1490, 'outdoor sofa teak sunbrella patio', [['Teak Outdoor Sofa — Sunbrella Canvas', '#e9e1d2'], ['Rope Outdoor Sofa — Charcoal', '#3a3b3d', 200], ['Wicker Outdoor Sofa (value)', '#8a6a48', -900]]),

]

const BADGES = ['#1 Viral', 'Best Seller', 'Trending', "Editor's Pick", 'Smart Buy']
const hash = (s) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967295
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)

/** Rows in the same shape the app's FIND_PRODUCTS expects (+ shape, finish, kw). */
export const FAMILY_FINDS = FAMILIES.flatMap((f) =>
  f.items.map(([name, color, delta = 0]) => {
    const id = `find.${f.cat}.${slug(name)}`
    const h = hash(id)
    return {
      id,
      name,
      brand: f.brand,
      price: Math.max(15, Math.round((f.price + delta) * (0.92 + h * 0.16))),
      badge: h > 0.55 ? BADGES[Math.floor(h * 97) % BADGES.length] : null,
      rating: Math.round((4.3 + h * 0.6) * 10) / 10,
      reviews: 120 + Math.round(h * h * 24000),
      cat3d: f.cat,
      shape: f.shape,
      finish: f.finish,
      color,
      size: f.size,
      group: f.g,
      kw: f.kw,
    }
  })
)
