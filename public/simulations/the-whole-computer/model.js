// One made-up laptop as a pure model. Every tap goes through act(). The page draws it; tests/the-whole-computer.test.mjs proves nobody gets stuck.
const SK={open:{n:'Open an app',line:'I can find and open the app I need.',tip:'Look along the shelf at the bottom. If it isn\'t there, click the circle in the corner to see every app.'},
tabs:{n:'Use tabs',line:'I can open and close tabs and keep my other pages open.',tip:'The + opens a new tab. Search there, and your class page stays where it was.'},
search:{n:'Search',line:'I can search from the address bar.',tip:'Click the long bar at the top, type, and press Enter.'},
hl:{n:'Highlight text',line:'I can highlight exactly the words I need.',tip:'Press down at the first word, hold, drag to the last word, and let go. Blue means the laptop knows which words you mean.'},
copy:{n:'Copy',line:'I can copy with Ctrl + C or the two-finger menu.',tip:'Highlight first. Then hold Ctrl and press C, or press the touchpad with two fingers and pick Copy.'},
paste:{n:'Paste in a text field',line:'I can click in the right text field and paste.',tip:'Click in the box until you see the blinking line. Then hold Ctrl and press V.'},
back:{n:'Get back',line:'I can get back to the page or app I was using.',tip:'Click its tab, or click its picture on the shelf. It\'s still open.'},
page:{n:'Find your work',line:"I can find my work online, even after I've closed it.",tip:"Closing a tab doesn't delete your work. Open a new tab and go to your Drive."},
dl:{n:'Download a copy',line:'I can download a copy of my work in the type my teacher asked for.',tip:'Go to File, then Download, then pick the type your teacher named.'},
find:{n:'Find the file',line:'I can find a file I downloaded and tell it apart from an older copy.',tip:'Look in Downloads or Recent. If two names match, check the date.'},
turn:{n:"Check it's in",line:'I can attach my file and check that it was really turned in.',tip:"Attaching isn't the last step. Look for the words \"Turned in.\""},
name:{n:'Name your work',line:"I can give my work a name I'll recognize later.",tip:'Click the name at the top and type a new one. "Untitled" is hard to find later.'},
sld:{n:'Add a slide',line:'I can add a slide and type in its text fields.',tip:'The + under the menus adds a slide. Then click a text field and type.'},
look:{n:'Change how text looks',line:'I can highlight text first, then change how it looks.',tip:'Highlight the words, then click B. If nothing is highlighted, nothing changes.'},
pic:{n:'Add a picture',line:'I can find a picture and add it to my work.',tip:'Insert, then Image, then Stock & web. Search, click the picture you want, and click Insert.'},
size:{n:'Move and resize',line:'I can move a picture and make it bigger without stretching it.',tip:'Drag the middle to move it. Drag a corner to resize it. The sides stretch it.'},
to:{n:'Pick the right person',line:'I can send an email to the right person.',tip:'Names can look alike. Read the whole line before you click it.'},
sj:{n:'Choose the subject',line:'I can choose a subject that says what my email is about.',tip:'Say what it\'s about in a few words, like "Question about my ocean slides."'},
bd:{n:'Choose the message',line:'I can choose a message that someone can answer.',tip:'Say who you are, what you need, and thank you.'},
mat:{n:'Attach before you send',line:'I can attach the right file before I send.',tip:'Click the paper clip, pick the newest copy, and look for its name before you press Send.'},
rep:{n:'Reply or Reply all',line:'I can choose between Reply and Reply all.',tip:'Reply goes to one person. Reply all goes to everyone who got the email.'},
wifi:{n:'Check the Wi-Fi',line:'I can check the Wi-Fi when nothing will load.',tip:'If every page is broken, look at the bottom corner of the screen and make sure Wi-Fi is on.'},
frz:{n:'Reload a stuck page',line:"I can reload a page that's stuck.",tip:'If only one page is broken, click the round arrow next to the address bar.'},
lost:{n:'Bring back a tab',line:'I can bring back a tab I closed by accident.',tip:'Press the tab bar with two fingers and pick "Reopen closed tab."'},
acc:{n:'Ask for access',line:"I can ask for access to a file I can't open.",tip:'"You need access" means the owner has to let you in. Click Request access.'},
shr:{n:'Share a file',line:'I can share a file so my classmates can open it.',tip:'Click Share, then change "Restricted" to your school.'}};
const APPS={browser:'Browser',files:'Files',calc:'Calculator'};
const T=(p,n)=>[p,n];
const SLIDE=[['pptx','Microsoft PowerPoint (.pptx)'],['odp','ODP Document (.odp)'],['pdf','PDF Document (.pdf)'],['txt','Plain Text (.txt)'],['jpg','JPEG image (.jpg)']],DOC=[['docx','Microsoft Word (.docx)'],['odt','OpenDocument Format (.odt)'],['rtf','Rich Text Format (.rtf)'],['pdf','PDF Document (.pdf)'],['txt','Plain Text (.txt)']];
const W={
// Level 1
tour:{id:'tour',lv:1,wall:'palms',win:'browser',pin:['browser','files','calc'],cls:'Spanish, Period 2',task:'Animal of the day',ask:'Look up a capybara.',tabs:[T('class','Classroom'),T('search','capybara - Search')],cur:'class',q:'capybara',tour:[['Click a tab.',/^tab:/,'Yes. Each tab is one open page.'],['Click the button that opens a new tab.',/^plus/,'Yes. The + opens a new page and keeps the others.'],['Click the address bar.',/^omni/,"Yes. It's a text field. It shows where you are, and you can search from it."],['Click the arrow that takes you back a page.',/^bk/,'Yes. Back goes to the page you were on before.'],['Click the Files app on the shelf.',/^app:files/,'Yes. The shelf is the row at the bottom. It holds your apps.'],['Click the circle that shows every app.',/^launch/,"Yes. That's the launcher. Use it when an app isn't on the shelf."]]},
j1:{id:'j1',lv:1,g:1,wall:'palms',pin:['browser','files','calc'],cls:'Spanish, Period 2',task:'Animal of the day',ask:'Today\'s animal is the capybara. Look it up, then come back here.',tabs:[T('class','Classroom')],cur:'class',q:'capybara',
 steps:[['Open the browser.','browser'],['Open a new tab.','newtab'],['Search for "capybara."','search'],['Go back to your Classroom tab.','class'],['Open the Calculator.','calc'],['Now go back to your class page.','class']]},
j2:{id:'j2',lv:1,wall:'street',pin:['files'],cls:'Spanish, Period 2',task:'Animal of the day',ask:'Today\'s animal is the llama. Look it up, then come back here.',tabs:[T('class','Classroom')],cur:'class',q:'llama',keep:1,
 steps:[['Open the browser.','browser'],['Look up "llama" in a new tab.','search'],['Go back to your class page.','class'],['Close the llama tab.','closeq'],['Open the Calculator.','calc'],['Get back to your class page.','class']]},
// Level 2
c1:{id:'c1',lv:2,g:1,wall:'palms',win:'browser',pin:['browser','files','calc'],cls:'Spanish, Period 2',task:'Animal of the day',ask:'Paste one fact about the capybara\'s size.',box:'class',fields:['Fact'],fw:0,tabs:[T('class','Classroom'),T('search','capybara - Search')],cur:'search',q:'capybara',facts:['Capybaras live in South America.','Capybaras are the largest rodents in the world.'],want1:1,about:'size',src:'All about capybaras',
 steps:[['Highlight the fact about size.','hl'],['Copy the blue words.','copy'],['Go to your Classroom tab.','class'],['Click in the Fact box.','field'],['Paste the fact.','paste']]},
c2:{id:'c2',lv:2,wall:'street',win:'browser',pin:['browser','files','calc'],cls:'Spanish, Period 2',task:'Animal of the day',ask:'Paste the fact about the llama\'s family.',box:'class',fields:['Animal','Fact'],fw:1,tabs:[T('class','Classroom'),T('search','llama - Search')],cur:'class',q:'llama',facts:['Llamas are part of the camel family.','Llamas sometimes spit when they are annoyed.'],want1:0,about:'their family',src:'All about llamas',
 steps:[['Copy the fact about the camel family.','copy'],['Paste it in the Fact box on your class page.','paste']]},
// Level 3
f1:{id:'f1',lv:3,g:1,wall:'palms',win:'browser',pin:['browser','files','calc'],cls:'Science, Period 3',task:'Ocean slides',ask:'Turn in your slides as a PDF.',job:'Turn in your ocean slides as a PDF.',steps:[['Open your Ocean Slides.','doc'],['Download them as a PDF.','gd'],['Attach the PDF on your class page.','ga'],['Turn it in, then click "I\'m done."','turnin']],doc:'Ocean Slides',kind:'slides',want:'pdf',types:SLIDE,tabs:[T('quiz','Vocab practice'),T('class','Classroom'),T('info','Whale sounds - Search'),T('doc','Ocean Slides'),T('blank','Untitled presentation')],cur:'info',online:['Untitled presentation','Ocean Slides','Book list','Untitled document'],dls:[['permission slip.pdf','Last week'],['Ocean Slides.pdf','Yesterday'],['IMG_2041.jpg','3 days ago']]},
f2:{id:'f2',lv:3,wall:'street',pin:['browser','files','calc'],cls:'Science, Period 3',task:'Mountain report',ask:'Turn in your report as a Word file (.docx).',job:'Turn in your mountain report as a Word file.',doc:'Mountain Report',kind:'report',want:'docx',types:DOC,tabs:[T('class','Classroom')],cur:'class',online:['Mountain notes','Untitled document','Mountain Report','Lab 3'],dls:[['Mountain Report.docx','2 days ago'],['lunch menu.pdf','Earlier today'],['Mountain notes.docx','Last week']]}};
const PR={...W.f1,steps:null,g:1,doc:'Food Web Slides',task:'Food web slides',online:['Untitled presentation','Food Web Slides','Book list','Untitled document'],dls:[['Food Web Slides.pdf','Yesterday'],['permission slip.pdf','Last week'],['IMG_2041.jpg','3 days ago']]};
W.p_page={...PR,id:'p_page',guide:'page',job:'Get your food web slides back.',tabs:[T('class','Classroom'),T('info','Whale sounds - Search')],cur:'info'};
W.p_dl={...PR,id:'p_dl',guide:'dl',job:'Download your food web slides as a PDF.',tabs:[T('class','Classroom'),T('doc','Food Web Slides')],cur:'doc'};
W.p_find={...PR,id:'p_find',guide:'find',job:'Attach the newest copy of your food web slides.',tabs:[T('class','Classroom'),T('doc','Food Web Slides')],cur:'class',pre:1};
W.p_turn={...PR,id:'p_turn',guide:'turn',job:'Finish turning in your food web slides.',tabs:[T('class','Classroom'),T('doc','Food Web Slides')],cur:'class',pre:2};
// Level 4: Make it
const EM={wall:'palms',win:'browser',pin:['browser','files','calc'],cls:'Spanish, Period 2',kind:'slides',types:SLIDE,want:'pdf',dls:[],mk:1};
W.m1={...EM,id:'m1',lv:5,g:1,task:'Rainforest animals',ask:'Make one slide about a red-eyed tree frog.',doc:'Rainforest Frogs',ttl:'Red-eyed tree frog',pq:'frog',pics:[['frogr','A red frog on a rock'],['frog','A green frog with red eyes on a leaf'],['frogg','A green and black frog on a rock']],pw:1,pb:"That frog doesn't match your title. Look for red eyes.",tabs:[T('class','Classroom'),T('doc','')],cur:'doc',online:['Book list','Rainforest Frogs','Untitled document'],
 steps:[['Name your slides "Rainforest Frogs."','nm'],['Add a new slide.','ns'],['Type the title: Red-eyed tree frog','tt'],['Make the title bold.','bo'],['Add a picture of a red-eyed tree frog.','pi'],['Move the picture off the title.','mv'],['Make the picture bigger.','sz']]};
