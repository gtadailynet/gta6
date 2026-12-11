/**
 * Exports the map data as GloopMaps pages for gta.wiki, in the same shape as the wiki's own maps
 * (for example Map:GTA Vice City: Hidden Packages): one map per collectible or activity, a single
 * colour-coded category and "Location: [[District]]" popups, drawn on the wiki's own Leonida tiles.
 *
 * Runs as the last step of `pnpm build` and writes into dist/wiki/, so every deploy publishes:
 *   wiki/index.json                       what to create on the wiki, and where to get it
 *   wiki/maps/<kind>.json                 the JSON for each Map:GTA VI: ... page
 *   wiki/articles/<n>.wiki                the generated block of each article in ARTICLES
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { districtAt, toGame, type Outline } from "../src/geo.ts";

/**
 * The tiled day map the wiki's GTA VI maps use, copied from its Map:LeonidaDay page; positions are game
 * coordinates. Update the version when Map:LeonidaDay changes it.
 */
export const LEONIDA_TILES = {
  mapTiles: "leonida-day",
  mapTilesVersion: "1795106372277",
  mapBounds: [
    [-12000, -10000],
    [5000, 12000],
  ],
};

const CARD_KIND_KEYS = [
  "collectible_card",
  "nine1nine_card",
  "vice_city_club_de_futbol_card",
  "backyard_wrestling_card",
  "delights_card",
  "legends_of_ratface_card",
  "jack_of_hearts_card",
  "los_santos_corkers_card",
  "vice_city_narcos_card",
  "vice_city_manatees_card",
  "ed_comics_card",
  "liberty_city_swingers_card",
  "liberty_city_penetrators_card",
  "liberty_city_wrath_card",
  "right_wing_card",
  "vice_city_flamingos_card",
  "los_santos_pounders_card",
  "americas_next_top_hooker_card",
  "los_santos_panic_card",
  "yellow_loot_box_card",
];

const WAINK_KIND_KEYS = ["waink_curiosity", "waink_landmark", "waink_sculpture"];

