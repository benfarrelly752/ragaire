/*
  Grammatika: the interface slowly turns German ("diglot weave").

  Each entry: { en, de, at }
    en: the English text exactly as the app shows it
    de: its German twin
    at: total correct answers (all trainers together) that switch it to German

  Easiest and most-seen words come first. Rule explanations stay English on
  purpose; only these labels switch. Tap a German word to see the English.
*/
window.WEAVE = [
  // 10 correct: the words you see on every card
  { en: "Next", de: "Weiter", at: 10 },
  { en: "right", de: "richtig", at: 10 },
  { en: "Not quite", de: "Leider falsch", at: 10 },
  { en: "Listen", de: "Anhören", at: 10 },
  { en: "Stop", de: "Stopp", at: 10 },

  // 25 correct: the score line and modes
  { en: "answered", de: "beantwortet", at: 25 },
  { en: "streak", de: "Serie", at: 25 },
  { en: "best", de: "Rekord", at: 25 },
  { en: "you picked", de: "du hast gewählt", at: 25 },
  { en: "All", de: "Alle", at: 25 },
  { en: "Mistakes", de: "Fehler", at: 25 },
  { en: "Weakest", de: "Schwächste", at: 25 },
  { en: "Check", de: "Prüfen", at: 25 },
  { en: "Topic", de: "Thema", at: 25 },
  { en: "Topics", de: "Themen", at: 25 },
  { en: "Change", de: "Ändern", at: 25 },
  { en: "mastered", de: "gelernt", at: 50 },
  { en: "Type", de: "Schreiben", at: 25 },
  { en: "you typed", de: "du hast geschrieben", at: 25 },

  // 50 correct: questions, tabs and the header
  { en: "Which article?", de: "Welcher Artikel?", at: 50 },
  { en: "Which plural?", de: "Welcher Plural?", at: 50 },
  { en: "Which form?", de: "Welche Form?", at: 50 },
  { en: "Type the plural", de: "Schreib den Plural", at: 50 },
  { en: "And the plural?", de: "Und der Plural?", at: 50 },
  { en: "Article", de: "Artikel", at: 50 },
  { en: "Articles only", de: "Nur Artikel", at: 50 },
  { en: "Plurals only", de: "Nur Plural", at: 50 },
  { en: "Articles", de: "Artikel", at: 50 },
  { en: "Plurals", de: "Plural", at: 50 },
  { en: "Verbs", de: "Verben", at: 50 },
  { en: "Rules", de: "Regeln", at: 50 },
  { en: "Stats", de: "Bilanz", at: 50 },
  { en: "Sound on", de: "Ton an", at: 50 },
  { en: "Sound off", de: "Ton aus", at: 50 },
  { en: "Level", de: "Niveau", at: 50 },

  // 100 correct: buttons and links you use now and then
  { en: "Show English", de: "Englisch zeigen", at: 100 },
  { en: "Practise one part", de: "Nur einen Teil üben", at: 100 },
  { en: "Touch typing", de: "Zehnfingersystem", at: 100 },
  { en: "Go straight on when I'm right", de: "Direkt weiter, wenn richtig", at: 100 },
  { en: "More: examples and the full rule", de: "Mehr: Beispiele und die Regel", at: 100 },
  { en: "More: the whole verb table", de: "Mehr: die ganze Verbtabelle", at: 100 },
  { en: "More: the article table", de: "Mehr: die Artikeltabelle", at: 100 },
  { en: "Focus", de: "Fokus", at: 100 },

  // 150 correct: grammar words in the breakdown
  { en: "Bausteine · word parts", de: "Bausteine", at: 150 },
  { en: "stem", de: "Stamm", at: 150 },
  { en: "ending", de: "Endung", at: 150 },
  { en: "prefix", de: "Vorsilbe", at: 150 },
  { en: "first word", de: "erstes Wort", at: 150 },
  { en: "last word", de: "letztes Wort", at: 150 },
  { en: "glue", de: "Fugenlaut", at: 150 },
  { en: "one piece", de: "ein Stück", at: 150 },
  { en: "plural ending", de: "Pluralendung", at: 150 },
  { en: "stem + umlaut", de: "Stamm + Umlaut", at: 150 },
  { en: "no ending", de: "keine Endung", at: 150 },
  { en: "takes accusative", de: "mit Akkusativ", at: 150 },
  { en: "nominative", de: "Nominativ", at: 150 },
  { en: "accusative", de: "Akkusativ", at: 150 },
  { en: "gender", de: "Genus", at: 150 },
  { en: "irregular", de: "unregelmäßig", at: 150 },

  // 250 correct
  { en: "Watch out", de: "Achtung", at: 250 },
  { en: "Same rule", de: "Gleiche Regel", at: 250 },

  // 300 correct: how reliable a rule is
  { en: "always", de: "immer", at: 300 },
  { en: "almost always", de: "fast immer", at: 300 },
  { en: "usually", de: "meistens", at: 300 },
  { en: "usually (about 90%)", de: "meistens (ca. 90 %)", at: 300 },
  { en: "very often", de: "sehr oft", at: 300 },
  { en: "often", de: "oft", at: 300 },
  { en: "a tendency", de: "eine Tendenz", at: 300 },
  { en: "learn it", de: "auswendig lernen", at: 300 },
  { en: "learn these", de: "diese lernen", at: 300 }
];