W.m2={...EM,id:'m2',lv:5,wall:'street',task:'Rainforest animals',ask:'Make one slide about a toucan.',doc:'Rainforest Birds',ttl:'Toucan',pq:'toucan',pics:[['toucan','A toucan beside a tray of fruit'],['toucanb','A toucan up close']],pw:-1,tabs:[T('class','Classroom'),T('doc','')],cur:'class',online:['Rainforest Birds','Rainforest Frogs','Book list'],
 steps:[['Name your slides "Rainforest Birds."','nm'],['Add a slide with a bold title: Toucan','bo'],['Add a toucan picture. Make it big, and keep it off the title.','sz']]};
// Level 5: Send it
W.s1={...W.f1,id:'s1',lv:6,g:1,wall:'street',pre:1,ask:'Finish your ocean slides. Email me if you have a question.',tabs:[T('class','Classroom'),T('mail','Mail')],cur:'class',
 ml:{pre:'Ri',to:[['Mia Rivera','Student'],['Ms. Rivera','Science teacher']],R:1,tq:'Which one is your teacher?',tb:'That went to Mia Rivera, a student. Your teacher never got it.',who:'Ms. Rivera',sj:['hi','Question about my ocean slides','PLEASE HELP!!!'],bd:['hey can you look at this','Hi Ms. Rivera,|Do my slides have enough facts? I attached them.|Thank you,|Alex, Period 3','Hi Ms. Rivera,|I have a question.|Thank you'],
  rs:'Ocean slides: three facts',rm:'Hi everyone,|Alex asked a good question today. Your slides need three facts. Write back and tell me if you have yours.|Ms. Rivera',rb:['k','Hi Ms. Rivera,|I have all three facts. Thank you!|Alex'],late:1},
 steps:[['Go to your Mail tab and start a new email.','cm'],['Put your teacher, Ms. Rivera, in the To box.','mt'],['Pick a subject that says what you need.','ms'],['Pick a message she can answer.','mb'],['Attach the new copy of your ocean slides.','ma'],['Send it.','snd'],['Ms. Rivera wrote to the class. Open her email.','mo'],['Tell her you have three facts. Only she needs to see it.','rp']]};
W.s2={...W.f2,id:'s2',lv:6,wall:'palms',win:'browser',pre:1,ask:'Share your report with your lab partner.',
 ml:{pre:'Sam O',to:[['Sam Oakes','Student'],['Sam Ortiz','Student']],R:1,tq:'Which Sam is your partner?',tb:'That went to Sam Oakes. Your partner is Sam Ortiz.',who:'Sam',sj:['Mountain report for our project','sam','read this!!!'],bd:["Hi Sam,|It's done.|Alex","Hi Sam,|Here's our mountain report. Can you check the last part?|Thanks,|Alex",'here'],
  rs:'Poster boards for Friday',rm:'Hi everyone,|We need five poster boards for Friday. Can you bring one?|Ms. Rivera',rb:['Hi Ms. Rivera,|I can bring one poster board on Friday.|Alex','yes']},
 steps:[['Answer Ms. Rivera\'s email. Only she needs to see it.','rp'],['Email the new copy of your mountain report to Sam Ortiz.','snd']]};