/** Wiki page names (plural) and marker category names (singular), matching split categories.json keys. */
export const WIKI_NAMES: Record<string, [plural: string, singular: string]> = {
  collectible_card: ["Collectible Cards", "Collectible Card"],
  nine1nine_card: ["Nine1nine Cards", "Nine1nine Card"],
  vice_city_club_de_futbol_card: ["Vice City Club De Futbol Cards", "Vice City Club De Futbol Card"],
  backyard_wrestling_card: ["Backyard Wrestling Cards", "Backyard Wrestling Card"],
  delights_card: ["Delights Cards", "Delights Card"],
  legends_of_ratface_card: ["Legends Of Ratface Cards", "Legends Of Ratface Card"],
  jack_of_hearts_card: ["Jack Of Hearts Cards", "Jack Of Hearts Card"],
  los_santos_corkers_card: ["Los Santos Corkers Cards", "Los Santos Corkers Card"],
  vice_city_narcos_card: ["Vice City Narcos Cards", "Vice City Narcos Card"],
  vice_city_manatees_card: ["Vice City Manatees Cards", "Vice City Manatees Card"],
  ed_comics_card: ["Ed Comics Cards", "Ed Comics Card"],
  liberty_city_swingers_card: ["Liberty City Swingers Cards", "Liberty City Swingers Card"],
  liberty_city_penetrators_card: ["Liberty City Penetrators Cards", "Liberty City Penetrators Card"],
  liberty_city_wrath_card: ["Liberty City Wrath Cards", "Liberty City Wrath Card"],
  right_wing_card: ["Right Wing Cards", "Right Wing Card"],
  vice_city_flamingos_card: ["Vice City Flamingos Cards", "Vice City Flamingos Card"],
  los_santos_pounders_card: ["Los Santos Pounders Cards", "Los Santos Pounders Card"],
  americas_next_top_hooker_card: ["Americas Next Top Hooker Cards", "Americas Next Top Hooker Card"],
  los_santos_panic_card: ["Los Santos Panic Cards", "Los Santos Panic Card"],
  yellow_loot_box_card: ["Yellow Loot Box Cards", "Yellow Loot Box Card"],
  waink_curiosity: ["WAiNK Curiosities", "WAiNK Curiosity"],
  waink_landmark: ["WAiNK Landmarks", "WAiNK Landmark"],
  waink_sculpture: ["WAiNK Sculptures", "WAiNK Sculpture"],
  magazine: ["Magazines, Books and Comics", "Magazine, Book or Comic"],
  comics: ["Comics", "Comic"],
  unique_playlist: ["Unique Playlists", "Unique Playlist"],
  cocaine_flamingo: ["Cocaine Flamingos", "Cocaine Flamingo"],
  scoop_container: ["SCOOP Containers", "SCOOP Container"],
  hidden_package: ["Hidden Packages", "Hidden Package"],
  meteorite: ["Meteorites", "Meteorite"],
  treasure: ["Treasures", "Treasure"],
  message_in_a_bottle: ["Messages in a Bottle", "Message in a Bottle"],
  book_swap: ["Book Swaps", "Book Swap"],
  "1010_mural": ["1010 Murals", "1010 Mural"],
  ahol_street_art: ["Ahol Street Arts", "Ahol Street Art"],
  standout_vehicle: ["Standout Vehicles", "Standout Vehicle"],
  vehicle_spawn: ["Vehicle Spawns", "Vehicle Spawn"],
  vehicle_rental: ["Vehicle Rentals", "Vehicle Rental"],
  vehicle_request: ["Vehicle Requests", "Vehicle Request"],
  basketball_hoop: ["Basketball Hoops", "Basketball Hoop"],
  stunt_jump: ["Stunt Jumps", "Stunt Jump"],
  race: ["Races", "Race"],
  drone_race: ["Drone Time Trials", "Drone Time Trial"],
  shooting_range: ["Shooting Ranges", "Shooting Range"],
  arcade: ["Arcades & Video Games", "Arcade or Video Game"],
  pool: ["Pool Tables", "Pool Table"],
  mini_golf: ["Mini Golf", "Mini Golf"],
  under_the_bridge: ["Under the Bridge Flights", "Under the Bridge Flight"],
  knife_flight: ["Knife Flights", "Knife Flight"],
  base_jump: ["BASE Jumps", "BASE Jump"],
  parachuting: ["Parachuting", "Parachuting"],
  fishing_spot: ["Fishing Spots", "Fishing Spot"],
  hunting: ["Hunting Locations", "Hunting Location"],
  random_event: ["Random Events", "Random Event"],
  gang_compound: ["Gang Compounds", "Gang Compound"],
  gang_operation: ["Gang Operations", "Gang Operation"],
  bank: ["Banks", "Bank"],
  atm_bank: ["ATMs (Banks)", "ATM (Bank)"],
  atm_shop: ["ATMs (Shops)", "ATM (Shop)"],
  towable_atm: ["Towable ATMs", "Towable ATM"],
  smash_n_grab: ["Smash 'n' Grabs", "Smash 'n' Grab"],
  convenience_store: ["Convenience Stores", "Convenience Store"],
  liquor_store: ["Liquor Stores", "Liquor Store"],
  fence: ["Fences", "Fence"],
  pay_n_spray: ["Pay 'n' Spray", "Pay 'n' Spray"],
  safe: ["Safes", "Safe"],
  payday_loan: ["Payday Loans", "Payday Loan"],
  underwater_discovery: ["Underwater Discoveries", "Underwater Discovery"],
  weapon_pickup: ["Weapon Pickups", "Weapon Pickup"],
  unique_weapon: ["Unique Weapons", "Unique Weapon"],
  yellow_loot_box: ["Yellow Loot Boxes", "Yellow Loot Box"],
  doubloon: ["Doubloons", "Doubloon"],
  luxury_watch: ["Luxury Watches", "Luxury Watch"],
  clothing_pickups: ["Clothing Pickups", "Clothing Pickup"],
  clothing_sportswear: ["Clothing Sportswear", "Clothing Sportswear"],
  clothing_souvenir: ["Clothing Souvenirs", "Clothing Souvenir"],
  easter_egg: ["Easter Eggs", "Easter Egg"],
  meditation_spot: ["Meditation Spots", "Meditation Spot"],
};

