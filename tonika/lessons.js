// Tonika lessons. One array of chapters; each chapter holds lessons.
// Steps are counted from 0: in a 16-step bar, beats 1–4 are steps 0, 4, 8, 12.
//
// Lesson types
//   build: draw notes in the drum grid until they match `target`.
//          given  = notes already placed and locked (the part you build on)
//          rule   = shown when you check, right or wrong
//   quiz:  questions, each with optional sounds. `play` on a question plays
//          before you answer; `play` on an option lets you hear that option.
//          A sound is {pattern, bpm, swing, wet, loops}.
//
// Every lesson ends with a `principle` and an `inLive` list: the same task
// in real Ableton Live. Write [[term]] to link a glossary word.

const ALL16 = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
const EIGHTHS = [0, 2, 4, 6, 8, 10, 12, 14];

const TONIKA_CHAPTERS = [
  {
    id: 'basics',
    title: 'basics',
    blurb: 'The words and the ears first. Ends with your first beat.',
    lessons: [
      {
        id: 'b1-band',
        type: 'quiz',
        title: 'a band in a room',
        intro: 'A [[daw]] is a room with a band in it. Each player is a [[track]]. What they play is a [[clip]]. Pedals and room sound are [[effect]]s.',
        principle: 'Track = who plays, clip = what they play, effect = how it is coloured.',
        questions: [
          { q: 'The drummer in your song is a…', options: [{ label: 'track' }, { label: 'clip' }, { label: 'effect' }], answer: 0, why: 'A player is a track. The drummer gets their own lane.' },
          { q: 'A 4-bar drum pattern that loops is a…', options: [{ label: 'track' }, { label: 'clip' }, { label: 'effect' }], answer: 1, why: 'What a track plays is a clip: a box of notes that loops.' },
          { q: 'Reverb that makes the snare sound like a big hall is an…', options: [{ label: 'track' }, { label: 'clip' }, { label: 'effect' }], answer: 2, why: 'Anything that changes the sound after it is played is an effect.' },
          { q: 'MIDI is most like…', options: [{ label: 'sheet music' }, { label: 'a recording' }], answer: 0, why: '[[midi]] stores the notes, not the sound, so you can change the instrument later. Audio is the recording.' },
        ],
        inLive: ['Open Live. Each vertical column in Session View is a track.', 'Each box in a column is a clip slot.', 'Devices (instruments and effects) sit at the bottom in the Device View.'],
      },
      {
        id: 'b2-pulse',
        type: 'build',
        title: 'time: the pulse',
        intro: 'Music moves in [[beat]]s, grouped 4 to a [[bar]]. This grid is one bar of 16 [[step]]s, so each beat is 4 steps. Put a kick on every beat.',
        principle: 'One bar = 4 beats = 16 steps. The beats are steps 1, 5, 9 and 13.',
        lanes: ['kick'],
        target: { kick: [0, 4, 8, 12] },
        bpm: 100,
        rule: 'Four kicks, one on each beat: steps 1, 5, 9, 13. This is "four on the floor", the base of house music.',
        inLive: ['Drag a Drum Rack kit onto a MIDI track.', 'Double-click an empty clip slot to make a 1-bar clip.', 'Press B for draw mode and click the kick row on each beat line.', 'Press Space to play.'],
      },
      {
        id: 'b3-tempo',
        type: 'quiz',
        title: 'time: tempo',
        intro: '[[bpm]] is how fast the beats come. Same pattern, different speed.',
        principle: 'Tempo changes the mood before any note changes: slow feels heavy, fast feels urgent.',
        questions: [
          {
            q: 'Which one is faster?',
            options: [
              { label: 'A', play: { pattern: { kick: [0, 8], snare: [4, 12], hat: EIGHTHS }, bpm: 80 } },
              { label: 'B', play: { pattern: { kick: [0, 8], snare: [4, 12], hat: EIGHTHS }, bpm: 124 } },
            ],
            answer: 1, why: 'B is 124 BPM, A is 80 BPM.',
          },
          {
            q: 'A song at 85 BPM is most likely…',
            options: [{ label: 'boom bap / hip hop' }, { label: 'house' }, { label: 'drum and bass' }],
            answer: 0, why: 'Hip hop often sits at 80–95, house 120–128, drum and bass around 170.',
          },
        ],
        inLive: ['The tempo box is at the top left of Live. Click it and type a number, or drag up and down.'],
      },
      {
        id: 'b4-sound',
        type: 'quiz',
        title: 'sound: dry and wet',
        intro: 'An [[effect]] like [[reverb]] adds the sound of a room. [[drywet]] says how much of it you hear.',
        principle: 'Wet sounds far away and big; dry sounds close and in your face.',
        questions: [
          {
            q: 'Which snare is wet (more reverb)?',
            options: [
              { label: 'A', play: { pattern: { snare: [0, 8] }, bpm: 90, wet: 0 } },
              { label: 'B', play: { pattern: { snare: [0, 8] }, bpm: 90, wet: 0.9 } },
            ],
            answer: 1, why: 'B has a long room tail after each hit. A stops dead: it is dry.',
          },
          {
            q: 'You want the vocal to feel close, like a whisper in your ear. You turn reverb…',
            options: [{ label: 'up (wetter)' }, { label: 'down (drier)' }],
            answer: 1, why: 'Less reverb = closer. Dry sounds are right in front of you.',
          },
        ],
        inLive: ['Drag Reverb from the Browser (Audio Effects) onto a track.', 'Turn the Dry/Wet knob from 0% to 100% while it plays.'],
      },
      {
        id: 'b5-kit',
        type: 'quiz',
        title: 'the drum kit',
        intro: 'Name that drum. Press play, then pick. Tap a word anywhere to hear it again: [[kick]], [[snare]], [[hihat]], [[clap]], [[808]].',
        principle: 'Kick holds the floor, snare is the backbone, hats keep time.',
        questions: [
          { q: 'Which drum is this?', play: { pattern: { snare: [0, 8] }, bpm: 90 }, options: [{ label: 'kick' }, { label: 'snare' }, { label: 'hi-hat' }], answer: 1, why: 'A snare: a crack with a short noise tail.' },
          { q: 'Which drum is this?', play: { pattern: { kick: [0, 8] }, bpm: 90 }, options: [{ label: 'kick' }, { label: 'snare' }, { label: 'clap' }], answer: 0, why: 'A kick: low and short, felt in the chest.' },
          { q: 'Which drum is this?', play: { pattern: { hat: EIGHTHS }, bpm: 90 }, options: [{ label: 'clap' }, { label: 'hi-hat' }, { label: '808' }], answer: 1, why: 'Hi-hats: short high ticks that keep time.' },
          { q: 'Which drum is this?', play: { pattern: { bass: [0, 8] }, bpm: 90 }, options: [{ label: 'kick' }, { label: 'open hat' }, { label: '808' }], answer: 2, why: 'An 808: like a kick but long, with a note you could sing. Use headphones for this one.' },
          { q: 'Which drum is this?', play: { pattern: { clap: [4, 12] }, bpm: 90 }, options: [{ label: 'clap' }, { label: 'kick' }, { label: 'hi-hat' }], answer: 0, why: 'A clap: a few noise bursts close together, like hands.' },
        ],
        inLive: ['In the Browser, open Drums. Click any kit to hear it.', 'In a Drum Rack, each of the 16 pads is one drum. Click a pad to hear it.'],
      },
      {
        id: 'b6-first',
        type: 'build',
        title: 'your first beat',
        intro: 'Put it all together: kick on beats 1 and 3, snare on 2 and 4, and a hi-hat on every 8th note (every other step).',
        principle: 'Kick, snare, hats: the three jobs of almost every beat.',
        lanes: ['kick', 'snare', 'hat'],
        target: { kick: [0, 8], snare: [4, 12], hat: EIGHTHS },
        bpm: 92,
        rule: 'Kick on 1 and 3 (steps 1, 9), snare on 2 and 4 (steps 5, 13), hats on every other step.',
        inLive: ['Make a 1-bar clip on your Drum Rack track.', 'B for draw mode: kick on 1 and 3, snare on 2 and 4, hats on every 8th.', 'Ctrl+D duplicates it to 2 bars. Then File → Export Audio/Video to save your first beat.'],
        mission: 'Mission 1 (at your PC): build this beat in Live at 92 BPM and export it. This is the start of your track.',
      },
    ],
  },
  {
    id: 'groove',
    title: 'groove',
    blurb: 'Pulse, backbone, hat motion, swing and space.',
    lessons: [
      {
        id: 'g1-backbone',
        type: 'build',
        title: 'the backbone',
        intro: 'The kick is done. Add the [[backbone]]: snare on beats 2 and 4.',
        principle: 'The snare on 2 and 4 is what makes people nod. Move it and the groove falls over.',
        lanes: ['kick', 'snare'],
        given: { kick: [0, 7, 10] },
        target: { kick: [0, 7, 10], snare: [4, 12] },
        bpm: 88,
        rule: 'The snare marks beats 2 and 4: steps 5 and 13. Whatever the kick does, the backbone stays put.',
        inLive: ['In your Drum Rack clip, draw the snare on beats 2 and 4.', 'Try moving one snare a step late and listen to the groove fall over, then Ctrl+Z.'],
      },
      {
        id: 'g2-hats',
        type: 'build',
        title: 'hat motion',
        intro: 'Hats drive the feel. Fill the hat lane with 16th notes (every step) for a busier, faster feel.',
        principle: 'Same tempo, more hats = more energy.',
        lanes: ['kick', 'snare', 'hat'],
        given: { kick: [0, 8], snare: [4, 12] },
        target: { kick: [0, 8], snare: [4, 12], hat: ALL16 },
        bpm: 88,
        rule: '16th-note hats: one on every step. Compare with 8ths from your first beat: same speed, double the motion.',
        inLive: ['Draw one hat, select it, then Ctrl+D to duplicate across the bar.', 'Or right-click the grid and pick a 1/16 grid, then draw a line of hats.'],
      },
      {
        id: 'g3-swing',
        type: 'quiz',
        title: 'swing',
        intro: '[[swing]] pushes every second 16th a little late. Straight marches; swung bounces.',
        principle: 'Swing is the difference between a robot and a drummer.',
        questions: [
          {
            q: 'Which one is swung?',
            options: [
              { label: 'A', play: { pattern: { kick: [0, 8], snare: [4, 12], hat: ALL16 }, bpm: 88, swing: 0 } },
              { label: 'B', play: { pattern: { kick: [0, 8], snare: [4, 12], hat: ALL16 }, bpm: 88, swing: 0.45 } },
            ],
            answer: 1, why: 'In B the in-between hats land late: long-short, long-short. A is straight.',
          },
          {
            q: 'Which one is swung?',
            options: [
              { label: 'A', play: { pattern: { kick: [0, 6, 10], snare: [4, 12], hat: ALL16 }, bpm: 92, swing: 0.4 } },
              { label: 'B', play: { pattern: { kick: [0, 6, 10], snare: [4, 12], hat: ALL16 }, bpm: 92, swing: 0 } },
            ],
            answer: 0, why: 'A bounces. Listen to the hats between the beats: they lean back.',
          },
        ],
        inLive: ['Open the Groove Pool (wavy icon at the bottom left of the Browser).', 'Drag a "Swing 16ths" groove onto your clip and raise its Amount.'],
      },
      {
        id: 'g4-space',
        type: 'build',
        title: 'space',
        intro: 'Leave [[space]]. Build this boom bap beat: kick on 1 and on the "&" of 3, snare on 2 and 4, and 8th hats, but leave out the hat on step 11 so the second kick has it to itself.',
        principle: 'Space before a hit makes it hit harder.',
        lanes: ['kick', 'snare', 'hat'],
        target: { kick: [0, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 12, 14] },
        bpm: 90,
        rule: 'Kick on steps 1 and 11, snare on 5 and 13, hats on every other step except step 11, where the kick gets the space to itself.',
        inLive: ['Build it in your Drum Rack clip, then try it with the Groove Pool swing from last lesson.'],
        mission: 'Mission 2 (at your PC): add this groove as bars 5–8 of your track.',
      },
    ],
  },
];
