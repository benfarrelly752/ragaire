/*
  Grammatika: Sätze (articles inside sentences).

  Sentences are generated: each TEMPLATE is combined with every noun in the
  GROUPS it lists. Nouns come from words.js (article, English).

  TEMPLATE fields
    de:    the German sentence; ___ is the gap, {N} is the noun
    en:    English, {N} is the noun's English word ({a} = "a"/"an")
    kind:  "def" (der/die/das/den) or "indef" (ein/eine/einen)
    case:  "nom" (subject: normal article) or "akk" (object: der words change)
    why:   the short reason shown in the breakdown
    groups: which noun groups make sense in this sentence

  To add a sentence pattern: add a template. To let a noun appear in more
  sentences: add it to a group. Every noun in a group must exist in words.js.
*/

window.SATZ_GROUPS = {
  place:  ["Bahnhof", "Supermarkt", "Park", "Bäckerei", "Bank", "Apotheke", "Schule", "Universität", "Kirche", "Kino", "Museum", "Restaurant", "Hotel", "Café", "Haltestelle", "Büro",
           "Bibliothek", "Markt", "Rathaus", "Theater", "Flughafen", "Schwimmbad", "Kiosk", "Metzgerei", "Hafen", "Brücke", "Turm"],
  room:   ["Küche", "Bad", "Toilette", "Dusche", "Schlafzimmer", "Wohnzimmer", "Kinderzimmer", "Balkon", "Garten"],
  thing:  ["Tisch", "Stuhl", "Stift", "Kuli", "Kugelschreiber", "Bleistift", "Schlüssel", "Computer", "Laptop", "Fernseher", "Wecker", "Lampe", "Tasche", "Uhr", "Buch", "Heft", "Wörterbuch", "Handy", "Fahrrad", "Auto", "Ticket", "Radio", "Tasse", "Flasche", "Zeitung", "Glas",
           "Fahrkarte", "Gabel", "Messer", "Löffel", "Teller", "Gitarre", "Dose"],
  home:   ["Tisch", "Stuhl", "Lampe", "Sofa", "Bett", "Regal", "Schrank", "Kühlschrank", "Fernseher", "Computer", "Handy", "Auto", "Fahrrad", "Tasche", "Uhr", "Laptop", "Küche", "Wohnung", "Haus", "Zimmer", "Bad"],
  food:   ["Apfel", "Banane", "Tomate", "Brot", "Brötchen", "Ei", "Salat", "Kuchen", "Pizza", "Suppe", "Wurst", "Hähnchen", "Fisch",
           "Orange", "Birne", "Zitrone", "Gurke", "Zwiebel", "Karotte"],
  drink:  ["Kaffee", "Tee", "Saft", "Wein", "Bier", "Wasser", "Cola", "Limonade"],
  animal: ["Hund", "Katze"],
  family: ["Bruder", "Schwester", "Sohn", "Tochter", "Onkel", "Tante", "Freund", "Freundin", "Kind", "Opa", "Oma"],
  person: ["Lehrer", "Lehrerin", "Arzt", "Ärztin", "Student", "Studentin", "Kellner", "Verkäufer", "Verkäuferin", "Koch", "Köchin", "Mann", "Frau", "Junge", "Mädchen", "Baby",
           "Herr", "Kollege", "Kollegin", "Ingenieur", "Ingenieurin", "Friseur", "Friseurin", "Programmierer", "Fahrer"]
};

window.SATZ_TEMPLATES = [
  { id: "wo",      de: "Wo ist ___ {N}?",          en: "Where is the {N}?",       kind: "def",   case: "nom",
    why: "The noun is the subject of the sentence, so it keeps its normal article.", groups: ["place", "room", "thing"] },
  { id: "neu",     de: "___ {N} ist neu.",          en: "The {N} is new.",         kind: "def",   case: "nom",
    why: "The noun is the subject of the sentence, so it keeps its normal article.", groups: ["home"] },
  { id: "gut",     de: "___ {N} ist sehr gut.",     en: "The {N} is very good.",   kind: "def",   case: "nom",
    why: "The noun is the subject of the sentence, so it keeps its normal article.", groups: ["food", "drink"] },
  { id: "dasist",  de: "Das ist ___ {N}.",          en: "That is {a} {N}.",        kind: "indef", case: "nom",
    why: "After \"das ist\" the noun is still in the nominative, the normal form.", groups: ["thing", "animal", "person", "place"] },
  { id: "esgibt",  de: "Hier gibt es ___ {N}.",     en: "There is {a} {N} here.",  kind: "indef", case: "akk",
    why: "\"es gibt\" (there is) always takes the accusative.", groups: ["place", "room"] },
  { id: "habe",    de: "Ich habe ___ {N}.",         en: "I have {a} {N}.",         kind: "indef", case: "akk",
    why: "What you have is the object of \"haben\", so it's in the accusative.", groups: ["family", "animal", "thing"] },
  { id: "moechte", de: "Ich möchte ___ {N}, bitte.", en: "I'd like {a} {N}, please.", kind: "indef", case: "akk",
    why: "What you'd like is the object of \"möchten\", so it's in the accusative.", groups: ["food", "drink"] },
  { id: "kaufe",   de: "Ich kaufe ___ {N}.",        en: "I'm buying {a} {N}.",     kind: "indef", case: "akk",
    why: "What you buy is the object of \"kaufen\", so it's in the accusative.", groups: ["thing", "food"] },
  { id: "suche",   de: "Ich suche ___ {N}.",        en: "I'm looking for the {N}.", kind: "def",  case: "akk",
    why: "What you look for is the object of \"suchen\", so it's in the accusative.", groups: ["place", "thing"] },
  { id: "sehe",    de: "Ich sehe ___ {N}.",         en: "I see the {N}.",          kind: "def",   case: "akk",
    why: "What you see is the object of \"sehen\", so it's in the accusative.", groups: ["person", "animal", "place"] }
];

window.SATZ_RULES = {
  nom_def:   { title: "Nominative: der, die, das", sure: "always",
               text: "The subject (who or what the sentence is about) uses the normal article: der, die, das." },
  nom_indef: { title: "Nominative: ein, eine, ein", sure: "always",
               text: "\"a\" in German: ein for der and das words, eine for die words." },
  akk_m:     { title: "Accusative: der → den, ein → einen", sure: "always",
               text: "In the accusative (the object, and after es gibt) der words change: der → den, ein → einen. This is the only change." },
  akk_fn:    { title: "Accusative: die and das don't change", sure: "always",
               text: "In the accusative only der words change. die / eine and das / ein stay exactly the same." }
};