// Level 6: Fix it. Each step breaks something.
const FX={fx:1,sh:1,win:'browser',pin:['browser','files','calc'],tabs:[T('class','Classroom'),T('doc','')],cur:'class'};
W.x1={...W.f1,...FX,id:'x1',lv:8,g:1,wall:'palms',tabs:[T('class','Classroom'),T('doc','Ocean Slides')],ask:"Work with Sam. Here are Sam's slides.",lk:"Sam's ocean slides",
 steps:[["This page won't load. Check the Wi-Fi.",'xw'],['Now your class page is stuck. Reload it.','xr'],['Your slides tab got closed by accident. Bring it back.','xl'],["Open Sam's slides from your class page, and ask for access.",'xa'],["Sam can't open your slides. Share them with your school.",'xs']]};
W.x2={...W.f2,...FX,id:'x2',lv:8,wall:'street',tabs:[T('class','Classroom'),T('doc','Mountain Report')],ask:"Work with Sam. Here are Sam's notes.",lk:"Sam's mountain notes",
 steps:[['Nothing will load.','xw'],["You need Sam's notes from your class page, and they won't open.",'xa'],['Your class page is stuck.','xr'],['Your report tab is gone.','xl'],['Sam says, "I need access to your report."','xs']]};
const RT={q5:{sj:0,bd:1,rb:0},s1:{sj:1,bd:1,rb:1},s2:{sj:0,bd:1,rb:0},big:{sj:2,bd:0}};
// Every level together, from a cold start
W.big={...W.f1,g:0,mk:1,pq:'ocean',pics:[['ocean','Painted ocean waves'],['ocean2','Painted ocean, up close']],pw:-1,
 ml:{pre:'Sam O',to:[['Sam Oakes','Student'],['Sam Ortiz','Student']],R:1,tq:'Which Sam is your partner?',tb:'That went to Sam Oakes. Your partner is Sam Ortiz.',who:'Sam',sj:['octopus','HEY','Octopus slides for our project'],bd:["Hi Sam,|Here are our octopus slides. Can you check the fact I added?|Thanks,|Alex",'look','Hi Sam,|I finished something.|Alex']},id:'big',lv:4,win:'',wall:'street',doc:'Octopus Slides',task:'Octopus slides',tabs:[T('class','Classroom')],cur:'class',box:'doc',fields:['Text'],fw:0,q:'octopus',facts:['An octopus has eight arms.','An octopus has three hearts.'],want1:1,about:'hearts',src:'Octopus facts',online:['Untitled presentation','Book list','Octopus Slides','Ocean Slides'],dls:[['Octopus Slides.pdf','Yesterday'],['Ocean Slides.pdf','Last week']],
 fx:1,steps:[['Open the browser.','browser'],['Nothing will load. Fix that first.','xw'],['Look up "octopus" in a new tab.','search'],['Copy the fact about hearts.','copy'],['Open your Octopus Slides.','doc'],['Paste the fact into your slide.','paste'],['Add an ocean picture. Keep it off the words.','mv'],['Turn in your slides as a PDF.','turnin'],['Email the PDF to Sam Ortiz, your partner.','snd']],keep:1};
// The quick check: one short job per level, no help. It decides what you can skip.
const Q=(b,o)=>({...W[b],g:0,qc:1,...o});
W.q1=Q('j2',{id:'q1',win:'browser',pin:['browser','files','calc'],steps:[['Open a new tab and search for "llama."','search']]});
W.q2=Q('c2',{id:'q2',cur:'search',steps:[['Copy the fact about the camel family. Paste it in the Fact box on your class page.','paste']]});
W.q3=Q('f1',{id:'q3',pre:1,tabs:[T('class','Classroom'),T('doc','Ocean Slides')],cur:'class',steps:[['Attach the new copy of your ocean slides and turn it in.','turnin']]});
W.q4=Q('m2',{id:'q4',pm:1,cur:'doc',steps:[['Add a toucan picture. Make it big, and keep it off the title.','sz']]});
W.q5=Q('s2',{id:'q5',tabs:[T('class','Classroom'),T('mail','Mail')],cur:'mail',steps:[["Answer Ms. Rivera's email. Only she needs to see it.",'rp']]});
W.q6=Q('x2',{id:'q6',steps:[['Nothing will load. Fix it.','xw']]});
const LV={8:['wifi','frz','lost','acc','shr'],1:['open','tabs','search','back'],2:['hl','copy','paste'],3:['page','dl','find','turn'],4:['open','wifi','tabs','search','hl','copy','paste','page','pic','size','dl','find','turn','to','sj','bd','mat'],5:['name','sld','look','pic','size'],6:['to','sj','bd','mat','rep']};
const FOLD=['Recent','My files','Downloads','My Drive'];
const nm=(L,e)=>{const h=n=>L.dls.some(d=>d.name==n);let n=`${L.w.doc}.${e}`,i=1;while(h(n))n=`${L.w.doc} (${i++}).${e}`;return n};
const addDl=(L,e)=>{const d={name:nm(L,e),t:Date.now(),fresh:1,ext:e};L.dls.push(d);return d};
const ago=t=>{const s=(Date.now()-t)/1000|0;return s<20?'Just now':s<60?`${s/10|0}0 seconds ago`:s<120?'1 minute ago':`${s/60|0} minutes ago`};
const when=d=>d.t?ago(d.t):d.when;
function start(id){const w=W[id],L={w,step:0,win:w.win||'',open:{},launch:false,tabs:w.tabs.map((t,i)=>({id:'t'+i,p:t[0],n:t[1],h:[],q:t[0]=='search'?w.q:''})),seq:9,menu:'',addm:false,up:false,pick:null,fw:'My files',att:null,turned:false,conf:false,omni:false,ty:'',sel:-1,clip:'',cm:'',box:-1,past:{},dlb:false,toast:'',say:'',ti:0,help:{},miss:{},nm:'',ed:'',ts:0,sp:0,spq:'',spr:0,ips:-1,mk:{n:w.ttl?1:2,t:'',b:0,im:0,cl:0,bg:0,sq:0,g:null},mh:[],m:{v:'in',md:'',to:-1,tq:'',sj:-1,bd:-1,rb:-1,at:null,dn:{},bad:[]},hint:'',ring:false,done:false,cl:[],x:{wf:1,st:0,rq:0,s:'r',dg:0,ga:0,qs:0,tm:0,in:{}},dls:(w.dls||[]).map(d=>({name:d[0],when:d[1],ext:d[0].split('.').pop()}))};
 if(w.win)L.open[w.win]=1;L.cur=L.tabs.find(t=>t.p==w.cur).id;if(w.pre){const d=addDl(L,w.want);if(w.pre==2)L.att=d}if(w.pm){L.nm=w.doc;Object.assign(L.mk,{n:2,t:w.ttl,b:1})}enter(L);return L}
