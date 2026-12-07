/*
  Grammatika: topic pictures, drawn as SVG in the style of German Expressionist
  film sets (Das Cabinet des Dr. Caligari, 1920): leaning walls, slanted windows,
  zigzag streets and light painted straight onto the scenery. Original drawings.
  Palette: bone, sickly green, ochre, ink, a little oxblood.
*/
(function () {
  const C = { bone: "#D8CDAA", light: "#EFE6C8", green: "#5E6B4C", moss: "#3F4A35", dark: "#2A2822", ink: "#141210", ochre: "#C7A245", red: "#8C2B1F" };
  const S = 'stroke="' + C.ink + '" stroke-width="2" stroke-linejoin="miter"';
  const wrap = (body, sky) => '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">' +
    '<rect width="120" height="120" fill="' + (sky || C.bone) + '"/>' + body + "</svg>";
  // painted light: pale wedges fanning out from one point, as on a stage backdrop
  const rays = (x, y, a) => '<path d="M' + x + " " + y + " L" + (a ? "0 26 L0 44Z M" + x + " " + y + " L120 18 L120 36Z" : "0 60 L0 82Z M" + x + " " + y + " L120 52 L120 74Z") + '" fill="' + C.light + '"/>';

  window.TOPIC_ART = {
    // All topics: a crooked town under a jagged moon
    all: wrap(rays(62, 0, true) +
      '<path d="M86 10 L100 14 L95 26 L104 33 L89 34 L83 25Z" fill="' + C.ochre + '" ' + S + '/>' +
      '<path d="M6 120 L13 60 L31 52 L34 120Z" fill="' + C.green + '" ' + S + '/><path d="M13 60 L22 34 L31 52Z" fill="' + C.ink + '"/>' +
      '<path d="M18 74 L25 71 L24 82 L17 85Z M19 94 L27 90 L26 101 L18 104Z" fill="' + C.ochre + '"/>' +
      '<path d="M36 120 L43 72 L63 80 L59 120Z" fill="' + C.dark + '" ' + S + '/><path d="M47 88 L55 91 L53 101 L45 98Z" fill="' + C.ochre + '"/>' +
      '<path d="M64 120 L73 42 L84 37 L88 120Z" fill="' + C.green + '" ' + S + '/><path d="M73 42 L80 12 L84 37Z" fill="' + C.ink + '"/>' +
      '<path d="M76 58 L81 56 L81 66 L76 68Z M77 80 L82 78 L82 88 L77 90Z" fill="' + C.ochre + '"/>' +
      '<path d="M90 120 L95 76 L116 67 L114 120Z" fill="' + C.moss + '" ' + S + '/><path d="M99 86 L108 83 L107 94 L98 97Z" fill="' + C.ochre + '"/>' +
      '<path d="M0 104 L120 96 L120 120 L0 120Z" fill="' + C.dark + '" ' + S + '/>' +
      '<path d="M2 118 L48 110 L26 106 L80 102 L58 99 L112 96" fill="none" stroke="' + C.ochre + '" stroke-width="3"/>'),

    // Kapitel 1 · Kennenlernen: two elongated figures meet; a jagged "Hallo"
    k1: wrap(rays(60, 120, false) +
      '<path d="M0 104 L120 96 L120 120 L0 120Z" fill="' + C.dark + '"/>' +
      '<path d="M22 104 L30 48 L44 46 L48 104Z" fill="' + C.ink + '"/>' +
      '<path d="M30 46 L31 30 L44 28 L44 46Z" fill="' + C.ink + '"/><path d="M26 31 L49 27 L49 31 L26 34Z" fill="' + C.ink + '"/>' +
      '<path d="M34 34 L42 33 L42 44 L35 45Z" fill="' + C.light + '"/>' +
      '<path d="M78 100 L84 50 L94 48 L96 100Z" fill="' + C.dark + '" ' + S + '/>' +
      '<path d="M83 50 L85 34 L95 33 L94 48Z" fill="' + C.light + '" ' + S + '/><path d="M84 33 L89 26 L96 31Z" fill="' + C.ink + '"/>' +
      '<path d="M45 66 L60 61 L80 64" fill="none" stroke="' + C.ink + '" stroke-width="3"/>' +
      '<path d="M44 8 L84 4 L80 22 L66 22 L58 30 L58 22 L46 22Z" fill="' + C.ochre + '" ' + S + '/>' +
      '<text x="64" y="18" text-anchor="middle" font-family="Georgia,serif" font-size="11" font-weight="700" fill="' + C.ink + '" transform="skewX(-10) translate(3 0)">Hallo!</text>'),

    // Kapitel 2 · Freunde, Kollegen und ich: a slanted guitar and an angular ball before a crooked window
    k2: wrap(rays(100, 0, true) +
      '<path d="M8 10 L54 16 L50 58 L6 52Z" fill="' + C.moss + '" ' + S + '/><path d="M29 13 L27 55 M7 32 L52 37" stroke="' + C.ink + '" stroke-width="2"/>' +
      '<path d="M10 14 L26 16 L24 31 L8 29Z" fill="' + C.ochre + '"/>' +
      '<path d="M0 98 L120 88 L120 120 L0 120Z" fill="' + C.dark + '"/>' +
      '<path d="M58 104 L50 80 L60 66 L56 54 L70 50 L80 62 L78 76 L90 92 L78 108Z" fill="' + C.ochre + '" ' + S + '/>' +
      '<path d="M65 80 L71 78 L73 85 L67 87Z" fill="' + C.ink + '"/>' +
      '<path d="M68 52 L96 10 L102 13 L74 55Z" fill="' + C.dark + '" ' + S + '/><path d="M94 8 L104 4 L108 12 L100 16Z" fill="' + C.ink + '"/>' +
      '<path d="M18 96 L30 82 L46 86 L48 102 L34 112 L20 108Z" fill="' + C.light + '" ' + S + '/>' +
      '<path d="M30 90 L38 92 L36 100 L28 98Z M20 99 L26 104 M44 94 L40 101" fill="' + C.ink + '" stroke="' + C.ink + '" stroke-width="2"/>'),

    // Kapitel 3 · In Hamburg: leaning warehouses, a ship with a crooked funnel, jagged water
    k3: wrap(rays(20, 0, true) +
      '<path d="M2 78 L8 30 L22 24 L26 78Z" fill="' + C.red + '" ' + S + '/><path d="M8 30 L15 14 L22 24Z" fill="' + C.ink + '"/>' +
      '<path d="M12 40 L19 38 L19 47 L12 49Z M12 58 L19 56 L19 65 L12 67Z" fill="' + C.ochre + '"/>' +
      '<path d="M26 78 L32 38 L48 44 L46 78Z" fill="' + C.green + '" ' + S + '/><path d="M32 38 L40 22 L48 44Z" fill="' + C.ink + '"/>' +
      '<path d="M35 52 L42 54 L41 63 L34 61Z" fill="' + C.ochre + '"/>' +
      '<path d="M100 78 L104 20 L108 20 L110 78Z M104 22 L82 34 L84 37 L105 27Z" fill="' + C.dark + '"/>' +
      '<path d="M50 84 L114 80 L104 96 L58 98Z" fill="' + C.dark + '" ' + S + '/>' +
      '<path d="M64 82 L68 62 L80 60 L78 81Z" fill="' + C.light + '" ' + S + '/><path d="M70 62 L74 44 L82 46 L78 61Z" fill="' + C.red + '" ' + S + '/>' +
      '<path d="M74 42 L84 30 L92 34 L80 46Z" fill="' + C.moss + '"/>' +
      '<path d="M0 100 L14 94 L26 102 L40 94 L54 102 L68 94 L82 102 L96 94 L110 102 L120 96 L120 120 L0 120Z" fill="' + C.moss + '" ' + S + '/>' +
      '<path d="M8 110 L22 106 M44 112 L60 107 M84 111 L100 106" stroke="' + C.light + '" stroke-width="2"/>'),

    // Kapitel 4 · Guten Appetit!: a tilted table, a sharp loaf, a leaning bottle, rising steam
    k4: wrap(rays(60, 0, true) +
      '<path d="M4 74 L116 64 L110 82 L10 92Z" fill="' + C.green + '" ' + S + '/>' +
      '<path d="M14 92 L10 118 M106 82 L112 116" stroke="' + C.ink + '" stroke-width="4"/>' +
      '<path d="M22 74 L28 58 L46 52 L64 56 L66 68 L44 74Z" fill="' + C.ochre + '" ' + S + '/>' +
      '<path d="M34 58 L38 66 M44 55 L48 64 M54 55 L57 63" stroke="' + C.ink + '" stroke-width="2"/>' +
      '<path d="M82 66 L84 32 L90 22 L94 22 L98 32 L98 64Z" fill="' + C.dark + '" ' + S + '/><path d="M86 40 L96 39 L96 50 L86 51Z" fill="' + C.red + '"/>' +
      '<path d="M66 70 L72 64 L80 66 L78 72Z" fill="' + C.light + '" ' + S + '/>' +
      '<path d="M44 48 L40 38 L48 30 L42 20 L50 12 M56 48 L54 38 L62 30 L58 18" fill="none" stroke="' + C.ink + '" stroke-width="2"/>' +
      '<path d="M100 72 L118 30" stroke="' + C.ink + '" stroke-width="2"/><path d="M114 36 L120 26 L118 40Z" fill="' + C.ink + '"/>'),

    // Familie: three figures of different heights under a sharp gable
    family: wrap(rays(60, 0, true) +
      '<path d="M6 54 L60 8 L114 54 L104 56 L60 20 L16 56Z" fill="' + C.dark + '" ' + S + '/>' +
      '<path d="M0 104 L120 98 L120 120 L0 120Z" fill="' + C.moss + '"/>' +
      '<path d="M24 102 L30 50 L40 48 L44 102Z" fill="' + C.ink + '"/><path d="M30 48 L31 36 L40 35 L40 48Z" fill="' + C.light + '" ' + S + '/>' +
      '<path d="M54 102 L58 60 L68 58 L70 102Z" fill="' + C.red + '" ' + S + '/><path d="M58 58 L60 46 L68 46 L68 58Z" fill="' + C.light + '" ' + S + '/>' +
      '<path d="M82 102 L86 76 L94 75 L95 102Z" fill="' + C.green + '" ' + S + '/><path d="M86 75 L87 66 L94 66 L94 75Z" fill="' + C.light + '" ' + S + '/>' +
      '<path d="M44 104 L70 118 M70 104 L104 118 M95 104 L120 112" stroke="' + C.ink + '" stroke-width="3"/>'),

    // Zuhause: the leaning house with a triangle window and a zigzag path to the door
    home: wrap(rays(100, 0, true) +
      '<path d="M18 106 L24 46 L86 40 L96 106Z" fill="' + C.green + '" ' + S + '/>' +
      '<path d="M16 50 L50 6 L92 42Z" fill="' + C.ink + '"/>' +
      '<path d="M34 64 L50 52 L54 74 L36 78Z" fill="' + C.ochre + '" ' + S + '/>' +
      '<path d="M64 60 L80 58 L78 74 L66 76Z" fill="' + C.ochre + '" ' + S + '/>' +
      '<path d="M50 106 L54 84 L66 82 L70 106Z" fill="' + C.red + '" ' + S + '/>' +
      '<path d="M0 108 L120 104 L120 120 L0 120Z" fill="' + C.dark + '"/>' +
      '<path d="M60 108 L36 112 L72 115 L30 120" fill="none" stroke="' + C.ochre + '" stroke-width="3"/>' +
      '<path d="M104 104 L106 70 M106 76 L98 64 M106 82 L114 70 M106 90 L100 82" stroke="' + C.ink + '" stroke-width="3"/>'),

    // Zeit: a warped clock with jagged hands, half sun and half moon behind it
    time: wrap('<path d="M0 0 L120 0 L0 120Z" fill="' + C.light + '"/><path d="M120 0 L120 120 L0 120Z" fill="' + C.moss + '"/>' +
      '<path d="M8 8 L22 12 L26 4 L28 16 L40 16 L28 22 Z" fill="' + C.ochre + '"/>' +
      '<path d="M96 96 L108 92 L100 108 L112 104 L104 116 L94 108Z" fill="' + C.light + '"/>' +
      '<path d="M60 14 L94 30 L104 64 L86 98 L52 106 L22 86 L16 50 L34 22Z" fill="' + C.bone + '" ' + S + '/>' +
      '<path d="M60 20 L60 28 M96 60 L88 60 M58 100 L58 92 M22 54 L30 54 M84 32 L79 37 M85 86 L80 81 M32 86 L37 81 M34 28 L39 33" stroke="' + C.ink + '" stroke-width="3"/>' +
      '<path d="M58 62 L52 34 L62 40 L60 60 L82 52 L76 62Z" fill="' + C.red + '" ' + S + '/>' +
      '<path d="M57 59 L63 59 L63 65 L57 65Z" fill="' + C.ink + '"/>'),

    // Im Kurs: a tilted blackboard with ABC, an angular open book and a sharp pencil
    class: wrap(rays(0, 0, true) +
      '<path d="M10 12 L112 22 L106 70 L14 62Z" fill="' + C.moss + '" ' + S + '/>' +
      '<path d="M14 66 L104 74" stroke="' + C.ink + '" stroke-width="3"/>' +
      '<text x="58" y="52" text-anchor="middle" font-family="Georgia,serif" font-size="26" font-weight="700" fill="' + C.light + '" transform="rotate(5 58 44) skewX(-14)">ABC</text>' +
      '<path d="M0 100 L120 92 L120 120 L0 120Z" fill="' + C.dark + '"/>' +
      '<path d="M18 104 L48 88 L58 98 L70 86 L98 98 L72 112 L58 106 L44 114Z" fill="' + C.light + '" ' + S + '/>' +
      '<path d="M58 98 L58 106" stroke="' + C.ink + '" stroke-width="2"/>' +
      '<path d="M84 84 L114 74 L116 79 L88 90Z" fill="' + C.ochre + '" ' + S + '/><path d="M84 84 L76 89 L88 90Z" fill="' + C.ink + '"/>')
  };
})();
