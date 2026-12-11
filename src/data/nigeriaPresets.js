export const DEFAULT_DIESEL_SETTINGS = {
  pricePerLiterNgn: 987,
  fleetRateLPerKm: 0.5
};

export const TRUCK_PRESETS = [
  {
    id: 'faw-j5p-sevan',
    name: 'FAW J5P 4x2 (340 HP) + IPI/SEVAN Tri-Axle',
    shortName: 'FAW J5P',
    description: 'FAW J5P 4x2 340 HP tractor + IPI/SEVAN tri-axle semi-trailer (22 pallets, 30t net, 14.5t tare)',
    tractorSpec: 'FAW J5P 4x2 Diesel · 340 HP',
    trailerSpec: 'IPI/SEVAN Tri-Axle · 22 pallets (30t net)',
    tareWeightTons: 14.5,
    grossWeightTons: 44.5,
    cargoLoadTons: 30,
    engineHp: 340,
    topSpeedKmh: 50,
    heightM: 4.0,
    widthM: 2.55,
    lengthM: 16.5,
    axleLoadTons: 11.5,
    baseFuelLPer100Km: 50,
    useHills: 0.15,
    hazmat: false
  },
  {
    id: 'light-box',
    name: 'Light Distribution Truck (10t)',
    shortName: '10t Box',
    description: 'Urban & local drinks delivery truck (5.5t tare, 4.5t drinks)',
    tractorSpec: '4x2 Light Box · 180 HP Diesel',
    trailerSpec: 'Rigid Enclosed Body (~6 pallets)',
    tareWeightTons: 5.5,
    grossWeightTons: 10,
    cargoLoadTons: 4.5,
    engineHp: 180,
    topSpeedKmh: 90,
    heightM: 3.2,
    widthM: 2.3,
    lengthM: 7.5,
    axleLoadTons: 6.0,
    baseFuelLPer100Km: 20,
    useHills: 0.45,
    hazmat: false
  },
  {
    id: 'rigid-18t',
    name: '6-Wheeler Beverage Rigid (18t)',
    shortName: '18t Rigid',
    description: 'Regional pallet/crate drinks truck (8t tare, 10t drinks)',
    tractorSpec: '4x2 Heavy Rigid · 240 HP Diesel',
    trailerSpec: 'Beverage Deck (~10 pallets)',
    tareWeightTons: 8.0,
    grossWeightTons: 18,
    cargoLoadTons: 10,
    engineHp: 240,
    topSpeedKmh: 85,
    heightM: 3.6,
    widthM: 2.45,
    lengthM: 9.5,
    axleLoadTons: 9.0,
    baseFuelLPer100Km: 28,
    useHills: 0.45,
    hazmat: false
  },
  {
    id: 'semi-35t',
    name: 'Heavy Beverage Semi-Trailer (35t)',
    shortName: '35t Semi',
    description: 'Inter-state full crates & pallets haulage (13t tare, 22t drinks)',
    tractorSpec: '4x2 / 6x4 Tractor · 400 HP Diesel',
    trailerSpec: 'Tri-Axle Semi-Trailer (~18 pallets)',
    tareWeightTons: 13.0,
    grossWeightTons: 35,
    cargoLoadTons: 22,
    engineHp: 400,
    topSpeedKmh: 80,
    heightM: 4.1,
    widthM: 2.55,
    lengthM: 16.5,
    axleLoadTons: 10.0,
    baseFuelLPer100Km: 38,
    useHills: 0.15,
    hazmat: false
  }
];

export const CALIBRATION_PRESETS = [
  {
    id: 'standard',
    name: 'Standard Haulage Effort',
    description: 'Balanced weighting for climbs, engine braking, curves & rough roads',
    climbWeight: 0.28,
    descentWeight: 0.12,
    slowdownWeight: 0.22
  },
  {
    id: 'fuel-wear',
    name: 'Heavy Fuel & Fleet Billing',
    description: 'Higher uplift for steep mountain climbs and stop-go choke points',
    climbWeight: 0.42,
    descentWeight: 0.18,
    slowdownWeight: 0.30
  },
  {
    id: 'conservative',
    name: 'Terrain Conservative',
    description: 'Minimal operational uplift above physical 3D surface KM',
    climbWeight: 0.15,
    descentWeight: 0.06,
    slowdownWeight: 0.10
  }
];