// Something breaks when its step begins
function enter(L){const g=goal(L),x=L.x;if(!/^x[wrl]$/.test(g)||x.in[g])return;x.in[g]=1;if(g=='xw')x.wf=0;if(g=='xr')x.st=1;if(g=='xl'){const i=L.tabs.findIndex(t=>t.p=='doc');if(i>=0){L.cl.push(L.tabs.splice(i,1)[0]);if(!L.tabs.length)L.tabs.push({id:'t'+L.seq++,p:'class',n:'Classroom',h:[]});if(!L.tabs.some(t=>t.id==L.cur))L.cur=(L.tabs.find(t=>t.p=='class')||L.tabs[0]).id}}}
const curT=L=>L.tabs.find(t=>t.id==L.cur)||{h:[]},page=L=>curT(L).p,right=(L,f)=>!!f&&!!f.fresh&&f.ext==L.w.want;
const dn=L=>L.w.ttl?L.nm||'Untitled presentation':L.w.doc;
const goal=L=>L.w.steps?(L.w.steps[L.step]||[])[1]:'turnin',gT=L=>{const g=goal(L);return g=='gd'||g=='ga'?'turnin':g};
const XX=/^x[wrlas]$/,XS={xw:'wifi',xr:'frz',xl:'lost',xa:'acc',xs:'shr'};
const MK=/^(nm|ns|tt|bo|pi|mv|sz)$/,ML=/^(cm|mt|ms|mb|ma|snd|mo|rp)$/,MR=/^(mo|rp)$/;
const list=(L,f)=>f=='Downloads'?L.dls.slice().sort((a,b)=>a.name.localeCompare(b.name)):f=='Recent'?L.dls.slice().sort((a,b)=>(b.t||0)-(a.t||0)):f=='My Drive'?(L.w.online||[]).map(n=>({name:n,when:n==L.w.doc?'A few minutes ago':'Last week',ext:'online'})):[];
const GOAL={browser:L=>L.win=='browser',newtab:L=>L.win=='browser'&&page(L)=='new',search:L=>L.win=='browser'&&page(L)=='search'&&(!L.w.keep||L.tabs.some(t=>t.p=='class')),hl:L=>L.sel==L.w.want1||L.clip==L.w.facts[L.w.want1],copy:L=>L.clip==L.w.facts[L.w.want1],field:L=>page(L)==L.w.box&&L.box==L.w.fw,class:L=>L.win=='browser'&&page(L)=='class',paste:L=>!!L.past[L.w.fw],calc:L=>L.win=='calc',closeq:L=>L.tabs.some(t=>t.p=='class')&&!L.tabs.some(t=>t.p=='search'),doc:L=>L.win=='browser'&&page(L)=='doc',turnin:L=>L.fin,gd:L=>L.dls.some(d=>right(L,d)),ga:L=>right(L,L.att),
nm:L=>L.nm==L.w.doc,ns:L=>L.mk.n>1,tt:L=>L.mk.t==L.w.ttl,bo:L=>L.mk.t==L.w.ttl&&!!L.mk.b,pi:L=>!!L.mk.im,mv:L=>!!L.mk.im&&!!L.mk.cl&&!L.mk.sq,sz:L=>!!L.mk.im&&!!L.mk.cl&&!!L.mk.bg&&!L.mk.sq&&!!L.mk.b,
cm:L=>nw(L),mt:L=>nw(L)&&(L.m.dn.n||L.m.to==L.w.ml.R),ms:L=>nw(L)&&(L.m.dn.n||L.m.sj==RT[L.w.id].sj),mb:L=>nw(L)&&(L.m.dn.n||L.m.bd==RT[L.w.id].bd),ma:L=>nw(L)&&(L.m.dn.n||right(L,L.m.at)),snd:L=>!!L.m.dn.n,mo:L=>!!L.m.dn.r||L.m.v=='read'||L.m.md=='r'&&L.m.v=='comp',rp:L=>!!L.m.dn.r,
xw:L=>!!L.x.wf,xr:L=>!!L.x.wf&&!L.x.st,xl:L=>L.win=='browser'&&page(L)=='doc'&&!!L.x.wf,xa:L=>!!L.x.rq,xs:L=>L.x.s=='s'&&!L.x.dg};
const nw=L=>L.m.dn.n||L.m.md=='n'&&/comp|sent/.test(L.m.v);
function target(L){const w=L.w;if(w.tour){const r=w.tour[L.ti][1];return offers(L).find(a=>r.test(a)&&a!='tab:'+L.cur)}
 const g=gT(L),app=g=='calc'?'calc':'browser',P=page(L),tab=p=>{const t=L.tabs.find(t=>t.p==p);return t&&'tab:'+t.id},hasC=L.tabs.some(t=>t.p=='class');
 if(L.conf)return'confirm';if(L.launch)return'lapp:'+app;if(L.win!=app)return w.pin.includes(app)||L.open[app]?'app:'+app:'launch';if(app=='calc')return'app:calc';
 if(w.fx&&!L.x.wf)return L.x.qs?'wf':'qs';
 const good=L.dls.some(d=>right(L,d)),T1=g=='turnin';
 const back=()=>L.x.tm?'ro':'tmn',cls=()=>tab('class')||(curT(L).h.some(x=>x.p=='class')?'bk':P=='new'?'open:class':'plus'),doc=()=>tab('doc')||(P=='drive'?'doc:'+w.online.indexOf(w.doc):P=='new'?'open:drive':tab('drive')||'plus');
 if(L.pick){if(L.pick.m?!/^(ma|snd)$/.test(g)||right(L,L.m.at)||L.m.md!='n':!T1||!good||L.att)return'pclose';const l=list(L,L.pick.f),i=l.findIndex(d=>right(L,d));return i<0?'fold:Downloads':L.pick.s==i?'attach':'pick:'+i}
 if(L.up)return T1&&good&&!L.att?'browse':'uclose';if(L.addm)return T1&&good&&!L.att?'addm:file':'add';
 const find=()=>{if(L.omni)return L.ty==w.q?'enter':'typeall';if(w.keep&&!hasC)return cls();return P=='new'?'omni':tab('new')||'plus'};
 if(L.x.dg)return g!='xs'?'gd':L.x.s=='s'?'gd':L.x.ga?'gs:s':'ga';
 if(XX.test(g)){const d=()=>tab('doc')||(L.cl.some(t=>t.p=='doc')?back():doc());if(g=='xl')return d();if(g=='xs')return P=='doc'?'shr':d();if(g=='xa'&&P=='deny')return'rq';return P!='class'?cls():L.x.st?'rl':'lk'}
 if(MK.test(g))return P!='doc'?doc():tMk(L,g);if(ML.test(g))return P!='mail'?tab('mail')||(P=='new'?'open:mail':tab('new')||'plus'):tMl(L,g);
 if(g=='newtab')return'plus';if(g=='search')return find();
 const ok=L.clip&&L.clip==w.facts?.[w.want1],copy=()=>P=='search'?(L.sel==w.want1?'copy':'sel:'+w.want1):tab('search')||find();
 if(w.fields&&Object.keys(L.past).some(i=>i!=w.fw)&&P==w.box)return'undo';if(g=='copy'||g=='hl')return copy();if(g=='field')return P==w.box?'box:'+w.fw:cls();if(g=='class')return cls();
 if(g=='closeq'){const t=L.tabs.find(t=>t.p=='search');return t?'x:'+t.id:cls()}
 if(g=='doc')return doc();
 if(g=='paste'){if(!ok)return copy();if(P!=w.box)return w.box=='class'?cls():doc();return L.box==w.fw?'paste':'box:'+w.fw}
 if(L.turned&&right(L,L.att))return'done';
 if(L.turned)return P=='class'?'back':cls();
 if(L.att)return P=='class'?(right(L,L.att)?'turn':'rm'):cls();
 if(!good)return P!='doc'?doc():L.menu=='File'?'sub':L.menu=='Sub'?'dl:'+w.want:'menu:File';
 return P=='class'?'add':cls()}
function tMk(L,g){const D=L.mk,w=L.w;if(g=='nm')return L.ed=='nm'?'ea':'ed:nm';if(D.sq)return'zu';if(D.n<2)return'ns';if(w.ttl&&D.t!=w.ttl)return L.ed=='tt'?'ea':'ed:tt';if(w.ttl&&!D.b)return L.ts?'bold':'ts';
 if(!D.im)return!L.sp?(L.menu=='Img'?'iw':L.menu=='Insert'?'isub':'menu:Insert'):!L.spr?(L.ed!='pq'?'ed:pq':L.spq==w.pq?'eo':'ea'):L.ips>=0&&(w.pw<0||L.ips==w.pw)?'ins':'ip:'+Math.max(0,w.pw);
 return!D.cl?`im:1${D.bg}0`:'im:110'}