type Kind = { key: string; colour: string; pinnable: boolean };
/** One category on a map page: a kind, optionally narrowed to the types that match. */
type Layer = { kind: string; name: string; colour: string; type?: RegExp };

/**
 * Kinds whose map page splits by type, or leaves some types out, so it matches the wiki article it is
 * embedded in: the Magazines, Books & Comics article counts only the titles, not the style and tattoo
 * magazines, which have their own articles.
 */
export const WIKI_LAYERS: Record<string, [name: string, type: RegExp][]> = {
  magazine: [["Magazine, Book or Comic", /^(magazine|comics?)$/i]],
};

type Location = {
  id: string;
  kind: string;
  x: number;
  y: number;
  name: string;
  type?: string;
  description?: string;
};

/** Keeps contributor text from being read as wiki markup. */
const plain = (s: string) => s.replace(/[[\]{}<>|]/g, "");

/** One GloopMaps page on the Leonida tiles, one category per entry in `layers`. */
function mapPage(layers: Layer[], locations: Location[], districts: Outline[], repoUrl: string, progress: boolean) {
  let id = 0;
  return {
    ...LEONIDA_TILES,
    pageCategories: [],
    defaultSort: "",
    description: `Marker data from [${repoUrl} Open GTA 6 Map] (CC BY 4.0).`,
    useMarkerClustering: true,
    // GloopMaps adds its layer control (show or hide each category) only when asked.
    showLegend: layers.length > 1,
    categories: layers.map((l, i) => ({
      id: String(i + 1),
      listId: i + 1,
      name: l.name,
      color: l.colour,
      symbol: "",
      symbolColor: "",
    })),
    markers: layers.flatMap((l, i) =>
      locations
        .filter((it) => it.kind === l.kind && (!l.type || l.type.test(it.type ?? "")))
        .map((it) => {
          const district = districtAt(it.x, it.y, districts);
          const where = `Location: ${district ? `[[${district}]]` : "[[State of Leonida|Leonida]]"}`;
          return {
            categoryId: String(i + 1),
            id: String(++id),
            position: [toGame(it.x, it.y).gx, toGame(it.x, it.y).gy],
            popup: {
              title: plain(it.name),
              description: it.description ? `${where}<br/>${plain(it.description)}` : where,
              link: { url: "", label: "" },
            },
          };
        }),
    ),
    markerProgress: progress,
  };
}

export function buildWikiMaps(kinds: Kind[], locations: Location[], districts: Outline[], repoUrl: string) {
  return kinds
    .filter((k) => WIKI_NAMES[k.key])
    .map((k) => ({
      kind: k.key,
      title: `Map:GTA VI: ${WIKI_NAMES[k.key][0]}`,
      json: mapPage(
        WIKI_LAYERS[k.key]?.map(([name, type]) => ({ kind: k.key, name, colour: k.colour, type })) ?? [
          { kind: k.key, name: WIKI_NAMES[k.key][1], colour: k.colour },
        ],
        locations,
        districts,
        repoUrl,
        k.pinnable,
      ),
    }));
}

/**
 * The items on "100% Completion in GTA VI" that we have locations for, named as that article names
 * them. One map with a layer per item: maps inside tabs draw blank (they size themselves while hidden),
 * so the article shows this single map instead of a tab per category.
 */
export const COMPLETION_LAYERS: [kind: string, name: string, type?: RegExp][] = [
  ["gang_operation", "Gang Operations"],
  ["bank", "Bank Jobs"],
  ["smash_n_grab", "Smash 'N' Grabs"],
  ["convenience_store", "Convenience Stores"],
  ["liquor_store", "Liquor Stores"],
  ["fence", "Fences"],
  ["pay_n_spray", "Pay 'n' Spray"],
  ...WAINK_KIND_KEYS.map((k): [string, string] => [k, WIKI_NAMES[k][0]]),
  ...CARD_KIND_KEYS.map((k): [string, string] => [k, WIKI_NAMES[k][0]]),
  ["magazine", "Magazines, Books & Comics", WIKI_LAYERS.magazine[0][1]],
  ["book_swap", "Book Swaps"],
  ["cocaine_flamingo", "Cocaine Flamingos"],
  ["unique_playlist", "Unique Playlists"],
  ["race", "Unique Races"],
  ["shooting_range", "Shooting Ranges"],
  ["arcade", "Arcades & Video Games"],
  ["pool", "Pool Tables"],
  ["mini_golf", "Mini Golf"],
  ["basketball_hoop", "Basketball Hoops"],
  ["drone_race", "Drone Time Trials"],
  ["stunt_jump", "Stunt Jumps"],
  ["under_the_bridge", "Under the Bridge"],
  ["knife_flight", "Knife Flights"],
  ["base_jump", "BASE Jumps"],
  ["weapon_pickup", "Weapon Pickups"],
  ["unique_weapon", "Unique Weapons"],
];

