// Glossary: every term gets a one-line explanation and, where it helps, a
// sound you can play. In lesson text, write [[term]] to underline a word and
// link it here. `sound` is a pattern played once: {pattern, bpm, swing, wet}.
const TONIKA_GLOSSARY = {
  daw: { term: 'DAW', text: 'Digital audio workstation: the program you make music in. Ableton Live is one.' },
  track: { term: 'track', text: 'One lane of your song, like one player in a band. A drum track, a bass track, a keys track.' },
  clip: { term: 'clip', text: 'A short box of notes or audio on a track. Clips usually loop.' },
  effect: { term: 'effect', text: 'Something that changes a sound after it is played, like reverb or distortion.' },
  midi: { term: 'MIDI', text: 'Notes as instructions (which key, when, how hard), like sheet music. Change the sound any time.' },
  beat: {
    term: 'beat', text: 'The pulse you nod your head to. Most music has 4 beats per bar.',
    sound: { pattern: { kick: [0, 4, 8, 12] }, bpm: 90 },
  },
  bar: {
    term: 'bar', text: 'A group of 4 beats. Songs are built from bars: 4, 8 and 16 bar sections.',
    sound: { pattern: { kick: [0, 4, 8, 12], rim: [0] }, bpm: 90 },
  },
  bpm: { term: 'BPM', text: 'Beats per minute: how fast the song is. Hip hop often sits at 80–95, house at 120–128.' },
  step: { term: 'step', text: 'One box in the grid. 16 steps make one bar, so each beat is 4 steps.' },
  kick: { term: 'kick', text: 'The low thump. It holds the floor of the groove.', sound: { pattern: { kick: [0] } } },
  snare: { term: 'snare', text: 'The crack, usually on beats 2 and 4. It is the backbone.', sound: { pattern: { snare: [0] } } },
  clap: { term: 'clap', text: 'A hand clap. Often doubles or replaces the snare.', sound: { pattern: { clap: [0] } } },
  hihat: {
    term: 'hi-hat', text: 'The short tick that keeps time between kicks and snares.',
    sound: { pattern: { hat: [0, 2, 4, 6, 8, 10, 12, 14] }, bpm: 90 },
  },
  openhat: { term: 'open hat', text: 'A hi-hat left ringing. Adds lift, often on the "&" between beats.', sound: { pattern: { openhat: [0] } } },
  '808': { term: '808', text: 'A long, deep bass drum that is also tuned like a bass note. Named after the Roland TR-808.', sound: { pattern: { bass: [0] } } },
  backbone: {
    term: 'backbone', text: 'Snare (or clap) on beats 2 and 4. Almost every genre uses it.',
    sound: { pattern: { kick: [0, 8], snare: [4, 12] }, bpm: 90 },
  },
  swing: {
    term: 'swing', text: 'Pushing every second 16th note a little late so the groove bounces instead of marching.',
    sound: { pattern: { kick: [0, 8], snare: [4, 12], hat: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15] }, bpm: 88, swing: 0.45 },
  },
  ghost: { term: 'ghost note', text: 'A very quiet hit (usually snare) between the main ones. Felt more than heard.' },
  velocity: { term: 'velocity', text: 'How hard a note is hit, from 1 to 127. Changing it makes drums sound human.' },
  reverb: {
    term: 'reverb', text: 'The sound of a room: the echo tail after a sound. More reverb sounds bigger and further away.',
    sound: { pattern: { snare: [0] }, wet: 0.9 },
  },
  drywet: { term: 'Dry/Wet', text: 'How much of an effect you hear. Dry = none, wet = all effect.' },
  loop: { term: 'loop', text: 'A clip that repeats. Loops are usually 1, 2, 4 or 8 bars.' },
  space: {
    term: 'space', text: 'The gaps you leave. Silence makes the hits around it land harder.',
    sound: { pattern: { kick: [0, 10], snare: [4, 12], hat: [0, 2, 4, 6, 8, 12, 14] }, bpm: 90 },
  },
};

// Drum lane names, in grid order.
const TONIKA_LANES = {
  kick: 'kick', snare: 'snare', clap: 'clap', hat: 'hi-hat', openhat: 'open hat', rim: 'rim', bass: '808',
};