function tMl(L,g){const m=L.m,R=RT[L.w.id],c=m.v=='comp';if(m.v=='sent')return'unsend';
 if(MR.test(g)){if(c&&m.md!='r')return'disc';if(m.v=='in')return'mread';if(m.v=='read')return'rep';return m.rb==R.rb?'send':L.ed=='rb'?'rbp:'+R.rb:'ed:rb'}
 if(!c)return'comp';if(m.md!='n')return'disc';const a=g=='snd';
 if((a||g=='mt')&&m.to!=L.w.ml.R)return m.to>=0?'tx':L.ed!='to'?'ed:to':m.tq?'tp:'+L.w.ml.R:'ea';
 if((a||g=='ms')&&m.sj!=R.sj)return L.ed=='sj'?'sjp:'+R.sj:'ed:sj';if((a||g=='mb')&&m.bd!=R.bd)return L.ed=='bd'?'bdp:'+R.bd:'ed:bd';if((a||g=='ma')&&!right(L,m.at))return m.at?'mrm':'clip';return'send'}
function sk2(L,g,t){const[k,v]=t.split(':');if(MK.test(g)){if(L.w.lv==4)return/^(im|zu)$/.test(k)?'size':'pic';if(k=='ea'||k=='ed')return{nm:'name',tt:'sld',pq:'pic'}[k=='ed'?v:L.ed];if(/^(ts|bold)$/.test(k))return'look';if(k=='ns')return'sld';if(/^(im|zu)$/.test(k))return'size';if(/^(menu|isub|iw|eo|ip|ins)$/.test(k))return'pic';return{nm:'name',ns:'sld',tt:'sld',bo:'look',pi:'pic'}[g]||'pic'}
 if(MR.test(g))return/^(ed|rbp|send)$/.test(k)?'bd':'rep';const b=L.m.bad[0];if(k=='unsend')return b=='rep'||b=='rb'?(L.w.lv==6?'rep':'to'):b||'to';if(/^(clip|mrm|pick|fold|attach|pclose|send)$/.test(k))return'mat';if(k=='ed'&&v!='to')return v;if(/^(sjp|bdp)$/.test(k))return k.slice(0,2);return'to'}
function hn2(L,t){const[k,v]=t.split(':'),w=L.w,m=w.ml;return{ed:{nm:`Click the name at the top. Right now it says "${L.nm||'Untitled presentation'}."`,tt:'Click the box that says "Click to add title."',pq:'Click the search box on the right.',to:'Click in the To box.',sj:'Click in the Subject box.',bd:'Click in the big empty box.',rb:'Click in the big empty box.'}[v],ea:'Type on your keyboard, or use "Type it for me."',eo:'Press Enter to search.',ns:'Look under the menus for the +. It adds a slide.',ts:'Highlight the title first. Press down at the first letter, hold, and drag to the last one.',bold:"It's highlighted. Now click the B.",isub:'Point to Image.',iw:'"Stock & web" lets you search for a picture.',ip:w.pw>=0?'Which picture matches your title?':'Pick any one you like.',ins:'You picked it. Now click Insert.',im:L.mk.cl?'Drag a corner to make it bigger. Corners keep the shape.':'Press on the middle of the picture, hold, and drag it somewhere clear.',zu:'It got stretched. Hold Ctrl and press Z to undo it.',
 comp:'Look for the Compose button.',disc:L.m.md=='a'?'This one goes to everybody. Throw it away and use Reply.':"That's a different email. Close it first.",mread:'Her email is at the top of your inbox.',rep:'Reply goes only to her. Reply all goes to the whole class.',unsend:'Click Undo to get it back.',tx:"That's not the right person. Click the x next to the name.",tp:`Read the whole line. ${m?.tq}`,sjp:"Which one tells the reader what it's about?",bdp:'Which one says who you are and what you need?',rbp:'Which one gives a full answer?',clip:'The paper clip attaches a file.',mrm:"That's not the new copy. Click the x and try again.",send:'Everything is there. Click Send.'}[k]}
function skillAt(L){const w=L.w,t=target(L),k=t.split(':')[0],g=gT(L);if(XX.test(g))return XS[g];if(w.fx&&!L.x.wf)return'wifi';if(MK.test(g)||ML.test(g))return sk2(L,g,t);const good=L.dls.some(d=>right(L,d));
 if(g!='turnin'){if(w.lv==2)return k=='copy'?'copy':L.clip==w.facts[w.want1]?'paste':'hl';if(/^(launch|lapp|app)$/.test(k))return w.steps&&g=='class'?'back':w.lv==3?'page':'open';if(g=='doc')return'page';if(/^(omni|type|typeall|enter)$/.test(k))return'search';if(k=='sel')return'hl';if(k=='copy')return'copy';if(/^(box|paste|undo)$/.test(k))return'paste';if(w.lv==2)return(g=='hl'||g=='copy'||L.clip!=w.facts[w.want1])?'hl':'paste';if(/^(plus|x)$/.test(k))return'tabs';return w.lv==4?'tabs':'back'}
 if(/^(turn|confirm|back|rm|done)$/.test(k)||L.att||L.turned)return'turn';if(good)return'find';return/^(menu|sub|dl|pclose|uclose|add)$/.test(k)?'dl':'page'}
const H3={qs:"If nothing will load, check the Wi-Fi. It's in the bottom corner, by the clock.",wf:'Wi-Fi is off. Click it to turn it on.',rl:'Only this page is stuck. The round arrow next to the address bar loads it again.',tmn:'Point at the tab bar and press with two fingers. The menu can bring back a tab you closed.',ro:'Pick "Reopen closed tab."',lk:'Look on your class page for the link.',rq:'The owner has to let you in. Click Request access.',shr:'Look for the Share button at the top right.',ga:'"Restricted" means only you. Click it to change it.','gs':'Pick your school, so classmates can open it.',gd:"That's saved. Click Done."};
function hintText(L){const w=L.w,t=target(L),[k,v]=t.split(':'),g=gT(L);if(H3[k])return H3[k];const h2=hn2(L,t);if((MK.test(g)||ML.test(g))&&k=='menu')return'Look at the row of words above your slide for Insert.';if((MK.test(g)||ML.test(g))&&h2)return h2;const toC=g=='class'||g=='closeq'||g=='field'||(g=='paste'&&w.box=='class'&&L.clip)||(g=='turnin'&&(L.att||L.turned||L.dls.some(d=>right(L,d))));
 if(w.tour)return'';
 const to={class:'Your class page',doc:dn(L),search:'Your search page',new:'Your new tab',drive:'Your Drive',mail:'Your mail'};
 return{launch:"That app isn't on the shelf. The circle in the bottom corner shows every app.",lapp:`Look for ${APPS[v]}.`,app:L.open[v]?`${APPS[v]} is still open. Click its picture on the shelf, the row at the bottom.`:`Look along the shelf, the row at the bottom, for ${APPS[v]}.`,
 plus:toC?"That page isn't open right now. The + at the top opens a new tab.":g=='turnin'||g=='doc'||MK.test(g)?`${dn(L)} isn't open. The + at the top opens a new tab.`:'Tabs are along the top. The + opens a new one.',
 omni:'Click the long bar at the top. That\'s the address bar, and you can search from it.',typeall:`Type "${w.q}" on your keyboard, or use "Type it for me."`,enter:'Press Enter to start the search.',sel:'Press down at the first word, hold, and drag to the last word. Then let go.',copy:'It\'s highlighted. Now hold Ctrl and press C. Or press the touchpad with two fingers and pick Copy.',box:`Click in the ${w.fields?.length>1?w.fields[w.fw]+' ':''}box until you see a blinking line.`,paste:'Now hold Ctrl and press V. Or press with two fingers and pick Paste.',undo:'It went in the wrong box. Hold Ctrl and press Z to undo it.',
 tab:`${to[(L.tabs.find(x=>x.id==v)||{}).p]||'That page'} is open in another tab. Look along the top.`,bk:'You searched on top of your class page. The back arrow takes you back to it.',x:'Each tab has a small x. That closes it.',
 open:v=='mail'?'Open Mail from here.':v=='drive'?'Your work is saved in your Drive. Open it from here.':'Open Classroom from here.',doc:`Look for the name: ${dn(L)}.`,menu:'Look at the row of words above your work. File is the first one.',sub:'Point to Download. It puts a copy on this laptop.',dl:`Your teacher asked for ${w.want=='pdf'?'a PDF':'a Word file'}.`,
 add:L.addm?'Close this menu first.':'Your file is on the laptop. "Add or create" is how you attach it.',addm:'You want a file from this laptop.',browse:'Browse lets you look through your files.',fold:'Files you download go to the Downloads folder.',pick:'Two names look alike. The date tells you which one is new.',attach:"That's the new one. Click Open.",
 pclose:"Your new file isn't in here yet. Close this first.",uclose:'Close this first.',turn:'It\'s attached, but it isn\'t turned in yet.',confirm:"It's asking if you're sure.",rm:"That's not the file your teacher asked for. Take it off and attach the right one.",back:L.att?`That's the wrong file. Click Unsubmit so you can swap it.`:'There\'s no file with it. Click Unsubmit, then attach your file.',done:'It says "Turned in." That\'s how you know. Click "I\'m done."'}[k]||''}
