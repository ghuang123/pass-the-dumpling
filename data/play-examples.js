/* "Example round" for each mini game: a short, plain story of real people playing one turn,
   shown on the big screen's rules card under the picture steps (and on the rules page).
   4 beats each, every line {en, zh}. Keep lines short: the card is read from across the room.
   Loaded after room-rules.js and charades-room.js so it adds to (not replaces) those entries. */
(function () {
  var PD = window.PD = window.PD || { decks: {}, games: [], data: {} };
  PD.roomRules = PD.roomRules || {};
  var EX = {
    forehead: [
      { en: 'Dad leads. He holds his phone on his forehead. The word is DUMPLING.', zh: '爸爸当主持人，把手机举在额头上。词是“饺子”。' },
      { en: 'Mom: "We fold these at New Year!" Nai Nai: "Little purses!"', zh: '妈妈：“过年一起包的！”奶奶：“像个小钱包！”' },
      { en: 'Dad: "Dumplings!" He taps the right side. Next word!', zh: '爸爸：“饺子！”点右边。下一个词！' },
      { en: 'Time\'s up: Dad got 5 words (+5). Nai Nai gave the best clues (+1).', zh: '时间到：爸爸猜对5个（+5）。奶奶提示最好（+1）。' }
    ],
    charades: [
      { en: 'Grace leads. Only she sees the word on her phone: PANDA.', zh: 'Grace当主持人，只有她在手机上看到词：“熊猫”。' },
      { en: 'No talking! She crawls slowly, sits, and munches pretend bamboo.', zh: '不能说话！她慢慢爬，坐下，假装啃竹子。' },
      { en: 'Nai Nai shouts "Panda!" Grace taps Got it, then taps Nai Nai.', zh: '奶奶喊：“熊猫！”Grace点“猜对”，再点奶奶。' },
      { en: 'Grace +1, Nai Nai +1. Next word. The clock keeps going.', zh: 'Grace +1，奶奶 +1。下一个词，时间继续走。' }
    ],
    threeways: [
      { en: 'Everyone secretly writes a word for the bowl. Mom writes MOON.', zh: '每人秘密写一个词放进碗里。妈妈写了“月亮”。' },
      { en: 'Round 1, describe it: Dad says "Round and bright, we eat mooncakes under it." Grace: "Moon!"', zh: '第1轮，描述：爸爸说“圆圆亮亮的，吃月饼时看它。”Grace：“月亮！”' },
      { en: 'Round 2, one word only: Dad says "Mooncake." Grace remembers: "Moon!"', zh: '第2轮，只能说一个词：爸爸说“月饼”。Grace想起来：“月亮！”' },
      { en: 'Round 3, act it: Dad points up and draws a circle. "Moon!" (+2 each)', zh: '第3轮，表演：爸爸指天上画个圈。“月亮！”（各 +2）' }
    ],
    hum: [
      { en: 'Mom leads. Her phone shows a song: "Baby" by Justin Bieber.', zh: '妈妈当主持人。手机上显示：《Baby》，贾斯汀·比伯。' },
      { en: 'She hums: "Mm-mm, mm-mm, mm-mm, ohhh." No words allowed!', zh: '她哼：“嗯嗯，嗯嗯，嗯嗯，噢～”不能唱歌词！' },
      { en: 'Grace shouts "Baby!" Mom taps Got it, then taps Grace.', zh: 'Grace喊：“Baby！”妈妈点“猜对”，再点Grace。' },
      { en: 'Grace +2, Mom +1. Two more songs to go.', zh: 'Grace +2，妈妈 +1。还有两首歌。' }
    ],
    mostlikely: [
      { en: 'The big screen asks: "Who is most likely to fall asleep during a movie?"', zh: '大屏幕问：“谁最可能看电影看到睡着？”' },
      { en: 'Grace leads and secretly predicts: Dad.', zh: 'Grace当主持人，秘密预测：爸爸。' },
      { en: 'Everyone taps a name on their own phone. Nobody sees who you picked.', zh: '每人在自己的手机上点一个名字。没人知道你选了谁。' },
      { en: 'Big screen: Dad, 3 votes! Grace predicted right (+2). Everyone laughs about his snoring.', zh: '大屏幕：爸爸，3票！Grace预测对了（+2）。大家笑他打呼噜。' }
    ],
    guess: [
      { en: 'Mom leads. Question: "What\'s my go-to snack?" She secretly types: spicy chips.', zh: '妈妈当主持人。问题：“我最常吃的零食是什么？”她秘密写：辣薯片。' },
      { en: 'Everyone else guesses on their phone. Nai Nai types 辣薯片. Dad types popcorn.', zh: '其他人在手机上猜。奶奶写“辣薯片”，爸爸写“爆米花”。' },
      { en: 'Mom marks Nai Nai ✓ close enough, and Dad ✗.', zh: '妈妈给奶奶打✓差不多，爸爸打✗。' },
      { en: 'Nai Nai +2, Mom +1. Then Mom tells the story behind her answer.', zh: '奶奶 +2，妈妈 +1。然后妈妈讲讲背后的故事。' }
    ],
    funny: [
      { en: 'Dad and Grace both get the prompt: "Why is the cat staring at me?"', zh: '爸爸和Grace都拿到题目：“猫为什么一直盯着我？”' },
      { en: 'Each types an answer in secret. Grace: "It\'s waiting for you to pay rent."', zh: '两人秘密写答案。Grace：“它在等你交房租。”' },
      { en: 'The big screen shows both answers with no names. Mom and Nai Nai vote for the funnier one.', zh: '大屏幕显示两个答案，不显示名字。妈妈和奶奶投更好笑的那个。' },
      { en: 'Grace\'s answer gets both votes: +1 per vote, so Grace +2.', zh: 'Grace的答案拿到两票：每票 +1，Grace得 +2。' }
    ],
    fakefacts: [
      { en: 'Big screen: "An octopus has ____ hearts."', zh: '大屏幕：“章鱼有____颗心脏。”' },
      { en: 'Everyone types a fake answer that sounds real. Dad writes "two".', zh: '每人写一个听起来像真的假答案。爸爸写“两”。' },
      { en: 'The big screen mixes the real answer in with the fakes. Everyone picks the one they think is real.', zh: '大屏幕把真答案混进假答案里。每人选一个觉得是真的。' },
      { en: 'Mom picks "three", the real one: +2. Nai Nai picks Dad\'s "two", so Dad +1 for fooling her.', zh: '妈妈选“三”，是真的：+2。奶奶选了爸爸的“两”，爸爸骗到她 +1。' }
    ]
  };
  Object.keys(EX).forEach(function (id) {
    PD.roomRules[id] = PD.roomRules[id] || {};
    PD.roomRules[id].play = EX[id];
  });
})();
