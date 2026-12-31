/* Room rules for Act it out 比划猜词 (charades). Loads after data/room-rules.js or before it: either order works.
   {t:90} = 90 s on Normal, scaled by the Extended setting (filled in by js/views.js). {t:120} = the Classic charades clock. */
(function () {
  var PD = window.PD = window.PD || { decks: {}, games: [], data: {} };
  PD.roomRules = PD.roomRules || {};
  PD.roomRules.charades = {
    intro: [
      { en: 'Speed charades: act out as many words as you can in {t:90} seconds, with no talking. Only the actor\'s phone shows the word.', zh: '快速比划：{t:90}秒内不说话，表演越多越好。只有表演的人手机上有词。' },
      { en: 'Or Classic charades: one title or phrase (idiom, movie, song, book, saying) in {t:120} seconds, with the classic hand signals. The big screen shows the cheat sheet.', zh: '或者经典比划：{t:120}秒内用经典手势表演一个题目（成语、电影、歌曲、书或短语）。大屏幕显示手势表。' }
    ],
    steps: [
      { en: 'The leader picks Speed round or Classic charades, then a category, on their phone. Only the leader\'s phone shows the word.', zh: '主持人在手机上选“快速比划”或“经典比划”，再选类别。只有主持人的手机显示词。' },
      { en: '3-2-1, go: {t:90} seconds. Act out the word with no talking and no sounds.', zh: '倒数3-2-1，开始：{t:90}秒。不说话、不出声，把词表演出来。' },
      { en: 'Everyone else watches the leader and shouts guesses in any language.', zh: '其他人看主持人表演，用任何语言大声猜。' },
      { en: 'Someone gets it: the leader taps Got it, then picks who guessed. Mis-tap? Pick Nobody.', zh: '有人猜对：主持人点“猜对了”，再选是谁。点错了？选“没有人”。' },
      { en: 'Too hard? Skip (3 max). Talked or said the word? Foul: no points. Wrong pick? Oops undoes it.', zh: '太难？跳过（最多3次）。说话或说出了词？犯规：没有分。选错人？点“撤销”。' },
      { en: 'Classic: one title on the leader\'s phone. Show the category sign, then the word count with fingers, and tap that number: the big screen shows it.', zh: '经典比划：主持人手机上有一个题目。先比划类别，再用手指比出词数，并点一下那个数字：大屏幕会显示。' },
      { en: 'Classic: {t:120} seconds. Someone gets it: point to your nose, tap Got it and pick who. Then the big screen reveals the title.', zh: '经典比划：{t:120}秒。有人猜对：指鼻子，点“猜对了”，选是谁。然后大屏幕揭晓题目。' }
    ],
    leader: [
      { en: 'Only you see the word, on your phone. Act it out: no words, no sounds, no mouthing.', zh: '只有你的手机显示词。表演出来：不说话、不出声、不做口型。' },
      { en: 'Got it → pick who guessed. Skip up to 3. Foul if you talked. Oops takes back a wrong pick.', zh: '猜对了 → 选是谁猜的。最多跳过3次。说话了点犯规。选错了点撤销。' },
      { en: 'Classic: one title, hand signals only (your phone has the cheat sheet). One free Skip before or in the first 20 seconds.', zh: '经典比划：一个题目，只用手势（手机上有手势表）。开始前或前20秒内可以免费换一次。' }
    ],
    others: [
      { en: 'Watch the leader and shout guesses fast, English or Chinese.', zh: '看主持人表演，用中文或英文快速大声猜。' },
      { en: 'Signals: fingers for how many words, ear tug for "sounds like".', zh: '手势：伸几根手指表示几个词，拉耳朵表示“听起来像”。' },
      { en: 'Classic: the big screen shows the category, the word count and every hand signal. Shout guesses!', zh: '经典比划：大屏幕显示类别、词数和所有手势。大声猜！' }
    ],
    points: [
      { en: 'Speed round: each word guessed: +1 to the actor and +1 to whoever guessed it. Skipped or fouled words get no points.', zh: '快速比划：每猜对一个词，表演的人+1，猜对的人+1。跳过或犯规的词没有分。' },
      { en: 'Classic: guessed in time: +2 to the actor and +2 to whoever got it. Time runs out, or a foul: no points.', zh: '经典比划：时间内猜中：表演的人+2，猜中的人+2。时间到或犯规：没有分。' }
    ],
    edge: [
      { en: 'The actor talks or says the word? Tap Foul: that word is out, no points. Up to 3 fouls a turn, then use Skip.', zh: '表演的人说话或说出了词？点“犯规”：这个词作废，没有分。一次最多3次，用完后请点“跳过”。' },
      { en: 'Tapped Got it! by mistake? On the name list, pick Nobody (back to the word). Picked the wrong person? Tap Oops: the points come off.', zh: '误点了“猜对了”？在名单上选“没有人”（回到这个词）。选错了人？点“撤销”：分数会扣回来。' },
      { en: 'Two people shout it at once? The actor picks who they heard first.', zh: '两个人同时喊出来？由表演的人选先听到的那个。' },
      { en: 'Time runs out while you pick who guessed? That guess still counts.', zh: '正在选谁猜对时时间到了？这次仍然算分。' },
      { en: 'Classic: don\'t know the title? Skip, new one: free, once a turn, before or in the first 20 seconds. The clock starts over.', zh: '经典比划：不会演？“换一个”：免费，每轮一次，开始前或前20秒内。换题后重新计时。' },
      { en: 'Classic: talked, mouthed or wrote it in the air? Tap Foul and confirm: the turn ends with no points. Wrong pick? Oops on the reveal.', zh: '经典比划：说话、做口型或在空中写字？点“犯规”并确认：本轮结束，没有分。选错人？在揭晓时点“撤销”。' },
      { en: 'Classic: a Chinese idiom is 4 characters, so show 4. Act in English or Chinese and show the count for that language.', zh: '经典比划：成语是4个字，就比4。用英文或中文表演，比出那种语言的词数。' }
    ],
    short: [
      { en: 'Pick Speed or Classic, then a category, and tap Start. Only you see the word. Act it out, no sounds!', zh: '选快速或经典，再选类别，点开始。只有你看得到词。不出声，表演出来！' },
      { en: 'Got it → pick who guessed (+1 you, +1 them). Skip ×3. Foul = no points. Oops = undo.', zh: '猜对了 → 选是谁（你+1，猜中的人+1）。跳过3次。犯规没分。撤销可改。' },
      { en: 'Classic: tap the word count you show. Got it → pick who (+2 you, +2 them). One free skip in the first 20 s.', zh: '经典：点你比出的词数。猜对了 → 选是谁（你+2，猜中的人+2）。前20秒可免费换一次。' }
    ],
    role: {
      leader: { en: 'You act! The word or title shows only on your phone.', zh: '你来表演！词或题目只显示在你的手机上。' },
      others: { en: 'You guess! Watch the leader and shout your answers.', zh: '你来猜！看主持人表演，大声说出答案。' }
    }
  };
})();
