// THE SNOWBALL v2.1 (AA-291, SB2): its settings. /js/sim-kit.js reads them; it saves, sends and runs the controls.
/* COUNTS: the three answers that prove a skill (the registry's `items`). Each event carries match 1 or 0, and only the first
   one ever, on any device, has firstTry true. Every other answer is practice. */
const COUNTS=['grow-curve','early-or-more-30','debt-payment'];
const dollars=(lo,hi)=>x=>Number.isInteger(x)&&x>=lo&&x<=hi;
const SIM={id:'snowball',sim:'snowball',v:'2.1',parts:5,counts:COUNTS,
 // What a part needs from the parts before it, for the last screen.
 needs:{2:['guess'],3:['at40'],4:['at30']},ok:{guess:dollars(1,99999),at40:dollars(600,7200),at30:dollars(600,4500)},
 init(){window.Telemetry.init({ module:'snowball', gameName:'The Snowball', stepsTotal:5, stream:'snowball' });}};