export const NIGERIA_HUBS = [
  { id: 'onitsha-plant', name: 'Plant · Niger Bridge Layout, Onitsha, Anambra', short: 'Onitsha Plant (Niger Bridge Layout)', state: 'Anambra', lat: 6.1325, lon: 6.7795, type: 'Plant' },
  { id: 'apapa-port', name: 'Apapa Port Complex, Lagos', short: 'Apapa Port', state: 'Lagos', lat: 6.4486, lon: 3.3596, type: 'Seaport' },
  { id: 'tincan-port', name: 'Tin Can Island Port, Lagos', short: 'Tin Can Port', state: 'Lagos', lat: 6.4392, lon: 3.3347, type: 'Seaport' },
  { id: 'lekki-port', name: 'Lekki Deep Sea Port, Lagos', short: 'Lekki Port', state: 'Lagos', lat: 6.4252, lon: 4.0273, type: 'Seaport' },
  { id: 'ikeja-ind', name: 'Ikeja Industrial Estate, Lagos', short: 'Ikeja', state: 'Lagos', lat: 6.6054, lon: 3.3490, type: 'Industrial' },
  { id: 'sagamu', name: 'Sagamu Interchange, Ogun', short: 'Sagamu', state: 'Ogun', lat: 6.8432, lon: 3.6498, type: 'Junction' },
  { id: 'ibadan-toll', name: 'Ibadan Toll Gate / Freight Hub, Oyo', short: 'Ibadan', state: 'Oyo', lat: 7.3345, lon: 3.8825, type: 'Hub' },
  { id: 'ore-park', name: 'Ore Truck Park, Ondo', short: 'Ore', state: 'Ondo', lat: 6.7484, lon: 4.8763, type: 'Transit' },
  { id: 'benin-bypass', name: 'Benin City Bypass, Edo', short: 'Benin City', state: 'Edo', lat: 6.3578, lon: 5.6145, type: 'Hub' },
  { id: 'okene', name: 'Okene Junction, Kogi', short: 'Okene', state: 'Kogi', lat: 7.5515, lon: 6.2355, type: 'Hills' },
  { id: 'lokoja', name: 'Lokoja Confluence Corridor, Kogi', short: 'Lokoja', state: 'Kogi', lat: 7.8023, lon: 6.7333, type: 'Transit' },
  { id: 'abuja-central', name: 'Abuja Freight Entry (Central/Lugbe), FCT', short: 'Abuja', state: 'FCT', lat: 9.0579, lon: 7.4951, type: 'Hub' },
  { id: 'akwanga', name: 'Akwanga Junction, Nasarawa', short: 'Akwanga', state: 'Nasarawa', lat: 8.9087, lon: 8.4063, type: 'Foothills' },
  { id: 'jos-plateau', name: 'Jos Freight Terminus, Plateau', short: 'Jos', state: 'Plateau', lat: 9.8965, lon: 8.8583, type: 'Plateau' },
  { id: 'enugu-9mile', name: '9th Mile Corner / Enugu Escarpment, Enugu', short: 'Enugu (9th Mile)', state: 'Enugu', lat: 6.4328, lon: 7.4094, type: 'Escarpment' },
  { id: 'onne-port', name: 'Onne Port / Port Harcourt, Rivers', short: 'Onne Port (PH)', state: 'Rivers', lat: 4.7037, lon: 7.1520, type: 'Seaport' },
  { id: 'aba', name: 'Aba Commercial Freight Hub, Abia', short: 'Aba', state: 'Abia', lat: 5.1066, lon: 7.3667, type: 'Hub' },
  { id: 'calabar-port', name: 'Calabar Port / Free Trade Zone, Cross River', short: 'Calabar Port', state: 'Cross River', lat: 4.9964, lon: 8.3220, type: 'Seaport' },
  { id: 'ilorin', name: 'Ilorin Logistics Depot, Kwara', short: 'Ilorin', state: 'Kwara', lat: 8.4799, lon: 4.5418, type: 'Hub' },
  { id: 'makurdi', name: 'Makurdi Bridge Corridor, Benue', short: 'Makurdi', state: 'Benue', lat: 7.7322, lon: 8.5391, type: 'Transit' },
  { id: 'kaduna', name: 'Kaduna Kakuri Industrial Zone, Kaduna', short: 'Kaduna', state: 'Kaduna', lat: 10.4648, lon: 7.4193, type: 'Industrial' },
  { id: 'kano', name: 'Kano Sharada / Dawanau Market, Kano', short: 'Kano', state: 'Kano', lat: 11.9693, lon: 8.4970, type: 'Hub' }
];

export const CORRIDOR_PRESETS = [
  {
    id: 'onitsha-enugu',
    name: 'Onitsha Plant → 9th Mile (Enugu)',
    tag: 'Plant Dispatch · Escarpment (+380m)',
    description: 'Drinks haul from Niger Bridge Layout plant up the Enugu escarpment & empties back',
    stopIds: ['onitsha-plant', 'enugu-9mile']
  },
  {
    id: 'onitsha-aba-ph',
    name: 'Onitsha Plant → Aba → Port Harcourt (Onne)',
    tag: 'South-South (~195km)',
    description: 'Plant dispatch across Imo/Abia commercial corridor to Rivers',
    stopIds: ['onitsha-plant', 'aba', 'onne-port']
  },
  {
    id: 'onitsha-benin-lagos',
    name: 'Onitsha Plant → Benin → Ibadan → Ikeja',
    tag: 'West Trunk (~465km)',
    description: 'Cross-Niger bridge beverage run across Edo hills into Southwest',
    stopIds: ['onitsha-plant', 'benin-bypass', 'ibadan-toll', 'ikeja-ind']
  },
  {
    id: 'onitsha-okene-abuja',
    name: 'Onitsha Plant → Okene → Lokoja → Abuja',
    tag: 'North-Central Hills (~455km)',
    description: 'Northern trunk dispatch through Okene hill climbs to FCT',
    stopIds: ['onitsha-plant', 'okene', 'lokoja', 'abuja-central']
  },
  {
    id: 'abuja-jos',
    name: 'Abuja → Akwanga → Jos Plateau',
    tag: 'Steep Climb (+1,060m)',
    description: 'Heavy plateau climbing grades & downhill engine braking test',
    stopIds: ['abuja-central', 'akwanga', 'jos-plateau']
  }
];
