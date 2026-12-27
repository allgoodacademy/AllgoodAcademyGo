// TALKING THROUGH CONFLICT v2.1. Every line and branch lives here; the page and the checks both read it.
// n: { f: face, m: their line, r: [[your line, next, what it did, 1 if it shut the door]], end: how it landed }
const OPEN={id:'sel.social.open-question',can:'I can start with what happened and ask a question that leaves room for any answer.'};
const LEVELS=[
{ id:'curious', title:'Ask Before You Assume', tag:'Your partner’s slides are blank.', who:'sarah', bg:'school',
  setup:'You and Sarah split a project, four slides each. It’s due tomorrow, and hers are blank.',
  pre:{ id:'l1-know', prop:1, ask:'What do you know for sure?', o:[['Her four slides are blank.',1,'That’s all anybody could see.'],['She doesn’t care.',0,'Maybe. That’s a guess, though. All you can see is blank slides.'],['She’s waiting for me to do it.',0,'Maybe. That’s a guess, though. All you can see is blank slides.']] },
  vars:['locked','full','putoff'],
  n:{ hi:{f:'neutral',m:'Hey. Ready for tomorrow?',r:[
      ['Your four slides are blank. What’s going on?','why','You said what you saw, then left room for any answer.'],
      ['You haven’t done anything.','mad','You started with your guess, so she argued with it.',1],
      ['Never mind. I’ll do yours.','take','You skipped the question, so you’re still guessing.',1]]},
    mad:{f:'upset',m:'That’s not true!',r:[
      ['Okay. They look blank to me, though. What happened?','why','You went back to what you could see, and asked.'],
      ['Then where are they?','where','It’s a question, but it sounds like you’ve decided.',1],
      ['You don’t even care.','x1','You told her how she feels. She was done after that.',1]]},
    take:{f:'worried',m:'Wait, what? Why?',r:[
      ['Because they’re blank. What’s going on?','why','You said what you saw, and she could answer.'],
      ['Because I knew you’d do this.','x1','You’d already decided, so there was nothing left to say.',1],
      ['It’s fine. Really.','x2','It wasn’t fine, and she couldn’t tell.',1]]},
    where:{f:'upset',m:'I knew you’d think that.',r:[
      ['I don’t know what to think. Can you tell me?','why','You admitted you didn’t know. That made it safe to explain.'],
      ['What am I supposed to think?','x1','It’s shaped like a question, but there’s no room to answer.',1]]},
    'why-locked':{f:'worried',m:'They’re done! They’re in my copy. The shared file won’t let me in.',r:[
      ['What do you need from me?','l1','You asked, and it turned out to be small.'],['Send me what you have.','l2','That was all it took.'],['I need you to finish your four.','l3','She’d just told you they’re finished.',1]]},
    'why-full':{f:'worried',m:'Mom’s working nights, so I’ve had my little brother all week.',r:[
      ['What do you need from me?','f1','You let her tell you what would help.'],['Send me what you have.','f2','Now you know how much is left.'],['I need you to finish your four.','f3','That’s fair to ask. It’s also a late night for her.']]},
    'why-putoff':{f:'neutral',m:'Honestly? I kept putting it off. I hoped you’d do it.',r:[
      ['What do you need from me?','p1','You offered help. She didn’t really need it.'],['Send me what you have.','p2','Better to find out tonight than tomorrow.'],['I need you to finish your four.','p3','You said it straight, and she took it.']]},
    l1:{f:'happy',m:'Just let me into the file!',end:'It’s a five-minute fix. You’d never have guessed that.'},
    l2:{f:'happy',m:'Sending it now!',end:'You’ll have all eight in five minutes.'},
    l3:{f:'upset',m:'They ARE finished. I’m locked out.',end:'You know the reason now. She still needs a way into the file.'},
    f1:{f:'happy',m:'Could you do two? I can do two once he’s asleep.',end:'You’d do six slides and she’d do two. That’s your call, and now you can make it.'},
    f2:{f:'worried',m:'I don’t have anything yet.',end:'You know why, and you’ve got a night to plan. You two could tell your teacher, too.'},
    f3:{f:'worried',m:'I’ll try. It’ll be late.',end:'You know why. You two could also tell your teacher what’s going on.'},
    p1:{f:'neutral',m:'Nothing. I just need to do it.',end:'Maybe that’s what you figured. Now you know, and there’s a plan.'},
    p2:{f:'worried',m:'There’s nothing to send.',end:'It’s not good news, but you heard it with a night to go.'},
    p3:{f:'neutral',m:'Yeah. That’s fair. I’ll start now.',end:'Maybe that’s what you figured. Now you know, and there’s a plan.'},
    x1:{f:'upset',m:'Forget it. I’m not doing this.',end:'She walked off. You still don’t know why they’re blank.'},
    x2:{f:'worried',m:'Um. Okay.',end:'You’ve got four more slides tonight, and you still don’t know why.'} },
  more:{ you:'Your four slides are blank. What’s going on?', h:['Same blank slides. Here’s another Sarah you could’ve had.','And one more. From the outside, they all look like blank slides.'] },
  next:{ id:'l1-new', who:'marcus', bg:'lunch', setup:'New scene. Marcus typed the talent show list. You signed up, and your name isn’t on this page.', f:'neutral', m:'What’s up?', o:[
    ['I don’t see my name. What happened?',1,'happy','It’s two pages. Flip it over!','You said what you saw, then left room for any answer.'],
    ['Did you leave me off?',0,'worried','What? No.','That only has room for yes or no. Later you flip the page, and there’s your name.'],
    ['Wow. Thanks a lot.',0,'worried','You’re welcome?','He has no idea what you mean. Later you flip the page, and there’s your name.']] },
  skills:[{id:'sel.decide.know-or-guess',can:'I can tell what I know from what I’m only guessing.'},OPEN],
  close:'You can be curious and still not be okay with it. And if somebody’s threatening you, skip the questions and tell an adult you trust.',
  src:'Researchers ran 25 experiments on whether imagining someone’s point of view tells you what they think. They found no steady sign that it does. In the last one, asking in conversation did help. (Eyal, Steffel and Epley, 2018)' },

{ id:'label', title:'When a Friend Calls You a Name', tag:'“Fake.” “Clingy.” Then what?', who:'marcus', bg:'gym', n:{
    hi: { f: 'happy', m: 'You made it! Everybody’s inside.', r: [
      ['I thought it was just us. How come you invited everybody?', 'one', 'You said what happened, then asked. He could answer that.'],
      ['Wow. You’re so fake.', 'fake', 'You put a label on him, so he put one on you.', 1],
      ['Cool. Whatever.', 'sure', 'You were mad, and he could only guess why.', 1] ] },
    one: { f: 'neutral', m: 'I wanted all my friends in one place for once. You too.', r: [
      ['Why now? What’s been going on?', 'pick', 'You stayed curious, and he told you the real reason.'],
      ['You could’ve asked me first.', 'bad', 'You told him what you wanted. He owned it.'],
      ['So I’m just one of the group.', 'no', 'You answered for him, so he had to argue.', 1] ] },
    fake: { f: 'upset', m: 'Wow. You’re being so clingy.', r: [
      ['That came out wrong. I just thought it was only us today.', 'one', 'You took it back and said what was true.'],
      ['I’m not clingy.', 'are', 'Now you’re both arguing about one word.', 1],
      ['At least I keep my plans.', 'x1', 'You were right about the plan. He still walked off.', 1] ] },
    sure: { f: 'worried', m: 'You sure? You look mad.', r: [
      ['Kind of. I thought it was just us.', 'one', 'You let him see it, and he explained.'],
      ['I’m fine.', 'x2', 'He took your word for it.', 1],
      ['Go have fun with your real friends.', 'fake', 'He heard a jab, not that you were hurt.', 1] ] },
    are: { f: 'upset', m: 'You kind of are, though.', r: [
      ['Okay, forget that word. Why’d you invite everybody?', 'one', 'You dropped the label and asked.'],
      ['Forget it. I’m leaving.', 'x1', 'You got away from the fight. You never heard why.', 1] ] },
    bad: { f: 'worried', m: 'Yeah. I should’ve. That’s on me.', r: [
      ['Thanks. So what’s going on?', 'pick', 'You let him own it, then asked.'],
      ['It’s okay. Let’s go climb.', 'ok', 'You let it go. That can be a good call.'],
      ['You always do this.', 'x1', '“Always” made it about every time, not today.', 1] ] },
    no: { f: 'upset', m: 'That’s not what I said.', r: [
      ['Then what did you mean?', 'pick', 'You gave him room to say it himself.'],
      ['Sure sounded like it.', 'x1', 'He’d stopped trying to explain by then.', 1] ] },
    pick: { f: 'worried', m: 'I’m always picking between you guys. I’m tired of picking.', r: [
      ['I didn’t know that. I just wanted time with you.', 'good', 'You heard him, then told him what you wanted.'],
      ['So what do we do today?', 'today', 'You moved it from the fight to a plan.'],
      ['That’s your problem.', 'x3', 'He told you something real, and you shut the door.', 1] ] },
    good: { f: 'happy', m: 'Next Saturday, just us. I mean it.', end: 'You found out why, and he knows what you wanted.' },
    today: { f: 'happy', m: 'Climb with us? I’ll be on your rope.', end: 'You found out why, and you’ve got a plan. You could still tell him you miss time with just him.' },
    ok: { f: 'happy', m: 'Yes! Come on.', end: 'You’re climbing. There’s more to why, and you haven’t heard it yet.' },
    x1: { f: 'upset', m: 'Whatever. I’m going in.', end: 'He went inside. If there was more to say, you didn’t hear it.' },
    x2: { f: 'neutral', m: 'Okay. See you in there.', end: 'He thinks everything’s fine.' },
    x3: { f: 'worried', m: 'Wow. Okay.', end: 'You know why he did it. He’s sorry he told you.' }
  },
  setup:'You planned a climbing day with Marcus, just the two of you. You get there, and he’s brought three more people.',
  post:{ id:'l2-want', ask:'So what did Marcus want?', knows:'pick', o:['To stop picking between friends','To get away from me','I don’t know yet'],
    yes:'Yep. You heard it from him.', no:'He told you: “I’m tired of picking.”', dk:'Right. You didn’t get the whole story. He’s tired of picking between friends.', dkNo:'You didn’t get far enough to hear it from him. He’s tired of picking between friends.' },
  other:{ f:'worried', you:'How come you invited everybody?', m:'Honestly? I’ve been wanting to hang out with other people more.', h:'In another take, he wants something different from you. It can hurt, and it’s still good to know.' },
  next:{ id:'l2-new', who:'sarah', bg:'sale', setup:'New scene. Sarah hands out every bake sale job. Somebody whispers, “She’s so bossy.”', f:'neutral', m:'You’re on tables. You’re on signs.', o:[
    ['You’ve got this all planned out. How come?',1,'worried','Last year nobody showed up to help. I did it all alone.','That was under “bossy.” She wants people she can count on.'],
    ['Why are you so bossy?',0,'upset','Somebody has to be!','You asked the label, so the label answered. She did it all alone last year.'],
    ['Can somebody else talk now?',0,'worried','Sorry. Go ahead.','That’s fair, and it got you a turn. You didn’t find out that she did it all alone last year.']] },
  skills:[{id:'sel.social.past-label',can:'I can find what someone wants underneath the label, and tell whether any of it matches what I want.'}],
  close:'Looking past a label doesn’t mean putting up with being treated badly. If somebody keeps being cruel to you, tell an adult you trust.' },

{ id:'worth', title:'Speak Up or Let It Go', tag:'She’s late. Again.', who:'sarah', bg:'week',
  setup:'Sarah is 20 minutes late. Again. You’ve already talked to her about it twice.',
  n:{ hi:{f:'happy',m:'Sorry, sorry, I’m here!',r:[
      ['Can we talk about the late thing?','talk','You decided it was worth another talk.'],
      ['You’re good. Let’s go.','go','You decided to let it go.'],
      ['I’m heading home, actually.','space','You decided to take some space.']]},
    talk:{f:'worried',m:'Again? I said I was sorry.',r:[
      ['I know. What would make it work?','plan','You asked for a fix, not another sorry.'],
      ['You’re always late.','x1','“Always” gave her something to argue with.',1],
      ['Never mind. Forget it.','x2','You started it, then stopped.',1]]},
    plan:{f:'neutral',m:'Tell me 5:30 when you mean 6?',r:[
      ['Deal.','p1','You took a plan that might really work.'],
      ['Could you just set an alarm?','p2','You asked her to carry some of it.']]},
    go:{f:'happy',m:'You’re the best. What’d I miss?',r:[
      ['Nothing. I brought snacks.','g1','You really did let it go.'],
      ['Twenty minutes of me standing here.','g2','You said you let it go, but it came out anyway.',1]]},
    space:{f:'worried',m:'Wait, really? You’re leaving?',r:[
      ['Yeah. I waited long enough today.','s1','You told her why, without a fight.'],
      ['I’m just tired.','s2','You got out of it, but she doesn’t know why.',1]]},
    p1:{f:'happy',m:'Deal. You’ll see.',end:'You two have a plan.',cost:'Having the same talk a third time.'},
    p2:{f:'neutral',m:'Okay. That’s fair.',end:'She’s taking care of it this time.',cost:'Having the same talk a third time.'},
    x1:{f:'upset',m:'Not ALWAYS.',end:'She knows you’re mad. Now you’re arguing about “always.”',cost:'A fight before the fun part.'},
    x2:{f:'neutral',m:'So we’re good?',end:'You skipped the fight.',cost:'She thinks you’re fine with it.'},
    g1:{f:'happy',m:'Ooh, what kind?',end:'You came ready for it, and you’re not mad.',cost:'Twenty minutes, every time.'},
    g2:{f:'worried',m:'So you ARE mad.',end:'It’s out there now, kind of.',cost:'An awkward afternoon.'},
    s1:{f:'worried',m:'Okay. I get it.',end:'You didn’t wait around, and she knows why.',cost:'An afternoon with a friend you like.'},
    s2:{f:'neutral',m:'Oh. Feel better!',end:'You got to go home.',cost:'She doesn’t know there’s a problem.'} },
  cost:{ id:'l3-cost', ask:'Every choice has a cost, even a small one. Which fits yours?', bad:['Nothing. It was free.','The whole friendship.'], yes:'Yep. Would you pay that again? There’s no right answer.', no:'Maybe it felt that way. Here’s one to think about: ' },
  next:{ id:'l3-new', all:1, who:'marcus', bg:'lab', setup:'New scene. Marcus laughs when you get an answer wrong. You’re lab partners until June.', f:'happy', m:'Wait, that’s not it!', o:[
    ['That kind of stung.',1,'worried','Oh no. I’m sorry. I got it wrong too!','You spoke up. It cost you one awkward second.'],
    ['Ha. Okay, what is it?',1,'happy','It’s 12. I missed it the first time too!','You let it go. The cost is that he doesn’t know it stung.'],
    ['I’ll just do my half.',1,'worried','Um. Okay.','You took some space. The cost is a lot of quiet labs.']] },
  stop:{ id:'l3-stop', ask:'Here’s one that’s different. An older kid shoves you in the hall every day. What now?', o:[['Tell an adult I trust',1],['Let it go',0],['Handle it myself',0]],
    yes:'Yes. When somebody’s hurting you, “Is it worth it?” is the wrong question. If the first adult doesn’t fix it, tell another one.', no:'This one’s different. When somebody’s hurting you, it isn’t yours to handle alone. Tell an adult you trust. If that doesn’t fix it, tell another one.' },
  skills:[{id:'sel.decide.name-the-cost',can:'I can pick the choice that fits what matters, and name what it costs.'}],
  close:'With everyday stuff, you can speak up, wait or let it go. Just know what it costs.' },

{ id:'start', title:'Ask for What You Want', tag:'You have to go first.', who:'marcus', bg:'lab',
  setup:'Marcus runs the school news show. You’ve worked the camera all year, and you want to be on screen.',
  n:{ hi:{f:'neutral',m:'We film in two minutes! What’s up?',r:[
      ['Can I ask you something after?','after','You picked a time when he could listen.'],
      ['I want to be on screen.','rush','You said it clearly. He just couldn’t think about it yet.'],
      ['Must be nice, being on screen every week.','jab','You hinted, so he had to guess. He guessed wrong.',1]]},
    after:{f:'happy',m:'Okay, we’re done! Go ahead.',r:[
      ['I’ve done camera all year. I’d like to try reporting.','ask','What’s happened, then what you want. Two sentences.'],
      ['It’s not fair that you pick.','unfair','You might have a point. It just didn’t get you closer to a turn.',1],
      ['Never mind. It’s dumb.','drop','You turned yourself down before he could answer.',1]]},
    rush:{f:'worried',m:'Right now? I can’t even think.',r:[
      ['You’re right. After?','after','You gave him room, and you kept your question.'],
      ['You never have time.','unfair','“Never” made it about him, not about what you want.',1]]},
    jab:{f:'upset',m:'What’s that supposed to mean?',r:[
      ['Sorry. I want a turn, and I didn’t know how to ask.','ask','You said the real thing. That took guts.'],
      ['Nothing.','drop','He still doesn’t know what you want.',1]]},
    unfair:{f:'upset',m:'So I’m the problem?',r:[
      ['No. I’m saying I’d like a shot at reporting.','ask','You didn’t take the bait. You said what you want.'],
      ['Kind of, yeah.','x1','Maybe it’s true. He stopped listening either way.',1]]},
    drop:{f:'worried',m:'You sure? You look like you’ve got something.',r:[
      ['Okay. I’d like to try reporting.','ask','You took the second chance.'],
      ['I’m sure.','x2','He gave you another chance, and you passed.',1]]},
    ask:{f:'neutral',m:'Not this week. You talk really fast when you’re nervous.',r:[
      ['Okay. What would get me ready?','plan','You turned a no into a next step.'],
      ['So that’s a no.','no','You filled in the rest yourself.',1],
      ['I do not!','x3','You argued with the reason, so you didn’t get to use it.',1]]},
    no:{f:'neutral',m:'It’s a not yet.',r:[
      ['Then what would get me ready?','plan','You kept going after the hard part.'],
      ['Forget it.','x4','You left right before the useful part.',1]]},
    plan:{f:'happy',m:'Read Friday’s script with me on Thursday.',end:'It’s not a yes. You got a reason and a next step.'},
    x1:{f:'upset',m:'Then you run it.',end:'He’s defending himself now, and what you want got lost.'},
    x2:{f:'neutral',m:'Okay. See you tomorrow!',end:'You’re still on camera, and he thinks you’ve dropped it.'},
    x3:{f:'worried',m:'Okay. Never mind, then.',end:'He knows what you want. You don’t have a next step yet.'},
    x4:{f:'worried',m:'Okay. Ask me anytime.',end:'He knows what you want. You don’t have a next step yet.'} },
  next:{ id:'l4-new', who:'sarah', bg:'week', setup:'New scene. You get carsick in the back of the bus, and Sarah is up front.', f:'happy', m:'Best seat on the bus!', o:[
    ['I get carsick back here. Could we trade?',1,'happy','Oh! Yeah, come on up.','What’s happening, then what you want. She could say yes or no.'],
    ['You always get the front.',0,'upset','I got here first!','Now it’s about who’s right. She still doesn’t know you feel sick.'],
    ['I guess I’ll just be sick, then.',0,'worried','Wait, what?','You hinted. Now she has to work out what you want.']] },
  skills:[{id:'sel.social.clear-ask',can:'I can say what happened, why it matters and what I want, without a threat.'}],
  close:'You won’t always get a yes. But nobody can say yes to something you never asked for.',
  src:'In one set of studies with adults, people expected talks like these to go worse than they really did. (Dungan and Epley, 2024)' },

{ id:'hear', title:'Take Feedback', tag:'This time it’s about you.', who:'marcus', bg:'lunch',
  setup:'You made a three-minute video for class, and you asked Marcus what he thinks.',
  n:{ hi:{f:'happy',m:'It’s good! The first minute kind of drags, though.',r:[
      ['Where’d you start to lose interest?','where','You turned a vague note into one you can use.'],
      ['It’s supposed to be slow.','def','You explained before you’d heard the rest.',1],
      ['You just don’t get it.','hurt','He told you the truth, and you went after him.',1]]},
    where:{f:'neutral',m:'When you’re walking. It’s, like, a whole minute of walking.',r:[
      ['Oh. I can fix that. Anything else?','music','You used it, then asked for more.'],
      ['That’s my favorite part.','fav','You told him what matters to you. That’s fair.'],
      ['Okay, I’m deleting it.','del','You heard one note as “the whole thing’s bad.”',1]]},
    def:{f:'worried',m:'Oh. Okay, never mind.',r:[
      ['No, go ahead. Where’d it drag?','where','You caught it and let him finish.'],
      ['Thanks for watching, I guess.','x1','He could tell you didn’t want to hear it.',1]]},
    hurt:{f:'upset',m:'You asked me!',r:[
      ['You’re right, I did. Tell me the rest.','where','You owned it, and he kept going.'],
      ['Well, I’m sorry I did.','x2','You made it cost him something to be honest.',1]]},
    fav:{f:'neutral',m:'Keep it, then. Maybe just make it shorter?',r:[
      ['I could do that. Anything else?','music','You kept what you love and still used the note.'],
      ['No. It stays.','keep','You heard him, then you made the call.']]},
    del:{f:'worried',m:'What? No! I said it was good!',r:[
      ['You did. I only heard the bad part. What else?','music','You noticed what you’d skipped over.'],
      ['It’s garbage.','x3','He said one minute. You heard three.',1]]},
    music:{f:'happy',m:'Yeah. I couldn’t hear you over the music.',end:'Now you’ve got two things you can fix tonight.'},
    keep:{f:'happy',m:'It’s your video.',end:'You heard him out and kept it. Listening doesn’t mean you have to agree.'},
    x1:{f:'neutral',m:'Sure. No problem.',end:'He had more to say. You didn’t get to hear it.'},
    x2:{f:'upset',m:'Fine. I’ll keep it to myself.',end:'Next time you ask, he might just say, “It’s good.”'},
    x3:{f:'worried',m:'I only meant one minute of it.',end:'One note turned into the whole video.'} },
  post2:{ id:'l5-sort', ask:'Later, somebody else says, “You should’ve made it about your dog.” What do you do with that one?', o:[['Leave it. That’s not what it’s about.',1],['Start the whole thing over.',0],['Quit showing people.',0]],
    yes:'You listened, and you left it. You get to decide.', no:'You can just leave that one. Hearing a note doesn’t mean you have to use it, or quit asking.' },
  next:{ id:'l5-new', who:'sarah', bg:'sale', setup:'New scene. You made the bake sale poster. Sarah steps back and squints at it.', f:'neutral', m:'I can’t really read this from back here.', o:[
    ['Which part?',1,'happy','Just the price. It’s tiny.','One question, and now you know exactly what to fix.'],
    ['It took me two hours!',0,'worried','I can tell! I just can’t read it.','It did take work. You still don’t know which part to fix. It’s the price.'],
    ['Then you make it.',0,'upset','That’s not what I said.','She had one small note. It was just the price.']] },
  skills:[{id:'sel.self.sort-feedback',can:'I can listen to feedback all the way through, then decide what to use and what to leave.'}],
  close:'You don’t have to use every note. Just let people finish. And if it’s only meant to hurt you, it isn’t feedback. You can leave it right there.' }
];

if (typeof module!=='undefined') module.exports=LEVELS;