export function buildCompletionMap(kinds: Kind[], locations: Location[], districts: Outline[], repoUrl: string) {
  const colour = new Map(kinds.map((k) => [k.key, k.colour]));
  const layers = COMPLETION_LAYERS.filter(([kind]) => colour.has(kind)).map(([kind, name, type]) => ({
    kind,
    name,
    colour: colour.get(kind)!,
    type,
  }));
  return {
    kind: "completion",
    title: "Map:GTA VI: 100% Completion",
    json: mapPage(layers, locations, districts, repoUrl, true),
  };
}

/**
 * gta.wiki articles that hold a generated block: the interactive map and a table of every location.
 * The block sits between SECTION_START and SECTION_END; scripts/sync-wiki.ts replaces only that block,
 * so the article's own text, written by editors, is never touched.
 */
/** mapOnly: the map and a count, no table, for lists too long for a table of small maps. */
export const ARTICLES: { title: string; kind: string; type?: RegExp; mapOnly?: boolean }[] = [
  { title: "Payday Loans", kind: "payday_loan" },
  { title: "Bank Jobs", kind: "bank" },
  { title: "Gang Operations", kind: "gang_operation" },
  { title: "Convenience Stores", kind: "convenience_store" },
  { title: "Liquor Stores", kind: "liquor_store" },
  { title: "Underwater Discoveries", kind: "underwater_discovery" },
  { title: "Unique Races", kind: "race" },
  { title: "Meditation Spots", kind: "meditation_spot" },
  { title: "SCOOP Containers", kind: "scoop_container" },
  { title: "Luxury Watches", kind: "luxury_watch" },
  { title: "1010 Murals", kind: "1010_mural" },
  { title: "Ahol Street Art", kind: "ahol_street_art" },
  { title: "Jason's Magazine Styles", kind: "jasons_magazine_style" },
  { title: "Lucia's Magazine Styles", kind: "lucias_magazine_style" },
  { title: "Magazine Tattoos", kind: "magazine_tattoo" },
  { title: "Fences", kind: "fence" },
  { title: "Pay 'n' Spray", kind: "pay_n_spray" },
  { title: "Safehouses in GTA VI", kind: "safehouse" },
  { title: "Fishing", kind: "fishing_spot" },
  { title: "Barbers in GTA VI", kind: "hair_salon" },
  { title: "Secrets and Easter Eggs in GTA VI", kind: "easter_egg", mapOnly: true },
  { title: "Shooting Ranges in GTA VI", kind: "shooting_range" },
  { title: "Standard Issue Weapons", kind: "weapon_pickup", mapOnly: true },
];

export const SECTION_START =
  "<!-- Open GTA 6 Map: from here to the end marker is updated from https://github.com/fbritoferreira/gta6 (CC BY 4.0). Edit the text outside it. -->";
export const SECTION_END = "<!-- Open GTA 6 Map: end -->";

/** Splits "Text.; Security: High; Take value: $1" into wiki lines. */
const details = (d = "") =>
  d
    .split(";")
    .map((p) => plain(p.trim()))
    .filter(Boolean)
    .map((p) => p.replace(/^([A-Z][\w ]{1,20}):\s*/, "'''$1:''' "))
    .join("<br/>");