const NAMES={tab:'That\'s a tab.',x:'That closes a tab.',plus:'That opens a new tab.',omni:"That's the address bar.",bk:'That goes back a page.',app:"That's an app on the shelf.",launch:"That's the launcher.",min:'That hides the window.',close:'That closes the whole browser.',rl:'That loads the page again.'};
function act3(L,k,v,miss){const x=L.x,w=L.w;if(k!='hint'){if(!/^(qs|wf)$/.test(k))x.qs=0;if(!/^(tmn|ro)$/.test(k))x.tm=0;if(!/^(ga|gs)$/.test(k))x.ga=0}
 if(k=='qs'){x.qs=x.qs?0:1;return 1}if(k=='wf'){x.wf=x.wf?0:1;L.say=x.wf?'':'That turned Wi-Fi off. Nothing will load now.';if(x.wf)x.qs=0;return 1}
 if(k=='rl'){if(!x.wf)L.say="Still nothing. Reloading can't help when there's no internet.";else if(page(L)=='class'&&x.st)x.st=0;else L.say='The page loaded again.';return 1}
 if(k=='tmn'){x.tm=1;return 1}if(k=='ro'){x.tm=0;const t=L.cl.pop();if(t){L.tabs.push(t);L.cur=t.id}else L.say="There's no closed tab to bring back.";return 1}
 if(k=='lk')return 0;if(k=='rq'){x.rq=1;L.toast='Sam gets an email and can let you in';L.tk='Request sent';return 1}
 if(k=='shr'){x.dg=1;return 1}if(k=='ga'){x.ga=x.ga?0:1;return 1}if(k=='gs'){x.s=v;if(v=='a'){miss('shr');L.say='That lets anybody with the link open it. Pick your school instead.'}x.ga=0;return 1}
 if(k=='gd'){x.dg=0;x.ga=0;if(x.s!='s'&&goal(L)=='xs')L.say=x.s=='r'?"It still says Restricted, so Sam can't open it yet.":'Right now anybody could open it. Change it to your school.';return 1}return 0}
function act2(L,k,v,miss){const w=L.w,D=L.mk,m=L.m,push=()=>{L.mh.push(JSON.stringify(D));if(L.mh.length>30)L.mh.shift()};
 const txt={nm:w.doc,tt:w.ttl,pq:w.pq,to:w.ml?.pre}[L.ed]||'',cur=L.ed=='nm'?L.nm:L.ed=='tt'?D.t:L.ed=='pq'?L.spq:m.tq,put=x=>{if(L.ed=='nm')L.nm=x;else if(L.ed=='tt')D.t=x;else if(L.ed=='pq')L.spq=x;else m.tq=x};
 if(k=='ed'){L.ed=v;if(v=='nm'&&L.nm!=w.doc)L.nm='';return 1}if(k=='ek'){put(txt.slice(0,cur.length+1));return 1}if(k=='ea'){put(txt);return 1}
 if(k=='eo'){if(L.ed=='pq'||L.spq==w.pq&&L.sp){if(L.spq==w.pq){L.spr=1;L.ed=''}else L.say='Finish typing first, then press Enter.'}return 1}
 if(k=='ns'){if(D.n>1)L.say='You already added a slide. This job only needs one.';else{push();D.n=2}return 1}
 if(k=='ts'){L.ts=1;return 1}if(k=='tsp'){L.say='You got part of it. Drag across the whole title.';return 1}
 if(k=='bold'){if(!L.ts){miss('look');L.say="Nothing is highlighted, so the laptop doesn't know which words you mean. Highlight the title first."}else{push();D.b=D.b?0:1;L.say=D.b?'':'That turned bold off. Click B again to turn it back on.'}return 1}
 if(k=='zu'){if(L.mh.length){Object.assign(D,JSON.parse(L.mh.pop()));L.say='Undone. Ctrl + Z takes back the last thing you did.'}else L.say="There's nothing to undo yet.";return 1}
 if(k=='isub'||k=='tbi'){L.menu='Img';return 1}if(k=='iw'){L.sp=1;L.spr=0;L.spq='';L.ips=-1;return 1}if(k=='spx'){L.sp=0;return 1}if(k=='ip'){L.ips=+v;return 1}
 if(k=='ins'){if(w.pw>=0&&L.ips!=w.pw){miss('pic');L.say=w.pb}else{push();Object.assign(D,{im:w.pics[L.ips][0],cl:0,bg:0,sq:0,g:null});L.sp=0;L.say=w.ttl?'It landed on top of your title.':'It landed on top of your words.'}return 1}
 if(k=='im'){push();const was=D.sq;D.cl=+v[0];D.bg=+v[1];D.sq=+v[2];D.g=L._g||null;L._g=null;if(D.sq&&!was){miss('size');L.say='Dragging a side stretched it. Hold Ctrl and press Z, then drag a corner.'}else if(!D.cl&&D.bg&&/sz/.test(goal(L)))L.say=`It's covering the ${w.ttl?'title':'words'}.`;return 1}
 if(!w.ml)return 0;const R=RT[w.id];
 if(k=='comp'){Object.assign(m,{v:'comp',md:'n',to:-1,tq:'',sj:-1,bd:-1,at:null,bad:[]});return 1}if(k=='mread'){m.v='read';return 1}if(k=='mb'||k=='disc'){m.v=k=='disc'&&m.md!='n'?'read':'in';m.md='';return 1}
 if(k=='rep'||k=='rea'){Object.assign(m,{v:'comp',md:k=='rep'?'r':'a',rb:-1,bad:[]});return 1}
 if(k=='tp'){m.to=+v;m.tq='';L.ed='';return 1}if(k=='tx'){m.to=-1;m.tq='';return 1}if(k=='sjp'||k=='bdp'||k=='rbp'){m[k.slice(0,2)]=+v;L.ed='';return 1}
 if(k=='clip'){L.pick={f:'My files',s:-1,m:1};return 1}if(k=='mrm'){m.at=null;return 1}if(k=='unsend'){m.v='comp';m.bad=[];return 1}
 if(k=='send'){const b=[],s=[],who=w.ml.who,add=(c,x,y)=>{if(c){b.push(x);s.push(y)}};
  if(m.md=='n'){if(m.to<0){miss('to');L.say='Who is it for? Add someone in the To box first.';return 1}
   add(m.to!=w.ml.R,'to',w.ml.tb);add(m.sj!=R.sj,'sj',m.sj<0?`${who} sees "(no subject)" and can't tell what it's about.`:`The subject doesn't tell ${who} what you need.`);add(m.bd!=R.bd,'bd',m.bd<0?`It's empty. ${who} doesn't know what you need.`:`${who} can't tell what you need.`);add(!right(L,m.at),'mat',m.at?`That isn't the new copy. ${who} got the wrong file.`:"There's no file with it.")}
  else{add(m.md=='a','rep','That went to all 28 people in your class.');add(m.rb!=R.rb,'bd',m.rb<0?"It's empty, so she didn't get an answer.":"She can't tell what you mean.")}
  b.forEach(x=>miss(x));if(b.length){m.v='sent';m.bad=b;L.say=s[0]+' Click Undo to get it back.'}else{m.dn[m.md=='n'?'n':'r']=1;m.v='in';m.md='';L.toast=m.dn.n&&!m.dn.r?`To ${w.ml.to[w.ml.R][0]}`:'To Ms. Rivera';L.tk='Message sent'}return 1}
 return 0}
