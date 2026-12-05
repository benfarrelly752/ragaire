/*
  Der Die Das Coach: verbs (present tense).

  V(infinitive, english, type)
  type:
    "reg"   regular: spielen → ich spiele, du spielst, er spielt ...
    "td"    stem ends in -t or -d: arbeiten → du arbeitest, er arbeitet, ihr arbeitet
    "s"     stem ends in -s, -ß or -z: heißen → du heißt
    "sein", "haben"  irregular, forms built in
  All forms are generated automatically.
*/

window.VERB_RULES = {
  end_ich: { title: "ich → -e", text: "With ich, take the stem (the infinitive minus -en) and add -e: spielen → ich spiele." },
  end_du:  { title: "du → -st", text: "With du, add -st to the stem: du spielst, du wohnst." },
  end_3:   { title: "er / sie / es → -t", text: "With er, sie (she) and es, add -t: er spielt, sie wohnt. When the hint says 'she', it's this form." },
  end_wir: { title: "wir → -en", text: "With wir, the verb looks exactly like the infinitive: wir spielen." },
  end_ihr: { title: "ihr → -t", text: "With ihr (you all), add -t: ihr spielt. It's the same form as er, a very common mix-up with -en." },
  end_sie: { title: "sie (they) / Sie (formal) → -en", text: "sie meaning 'they' and Sie meaning formal 'you' both use the infinitive form, like wir: sie spielen, Sie spielen. Only the capital S tells them apart." },
  td:      { title: "Stem ends in -t or -d → extra -e-", text: "If the stem ends in -t or -d (arbeit-, find-, wart-), add an extra -e- before -st and -t so it can be pronounced: du arbeitest, er arbeitet, ihr arbeitet." },
  s:       { title: "Stem ends in -s, -ß or -z → du adds only -t", text: "If the stem already ends in an s-sound (heiß-, tanz-, reis-), du adds just -t: du heißt, du tanzt, du reist. Never 'heißst'." },
  sein:    { title: "sein is irregular", text: "sein (to be) doesn't follow the pattern at all. Learn the whole set: ich bin, du bist, er ist, wir sind, ihr seid, sie sind." },
  haben:   { title: "haben drops the b with du and er", text: "haben is almost regular, but du and er/sie/es lose the b: du hast, er hat. The rest is normal: ich habe, wir haben, ihr habt." }
};

window.PERSONS = [
  { p: "ich", en: "I", slot: "ich" },
  { p: "du",  en: "you, informal", slot: "du" },
  { p: "er",  en: "he", slot: "3" },
  { p: "sie", en: "she", slot: "3" },
  { p: "es",  en: "it", slot: "3" },
  { p: "wir", en: "we", slot: "wir" },
  { p: "ihr", en: "you all, informal", slot: "ihr" },
  { p: "sie", en: "they", slot: "sie" },
  { p: "Sie", en: "you, formal", slot: "sie" }
];

(function () {
  const V = (inf, en, type) => ({ inf, en, type });
  window.VERB_LEVELS = {
    "A1.1": [
      V("sein", "to be", "sein"),
      V("haben", "to have", "haben"),
      V("spielen", "to play", "reg"),
      V("wohnen", "to live", "reg"),
      V("lernen", "to learn", "reg"),
      V("machen", "to do, make", "reg"),
      V("kommen", "to come", "reg"),
      V("gehen", "to go", "reg"),
      V("trinken", "to drink", "reg"),
      V("hören", "to hear, listen", "reg"),
      V("kochen", "to cook", "reg"),
      V("kaufen", "to buy", "reg"),
      V("schreiben", "to write", "reg"),
      V("fragen", "to ask", "reg"),
      V("sagen", "to say", "reg"),
      V("brauchen", "to need", "reg"),
      V("suchen", "to look for", "reg"),
      V("studieren", "to study (at uni)", "reg"),
      V("lieben", "to love", "reg"),
      V("schwimmen", "to swim", "reg"),
      V("arbeiten", "to work", "td"),
      V("finden", "to find", "td"),
      V("warten", "to wait", "td"),
      V("antworten", "to answer", "td"),
      V("heißen", "to be called", "s"),
      V("tanzen", "to dance", "s"),
      V("reisen", "to travel", "s")
    ],
    "A1.2": [], "A2.1": [], "A2.2": []
  };
})();