/** The generated block for one article, markers included. */
export function buildSection(a: (typeof ARTICLES)[number], locations: Location[], districts: Outline[]) {
  const rows = locations.filter((l) => l.kind === a.kind && (!a.type || a.type.test(l.type ?? "")));
  // The wiki draws GTA VI maps on its own Leonida tiles through {{LeonidaDayMap}}, one pin per unnamed
  // parameter. Its parser splits a pin on "x:", "y:", "title:" and the like, and the template call on "|" and
  // "=", so those characters are dropped from the pin text.
  const pinText = (s: string) => plain(s).replace(/[:=]/g, "");
  const pins = rows.map((l) => {
    const { gx, gy } = toGame(l.x, l.y);
    const where = districtAt(l.x, l.y, districts) ?? "Leonida";
    return `|x:${gx}, y:${gy}, title:${pinText(l.name)}, description:${pinText(where)}`;
  });
  const out = [
    SECTION_START,
    "==Interactive Map==",
    "{{LeonidaDayMap",
    "|width=100%",
    "|height=600",
    ...pins,
    "}}",
    "",
  ];
  const recorded = `${rows.length} locations recorded on Open GTA 6 Map.<ref>[https://fbritoferreira.github.io/gta6/ Open GTA 6 Map], data under CC BY 4.0.</ref>`;
  if (a.mapOnly) return [...out, recorded, SECTION_END].join("\n");
  out.push(
    "==Locations==",
    recorded,
    '{| class="wikitable sortable"',
    "! Name",
    "! Area",
    "! Details",
    '! style="width:300px;" | Location',
  );
  for (const l of rows) {
    const district = districtAt(l.x, l.y, districts);
    const { gx, gy } = toGame(l.x, l.y);
    out.push(
      "|-",
      `|${plain(l.name)}`,
      `|${district ? `[[${district}]]` : "[[State of Leonida|Leonida]]"}`,
      `|${details(l.description)}`,
      `|{{LeonidaDayMap|x:${gx}, y:${gy}|width=300|height=200|zoom=3}}`,
    );
  }
  out.push("|}", SECTION_END);
  return out.join("\n");
}

/**
 * The page with its block replaced by `section`. A page without both markers (new, or restructured by
 * an editor) gets nothing back, so the sync leaves it alone.
 */
export function replaceSection(page: string, section: string): string | undefined {
  const i = page.indexOf(SECTION_START);
  const j = page.indexOf(SECTION_END);
  if (i < 0 || j < i) return undefined;
  return page.slice(0, i) + section + page.slice(j + SECTION_END.length);
}

if (import.meta.main) {
  const read = <T>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;
  const repoUrl = `https://github.com/${process.env.GITHUB_REPOSITORY ?? "fbritoferreira/gta6"}`;
  const kinds = read<{ kinds: Kind[] }>("public/data/categories.json").kinds;
  const locations = read<Location[]>("public/data/locations.json");
  const districts = read<Outline[]>("public/data/districts.json");
  const maps = [
    ...buildWikiMaps(kinds, locations, districts, repoUrl),
    buildCompletionMap(kinds, locations, districts, repoUrl),
  ];
  mkdirSync("dist/wiki/maps", { recursive: true });
  mkdirSync("dist/wiki/articles", { recursive: true });
  const articles = ARTICLES.map((a, i) => ({
    title: a.title,
    path: `articles/${i + 1}.wiki`,
    text: buildSection(a, locations, districts),
  }));
  for (const a of articles) writeFileSync(`dist/wiki/${a.path}`, a.text + "\n");
  for (const m of maps) writeFileSync(`dist/wiki/maps/${m.kind}.json`, JSON.stringify(m.json, null, "\t") + "\n");
  const index = {
    note: "GloopMaps pages and article blocks for gta.wiki; scripts/sync-wiki.ts publishes them.",
    maps: maps.map((m) => ({ title: m.title, path: `maps/${m.kind}.json`, markers: m.json.markers.length })),
    articles: articles.map((a) => ({ title: a.title, path: a.path })),
  };
  writeFileSync("dist/wiki/index.json", JSON.stringify(index, null, 2) + "\n");
  console.log(`wiki export: ${maps.length} maps, ${index.maps.reduce((n, m) => n + m.markers, 0)} markers`);
}
