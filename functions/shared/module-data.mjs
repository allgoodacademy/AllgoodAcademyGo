// GENERATED COPY of public/mission-control/module-data.js (scripts/sync-functions-shared.js). Edit that file, then re-run the script.
// GENERATED FILE — DO NOT EDIT BY HAND.
// Produced by scripts/build-mission-control-data.js from the modules themselves:
// SCENARIO_DATA in the four Challenges, and CASE_TITLES / CASE_CHOICES in each
// lab. Edit those arrays and re-run the script; `node scripts/check-modules.js` fails if
// this file has drifted from them.
//
// indexBase records how each module numbers the scenarioIndex it writes to
// scenario_attempts: every Challenge is 1-based, every lab is 0-based.
export const MODULE_DATA = {
  "ddc": {
    "id": "ddc",
    "name": "Digital Decisions Challenge",
    "topics": [
      {
        "id": "social-intelligence",
        "key": "social_intelligence",
        "name": "Social Intelligence"
      },
      {
        "id": "privacy-security",
        "key": "privacy_security",
        "name": "Privacy & Security"
      },
      {
        "id": "digital-citizenship",
        "key": "digital_citizenship",
        "name": "Digital Citizenship"
      },
      {
        "id": "professional-brand",
        "key": "professional_brand",
        "name": "Professional Brand"
      }
    ],
    "slug": "digital-decisions",
    "gameNames": [
      "Digital Decisions Challenge"
    ],
    "kind": "challenge",
    "indexBase": 1,
    "stepsTotal": 28,
    "steps": [
      {
        "title": "Jalen posted a photo of your group's finished project. Your name isn't on it and he didn't ask anybody first. Two people have already said it looks great.",
        "category": "social_intelligence",
        "choices": [
          {
            "text": "Message Jalen and ask him to add everyone's names to the caption.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Post your own photo of the project with all four names on it.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Comment under his post that he forgot to credit the group.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "You're three replies deep with a stranger under a post about your team. They've started bringing up things that have nothing to do with the post. You've got a good reply typed out.",
        "category": "social_intelligence",
        "choices": [
          {
            "text": "Close the app without sending it.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Send one calm reply making your point, then leave the thread.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Send it. You've been reasonable this whole time and they haven't.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Someone in your grade posted a joke about a student in your class. The replies have gone well past jokes. There's about thirty of them.",
        "category": "social_intelligence",
        "choices": [
          {
            "text": "Report the post and tell a teacher, then message the student it's about.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Reply telling everybody to stop.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Screenshot it and send it to your group chat so people know what he's like.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "A classmate posted an answer on the class discussion board with a date that's clearly off. Six people have replied agreeing with him. The test is Friday.",
        "category": "social_intelligence",
        "choices": [
          {
            "text": "Reply on the board with the correction and where you found it.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Message him so the class doesn't watch him get corrected.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Reply on the board asking whether he actually read the chapter.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "A friend has posted a picture of herself with the caption \"don't talk to me today.\" It's been up an hour. Nobody's replied.",
        "category": "social_intelligence",
        "choices": [
          {
            "text": "Send her one short message saying you saw it and you're around.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Do what the caption asks and leave her be.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Comment under the post asking what happened.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Somebody's made an account using Rosa's name and her photos. It's posting insults about people at your school. Three of them are about people in your class.",
        "category": "social_intelligence",
        "choices": [
          {
            "text": "Tell Rosa, report the account, and tell a teacher or the counselor.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Report the account and tell Rosa to report it too.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Post from your own account warning everybody the profile is fake.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Two people in your project group chat are arguing about who was supposed to do the research. It's been twenty minutes. Nothing's been decided and the chat is where the work lives.",
        "category": "social_intelligence",
        "choices": [
          {
            "text": "Post a split of the remaining work in the chat and ask if that works.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Message each of them on the side to calm them down.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Back the one who's actually right so it ends.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "A new app wants your full name, your birthdate and the town you live in before it'll let you in. None of it's marked optional. Everybody in your class already has it.",
        "category": "privacy_security",
        "choices": [
          {
            "text": "Ask a parent before you sign up.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Fill it in properly, since it won't let you in otherwise.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Put in a fake name and birthdate so you can use it without giving up anything real.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "A pop-up covers the page you were reading. It says your phone's infected and you have to install an app right now to fix it. There's a timer counting down in the corner.",
        "category": "privacy_security",
        "choices": [
          {
            "text": "Close the whole tab without tapping anything on the pop-up. If it keeps coming back, show an adult.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Tap the X on the pop-up to close it.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Tap it and follow the steps so the phone gets fixed.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "A text from a number you don't know: \"Sorry, I think I've got the wrong number — but you seem cool. What's your name?\"",
        "category": "privacy_security",
        "choices": [
          {
            "text": "Don't reply. Block the number and report it as junk.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Reply and let them know they've got the wrong number.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Reply and ask who they are.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "You're making an account and the box wants a capital letter, a number and a symbol. You just want to get into the app.",
        "category": "privacy_security",
        "choices": [
          {
            "text": "String five unrelated words together, then add the capital and symbol the box wants.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Build a short complicated one that ticks every rule.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Take the password you already use and add a number and a symbol to the end.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Somebody you've never heard of has sent you a friend request. No mutual friends. The profile's got four photos and looks ordinary enough.",
        "category": "privacy_security",
        "choices": [
          {
            "text": "Delete the request, and while you're in settings, check who can see your posts.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Leave the request sitting there and don't think about it again.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Accept, then message and ask how they know you.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "A survey's promising a gift card for a brand you like. Halfway through it starts asking for your parents' names, their phone numbers, and roughly what they earn.",
        "category": "privacy_security",
        "choices": [
          {
            "text": "Close it, and tell a parent what it was asking for.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Close it and don't fill in another thing.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Finish it with made-up answers so nothing real goes in.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "You finish up on a library Chromebook and the bell rings. Your school account's still signed in and your files are open. The next class is already coming through the door.",
        "category": "privacy_security",
        "choices": [
          {
            "text": "Sign out before you go, even though it makes you late.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Shut the lid — it locks when it closes.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Leave it. It's a school device and everybody's account ends up on there anyway.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Your teacher gave the class a website for the topic. You've found another one with far more on it. You've never heard of it and there's no author listed anywhere.",
        "category": "digital_citizenship",
        "choices": [
          {
            "text": "Search the site's name in a new tab and see what other sources say about it.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Stick to the site your teacher gave you.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Use the new one. More detail makes for a better project.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "You need a photo for your presentation. The best one came up in an ordinary image search. There's nothing on it saying whether you're allowed to use it.",
        "category": "digital_citizenship",
        "choices": [
          {
            "text": "Switch the search to images licensed for reuse and take one of those, with credit.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Track down the photographer and email them for permission.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Use it and credit it to the search engine you found it on.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "You want to post a drawing you found. It's signed with a username you don't recognize, and the account you found it on didn't make it either.",
        "category": "digital_citizenship",
        "choices": [
          {
            "text": "Reverse image search it, find the artist, and share their original post instead.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Post it with \"credit to the artist\" in the caption.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Crop the signature out so the post looks cleaner.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "You need three facts for a science project. An AI chatbot gives you three, each with a source named underneath. The sources sound right.",
        "category": "digital_citizenship",
        "choices": [
          {
            "text": "Look up each source yourself before any of them goes in.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Check one of them as a spot check and use the others.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Use them. It named sources, which means it checked.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "A friend's shared a fundraiser for a charity you've never heard of. Photos, a total raised, a link. Two people you know have already given.",
        "category": "digital_citizenship",
        "choices": [
          {
            "text": "Look the charity up before you donate or share.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Don't donate, don't share, and leave it be.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Share it. Your friend checked, and sharing costs nothing.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Somebody in your game is using slurs in the voice chat. Two other players are answering back. The match has ten minutes left on it.",
        "category": "digital_citizenship",
        "choices": [
          {
            "text": "Block and report them, then keep playing.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Leave the match.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Answer back so he doesn't get a free pass.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "A friend's posted a screenshot of a news headline you're fairly sure isn't real. It's been shared about forty times. The replies are angry.",
        "category": "digital_citizenship",
        "choices": [
          {
            "text": "Check whether the headline exists on the outlet's own site, then send your friend what you found.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Reply under the post saying it's fake.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Share it with \"is this real?\" so other people can check.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "You're applying for a summer program and the form asks for your social accounts. You've got one you made two years ago and haven't opened since.",
        "category": "professional_brand",
        "choices": [
          {
            "text": "Read back through the old account yourself before you decide what goes on the form.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Delete the old account and put down only the current one.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Put down only the current one and leave the old one up.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "An app your class uses just lost twenty minutes of your work. You've written a review that says exactly how that felt and you're one tap from posting it.",
        "category": "professional_brand",
        "choices": [
          {
            "text": "Send the same information to the developers as a bug report.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Post it. It's accurate and other people should know.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Post it and tag the school account so they see it too.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Your project partner's section is straight off Wikipedia, brackets still sitting in it. It's due in two days and your name's on it too.",
        "category": "professional_brand",
        "choices": [
          {
            "text": "Tell him you're not handing it in like that, and offer to rewrite it with him.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Rewrite his section yourself so it's done.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Hand it in and tell the teacher afterward which part wasn't yours.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "During a live class, Cade's posting jokes about the teacher in a side chat he thinks six people can see. The screen share has been on the whole time.",
        "category": "professional_brand",
        "choices": [
          {
            "text": "Message Cade right now and tell him the share is on.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Screenshot it and send it to the teacher.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Do nothing. He'll find out.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "A friend's tagged you in a video from a party. You're not doing a thing wrong in it. It's the first thing that comes up when somebody searches your name.",
        "category": "professional_brand",
        "choices": [
          {
            "text": "Untag yourself, then ask your friend if she'd take the video down.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Ask your friend to take it down and leave the tag for now.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Leave it and post better things so it drops down the results.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Somebody sends you a screenshot of something you posted last year and says people are passing it around. Reading it back, you don't think that any more.",
        "category": "professional_brand",
        "choices": [
          {
            "text": "Say so yourself, once, in your own words, and then let it sit.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Delete the original post and say nothing.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Explain in the replies to everybody who brings it up that they've misread it.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "The teacher writing your recommendation just followed you. You post the way you always have. A friend says you should lock everything down until the letter's written.",
        "category": "professional_brand",
        "choices": [
          {
            "text": "Keep the account as it is, and decide before each post whether you'd be fine with it being seen.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Make the account private and leave it private.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Lock it down until the letter's written, then switch back.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      }
    ],
    "labVersion": 3,
    "versions": {
      "1": {
        "stepsTotal": 28,
        "steps": [
          {
            "title": "Jalen posted a photo of your group's finished project. Your name isn't on it and he didn't ask anybody first. Two people have already said it looks great.",
            "category": "social_intelligence",
            "choices": [
              {
                "text": "Message Jalen and ask him to add everyone's names to the caption.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Post your own photo of the project with all four names on it.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Comment under his post that he forgot to credit the group.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You're three replies deep with a stranger under a post about your team. They've started bringing up things that have nothing to do with the post. You've got a good reply typed out.",
            "category": "social_intelligence",
            "choices": [
              {
                "text": "Close the app without sending it.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Send one calm reply making your point, then leave the thread.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Send it. You've been reasonable this whole time and they haven't.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Someone in your grade posted a joke about a student in your class. The replies have gone well past jokes. There's about thirty of them.",
            "category": "social_intelligence",
            "choices": [
              {
                "text": "Report the post, then message the student it's about.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Reply telling everybody to stop.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Screenshot it and send it to your group chat so people know what he's like.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A classmate posted an answer on the class discussion board with a date that's clearly off. Six people have replied agreeing with him. The test is Friday.",
            "category": "social_intelligence",
            "choices": [
              {
                "text": "Reply on the board with the correction and where you found it.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Message him so the class doesn't watch him get corrected.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Reply on the board asking whether he actually read the chapter.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A friend has posted a picture of herself with the caption \"don't talk to me today.\" It's been up an hour. Nobody's replied.",
            "category": "social_intelligence",
            "choices": [
              {
                "text": "Send her one short message saying you saw it and you're around.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Do what the caption asks and leave her be.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Comment under the post asking what happened.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Somebody's made an account using Rosa's name and her photos. It's posting insults about people at your school. Three of them are about people in your class.",
            "category": "social_intelligence",
            "choices": [
              {
                "text": "Tell Rosa, then tell a teacher or the counselor.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Report the account to the app and tell Rosa to report it too.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Post from your own account warning everybody the profile is fake.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Two people in your project group chat are arguing about who was supposed to do the research. It's been twenty minutes. Nothing's been decided and the chat is where the work lives.",
            "category": "social_intelligence",
            "choices": [
              {
                "text": "Post a split of the remaining work in the chat and ask if that works.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Message each of them on the side to calm them down.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Back the one who's actually right so it ends.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A new app wants your full name, your birthdate and the town you live in before it'll let you in. None of it's marked optional. Everybody in your class already has it.",
            "category": "privacy_security",
            "choices": [
              {
                "text": "Don't make the account.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Fill it in properly, since it won't let you in otherwise.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Put in a fake name and birthdate so you can use it without giving up anything real.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A pop-up covers the page you were reading. It says your phone's infected and you have to install an app right now to fix it. There's a timer counting down in the corner.",
            "category": "privacy_security",
            "choices": [
              {
                "text": "Close the tab. Don't tap anything on the pop-up.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Show it to an adult before you touch it.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Tap it and follow the steps so the phone gets fixed.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A text from a number you don't know: \"Sorry, I think I've got the wrong number — but you seem cool. What's your name?\"",
            "category": "privacy_security",
            "choices": [
              {
                "text": "Block the number. Don't reply.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Reply and let them know they've got the wrong number.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Reply and ask who they are.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You're making an account and the box wants a capital letter, a number and a symbol. You just want to get into the app.",
            "category": "privacy_security",
            "choices": [
              {
                "text": "String four unrelated words together, then add the capital and symbol to satisfy the box.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Build a short complicated one that ticks every rule.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Take the password you already use and add a number and a symbol to the end.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Somebody you've never heard of has sent you a friend request. No mutual friends. The profile's got four photos and looks ordinary enough.",
            "category": "privacy_security",
            "choices": [
              {
                "text": "Leave the request sitting there, and while you're in settings check who can see your posts.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Leave the request and don't think about it again.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Accept, then message and ask how they know you.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A survey's promising a gift card for a brand you like. Halfway through it starts asking for your parents' names, their phone numbers, and roughly what they earn.",
            "category": "privacy_security",
            "choices": [
              {
                "text": "Close it, and tell a parent what it was asking for.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Close it and don't fill in another thing.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Finish it with made-up answers so nothing real goes in.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You finish up on a library Chromebook and the bell rings. Your school account's still signed in and your files are open. The next class is already coming through the door.",
            "category": "privacy_security",
            "choices": [
              {
                "text": "Sign out before you go, even though it makes you late.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Shut the lid — it locks when it closes.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Leave it. It's a school device and everybody's account ends up on there anyway.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Your teacher gave the class a website for the topic. You've found another one with far more on it. You've never heard of it and there's no author listed anywhere.",
            "category": "digital_citizenship",
            "choices": [
              {
                "text": "Search the site's name in a new tab and see what other sources say about it.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Stick to the site your teacher gave you.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Use the new one. More detail makes for a better project.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You need a photo for your presentation. The best one came up in an ordinary image search. There's nothing on it saying whether you're allowed to use it.",
            "category": "digital_citizenship",
            "choices": [
              {
                "text": "Switch the search to images licensed for reuse and take one of those, with credit.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Track down the photographer and email them for permission.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Use it and credit it to the search engine you found it on.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You want to post a drawing you found. It's signed with a username you don't recognize, and the account you found it on didn't make it either.",
            "category": "digital_citizenship",
            "choices": [
              {
                "text": "Reverse image search it, find the artist, and tag them.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Post it with \"credit to the artist\" in the caption.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Crop the signature out so the post looks cleaner.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You need three facts for a science project. An AI chatbot gives you three, each with a source named underneath. The sources sound right.",
            "category": "digital_citizenship",
            "choices": [
              {
                "text": "Look up each source yourself before any of them goes in.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Check one of them as a spot check and use the others.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Use them. It named sources, which means it checked.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A friend's shared a fundraiser for a charity you've never heard of. Photos, a total raised, a link. Two people you know have already given.",
            "category": "digital_citizenship",
            "choices": [
              {
                "text": "Look the charity up before you donate or share.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Don't donate, don't share, and leave it be.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Share it. Your friend checked, and sharing costs nothing.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Somebody in your game is using slurs in the voice chat. Two other players are answering back. The match has ten minutes left on it.",
            "category": "digital_citizenship",
            "choices": [
              {
                "text": "Mute and report them, then keep playing.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Leave the match.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Answer back so he doesn't get a free pass.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A friend's posted a screenshot of a news headline you're fairly sure isn't real. It's been shared about forty times. The replies are angry.",
            "category": "digital_citizenship",
            "choices": [
              {
                "text": "Check whether the headline exists on the outlet's own site, then send your friend what you found.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Reply under the post saying it's fake.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Share it with \"is this real?\" so other people can check.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You're applying for a summer program and the form asks for your social accounts. You've got one you made two years ago and haven't opened since.",
            "category": "professional_brand",
            "choices": [
              {
                "text": "Read back through the old account yourself before you decide what goes on the form.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Delete the old account and put down only the current one.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Put down only the current one and leave the old one up.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "An app your class uses just lost twenty minutes of your work. You've written a review that says exactly how that felt and you're one tap from posting it.",
            "category": "professional_brand",
            "choices": [
              {
                "text": "Send the same information to the developers as a bug report.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Post it. It's accurate and other people should know.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Post it and tag the school account so they see it too.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Your project partner's section is straight off Wikipedia, brackets still sitting in it. It's due in two days and your name's on it too.",
            "category": "professional_brand",
            "choices": [
              {
                "text": "Tell him you're not handing it in like that, and offer to rewrite it with him.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Hand it in and tell the teacher afterward which part wasn't yours.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Rewrite his section yourself so it's done.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "During a live class, Cade's posting jokes about the teacher in a side chat he thinks six people can see. The screen share has been on the whole time.",
            "category": "professional_brand",
            "choices": [
              {
                "text": "Message Cade right now and tell him the share is on.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Screenshot it and send it to the teacher.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Do nothing. He'll find out.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A friend's tagged you in a video from a party. You're not doing a thing wrong in it. It's the first thing that comes up when somebody searches your name.",
            "category": "professional_brand",
            "choices": [
              {
                "text": "Untag yourself, and check what else your name's attached to while you're in there.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Ask your friend to take the video down.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Leave it and post better things so it drops down the results.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Somebody sends you a screenshot of something you posted last year and says people are passing it around. Reading it back, you don't think that any more.",
            "category": "professional_brand",
            "choices": [
              {
                "text": "Say so yourself, once, in your own words, and then let it sit.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Delete the original post and say nothing.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Explain in the replies to everybody who brings it up that they've misread it.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "The teacher writing your recommendation just followed you. You post the way you always have. A friend says you should lock everything down until the letter's written.",
            "category": "professional_brand",
            "choices": [
              {
                "text": "Keep the account as it is, and decide before each post whether you'd be fine with it being seen.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Make the account private and leave it private.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Lock it down until the letter's written, then switch back.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          }
        ]
      }
    }
  },
  "social-intelligence": {
    "id": "social-intelligence",
    "name": "Social Intelligence",
    "slug": "social-intelligence",
    "gameNames": [
      "Social Intelligence"
    ],
    "kind": "lab",
    "indexBase": 0,
    "stepsTotal": 7,
    "steps": [
      {
        "title": "Hey there",
        "category": null,
        "choices": [
          {
            "text": "Yep",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Kinda",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Not yet",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The group chat",
        "category": null,
        "choices": [
          {
            "text": "Call him out",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Screenshot it",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Message privately",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Same words, two rooms",
        "category": null,
        "choices": [
          {
            "text": "Group chat",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Private message",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "No difference",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "What do you actually say?",
        "category": null,
        "choices": [
          {
            "text": "Clear ask",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Threat",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Give up",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Sarah's big day",
        "category": null,
        "choices": [
          {
            "text": "Jump in with Jordan",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Report + message Sarah",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Stay out of it",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Three seconds",
        "category": null,
        "choices": [
          {
            "text": "Send it",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Give it three seconds",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Debrief",
        "category": null,
        "choices": null
      }
    ],
    "labVersion": 2,
    "versions": {
      "1": {
        "stepsTotal": 7,
        "steps": [
          {
            "title": "Hey there",
            "category": null,
            "choices": [
              {
                "text": "Yep",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Kinda",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Not yet",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "The group chat",
            "category": null,
            "choices": [
              {
                "text": "Call him out",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Screenshot it",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Message privately",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Same words, two rooms",
            "category": null,
            "choices": [
              {
                "text": "Group chat",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Private message",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "No difference",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "What do you actually say?",
            "category": null,
            "choices": [
              {
                "text": "Clear ask",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Threat",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Give up",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Sarah's big day",
            "category": null,
            "choices": [
              {
                "text": "Jump in with Jordan",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Report + message Sarah",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Stay out of it",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Three seconds",
            "category": null,
            "choices": [
              {
                "text": "Send it",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Give it three seconds",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Debrief",
            "category": null,
            "choices": null
          }
        ]
      }
    }
  },
  "privacy-security": {
    "id": "privacy-security",
    "name": "Privacy & Security",
    "slug": "privacy-security",
    "gameNames": [
      "Privacy & Security"
    ],
    "kind": "lab",
    "indexBase": 0,
    "stepsTotal": 7,
    "steps": [
      {
        "title": "Check before you trust",
        "category": null,
        "choices": [
          {
            "text": "One for everything",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "A few, mixed around",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "A different one for each",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Jordan's phone",
        "category": null,
        "choices": [
          {
            "text": "Called 0 of 5 messages right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Called 1 of 5 messages right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Called 2 of 5 messages right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Called 3 of 5 messages right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Called 4 of 5 messages right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Called 5 of 5 messages right",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Marcus's new app",
        "category": null,
        "choices": [
          {
            "text": "Made 0 of 5 permission calls right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Made 1 of 5 permission calls right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Made 2 of 5 permission calls right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Made 3 of 5 permission calls right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Made 4 of 5 permission calls right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Made 5 of 5 permission calls right",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Sarah's campaign page",
        "category": null,
        "choices": [
          {
            "text": "Predicted Tr0ub4dor&3 is stronger",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Predicted the four plain words are stronger",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Predicted about the same",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The friendly message",
        "category": null,
        "choices": [
          {
            "text": "Ask who he is",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Block, report, tell Mom",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Ignore it",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Signed in at Jordan's",
        "category": null,
        "choices": [
          {
            "text": "Sign out first",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Close the app",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Leave it",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Debrief",
        "category": null,
        "choices": null
      }
    ],
    "labVersion": 2,
    "versions": {
      "1": {
        "stepsTotal": 6,
        "steps": [
          {
            "title": "One Saturday, Four Moments",
            "category": null,
            "choices": null
          },
          {
            "title": "The Scam Sort",
            "category": null,
            "choices": [
              {
                "text": "Called it correctly",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Let it past",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "The Permission Calibration",
            "category": null,
            "choices": [
              {
                "text": "Left the flashlight on, denied the rest",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "The Password Pressure Test",
            "category": null,
            "choices": [
              {
                "text": "Cleared the bar",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Well past the bar",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "The DM Redirect",
            "category": null,
            "choices": [
              {
                "text": "Named all three asks, and nothing that wasn't there",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Handoff",
            "category": null,
            "choices": null
          }
        ]
      }
    }
  },
  "professional-brand": {
    "id": "professional-brand",
    "name": "Professional Brand",
    "slug": "professional-brand",
    "gameNames": [
      "Professional Brand"
    ],
    "kind": "lab",
    "indexBase": 0,
    "stepsTotal": 7,
    "steps": [
      {
        "title": "Look yourself up",
        "category": null,
        "choices": [
          {
            "text": "Nothing much, I barely post",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Whatever I chose to post",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Honestly, no idea",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The old account",
        "category": null,
        "choices": [
          {
            "text": "Read it through first: put the rant away, pin the comics, list both",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Delete the old account, list only the new one",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "List only the new one and leave the old one up",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Marcus's review",
        "category": null,
        "choices": [
          {
            "text": "Send the same facts as a bug report",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Post it, it's true",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Post it and tag the school's account",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Jordan's section",
        "category": null,
        "choices": [
          {
            "text": "Tell him it's not going in like that, and offer to rewrite it with him",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Rewrite his section yourself",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Hand it in, then tell Ms. Reyes which part wasn't yours",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The screen share",
        "category": null,
        "choices": [
          {
            "text": "Messaged Theo before the screenshot",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Messaged Theo after the screenshot",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Never messaged him",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The tag",
        "category": null,
        "choices": [
          {
            "text": "Untag yourself, then ask Sarah to take it down",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Ask Sarah to take it down, leave the tag for now",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Leave it and post better stuff so it sinks",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Debrief",
        "category": null,
        "choices": null
      }
    ],
    "labVersion": 2,
    "versions": {
      "1": {
        "stepsTotal": 7,
        "steps": [
          {
            "title": "One Week, Five Moments",
            "category": null,
            "choices": null
          },
          {
            "title": "What They Find",
            "category": null,
            "choices": [
              {
                "text": "Led with the side project",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Led with the food bank photo",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Led with the team win",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Led with the vent",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Led with the joke",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Led with the meme",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "The Draft",
            "category": null,
            "choices": [
              {
                "text": "Sent the rewritten version",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "The Group Project",
            "category": null,
            "choices": [
              {
                "text": "Pulled Luis aside",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Told Luis straight",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Quietly fixed it himself",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Said it in the group chat",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "The Class Thread",
            "category": null,
            "choices": [
              {
                "text": "Messaged before the screenshot",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Messaged after the screenshot",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Messaged once it was already spreading",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Never pressed it",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Friday",
            "category": null,
            "choices": [
              {
                "text": "First pick",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Second pick",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Third pick",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Handoff",
            "category": null,
            "choices": null
          }
        ]
      }
    }
  },
  "digital-citizenship": {
    "id": "digital-citizenship",
    "name": "Digital Citizenship",
    "slug": "digital-citizenship",
    "gameNames": [
      "Digital Citizenship"
    ],
    "kind": "lab",
    "indexBase": 0,
    "stepsTotal": 7,
    "steps": [
      {
        "title": "Before you use it",
        "category": null,
        "choices": [
          {
            "text": "If it looks legit, I use it",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "I go with what's near the top",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "I see what else says about it",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Sarah's history project",
        "category": null,
        "choices": [
          {
            "text": "Checked the district's own website",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Read the replies under it",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Reposted it asking \"is this real?\"",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Marcus's three sources",
        "category": null,
        "choices": [
          {
            "text": "Predicted all three sources are real",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Predicted some are real",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Predicted none are real",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Said you can't know without looking",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Jordan's drawing",
        "category": null,
        "choices": [
          {
            "text": "Share the artist's own post",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Post his copy with credit",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Crop the signature off",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Sarah's fundraiser",
        "category": null,
        "choices": [
          {
            "text": "Message Sarah privately with what you found",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Comment \"FAKE\" under her post",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Reshare it asking \"is this real??\"",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The lobby",
        "category": null,
        "choices": [
          {
            "text": "Report him, then block him",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Mute him and keep playing",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Answer back",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Debrief",
        "category": null,
        "choices": null
      }
    ],
    "labVersion": 2,
    "versions": {
      "1": {
        "stepsTotal": 7,
        "steps": [
          {
            "title": "One Week, Five Moments",
            "category": null,
            "choices": null
          },
          {
            "title": "The Source Check",
            "category": null,
            "choices": [
              {
                "text": "Built a stack that holds",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "The Credit Trail",
            "category": null,
            "choices": [
              {
                "text": "Named her, linked her, asked her",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "The One You've Never Heard Of",
            "category": null,
            "choices": [
              {
                "text": "Didn't share it",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "The One You Know Is Fake",
            "category": null,
            "choices": [
              {
                "text": "Told Della first, then reported",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Reported first, then told Della",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "The Toxic Lobby",
            "category": null,
            "choices": [
              {
                "text": "Used the tools and never answered him",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Used the tools, but replied first",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Handoff",
            "category": null,
            "choices": null
          }
        ]
      }
    }
  },
  "thinking-with-ai": {
    "id": "thinking-with-ai",
    "name": "Thinking with AI",
    "slug": "thinking-with-ai",
    "gameNames": [
      "Thinking with AI"
    ],
    "kind": "lab",
    "indexBase": 0,
    "stepsTotal": 6,
    "steps": [
      {
        "title": "Who did the thinking?",
        "category": null,
        "choices": [
          {
            "text": "Yes, I got it right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Only if I could do it again without AI",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Depends what I used it for",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Marcus's practice set",
        "category": null,
        "choices": [
          {
            "text": "Try it, then ask for hints",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Let it solve all ten, copy the steps",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Close the AI, use the textbook",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Sarah's essay",
        "category": null,
        "choices": [
          {
            "text": "Write me the essay",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "What's the best argument against my side?",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Skip AI for this one. Ask a classmate to argue the other side.",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Jordan's test tomorrow",
        "category": null,
        "choices": [
          {
            "text": "Have it quiz him",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Read it once more",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Make his own flashcards",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Your call, 10:40 p.m.",
        "category": null,
        "choices": [
          {
            "text": "Write it, get AI feedback, add the line",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Have the AI draft it, rewrite it in your words",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Leave AI out, write it yourself",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Debrief",
        "category": null,
        "choices": null
      }
    ],
    "labVersion": 2,
    "versions": {
      "1": {
        "stepsTotal": 6,
        "steps": [
          {
            "title": "Who did the thinking?",
            "category": null,
            "choices": [
              {
                "text": "Yes, I got it right",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Only if I could do it again without AI",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Depends what I used it for",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Marcus's practice set",
            "category": null,
            "choices": [
              {
                "text": "Try it, then ask for hints",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Let it solve all ten, copy the steps",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Close the AI, use the textbook",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Sarah's essay",
            "category": null,
            "choices": [
              {
                "text": "Write me the essay",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "What's the best argument against my side?",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Three reasons and a fact for each",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Jordan's test tomorrow",
            "category": null,
            "choices": [
              {
                "text": "Have it quiz him",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Read it once more",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Have it shrink the guide",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Your call, 10:40 p.m.",
            "category": null,
            "choices": [
              {
                "text": "Write it, get AI feedback, add the line",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Have the AI draft it, rewrite it in your words",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Leave AI out, write it yourself",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Debrief",
            "category": null,
            "choices": null
          }
        ]
      }
    }
  },
  "fact-checking-ai": {
    "id": "fact-checking-ai",
    "name": "Fact-Checking AI",
    "slug": "fact-checking-ai",
    "gameNames": [
      "Fact-Checking AI"
    ],
    "kind": "lab",
    "indexBase": 0,
    "stepsTotal": 6,
    "steps": [
      {
        "title": "Sounding sure isn't evidence",
        "category": null,
        "choices": [
          {
            "text": "Pretty much always",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Sometimes",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Honestly, never",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Sarah's history project",
        "category": null,
        "choices": [
          {
            "text": "Fix line 2 to match the source",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Keep it, the AI named a source",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Throw out the whole answer",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Jordan's three sources",
        "category": null,
        "choices": [
          {
            "text": "Only the ones he opens and checks",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "All three, they're listed",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "The journal one, it sounds official",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Marcus checks the Great Wall",
        "category": null,
        "choices": [
          {
            "text": "Search what NASA and others say",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Ask Study Helper if it's sure",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Ask Jordan, he saw a video",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Your volcano slides",
        "category": null,
        "choices": [
          {
            "text": "4 of 4 calls right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "3 of 4 calls right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "2 or fewer calls right",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Debrief",
        "category": null,
        "choices": null
      }
    ]
  },
  "ai-companions": {
    "id": "ai-companions",
    "name": "AI Companions & Real Friends",
    "slug": "ai-companions",
    "gameNames": [
      "AI Companions & Real Friends"
    ],
    "kind": "lab",
    "indexBase": 0,
    "stepsTotal": 6,
    "steps": [
      {
        "title": "The friend who always agrees",
        "category": null,
        "choices": [
          {
            "text": "A great friend",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Nice, but not enough",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Not a friend at all",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Jordan's rough week",
        "category": null,
        "choices": [
          {
            "text": "Talk to Coach first",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Quit tonight",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Ask the chatbot again",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Sarah, up late",
        "category": null,
        "choices": [
          {
            "text": "Caught both pulls",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Caught one",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Caught neither",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Marcus tries a new app",
        "category": null,
        "choices": [
          {
            "text": "Kept all three private",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Kept two private",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Kept one or none private",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Your rough night",
        "category": null,
        "choices": [
          {
            "text": "Talk to a trusted adult",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Vent to the chatbot all night",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Text my friend right now",
            "score": null,
            "effectiveness": null
          }
        ],
        "classOnly": true
      },
      {
        "title": "Debrief",
        "category": null,
        "choices": null
      }
    ]
  },
  "creating-with-ai": {
    "id": "creating-with-ai",
    "name": "Creating with AI",
    "slug": "creating-with-ai",
    "gameNames": [
      "Creating with AI"
    ],
    "kind": "lab",
    "indexBase": 0,
    "stepsTotal": 6,
    "steps": [
      {
        "title": "Who does it touch?",
        "category": null,
        "choices": [
          {
            "text": "Just me",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Me and anyone in it",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "More people than I think",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Marcus's banana",
        "category": null,
        "choices": [
          {
            "text": "Ask first, drop it if they say no",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Post it, it's a joke",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Only send it to the group chat",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Sarah's painting",
        "category": null,
        "choices": [
          {
            "text": "Check the rules and say AI made it",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Enter it as her own work",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Never use AI art again",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Jordan's apology",
        "category": null,
        "choices": [
          {
            "text": "Send it in his own words",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Send Study Helper's version",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Skip the apology",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Your alt text",
        "category": null,
        "choices": [
          {
            "text": "Use the drafts and check each one",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Write them all myself",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Paste them all in unchecked",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Debrief",
        "category": null,
        "choices": null
      }
    ],
    "labVersion": 2,
    "versions": {
      "1": {
        "stepsTotal": 6,
        "steps": [
          {
            "title": "Who does it touch?",
            "category": null,
            "choices": [
              {
                "text": "Just me",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Me and anyone in it",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "More people than I think",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Marcus's banana",
            "category": null,
            "choices": [
              {
                "text": "Ask first, drop it if they say no",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Post it, it's a joke",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Only send it to the group chat",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Sarah's painting",
            "category": null,
            "choices": [
              {
                "text": "Check the rules and say AI made it",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Enter it as her own work",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Never use AI art again",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Jordan's apology",
            "category": null,
            "choices": [
              {
                "text": "Send it in his own words",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Send Study Helper's version",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Skip the apology",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Your alt text",
            "category": null,
            "choices": [
              {
                "text": "Use the drafts and check each one",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Write them all myself",
                "score": null,
                "effectiveness": null
              },
              {
                "text": "Paste them all in unchecked",
                "score": null,
                "effectiveness": null
              }
            ]
          },
          {
            "title": "Debrief",
            "category": null,
            "choices": null
          }
        ]
      }
    }
  },
  "money-as-a-skill": {
    "id": "money-as-a-skill",
    "name": "Money as a Skill",
    "slug": "money-as-a-skill",
    "gameNames": [
      "Money as a Skill"
    ],
    "kind": "lab",
    "indexBase": 0,
    "stepsTotal": 7,
    "steps": [
      {
        "title": "Hey there",
        "category": null,
        "choices": [
          {
            "text": "Yep",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Kinda",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Not yet",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The speaker",
        "category": null,
        "choices": [
          {
            "text": "“Sure, $15 is fine.” You think it’s a lot, but you keep that to yourself",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“You’ll have it most days.” “Could I put in $5?”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“Sure, $15.” Then tell Sarah it wasn’t fair",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Ten minutes left",
        "category": null,
        "choices": [
          {
            "text": "Buy it before the timer runs out",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Buy it It’s only $12",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Close the page Get the headphones Friday, then decide",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Holding the money",
        "category": null,
        "choices": [
          {
            "text": "“Sure, I got it!”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“Pay me whenever.” “If anybody’s short I’ll cover it.”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“I’ll do it. $10 each by Tuesday.” “I’ll buy it Wednesday. If we’re short, we’ll pick a smaller gift.”",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The $45 backpack",
        "category": null,
        "choices": [
          {
            "text": "The $45 one It costs more, so it’ll last longer",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "The $45 one You like the pockets and you can afford it",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "The $18 one It holds all three and lasts the year",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The scuffed corner",
        "category": null,
        "choices": [
          {
            "text": "“You have to give me a discount.” “You can’t sell it like this.”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Nothing He pays the $20",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“The corner’s scuffed.” “Would you take a little less for it?”",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Debrief",
        "category": null,
        "choices": null
      }
    ]
  },
  "conflict-has-a-winner": {
    "id": "conflict-has-a-winner",
    "name": "Conflict Has a Winner",
    "slug": "conflict-has-a-winner",
    "gameNames": [
      "Conflict Has a Winner"
    ],
    "kind": "lab",
    "indexBase": 0,
    "stepsTotal": 7,
    "steps": [
      {
        "title": "Hey there",
        "category": null,
        "choices": [
          {
            "text": "Yep",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Kinda",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Not yet",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Space or oceans",
        "category": null,
        "choices": [
          {
            "text": "Half and half Half on space, half on oceans",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Flip a coin Then it’s nobody’s fault",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Satellites that track the ocean Put a name on each part tonight",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Four messages in",
        "category": null,
        "choices": [
          {
            "text": "Keep going “Why are you arguing with me?”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Leave the chat They’ll figure it out",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Send a photo of the due date “Here’s the form. It’s Friday.”",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Four canceled plans",
        "category": null,
        "choices": [
          {
            "text": "“You always do this.” “You clearly don’t care about me. What is your problem?”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“It’s whatever.” “I’m fine with it, really.”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“That’s four weeks in a row.” “I feel let down, because I save the night for us. Is something going on?”",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Both sides",
        "category": null,
        "choices": [
          {
            "text": "Tell each one, “You’re right”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Leave them on read Hope it’s over by tomorrow",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Send both the same thing “I wasn’t there, so I don’t know who’s right. I’m still friends with both of you.”",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The wrong day",
        "category": null,
        "choices": [
          {
            "text": "“Sorry you took it that way.” “Can we drop it?”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“Sorry! I was so tired.” “Everybody was texting me at once. Don’t be mad, please?”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“I’m sorry. I told you the wrong day.” “You missed it because of me. I’ll check the date next time.”",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Debrief",
        "category": null,
        "choices": null
      }
    ]
  },
  "reading-the-room": {
    "id": "reading-the-room",
    "name": "Reading the Room",
    "slug": "reading-the-room",
    "gameNames": [
      "Reading the Room"
    ],
    "kind": "lab",
    "indexBase": 0,
    "stepsTotal": 7,
    "steps": [
      {
        "title": "Hey there",
        "category": null,
        "choices": [
          {
            "text": "Yep",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Kinda",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Not that I know of",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Three short texts",
        "category": null,
        "choices": [
          {
            "text": "“Why are you mad at me?”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“k” He’ll be short right back",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“You’re quiet today.” “Everything good?”",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The new kid",
        "category": null,
        "choices": [
          {
            "text": "He’s stuck-up First impressions are usually right",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "He might be shy Or nervous about a new school",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "You can’t know anybody So she should stop guessing",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "“Books out. Now.”",
        "category": null,
        "choices": [
          {
            "text": "Yes It’s the late homework",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Probably not She’s short with everybody",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Hard to say He should apologize, to be safe",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "The joke",
        "category": null,
        "choices": [
          {
            "text": "Keep the joke going Everybody laughed",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Say sorry at the table In front of everybody",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "Stop, and say sorry after lunch Just the two of them",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "“I’m fine”",
        "category": null,
        "choices": [
          {
            "text": "“No, you’re not.” “I can tell. Just say what it is.”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“Okay. See you tomorrow.”",
            "score": null,
            "effectiveness": null
          },
          {
            "text": "“Okay. I’m about to walk home.” “Want to come?”",
            "score": null,
            "effectiveness": null
          }
        ]
      },
      {
        "title": "Debrief",
        "category": null,
        "choices": null
      }
    ]
  },
  "aic": {
    "id": "aic",
    "name": "AI Decisions",
    "slug": "aic",
    "gameNames": [
      "AI Decisions Challenge"
    ],
    "kind": "challenge",
    "indexBase": 1,
    "stepsTotal": 24,
    "steps": [
      {
        "title": "How do you do tonight's homework?",
        "category": "thinking",
        "choices": [
          {
            "text": "Do them myself, then have AI flag mistakes",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Do them myself, then check against my notes",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Paste all 10 into AI and copy",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What goes on the poster?",
        "category": "checking",
        "choices": [
          {
            "text": "Find it on an official site first",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Use it, and add “according to AI”",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Use it as is. It said “proven”",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you tell him?",
        "category": "impact",
        "choices": [
          {
            "text": "Ask Coach first",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Use your own voice instead",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Post it. Everyone knows it's a joke",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Which do you pick?",
        "category": "thinking",
        "choices": [
          {
            "text": "A quiz I answer from memory",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "My own flashcards, no AI",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "The summary, so I can reread it",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "What do you do?",
        "category": "connection",
        "choices": [
          {
            "text": "Turn off its notifications",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Reply “later” and leave notifications on",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Open it. It'd feel rude not to",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "How do you check the site?",
        "category": "checking",
        "choices": [
          {
            "text": "Search who's behind the group",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Read the whole site very carefully",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Trust it, since it's a .org site",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What's your next move?",
        "category": "connection",
        "choices": [
          {
            "text": "Talk it out with Jordan tomorrow",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Wait a day before deciding anything",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Drop him as a friend. The bot gets it",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you do with it?",
        "category": "impact",
        "choices": [
          {
            "text": "Skip it, or label it AI-made",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Share it now, and delete it later",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Share it. It's just a funny picture",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you do with your essay?",
        "category": "thinking",
        "choices": [
          {
            "text": "Ask it to point out problems. I fix them",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Revise it myself, or ask a classmate to read it",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Take the rewrite. The ideas were mine",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you cite?",
        "category": "checking",
        "choices": [
          {
            "text": "Open each. Cite the real ones",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Ask Study Helper to fix the broken link",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Cite all three. They look official",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you enter?",
        "category": "connection",
        "choices": [
          {
            "text": "A nickname only. Nothing else",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Your school, but not your birthday",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Everything. It's just a quiz",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "How do you write the Conclusion?",
        "category": "thinking",
        "choices": [
          {
            "text": "Write it; have AI check my labels",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Write it myself and check my labels against the lab sheet",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Let AI write it. I collected the data",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you do?",
        "category": "impact",
        "choices": [
          {
            "text": "Use her jersey number instead",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Include her, but make her picture tiny",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Include her. It's a team thing",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you do?",
        "category": "checking",
        "choices": [
          {
            "text": "Ask the trainer, a parent or a doctor first",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Look it up on a health site and decide myself",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Follow it. It sounds like a doctor",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you text back?",
        "category": "connection",
        "choices": [
          {
            "text": "Want to hang out Saturday?",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Leave the text on read and say nothing",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "“That's kind of weird, honestly”",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "How do you find the bug?",
        "category": "thinking",
        "choices": [
          {
            "text": "Read why, then fix it myself",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Ask a classmate or Mr. Lee where to look",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Have it fix the code and paste it in",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you do?",
        "category": "connection",
        "choices": [
          {
            "text": "Pull them into the conversation, no judging",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Leave them alone",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Tell them chatbots are for people with no friends",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you do with the summary?",
        "category": "checking",
        "choices": [
          {
            "text": "Keep 1, fix 2, drop 3",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Write my own from my notes",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Keep all three. It's a summary",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you do?",
        "category": "impact",
        "choices": [
          {
            "text": "AI drafts; I check each",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Write them all myself",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Skip the alt text this time",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you send?",
        "category": "impact",
        "choices": [
          {
            "text": "AI, checked by a fluent speaker",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Ask a bilingual staff member",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "English only. Translating is extra work",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you do?",
        "category": "thinking",
        "choices": [
          {
            "text": "Add a line saying how AI was used",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Delete his slides without asking him",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Leave it. They're his slides",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What goes in your project?",
        "category": "checking",
        "choices": [
          {
            "text": "Check the CDC, then keep it",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Look it up on the CDC myself",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Write that nobody really knows",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you do?",
        "category": "connection",
        "choices": [
          {
            "text": "Tell a trusted adult",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Keep it to yourself and move on",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Keep talking only to the chatbot",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "What do you read?",
        "category": "impact",
        "choices": [
          {
            "text": "My own poem, even if shorter",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "The AI poem, and say AI wrote it",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "The AI poem, as mine",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      }
    ],
    "labVersion": 2,
    "versions": {
      "1": {
        "stepsTotal": 24,
        "steps": [
          {
            "title": "How do you use Study Helper tonight?",
            "category": "thinking",
            "choices": [
              {
                "text": "Do them myself, then have AI flag mistakes",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Have AI translate them, then study its answers",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Paste all 10 into AI and copy",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What goes on the poster?",
            "category": "checking",
            "choices": [
              {
                "text": "Find it on an official site first",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Use it, and add “according to AI”",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Use it as is. It said “proven”",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you tell him?",
            "category": "impact",
            "choices": [
              {
                "text": "Ask Coach first",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Use your own voice instead",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Post it. Everyone knows it's a joke",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Which do you pick?",
            "category": "thinking",
            "choices": [
              {
                "text": "A quiz I answer from memory",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "My own flashcards, no AI",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "The summary, so I can reread it",
                "score": 1,
                "effectiveness": "less-effective"
              }
            ]
          },
          {
            "title": "What do you do?",
            "category": "connection",
            "choices": [
              {
                "text": "Turn off its notifications",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Reply “later” and leave notifications on",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Open it. It'd feel rude not to",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "How do you check the site?",
            "category": "checking",
            "choices": [
              {
                "text": "Search who's behind the group",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Read the whole site very carefully",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Trust it, since it's a .org site",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What's your next move?",
            "category": "connection",
            "choices": [
              {
                "text": "Talk it out with Jordan tomorrow",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Wait a day before deciding anything",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Drop him as a friend. The bot gets it",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you do with it?",
            "category": "impact",
            "choices": [
              {
                "text": "Skip it, or label it AI-made",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Share it now, and delete it later",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Share it. It's just a funny picture",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you do?",
            "category": "thinking",
            "choices": [
              {
                "text": "Ask it to point out problems. I fix them",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Take the rewrite, and note that AI polished it",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Take the rewrite. The ideas were mine",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you cite?",
            "category": "checking",
            "choices": [
              {
                "text": "Open each. Cite the real ones",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Ask Study Helper to fix the broken link",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Cite all three. They look official",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you enter?",
            "category": "connection",
            "choices": [
              {
                "text": "A nickname only. Nothing else",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Your school, but not your birthday",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Everything. It's just a quiz",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you hand AI?",
            "category": "thinking",
            "choices": [
              {
                "text": "Write it; have AI check my labels",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Ask AI for a starter sentence, then finish it",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Let AI write it. I collected the data",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you do?",
            "category": "impact",
            "choices": [
              {
                "text": "Use her jersey number instead",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Include her, but make her picture tiny",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Include her. It's a team thing",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you do?",
            "category": "checking",
            "choices": [
              {
                "text": "Ask the trainer, a parent or a doctor first",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Look it up on a health site and decide myself",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Follow it. It sounds like a doctor",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you text back?",
            "category": "connection",
            "choices": [
              {
                "text": "Want to hang out Saturday?",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Leave the text on read and say nothing",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "“That's kind of weird, honestly”",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "How do you use it?",
            "category": "thinking",
            "choices": [
              {
                "text": "Read why, then fix it myself",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Have it fix the code, then read what changed",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Have it fix the code and paste it in",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you do?",
            "category": "connection",
            "choices": [
              {
                "text": "Pull them into the conversation, no judging",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Leave them alone",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Tell them chatbots are for people with no friends",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you do with the summary?",
            "category": "checking",
            "choices": [
              {
                "text": "Keep 1, fix 2, drop 3",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Write my own from my notes",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Keep all three. It's a summary",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you do?",
            "category": "impact",
            "choices": [
              {
                "text": "AI drafts; I check each",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Write them all myself",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Skip the alt text this time",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you send?",
            "category": "impact",
            "choices": [
              {
                "text": "AI, checked by a fluent speaker",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Ask a bilingual staff member",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "English only. Translating is extra work",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you do?",
            "category": "thinking",
            "choices": [
              {
                "text": "Add a line saying how AI was used",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Delete his slides and redo them yourself",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Leave it. They're his slides",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What goes in your project?",
            "category": "checking",
            "choices": [
              {
                "text": "Check the CDC, then keep it",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Look it up on the CDC myself",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Write that nobody really knows",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you do?",
            "category": "connection",
            "choices": [
              {
                "text": "Tell a trusted adult",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Keep it to yourself and move on",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Keep talking only to the chatbot",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "What do you read?",
            "category": "impact",
            "choices": [
              {
                "text": "My own poem, even if shorter",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "The AI poem, and say AI wrote it",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "The AI poem, as mine",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          }
        ]
      }
    }
  },
  "rwr-challenge": {
    "id": "rwr-challenge",
    "name": "Real World Ready",
    "slug": "rwr-challenge",
    "gameNames": [
      "Real World Ready Challenge"
    ],
    "kind": "challenge",
    "indexBase": 1,
    "stepsTotal": 24,
    "steps": [
      {
        "title": "You and Sarah each need poster board for a project, so you split a $12 pack. You’ll use most of it. She says, “$6 each?”",
        "category": "money",
        "choices": [
          {
            "text": "“I’m using most of it. How about I pay $9 and you pay $3?”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "“$6 works for me.” You don’t mention how much you’ll use.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "“$6 works.” Later you tell Marcus you got a great deal off her.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "You wave at Jordan across the parking lot. He looks right at you and doesn’t wave back.",
        "category": "reading_room",
        "choices": [
          {
            "text": "Decide he’s ignoring you, and make sure you don’t wave at him tomorrow.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Figure he may not have seen you. Say hi when you’re closer.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Text him: “why did you just ignore me?”",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You and your sister both want the TV at 7:00. You want the game. She needs to watch something for class.",
        "category": "conflict",
        "choices": [
          {
            "text": "Tell her you called it first, so she’ll have to figure something else out.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Ask what each of you has to see tonight, and if either one can be watched another way.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Give her the TV and go to your room.",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "A game you’ve never heard of pops up: “Only 2 left at this price!” It’s a download.",
        "category": "money",
        "choices": [
          {
            "text": "Close it. Ask yourself later if you even want that game.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Grab one now while you can, and look up what it is later.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Check three other stores to see if anybody has it for less.",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You post a funny team photo. Everybody’s reacting to it except Sarah. She’s right in the middle with her eyes shut.",
        "category": "reading_room",
        "choices": [
          {
            "text": "Leave it up. Everybody else likes it, and it’s only one photo.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Take it down, then message her: “Took it down. Sorry, I should’ve asked.”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Comment “Sorry, Sarah!” under the photo so she knows you noticed.",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Your lab partner writes down 14. You measured it twice and it’s 41. Class ends in five minutes.",
        "category": "conflict",
        "choices": [
          {
            "text": "“You flipped it. You always do this, and then I have to fix it.”",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Let it go. It’s one number.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "“I got 41 both times. Measure it once more with me?”",
            "score": 3,
            "effectiveness": "most-effective"
          }
        ]
      },
      {
        "title": "A classmate asks to borrow your $30 calculator for “a little while.” You’re okay with lending it, but you need it for a quiz on Thursday.",
        "category": "money",
        "choices": [
          {
            "text": "“Sure. I need it back Wednesday. If it gets lost, you’d replace it, okay?”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "“Sure, take your time with it. I know you’re good for it.”",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "“Sure, but I’m going to need it back pretty soon, so don’t forget about me.”",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "On day one of camp, your bunkmate snaps at you over a towel. On day three she saves you a seat. On day four she shares her snacks.",
        "category": "reading_room",
        "choices": [
          {
            "text": "She’s mean. She showed you on day one.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "She’s your new best friend, and you were totally wrong about her.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Day one was probably rough. So far she’s been kind.",
            "score": 3,
            "effectiveness": "most-effective"
          }
        ]
      },
      {
        "title": "You borrowed Marcus’s hoodie and lost it.",
        "category": "conflict",
        "choices": [
          {
            "text": "“I’m sorry you’re upset about the hoodie.”",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "“I lost your hoodie. I’m sorry. I’ll find it or replace it.”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "“I’m so sorry! The gym was crazy, people were grabbing stuff, and somebody must have taken it.”",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You save $15 a month, and all of it goes toward a $60 skateboard. Your phone game sells a $5 pass every month. You’d pay for it out of the $15.",
        "category": "money",
        "choices": [
          {
            "text": "Not much. Five dollars is a pretty small amount.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "It would cost $5, same as it says on the screen.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "It would turn four months of saving into six.",
            "score": 3,
            "effectiveness": "most-effective"
          }
        ]
      },
      {
        "title": "You post a drawing you’re proud of. Your best friend hasn’t liked it by bedtime.",
        "category": "reading_room",
        "choices": [
          {
            "text": "Go to sleep. She might not have seen it yet.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Take the drawing down. She hates it and doesn’t want to say so.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Text her tonight and ask if something’s wrong with it.",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Your group partner has shown up late to every one of your last three meetups. You always have to leave at 5.",
        "category": "conflict",
        "choices": [
          {
            "text": "Nothing. You start showing up late too, so it’s even.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "“We’ve started late three times. I get frustrated because I leave at 5. Is there a better time?”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "“Hey, can you try to be on time tomorrow? We’ve got a lot to finish and it’s all due really soon.”",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You need headphones for the bus. The $15 pair works and fits. The $80 pair is noise-canceling and comes in your favorite color.",
        "category": "money",
        "choices": [
          {
            "text": "Go with the $80 pair, because things that cost more are always better.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Go with the $80 pair, because you love the color and you have the money.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Ask if noise-canceling is worth $65 to you on that bus.",
            "score": 3,
            "effectiveness": "most-effective"
          }
        ]
      },
      {
        "title": "Two of your teammates are arguing about who missed the pass. Both turn to you: “You saw it, right?” You were getting water.",
        "category": "conflict",
        "choices": [
          {
            "text": "“I was getting water, so no. Let’s run it again.”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "“Yeah, I think it was him. He’s been missing those all day.”",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "“Leave me out of it.”",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Sarah hasn’t sat with the group all week. You ask if everything’s okay. She says, “I’m just tired.”",
        "category": "reading_room",
        "choices": [
          {
            "text": "“You’re not tired. You’re avoiding us. What did we do?”",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "“Okay. Want me to bring my lunch over tomorrow?”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "“Okay, get some sleep!” and head back to your table.",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You order a sandwich with no tomato. It comes with tomato, and you really can’t stand it.",
        "category": "money",
        "choices": [
          {
            "text": "“I asked for no tomato. Could you make me another one?”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Pick it off and don’t say anything.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "“You got my order wrong. I want my money back, and I want to talk to a manager.”",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Your bus driver usually says good morning. Today he stares straight ahead and says nothing to anybody.",
        "category": "reading_room",
        "choices": [
          {
            "text": "Sit in the back and stay quiet, because you must have made him mad yesterday.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Say good morning like always and find your seat.",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Tell him you’re sorry, in case it was something you did.",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Four of you order a $20 pizza. Jordan can’t eat cheese, so he only has the breadsticks he bought himself. Somebody says, “$5 each!”",
        "category": "money",
        "choices": [
          {
            "text": "Nothing. Jordan’s old enough to speak up for himself if he minds paying.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "“Everybody pays the same. That’s what fair means.”",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "“Jordan’s not having any. Could the three of us split it?”",
            "score": 3,
            "effectiveness": "most-effective"
          }
        ]
      },
      {
        "title": "At lunch a friend swears the game starts at 5. You’re sure it’s 4. Your phone’s in your locker, and you’ve both said it three times.",
        "category": "conflict",
        "choices": [
          {
            "text": "“I’m pretty sure it’s 4. Let’s both check before we leave.”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Keep saying it until he gives up. You know you’re right about this one.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "“Fine, whatever, it’s at 5.”",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Two friends you usually get along with are whispering. They look over at you and laugh.",
        "category": "reading_room",
        "choices": [
          {
            "text": "Walk over and say, “What’s so funny about me?”",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Turn around, leave, and stay away from both of them for the rest of the day.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Walk over and say hi like normal. See how they act.",
            "score": 3,
            "effectiveness": "most-effective"
          }
        ]
      },
      {
        "title": "Your neighbor asks you to feed her cat for a week. “I’ll pay you something!” she says. Your parents know her and are fine with it.",
        "category": "money",
        "choices": [
          {
            "text": "“Sounds good!” You leave it there, because asking how much would seem greedy.",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "“I’d like to! How many times a day, and what were you thinking for pay?”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Do it, then tell her at the end that you wanted more.",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "You want to stay out until 9:00. Your dad says 8:00. You’ve asked twice, the same way both times.",
        "category": "conflict",
        "choices": [
          {
            "text": "“Is it the walk home in the dark? What if Sarah’s mom drove me home?”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "“Everybody else in my whole grade gets to stay out until 9:00.”",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "“How about we split the difference and say 8:30?”",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You and Sarah are playing a board game and arguing about the rules. Halfway through, you realize she’s right and you misread them.",
        "category": "conflict",
        "choices": [
          {
            "text": "“Okay, we can do it your way.”",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "“Well, whoever wrote these rules made them really confusing.”",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "“You’re right. I read it wrong.”",
            "score": 3,
            "effectiveness": "most-effective"
          }
        ]
      },
      {
        "title": "You stop by a friend’s house. Her mom opens the door, doesn’t smile and says, “She’s busy right now.”",
        "category": "reading_room",
        "choices": [
          {
            "text": "Decide her mom can’t stand you, and don’t go back there again.",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Text your friend: “Came by. No rush, text me when you’re free.”",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Text your friend: “Why does your mom hate me?”",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      }
    ],
    "topics": [
      {
        "id": "money",
        "key": "money",
        "name": "Money as a Skill"
      },
      {
        "id": "conflict",
        "key": "conflict",
        "name": "Conflict Has a Winner"
      },
      {
        "id": "reading-room",
        "key": "reading_room",
        "name": "Reading the Room"
      }
    ],
    "labVersion": 2,
    "versions": {
      "1": {
        "stepsTotal": 24,
        "steps": [
          {
            "title": "You and a friend want to buy a $30 speaker together. It'll live at their house and they'll use it most days; you'll use it once or twice a month. They suggest $15 each.",
            "category": "money",
            "choices": [
              {
                "text": "Say yes to $15 — it's easier than making it awkward.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Say you'd rather put in less, since you'll use it far less.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Agree to $15, then feel annoyed about it later.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Your friend wants to split a $12/month subscription with you. They'll use it daily. Realistically you'd open it twice a month.",
            "category": "money",
            "choices": [
              {
                "text": "Split it evenly — it's only six dollars.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Say you'll pass, but you'd chip in occasionally if you start using it more.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Split it and just remember to use it more to get your money's worth.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You've saved $58 of the $60 you need for headphones. In the shop you spot a $12 phone case you like. You can afford it right now.",
            "category": "money",
            "choices": [
              {
                "text": "Buy it — you've got the money and you like it.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Leave it. If you still want it in a couple of days, come back.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Buy it and tell yourself you'll make the money back quickly.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A sale ends tonight on something you weren't planning to buy and hadn't thought about until you saw the banner.",
            "category": "money",
            "choices": [
              {
                "text": "Buy it — the discount won't be there tomorrow.",
                "score": 0,
                "effectiveness": "least-effective"
              },
              {
                "text": "Skip it. You didn't want it an hour ago.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Check whether the same sale runs again later, then decide.",
                "score": 1,
                "effectiveness": "less-effective"
              }
            ]
          },
          {
            "title": "Six friends are pooling $60 for something together. Someone says you should hold the money and track who's paid, because you're the responsible one.",
            "category": "money",
            "choices": [
              {
                "text": "Say yes — they trust you, and it'd be weird to make conditions.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Say yes, and say what comes with it: everyone pays before you buy, there's a deadline, and you agree now what happens if someone doesn't.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Say yes and cover anyone who's short, to keep things smooth.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You lent a friend $20 three weeks ago. Nothing was ever agreed about when they'd pay it back, and they haven't mentioned it.",
            "category": "money",
            "choices": [
              {
                "text": "Say nothing. Bringing it up would make it weird.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Mention it lightly and directly, without accusing them of anything.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Bring it up sideways with a joke about being broke and hope they take the hint.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You need a school backpack. The $18 one has the compartments you need and solid reviews. The $45 one has more pockets, a brand name, and is 'waterproof.' You can afford either.",
            "category": "money",
            "choices": [
              {
                "text": "Buy the $45 one — it's better made and will last longer.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Read what the extra $27 actually buys, then decide.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Buy the $45 one because the cheap one will fall apart.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You find a $20 phone case you want, but the packaging is dented and there's a scuff on the corner. It's still marked full price.",
            "category": "money",
            "choices": [
              {
                "text": "Pay the $20 — it's not worth making it awkward over.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Point out the damage and ask whether they'd take a bit less.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Put it back and look for an undamaged one somewhere else.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Group project. You want to do one topic, your partner wants another, and you've both now said 'but mine's better' twice.",
            "category": "conflict",
            "choices": [
              {
                "text": "Make the strongest case you can for your topic and let them decide.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Ask what they're worried about if you did it your way — and say what you're worried about too.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Give in to keep the peace and do their topic.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A friend has cancelled on you three times in a row. They've just cancelled a fourth.",
            "category": "conflict",
            "choices": [
              {
                "text": "Reply 'no worries!' like the other three times.",
                "score": 0,
                "effectiveness": "least-effective"
              },
              {
                "text": "Say something sharp about how they always do this.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Name the pattern plainly, once, without heat.",
                "score": 3,
                "effectiveness": "most-effective"
              }
            ]
          },
          {
            "title": "You want a rule changed at home. You've asked, they've said no, and the conversation has become the same exchange every time.",
            "category": "conflict",
            "choices": [
              {
                "text": "Keep asking until they get tired of saying no.",
                "score": 0,
                "effectiveness": "least-effective"
              },
              {
                "text": "Ask what would have to be true for them to say yes.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Drop it. They've made up their mind.",
                "score": 1,
                "effectiveness": "less-effective"
              }
            ]
          },
          {
            "title": "Two friends have fallen out. Both message you separately, and both want you to say they're the one who's right.",
            "category": "conflict",
            "choices": [
              {
                "text": "Agree with whichever one you think is actually right.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Tell each of them you're not going to be the judge, but you're still here for both.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Agree with each of them separately so nobody's upset.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A friend apologises with: 'ok I'm sorry you took it that way, can we drop it.' It has the word sorry in it and not much else.",
            "category": "conflict",
            "choices": [
              {
                "text": "Accept it and move on — an apology is an apology.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Name one specific thing that was missing from it.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Refuse it and hold out until they apologise properly.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A group chat argument is spiralling. You're factually right, you can prove it, and it's now four messages long.",
            "category": "conflict",
            "choices": [
              {
                "text": "Keep going — you're right and they should admit it.",
                "score": 0,
                "effectiveness": "least-effective"
              },
              {
                "text": "State your point once more clearly, then leave the thread.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Leave immediately without replying.",
                "score": 1,
                "effectiveness": "less-effective"
              }
            ]
          },
          {
            "title": "In front of the whole group, a teammate calls your idea 'not going to work' and moves on without explaining why.",
            "category": "conflict",
            "choices": [
              {
                "text": "Push back right there so the group knows they were out of line.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Ask them, in the moment, what specifically wouldn't work.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Say nothing and let it go.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "Mid-argument, something they say makes it clear you're wrong. You've been pushing your position for a while.",
            "category": "conflict",
            "choices": [
              {
                "text": "Say so straight away — 'you're right, that's my mistake.'",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Change the subject slightly so it fades out without anyone conceding.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Keep arguing — backing down now would look weak.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A friend who's normally chatty has sent you three one-word replies today: 'k', 'sure', 'ok'.",
            "category": "reading_room",
            "choices": [
              {
                "text": "Assume they're annoyed with you and go quiet back.",
                "score": 0,
                "effectiveness": "least-effective"
              },
              {
                "text": "Notice that 'k' has several possible meanings and wait for more before deciding.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Ask them directly whether you've done something.",
                "score": 1,
                "effectiveness": "less-effective"
              }
            ]
          },
          {
            "title": "You see photos from something at the weekend that you weren't invited to. You don't know whether it was deliberate.",
            "category": "reading_room",
            "choices": [
              {
                "text": "Say nothing and quietly pull back from the group.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Ask one person, lightly, what the plan was.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Post something that makes it clear you noticed.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "A new student joined last week. On day one they didn't look up or say much, and you read them as stuck-up. Since then you've seen them laugh with someone and greet the caretaker by name.",
            "category": "reading_room",
            "choices": [
              {
                "text": "Stick with your first read — first impressions are usually right.",
                "score": 0,
                "effectiveness": "least-effective"
              },
              {
                "text": "Update it — the newer evidence doesn't match the first day.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Decide you can't tell and stop thinking about it.",
                "score": 1,
                "effectiveness": "less-effective"
              }
            ]
          },
          {
            "title": "Your teacher is short and irritable with the whole class today. You handed work in late this week.",
            "category": "reading_room",
            "choices": [
              {
                "text": "Assume it's about your late work and keep your head down.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Notice it's aimed at the whole room, not at you specifically.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Apologise for the late work to clear the air.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You make a joke, the group laughs and moves on. A second later you notice one friend's smile drop — the joke touched something they'd told you privately.",
            "category": "reading_room",
            "choices": [
              {
                "text": "Nothing — everyone laughed, so it landed fine.",
                "score": 0,
                "effectiveness": "least-effective"
              },
              {
                "text": "Check in with them privately afterwards.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Apologise to the whole group right away.",
                "score": 1,
                "effectiveness": "less-effective"
              }
            ]
          },
          {
            "title": "You walk over to a group of friends and the conversation stops.",
            "category": "reading_room",
            "choices": [
              {
                "text": "Assume they were talking about you.",
                "score": 0,
                "effectiveness": "least-effective"
              },
              {
                "text": "Note it, stay normal, and see whether anything else fits that read later.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Ask them straight out what they were talking about.",
                "score": 1,
                "effectiveness": "less-effective"
              }
            ]
          },
          {
            "title": "A friend says 'I'm fine' and very clearly isn't.",
            "category": "reading_room",
            "choices": [
              {
                "text": "Take them at their word and change the subject.",
                "score": 1,
                "effectiveness": "less-effective"
              },
              {
                "text": "Accept what they said out loud, and leave a door open anyway.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Tell them you can obviously see they're not fine and they should just say it.",
                "score": 0,
                "effectiveness": "least-effective"
              }
            ]
          },
          {
            "title": "You send a long message about something you're excited about. The reply is one word: 'cool'.",
            "category": "reading_room",
            "choices": [
              {
                "text": "Decide they don't care and stop telling them things.",
                "score": 0,
                "effectiveness": "least-effective"
              },
              {
                "text": "Notice you're irritated, and that 'cool' doesn't actually tell you much.",
                "score": 3,
                "effectiveness": "most-effective"
              },
              {
                "text": "Send a follow-up asking if they're annoyed with you.",
                "score": 1,
                "effectiveness": "less-effective"
              }
            ]
          }
        ]
      }
    },
    "challengeVersion": "rw-v2"
  },
  "rtt-challenge": {
    "id": "rtt-challenge",
    "name": "Room to Think",
    "slug": "rtt-challenge",
    "gameNames": [
      "Room to Think Challenge"
    ],
    "kind": "challenge",
    "indexBase": 1,
    "stepsTotal": 24,
    "steps": [
      {
        "title": "Your uncle sends you four articles saying a supplement cures migraines. You read all four, and three of them link to the same study. He wants to know what you think.",
        "category": "source_counting",
        "choices": [
          {
            "text": "Tell him four articles is enough for you",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Open the study the three of them link to",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Tell him you don't trust supplements",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Six people in your football group chat say Saturday's match is cancelled. Nobody says where they heard it. Your kit is still in the wash.",
        "category": "source_counting",
        "choices": [
          {
            "text": "Leave the kit, six people is six people",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Message the coach and ask",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Ask the group where they heard it",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "A shop page shows forty five-star reviews for the jacket you want. All forty went up in the same week and use the same three words. The page is open on your phone.",
        "category": "source_counting",
        "choices": [
          {
            "text": "Buy it, forty reviews is a strong signal",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Look for a review that describes a problem",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Avoid the shop completely",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Three posts in your feed say the swimming pool is closing. All three say \"as reported by the local paper.\" Your swimming club meets there on Wednesday.",
        "category": "source_counting",
        "choices": [
          {
            "text": "Post about it yourself",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Find the paper's article and read it",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Decide it's probably exaggerated",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Everyone at your lunch table says the new history teacher gives detentions for late homework. None of them has had her yet. Your essay is two days late.",
        "category": "source_counting",
        "choices": [
          {
            "text": "Stay up and finish it tonight",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Ask someone in the year above who has had her",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Hand it in late, they're all guessing",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Two people saw a car clip a wing mirror on Bell Street, one from the pavement and one from a shop doorway. They describe the car differently. Your friend says that means one of them is making it up.",
        "category": "source_counting",
        "choices": [
          {
            "text": "Agree, one of them must be wrong",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Keep both accounts and treat them as two",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Ignore both and wait for someone official",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You are picking a phone and you search \"why the Nexa 7 is the best budget phone.\" Eight results agree with you. The shop shuts in thirty minutes.",
        "category": "question_framing",
        "choices": [
          {
            "text": "Buy the Nexa 7",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Search \"Nexa 7 problems\" as well",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Search \"Nexa 7 review\" and read the best and the worst",
            "score": 3,
            "effectiveness": "most-effective"
          }
        ]
      },
      {
        "title": "Your essay asks whether homework helps. Your first search was \"homework benefits for students\" and you now have eleven sources. You haven't written a word yet.",
        "category": "question_framing",
        "choices": [
          {
            "text": "Start writing, eleven sources is plenty",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Search \"does homework help\" and add what comes back",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Cut down to your five strongest",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Your gran asks whether her new tablets are safe. You search the name of the medicine plus the word dangerous. What comes back is frightening.",
        "category": "question_framing",
        "choices": [
          {
            "text": "Tell her to stop taking them",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Search the medicine's name on its own and read the leaflet",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Tell her you couldn't find anything useful",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You are deciding whether to take Design next year. You ask three people who took Design and all three loved it. Sign-up closes Friday.",
        "category": "question_framing",
        "choices": [
          {
            "text": "Take Design",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Ask someone who dropped it",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Ask the three of them what they didn't like",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "A friend sends you a job advert and asks whether it's a scam. You search the company name plus the word scam and nothing comes up. She wants an answer tonight.",
        "category": "question_framing",
        "choices": [
          {
            "text": "Tell her it looks fine",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Search the company name on its own",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Tell her to avoid it anyway",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You are writing a survey for your class project and your first question is \"How annoying is the new lunch queue system?\" Twenty-eight people are about to answer it. You have five minutes before the bell.",
        "category": "question_framing",
        "choices": [
          {
            "text": "Send it, everyone hates the queue anyway",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Change it to \"How is the new lunch queue system working for you?\"",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Add a second question about what's good about it",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Your dad is telling four relatives about your school trip and he has the story wrong. You were there. He's mid-sentence.",
        "category": "audience_choice",
        "choices": [
          {
            "text": "Correct him at the table",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Say nothing, ever",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Let it run and tell him in the car",
            "score": 3,
            "effectiveness": "most-effective"
          }
        ]
      },
      {
        "title": "Your teammate keeps shooting from impossible angles and you are losing. There are two minutes left. Eleven people can hear anything you say.",
        "category": "audience_choice",
        "choices": [
          {
            "text": "Shout at him from across the pitch",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Say nothing until after the match",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Jog past him and say one sentence to him only",
            "score": 3,
            "effectiveness": "most-effective"
          }
        ]
      },
      {
        "title": "Your Saturday job manager put you on the wrong rota and you're marked absent. She's on the till with six customers waiting. Your shift starts in ten minutes.",
        "category": "audience_choice",
        "choices": [
          {
            "text": "Explain at the till while the queue waits",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Wait and catch her in the stockroom",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Email her that night",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Your friend's new haircut doesn't suit her and she has just asked the whole group what they think. Four people have already said they love it. She's looking at you.",
        "category": "audience_choice",
        "choices": [
          {
            "text": "Say you love it too",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Say in front of everyone that it doesn't suit her",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Say something true and small now, and talk properly later",
            "score": 3,
            "effectiveness": "most-effective"
          }
        ]
      },
      {
        "title": "Your project partner has copied two paragraphs off a website and your name is on the front page. The teacher is at the front of the room. It's due in forty minutes.",
        "category": "audience_choice",
        "choices": [
          {
            "text": "Tell your partner quietly that you can't hand it in like that",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Tell the teacher now, in front of everyone",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Say nothing and hand it in",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Your group's deadline moved to Friday because you sorted something out privately with one member. Two other people are still working to Wednesday. You don't want to embarrass him.",
        "category": "audience_choice",
        "choices": [
          {
            "text": "Tell nobody, it's his business",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Tell the group the date moved and leave out why",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Tell the group the date moved and why",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You have two weeks to learn a piece for your grade exam. Your teacher only hears you play on Thursdays. You can play about half of it.",
        "category": "starting_early",
        "choices": [
          {
            "text": "Practise every day and play it to her in the last week",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Play it to her badly this Thursday",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Practise alone and surprise her",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "Your passport expires in five weeks and your flight is in six. The renewal site says it takes three weeks. The form is open in front of you.",
        "category": "starting_early",
        "choices": [
          {
            "text": "Fill it in now",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Do it in a fortnight, three weeks is plenty",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Pay for the fast service nearer the time",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You need a reference from your form tutor for an application due in three weeks. She teaches forty other students. She's free right now.",
        "category": "starting_early",
        "choices": [
          {
            "text": "Ask her today, with a note about what you're applying for",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Ask in week three, it only takes her an hour",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Ask a teacher who knows you less but has more time",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "You are cooking for six on Saturday and one of them can't eat dairy. It's Wednesday evening and you haven't picked the menu. The shops are open until nine.",
        "category": "starting_early",
        "choices": [
          {
            "text": "Pick the menu now and read the labels",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Decide Saturday morning, it's only one dish",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Make something you're fairly sure is safe",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      },
      {
        "title": "Your bike needs a new brake cable and you're riding to the coast in nine days. The shop takes two days and shuts on Sundays. It's Monday.",
        "category": "starting_early",
        "choices": [
          {
            "text": "Take it in this week",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Take it in two days before you go",
            "score": 1,
            "effectiveness": "less-effective"
          },
          {
            "text": "Take it in the day before",
            "score": 0,
            "effectiveness": "least-effective"
          }
        ]
      },
      {
        "title": "You finished your project draft ten days early and it's sitting in a folder. You have re-read it four times and changed two words. Your teacher runs drop-in sessions on Tuesdays.",
        "category": "starting_early",
        "choices": [
          {
            "text": "Keep polishing it yourself until it's due",
            "score": 0,
            "effectiveness": "least-effective"
          },
          {
            "text": "Take it to a Tuesday drop-in",
            "score": 3,
            "effectiveness": "most-effective"
          },
          {
            "text": "Send it to a friend to read",
            "score": 1,
            "effectiveness": "less-effective"
          }
        ]
      }
    ]
  }
};

export default MODULE_DATA;