function act(L,a){const[k,v]=a.split(':'),w=L.w,miss=s=>{if(!w.guide)L.miss[s]=1};L.toast='';L.say='';
 if(w.tour){if(k=='hint'){L.ring=true;return L}if(w.tour[L.ti][1].test(a)){L.ok=w.tour[L.ti][2];L.ti++;L.ring=false;if(L.ti>=w.tour.length){L.ti=w.tour.length-1;L.done=true}}else{L.ok='';L.say=(NAMES[k]||'Not that one.')+' Try again.'}return L}
 L.ok='';if(k!='hint'){L.hint='';L.ring=false}
 const go=(p,n,q)=>{const c=curT(L);c.h.push({p:c.p,n:c.n,q:c.q});c.p=p;c.n=n;c.q=q||''},add=(p,n)=>{const id='t'+L.seq++;L.tabs.push({id,p,n,h:[]});L.cur=id};
 const app=x=>{L.launch=false;if(!L.open[x]){L.open[x]=1;if(x=='browser'&&!L.tabs.length)add('new','New Tab')}L.win=x};
 if(!/^(menu|sub|isub|tbi|hint)$/.test(k))L.menu='';if(!/^(ed|ek|ea|hint)$/.test(k)&&!(k=='eo'&&L.spq!=w.pq))L.ed='';if(!/^(ts|bold|hint)$/.test(k))L.ts=0;if(!/^(type|typeall|enter|hint)$/.test(k)){L.omni=false;L.ty=''}if(!/^(sel|copy|hint|ctx|part|none)$/.test(k))L.sel=-1;if(!/^(box|ctxb|paste|undo|hint)$/.test(k))L.box=-1;if(k!='hint')L.cm='';if(k!='dlb')L.dlb=false;
 if(!/^(add|addm|hint)$/.test(k))L.addm=false;
 if(k=='skip'){L.skip=1;L.done=true;return L}if(act3(L,k,v,miss)){}else if(k=='lk'){const t=L.tabs.find(t=>t.p=='deny');if(t)L.cur=t.id;else add('deny',w.lk)}else if(act2(L,k,v,miss)){}else if(k=='launch')L.launch=!L.launch;else if(k=='lapp'||k=='app')app(v);else if(k=='min')L.win='';
 else if(k=='close'){L.open[L.win]=0;if(L.win=='browser')L.cl.push(...L.tabs);if(L.win=='browser'){L.tabs=[];L.pick=null;L.up=false}L.win=''}
 else if(k=='tab')L.cur=v;
 else if(k=='x'){const i=L.tabs.findIndex(t=>t.id==v),p=L.tabs[i].p;L.cl.push(L.tabs.splice(i,1)[0]);if(p=='class'&&w.steps&&!L.tabs.some(t=>t.p=='class')){miss('tabs');L.say='That was your class page. You can open it again from a new tab.'}if(!L.tabs.length){L.open.browser=0;L.win=''}else if(L.cur==v)L.cur=(L.tabs[i]||L.tabs[i-1]).id}
 else if(k=='plus')add('new','New Tab');else if(k=='bk'){const c=curT(L),h=c.h.pop();if(h){c.p=h.p;c.n=h.n;c.q=h.q}}
 else if(k=='dlb')L.dlb=!L.dlb;
 else if(k=='open')go(v,{class:'Classroom',mail:'Mail',drive:'My Drive'}[v]);
 else if(k=='doc'){const n=w.online[+v];if(n==w.doc){const t=L.tabs.find(t=>t.p=='doc');if(t)L.cur=t.id;else add('doc',n)}else L.say=`${n} isn't the one you need.`}
 else if(k=='omni'){if(w.q)L.omni=true;else L.say="That's the address bar. You don't need to search for this job."}
 else if(k=='type')L.ty=w.q.slice(0,L.ty.length+1);else if(k=='typeall')L.ty=w.q;
 else if(k=='enter'){if(L.ty==w.q){if(page(L)=='class'&&w.keep){miss('tabs');L.say='Your search opened on top of your class page.'}go('search',w.q+' - Search',w.q);L.omni=false;L.ty=''}else L.say='Finish typing first, then press Enter.'}
 else if(k=='sel')L.sel=+v;else if(k=='part')L.say='You got part of it. Start before the first word and drag past the last one.';else if(k=='none')L.say=v=='tb'?'One finger does nothing here. Press with two fingers to open the menu.':v=='much'?'You got more than one line. Try again with just the fact you need.':v=='copy'?'Nothing is highlighted yet, so there\'s nothing to copy.':v=='paste'?'The laptop doesn\'t know where to put it. Click in a text field first.':'One click only moves the pointer. To highlight, press down, hold, and drag.'
 else if(k=='ctx')L.cm='fact';else if(k=='ctxb'){L.box=+v;L.cm='box'}
 else if(k=='copy'){const old=L.clip;L.clip=w.facts[L.sel];if(L.sel!=w.want1){miss('hl');L.say=`You copied the other fact. Highlight the one about ${w.about}. A new copy replaces the old one.`}else L.say=old&&old!=L.clip?'Copied. It replaced the old copy.':'Copied. You can\'t see it, but the laptop is holding on to it.';L.sel=-1}
 else if(k=='box'){L.box=+v}
 else if(k=='paste'){if(!L.clip)L.say='There\'s nothing to paste yet. Copy something first.';else{const ok=L.clip==w.facts[w.want1];if(L.box==w.fw&&ok)L.past[L.box]=L.clip;else if(L.box==w.fw){miss('hl');L.say=`That's the wrong fact. Go copy the one about ${w.about}.`}else{miss('paste');L.past[L.box]=L.clip;L.say=`That went in the ${w.fields[L.box]} box. Hold Ctrl and press Z to undo it.`}L.box=-1}}
 else if(k=='undo'){for(const i in L.past)if(i!=w.fw)delete L.past[i];L.say='Undone. Ctrl + Z takes back the last thing you did.'}
 else if(k=='menu')L.menu=L.menu==v||(v=='File'&&L.menu=='Sub')?'':v;else if(k=='sub')L.menu='Sub';
 else if(k=='no')L.say=v=='share'?'Share sends people a link. Your teacher asked for a file.':"That won't help with this job.";
 else if(k=='dl'){if(v!=w.want)miss('dl');const d=addDl(L,v);L.toast=d.name;L.tk='Download complete'}
 else if(k=='ff')L.fw=v;
 else if(k=='add')L.addm=!L.addm;else if(k=='addm'){L.addm=false;if(v=='file')L.up=true;else if(v=='drive')L.pick={f:'My Drive',s:-1};else L.say="Your work is already made. You only need to attach it."}
 else if(k=='browse'){L.up=false;L.pick={f:'My files',s:-1}}else if(k=='uclose')L.up=false;else if(k=='fold')L.pick={...L.pick,f:v,s:-1};else if(k=='pick')L.pick={...L.pick,s:+v};else if(k=='pclose')L.pick=null;
 else if(k=='attach'){const f=list(L,L.pick.f)[L.pick.s];if(L.pick.m)L.m.at=f;else L.att=f;L.pick=null}
 else if(k=='rm')L.att=null;else if(k=='turn'||k=='mark')L.conf=true;else if(k=='cancel')L.conf=false;else if(k=='confirm'){L.conf=false;L.turned=true;if(!L.att)miss('turn');else if(!right(L,L.att))miss(L.att.ext==w.want?'find':'dl')}else if(k=='back')L.turned=false;
 else if(k=='hint'){if(L.hint||w.guide||w.g){L.hint=hintText(L);L.ring=true;if(!w.guide&&!w.g)L.help[skillAt(L)]=1;const t=target(L);if(t=='copy')L.cm='fact';if(t=='paste')L.cm='box'}else{L.hint=hintText(L);if(!w.guide)L.help[skillAt(L)]=1}}
 else if(k=='done'){if(right(L,L.att)&&L.turned)L.fin=true;else if(!L.turned){miss('turn');L.say=L.att?"Not yet. It's attached, but it isn't turned in.":"Not yet. Your class page doesn't have your file."}else if(!L.att){miss('turn');L.say='It says "Turned in," but there\'s no file with it.'}else if(L.att.ext==w.want)L.say=`You turned in the old copy from ${L.att.when.toLowerCase()}. Your newest changes aren't in it.`;else L.say=L.att.ext=='online'?`That's your online copy. Your teacher asked for a ${w.want=='pdf'?'PDF':'Word file'}.`:`That's a .${L.att.ext} file. Your teacher asked for a ${w.want=='pdf'?'PDF':'Word file (.docx)'}.`}
 if(w.steps){let ch=false;while(L.step<w.steps.length&&GOAL[goal(L)](L)){L.step++;ch=true;enter(L)}if(ch){L.hint='';L.ring=false}if(L.step>=w.steps.length)L.done=true}
 else if(w.guide){L.done=L.fin||(w.guide=='page'&&page(L)=='doc'&&L.win=='browser')||(w.guide=='dl'&&L.dls.some(d=>right(L,d)))||(w.guide=='find'&&right(L,L.att));}
 else L.done=!!L.fin;
 return L}
