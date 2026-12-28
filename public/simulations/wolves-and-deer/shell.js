// WOLVES & DEER v2.0 (AA-293, WD2): its settings. /js/sim-kit.js reads them; it saves, sends and runs the controls.
/* COUNTS: the two answers that prove a skill (the registry's `items`). Each event carries match 1 or 0, and only the first
   one ever, on any device, has firstTry true. Every other answer is practice: 10 wolves coming back, and Your turn. */
const COUNTS=['no-wolves','isle-royale'];
const oneOf=(...ids)=>x=>ids.includes(x);
const SIM={id:'wolves-and-deer',sim:'wolves',v:'2.0',parts:5,counts:COUNTS,
 // What a part needs from the parts before it, for the last screen: the two guesses, the winter the first run of the valley ended
 // in (0: it never did), and whether any run made it.
 needs:{2:['gone'],3:['back'],4:['ran','won']},
 ok:{gone:oneOf('up','crash','same'),back:oneOf('wipe','waves','none'),ran:x=>Number.isInteger(x)&&x>=0&&x<=30,won:oneOf(0,1)},
 init(){window.Telemetry.init({ module:'wolves-and-deer', gameName:'Wolves & Deer', stepsTotal:5, stream:'wolves-and-deer' });}};
