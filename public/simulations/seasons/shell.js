// REASONS FOR THE SEASONS v2.0 (AA-292, RS2): its settings. /js/sim-kit.js reads them; it saves, sends and runs the controls.
/* COUNTS: the three answers that prove a skill (the registry's `items`). Each event carries match 1 or 0, and only the first
   one ever, on any device, has firstTry true. Every other answer is practice. */
const COUNTS=['closest','singapore','buenos-aires'];
const SIM={id:'reasons-for-the-seasons',sim:'seasons',v:'2.0',parts:5,counts:COUNTS,
 // What a part needs from the parts before it, for the last screen: the guess about when Earth is closest.
 needs:{3:['closest']},ok:{closest:x=>['july','jan','same'].includes(x)},
 init(){window.Telemetry.init({ module:'reasons-for-the-seasons', gameName:'Reasons for the Seasons', stepsTotal:5, stream:'seasons' });}};