function offers(L){const w=L.w,o=w.qc?['hint','skip']:['hint'];if(L.win=='browser'&&L.x.dg)return[...o,'ga',...(L.x.ga?['gs:r','gs:s','gs:a']:[]),'gd'];if(w.fx&&!L.conf&&!L.launch&&!L.pick&&!L.up){o.push('qs');if(L.x.qs)o.push('wf')}if(L.conf)return['confirm','cancel','hint'];if(L.launch)return['launch','lapp:browser','lapp:files','lapp:calc'];if(L.win=='browser'&&L.pick)return['hint',...FOLD.map(f=>'fold:'+f),...list(L,L.pick.f).map((_,i)=>'pick:'+i),'pclose',...(L.pick.s>=0?['attach']:[])];if(L.win=='browser'&&L.up)return['browse','uclose','hint'];
 o.push('launch',...Object.keys(APPS).filter(a=>w.pin.includes(a)||L.open[a]).map(a=>'app:'+a));if(goal(L)=='turnin'&&(!w.guide||w.guide=='turn')&&!w.tour)o.push('done');if(!L.win)return o;o.push('min','close');if(L.win=='files')o.push(...FOLD.map(f=>'ff:'+f));if(L.win!='browser')return o;
 o.push('plus','omni','rl',...L.tabs.flatMap(t=>['tab:'+t.id,'x:'+t.id]));if(curT(L).h.length||w.tour)o.push('bk');if(L.dls.some(d=>d.fresh))o.push('dlb');if(L.omni)o.push('type','typeall','enter');const P=page(L);if(w.fx){o.push('tmn','none:tb');if(L.x.tm)o.push('ro');if(!L.x.wf||(P=='class'&&L.x.st))return o;if(P=='class'&&w.lk)o.push('lk');if(P=='deny')o.push('rq');if(P=='doc'&&w.sh)o.push('shr')}
 if(P=='new'&&w.ml)o.push('open:mail');if(P=='new')o.push('open:class',...(w.online?['open:drive']:[]));if(P=='drive')w.online.forEach((_,i)=>o.push('doc:'+i));if(P=='search'&&w.facts){w.facts.forEach((_,i)=>o.push('sel:'+i));o.push('part','none:copy','none:click','none:much','ctx:fact');if(L.sel>=0)o.push('copy')}
 if(P==w.box&&w.fields){w.fields.forEach((_,i)=>{if(!L.past[i])o.push('box:'+i,'ctxb:'+i)});o.push(L.box>=0?'paste':'none:paste');if(Object.keys(L.past).some(i=>i!=w.fw))o.push('undo')}
 if(P=='mail'){const m=L.m,M=w.ml;if(L.ed)o.push('ek','ea');if(m.v=='sent')o.push('unsend');if(m.v=='in'||m.v=='sent'||m.v=='read')o.push('comp');if((m.v=='in'||m.v=='sent')&&M.rs&&(!M.late||m.dn.n))o.push('mread');if(m.v=='read')o.push('mb','rep','rea');
  if(m.v=='comp'){o.push('disc','send');if(m.md=='n'){o.push('ed:sj','ed:bd',m.to<0?'ed:to':'tx',m.at?'mrm':'clip');if(L.ed=='to'&&m.tq)M.to.forEach((_,i)=>o.push('tp:'+i));if(L.ed=='sj'||L.ed=='bd')M[L.ed].forEach((_,i)=>o.push(L.ed+'p:'+i))}else{o.push('ed:rb');if(L.ed=='rb')M.rb.forEach((_,i)=>o.push('rbp:'+i))}}}
 if(P=='doc'&&w.mk){const D=L.mk;o.push('menu:Insert','ns','bold','zu','tbi');if(w.ttl){o.push('ed:nm');if(D.n>1){o.push('ed:tt');if(D.t)o.push('ts','tsp')}}if(L.ed)o.push('ek','ea','eo');if(L.menu=='Insert')o.push('isub');if(L.menu=='Img')o.push('iw');if(L.sp){o.push('ed:pq','spx');if(L.spq==w.pq)o.push('eo');if(L.spr)w.pics.forEach((_,i)=>o.push('ip:'+i));if(L.spr&&L.ips>=0)o.push('ins')}if(D.im)o.push('im:000','im:100','im:010','im:110','im:101','im:001')}
 if(P=='doc'){o.push('menu:File','no:share');if(/File|Sub/.test(L.menu))o.push('sub');if(L.menu=='Sub')w.types.forEach(t=>o.push('dl:'+t[0]))}
 if(P=='class'&&w.doc){if(L.turned)o.push('back');else{o.push('add');if(L.addm)o.push('addm:file','addm:drive','addm:new');if(L.att)o.push('rm','turn');else o.push('mark')}}return o}
const clean=(L,s)=>!L.help[s]&&!L.miss[s];
/* Jodi's voice: the recorded lines in a piece of text, in order, and what has no clip (docs/the-whole-computer-audio.md).
   lines is every recorded line, longest first. The "(.docx)" after Word file is read, not said. */
function voiceParts(t,lines){const hit=[],miss=[];let i=0;t=t.replace(/ \(\.docx\)/,'').replace(/\s+/g,' ').trim();while(i<t.length){const k=lines.find(k=>t.startsWith(k,i)&&(i+k.length==t.length||t[i+k.length]==' '));
 if(k){hit.push(k);i+=k.length+1}else{const m=/[.?!:]["”]?(?= |$)/g;m.lastIndex=i;const e=m.exec(t),n=e?e.index+e[0].length+1:t.length;miss.push(t.slice(i,n).trim());i=n}}return{hit,miss}}
if(typeof module!=='undefined')module.exports={voiceParts,W,start,act,target,offers,skillAt,hintText,clean,SK,LV,right};
