/* Room rules for Act it out 比划猜词 (charades). Loads after data/room-rules.js or before it: either order works.
   {t:90} = 90 s on Normal, scaled by the Extended setting (filled in by js/views.js). */
(function () {
  var PD = window.PD = window.PD || { decks: {}, games: [], data: {} };
  PD.roomRules = PD.roomRules || {};
  PD.roomRules.charades = {
    intro: [
      { en: 'Speed charades: act out as many words as you can in {t:90} seconds, with no talking. Only the actor\'s phone shows the word.', zh: '快速比划：{t:90}秒内不说话，表演越多越好。只有表演的人手机上有词。' }
    ],
    steps: [
      { en: 'The leader picks a category on their phone. Only the leader\'s phone shows the word.', zh: '主持人在手机上选类别。只有主持人的手机显示词。' },
      { en: '3-2-1, go: {t:90} seconds. Act out the word with no talking and no sounds.', zh: '倒数3-2-1，开始：{t:90}秒。不说话、不出声，把词表演出来。' },
      { en: 'Everyone else watches the leader and shouts guesses in any language.', zh: '其他人看主持人表演，用任何语言大声猜。' },
      { en: 'Someone gets it: the leader taps Got it, then picks who guessed. Mis-tap? Pick Nobody.', zh: '有人猜对：主持人点“猜对了”，再选是谁。点错了？选“没有人”。' },
      { en: 'Too hard? Skip (3 max). Talked or said the word? Foul: no points. Wrong pick? Oops undoes it.', zh: '太难？跳过（最多3次）。说话或说出了词？犯规：没有分。选错人？点“撤销”。' }
    ],
    leader: [
      { en: 'Only you see the word, on your phone. Act it out: no words, no sounds, no mouthing.', zh: '只有你的手机显示词。表演出来：不说话、不出声、不做口型。' },
      { en: 'Got it → pick who guessed. Skip up to 3. Foul if you talked. Oops takes back a wrong pick.', zh: '猜对了 → 选是谁猜的。最多跳过3次。说话了点犯规。选错了点撤销。' }
    ],
    others: [
      { en: 'Watch the leader and shout guesses fast, English or Chinese.', zh: '看主持人表演，用中文或英文快速大声猜。' },
      { en: 'Signals: fingers for how many words, ear tug for "sounds like".', zh: '手势：伸几根手指表示几个词，拉耳朵表示“听起来像”。' }
    ],
    edge: [
      { en: 'The actor talks or says the word? Tap Foul 犯规: that word is out, no points. Up to 3 fouls a turn, then use Skip.', zh: '表演的人说话或说出了词？点“犯规”：这个词作废，没有分。一次最多3次，用完后请点“跳过”。' },
      { en: 'Tapped Got it! by mistake? On the name list, pick Nobody (back to the word). Picked the wrong person? Tap Oops 撤销: the points come off.', zh: '误点了“猜对了”？在名单上选“没有人”（回到这个词）。选错了人？点“撤销”：分数会扣回来。' },
      { en: 'Two people shout it at once? The actor picks who they heard first.', zh: '两个人同时喊出来？由表演的人选先听到的那个。' },
      { en: 'Time runs out while you pick who guessed? That guess still counts.', zh: '正在选谁猜对时时间到了？这次仍然算分。' }
    ],
    short: [
      { en: 'Pick a category, tap Start. Only you see the word. Act it out, no sounds!', zh: '选类别，点开始。只有你看得到词。不出声，表演出来！' },
      { en: 'Got it → pick who guessed (+1 you, +1 them). Skip ×3. Foul = no points. Oops = undo.', zh: '猜对了 → 选是谁（你+1，猜中的人+1）。跳过3次。犯规没分。撤销可改。' }
    ],
    role: {
      leader: { en: 'You act! The word shows only on your phone.', zh: '你来表演！词只显示在你的手机上。' },
      others: { en: 'You guess! Watch the leader and shout your answers.', zh: '你来猜！看主持人表演，大声说出答案。' }
    }
  };
})();
