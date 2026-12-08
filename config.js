/*
 * Dandy's World Fan Kit — configuración.
 *
 * Procedencia de los datos:
 *  - Endpoint de la wiki y plantillas TOTDName / ToonAmount / TwistedAmount:
 *    tomados de la "Dandy's World API Library" (función bywiki y wiki things).
 *  - Lista de personajes y rarezas: tabla API.TwistedRarities de esa misma librería
 *    (nombres sin el sufijo "Monster"; Blott -> Blot y RazzleDazzle -> Razzle & Dazzle
 *    según API.MapName). Puede estar desfasada respecto a la versión actual del juego:
 *    los personajes que falten simplemente aparecerán como "General".
 *  - Nombres de objetos: API.ItemNameMaps. Trinkets: comentario de API.TrinketActiveFor
 *    más los listados en la categoría Images de la wiki.
 *  - Los patrones de tipo de asset son heurísticos sobre el nombre del archivo
 *    (p. ej. "Poppy Render.png"); ajústalos aquí si la wiki usa otra convención.
 */
window.DW_CONFIG = Object.freeze({
  siteName: "Dandy's World Fan Kit",
  wikiBase: "https://dandys-world-robloxhorror.fandom.com",
  apiUrl: "https://dandys-world-robloxhorror.fandom.com/api.php",

  cacheVersion: 1,
  cacheTTLHours: 12,
  apiDelayMs: 120,
  maxApiRequests: 400,

  thumbWidth: 360,
  avatarWidth: 120,
  viewerWidth: 1600,
  qualityWidths: [2048, 1024, 512, 256, 128],
  // Fuerza a Fandom/Vignette a servir el formato original (no WebP). Si falla, se reintenta sin el parámetro.
  forceOriginalFormatParam: true,

  downloadConcurrency: 6,
  maxFilesPerZip: 400,
  sectionPageSize: 48,
  maxCategoryOptions: 120,

  // Frases que contienen nombres de personaje pero no se refieren a él.
  stripPhrases: [/dandy['’]?s[\s_-]*world/giu],

  // Orden = prioridad. Gana el primer patrón que coincide.
  assetTypes: [
    { id: "trinket", label: "Trinkets", items: [
      "Alarm", "Cardboard Armor", "Clown Horn", "Memory Locket", "Pull Toy", "Ribbon Spool",
      "Savory Charm", "Vanity Mirror", "Vee Remote", "Wrench", "Paint Bucket", "Participation Award",
      "Thinking Cap", "Bone", "Brick", "Dog Plush", "Pink Bow", "Speedy Shoes", "Cooler",
      "Feather Duster", "Friendship Bracelet", "Peppermint Icing", "Pop Pack", "Speedometer",
      "Star Pillow", "Thermos", "Diary", "Scrapbook", "Blue Bandana", "Dandy Plush"
    ], title: /trinket/iu },
    { id: "item", label: "Objetos", items: [
      "Air Horn", "Alarm Clock", "Bandage", "Bonbon", "Bottle o' Pop", "Box o' Chocolates",
      "Chocolate", "Christmas Cookie", "Easter Egg", "Eject Button", "Extraction Speed Candy",
      "Extra Heart", "Fake Capsule", "Gumballs", "Glitter Glue", "Health Kit", "Instructions",
      "Jawbreaker", "Jumper Cable", "Protein Bar", "Research Capsule", "Skill Check Candy",
      "Smoke Bomb", "Speed Candy", "Stamina Candy", "Stealth Candy", "Stopwatch", "Tape", "Valve",
      "AirHorn", "AlarmClock", "PopBottle", "ChocolateBox", "EjectButton", "ExtraHeart",
      "FakeCapsule", "GlitterGlue", "HealthKit", "JumperCable", "ProteinBar", "ResearchCapsule",
      "SkillCheckCandy", "SmokeBomb", "SpeedCandy", "StaminaCandy", "StealthCandy",
      "BonBon", "ChristmasCookie", "DandyEasterEggs", "ExtractionSpeedCandy", "Gumball"
    ] },
    { id: "full-render", label: "Full Render", title: /full[\s_-]*(body[\s_-]*)?render/iu },
    { id: "render", label: "Render", title: /render/iu },
    { id: "full-icon", label: "Full Icon", title: /full[\s_-]*icon/iu },
    { id: "icon", label: "Icon", title: /icon/iu },
    { id: "skin", label: "Skins", title: /skin/iu },
    { id: "sticker", label: "Stickers y emotes", title: /sticker|emote/iu },
    { id: "card", label: "Cartas", title: /card/iu },
    { id: "concept", label: "Arte conceptual", title: /concept|sketch|early|old[\s_-]*design/iu },
    { id: "promo", label: "Promocional", title: /thumbnail|banner|poster|promo|teaser|logo|key[\s_-]*art/iu },
    { id: "animation", label: "Animaciones", mime: /^image\/gif$/iu },
    { id: "scene", label: "Escenarios", title: /map|room|floor|elevator|lobby|lab/iu },
    { id: "screenshot", label: "Capturas", title: /screenshot|in[\s_-]*game|ingame/iu },
    { id: "other", label: "Otros" }
  ],

  rarityOrder: ["Main", "Common", "Uncommon", "Rare", "Lethal"],
  rarityLabels: { Main: "Main", Common: "Common", Uncommon: "Uncommon", Rare: "Rare", Lethal: "Lethal" },

  characters: [
    { name: "Boxten", rarity: "Common" },
    { name: "Brusha", rarity: "Common" },
    { name: "Cosmo", rarity: "Common" },
    { name: "Looey", rarity: "Common" },
    { name: "Poppy", rarity: "Common" },
    { name: "Shrimpo", rarity: "Common" },
    { name: "Tisha", rarity: "Common" },
    { name: "Yatta", rarity: "Common" },
    { name: "Ribecca", rarity: "Common" },
    { name: "Rudie", rarity: "Common" },
    { name: "Eggson", rarity: "Common" },

    { name: "Brightney", rarity: "Uncommon" },
    { name: "Connie", rarity: "Uncommon" },
    { name: "Finn", rarity: "Uncommon" },
    { name: "Razzle & Dazzle", rarity: "Uncommon", aliases: ["Razzle and Dazzle", "Razzle Dazzle", "RazzleDazzle"] },
    { name: "Rodger", rarity: "Uncommon" },
    { name: "Teagan", rarity: "Uncommon" },
    { name: "Toodles", rarity: "Uncommon" },
    { name: "Soulvester", rarity: "Uncommon" },
    { name: "Ginger", rarity: "Uncommon" },
    { name: "Flyte", rarity: "Uncommon" },

    { name: "Blot", rarity: "Rare", aliases: ["Blott"] },
    { name: "Flutter", rarity: "Rare" },
    { name: "Gigi", rarity: "Rare" },
    { name: "Glisten", rarity: "Rare" },
    { name: "Goob", rarity: "Rare" },
    { name: "Scraps", rarity: "Rare" },
    { name: "Squirm", rarity: "Rare" },
    { name: "Eclipse", rarity: "Rare" },
    { name: "Coal", rarity: "Rare" },
    { name: "Cocoa", rarity: "Rare" },
    { name: "Waxwell", rarity: "Rare" },

    { name: "Astro", rarity: "Main" },
    { name: "Pebble", rarity: "Main" },
    { name: "Shelly", rarity: "Main" },
    { name: "Sprout", rarity: "Main" },
    { name: "Vee", rarity: "Main" },
    { name: "Gourdy", rarity: "Main" },
    { name: "Bobette", rarity: "Main" },
    { name: "Bassie", rarity: "Main" },

    { name: "Dandy", rarity: "Lethal" },
    { name: "Dyle", rarity: "Lethal" },
    { name: "Dessa", rarity: "Lethal" },
    { name: "Dioda", rarity: "Lethal" }
  ]
});
