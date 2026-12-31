/* Rules cards v2 for each mini game.
   Every line is bilingual {en, zh}. Sections (shown in this order on the rules card):
   intro (what it is + why it's fun), steps (how a turn goes), leader, others, dont, example,
   points, win (how to score the most), edge ("What if…" rulings). */
(function(){
  var PD = window.PD = window.PD || {decks:{},games:[],data:{}};
  PD.rules = PD.rules || {};

  PD.rules.forehead = {
    intro: [
      {en:'Like Heads Up: the leader holds the phone to their forehead and can\'t see the word. Everyone else shouts clues!', zh:'就像“头顶猜词”：主持人把手机举在额头上，看不到词，其他人大声给提示！'},
      {en:'The fun is the happy chaos: everyone clueing at once, racing a 60-second clock.', zh:'好玩在于热闹：大家抢着给提示，和60秒赛跑。'}
    ],
    steps: [
      {en:'The leader picks a category.', zh:'主持人选一个类别。'},
      {en:'Hold the phone on your forehead, screen facing out. 3-2-1, go: 60 seconds.', zh:'把手机举在额头上，屏幕朝外。倒数3-2-1，开始：60秒。'},
      {en:'Everyone else gives clues at the same time.', zh:'其他人同时给提示。'},
      {en:'Leader: tap the RIGHT side (GOT IT 猜对) when you get it, the LEFT side (PASS 跳过) to pass.', zh:'主持人：猜对点右边（“猜对”），跳过点左边（“跳过”）。'},
      {en:'Time\'s up: check the list together. Wrong tap on the last word? Fix it with Undo 撤销.', zh:'时间到：大家一起看清单。点错了用“撤销”按钮改最后一个词。'},
      {en:'The leader picks who gave the best clues.', zh:'主持人选出提示给得最好的人。'}
    ],
    leader: [
      {en:'Hold the phone on your forehead, screen facing out. Don\'t peek!', zh:'把手机举在额头上，屏幕朝外。不许偷看！'},
      {en:'Listen to the clues and shout your guess. Any language is fine.', zh:'听大家的提示，大声说出答案。中文英文都可以。'},
      {en:'Got it? Tap the RIGHT side (GOT IT 猜对). Stuck? Tap the LEFT side (PASS 跳过) for a new word.', zh:'猜对了点右边（“猜对”）。猜不出来点左边（“跳过”），换下一个词。'}
    ],
    others: [
      {en:'Everyone gives clues at once: describe it, act it out, or make its sound.', zh:'大家一起给提示：可以描述、比划，或者学它的声音。'},
      {en:'Say what it looks like, where you find it, or what you do with it.', zh:'可以说它长什么样、在哪里能找到、用来做什么。'},
      {en:'Stuck on words? Act it out or hum its theme song.', zh:'说不出来？可以比划，或者哼它的主题曲。'}
    ],
    dont: [
      {en:'Don\'t say the word or any part of it.', zh:'不能说出这个词，也不能说其中的一部分。'},
      {en:'No rhymes and no "sounds like…" clues.', zh:'不能押韵，也不能说“听起来像……”。'},
      {en:'Don\'t spell it or say its first letter.', zh:'不能拼写，也不能说第一个字母。'},
      {en:'Don\'t just translate it, like saying 饺子 for Dumplings.', zh:'不能直接翻译，比如答案是Dumplings就说“饺子”。'},
      {en:'Don\'t point at the thing if it\'s in the room.', zh:'如果东西就在房间里，不能用手指它。'}
    ],
    example: {en:'Dumplings → "We fold these at New Year. They look like little purses!"', zh:'饺子 → “过年的时候我们一起包，长得像小钱包！”'},
    points: [
      {en:'+1 to the leader for every word guessed in 60 seconds.', zh:'60秒内每猜对一个词，主持人 +1 分。'},
      {en:'Passing costs nothing.', zh:'跳过不扣分。'},
      {en:'Family bonus: the leader picks the best clue giver, +1 to them.', zh:'家庭奖励：主持人选出提示最好的人，那个人 +1 分。'}
    ],
    win: [
      {en:'Guess as many words as you can in 60 seconds. Clue givers: be the clearest to win the +1.', zh:'60秒内猜对越多越好。给提示的人：提示最清楚的人赢 +1 分。'}
    ],
    edge: [
      {en:'Someone says the word? Pass it. That card doesn\'t count.', zh:'有人说出了这个词？跳过，这张不算分。'},
      {en:'Tapped the wrong side? On the time\'s-up screen, tap Undo 撤销 to switch the last word.', zh:'点错边了？在“时间到”页面点“撤销”，把最后一个词改过来。'},
      {en:'Time runs out mid-guess? The word on screen at the buzzer doesn\'t count.', zh:'猜到一半时间到了？铃响时屏幕上的词不算。'},
      {en:'Nobody can get it? Pass and keep going. More words = more chances.', zh:'大家都猜不出来？跳过继续，词越多机会越多。'},
      {en:'Leader peeked at the screen? Pass that word.', zh:'主持人偷看了屏幕？这个词跳过。'}
    ]
  };

  PD.rules.charades = {
    intro: [
      {en:'Speed charades: act out as many words as you can in 90 seconds, with no talking.', zh:'快速比划猜词：90秒内不说话，表演越多越好。'},
      {en:'The fun is the silly acting and everyone shouting guesses at once.', zh:'好玩在于搞笑的表演，和大家一起抢着猜。'}
    ],
    steps: [
      {en:'The leader picks a category. Only the leader looks at the screen.', zh:'主持人选一个类别。只有主持人看屏幕。'},
      {en:'3-2-1, go: act out the word with no sounds.', zh:'倒数3-2-1，开始：不出声，把词表演出来。'},
      {en:'Everyone else shouts guesses in English or Chinese.', zh:'其他人用中文或英文大声猜。'},
      {en:'Someone gets it: tap Got it! 猜对了, then pick who guessed.', zh:'有人猜对了：点“猜对了”，再选是谁猜对的。'},
      {en:'Too hard? Tap Skip 跳过 (3 max). Broke a rule? Tap Foul 犯规 (3 max).', zh:'太难了？点“跳过”（最多3次）。犯规了？点“犯规”（最多3次）。'},
      {en:'When time\'s up, see the list and the points.', zh:'时间到后，看清单和得分。'}
    ],
    leader: [
      {en:'Only you look at the screen. Act out the word with no talking.', zh:'只有你看屏幕。不说话，把这个词表演出来。'},
      {en:'When someone gets it, tap Got it! 猜对了 and pick who guessed.', zh:'有人猜对了，点“猜对了”，再选是谁猜对的。'},
      {en:'Too hard? Tap Skip 跳过. You can skip up to 3 words.', zh:'太难了？点“跳过”，最多可以跳过3个词。'}
    ],
    others: [
      {en:'Watch closely and shout guesses in English or Chinese.', zh:'仔细看，用中文或英文大声猜。'},
      {en:'Guess lots of things fast. Close guesses help the actor.', zh:'快速多猜几个。猜得接近也能帮表演的人。'},
      {en:'Watch for signals: fingers for how many words, ear tug for "sounds like".', zh:'注意手势：伸几根手指表示几个词，拉耳朵表示“听起来像”。'}
    ],
    dont: [
      {en:'Actor: no words, no sounds, no mouthing words.', zh:'表演的人：不能说话、不能出声、不能做口型。'},
      {en:'No spelling letters in the air or with your hands.', zh:'不能在空中或用手比划字母或写字。'},
      {en:'No pointing at things in the room.', zh:'不能指房间里的东西。'}
    ],
    example: {en:'Panda → walk slowly on all fours, sit, then munch on pretend bamboo.', zh:'熊猫 → 慢慢地四脚爬，坐下来，假装啃竹子。'},
    points: [
      {en:'Each word guessed: +1 to the actor and +1 to whoever guessed it.', zh:'每猜对一个词：表演的人 +1 分，猜对的人 +1 分。'},
      {en:'Skipped or fouled words get no points.', zh:'跳过或犯规的词没有分。'}
    ],
    win: [
      {en:'Actor: get through as many words as you can. Guessers: shout first to grab the point.', zh:'表演的人：表演越多越好。猜的人：抢先喊出答案就能得分。'}
    ],
    edge: [
      {en:'The actor talks or says the word? Tap Foul 犯规: that card is out, no points. It doesn\'t use a skip. Up to 3 fouls a turn, then use Skip 跳过.', zh:'表演的人说话或说出了词？点“犯规”：这张作废，没有分，不算跳过次数。一次表演最多3次，用完后请点“跳过”。'},
      {en:'Tapped Got it! by mistake? On the name list, pick Oops, nobody. Picked the wrong person? Tap Oops, undo 撤销: the points come off.', zh:'误点了“猜对了”？在名单上选“没人猜到”。选错了人？点“撤销”：分数会扣回来。'},
      {en:'Two people shout it at once? The actor picks who they heard first.', zh:'两个人同时喊出来？由表演的人选先听到的那个。'},
      {en:'Time runs out while you pick who guessed? That guess still counts.', zh:'正在选谁猜对时时间到了？这次仍然算分。'},
      {en:'Foul 犯规 is for broken rules only, not for hard words. Use Skip 跳过 for those.', zh:'“犯规”只用于违反规则，不是用来换难词的。难词请用“跳过”。'}
    ]
  };

  PD.rules.threeways = {
    intro: [
      {en:'Like Monikers or Fishbowl: the same 5 words come back for 3 rounds, and each round the clues get harder.', zh:'就像“猜名人”游戏：同样的5个词出现三轮，每轮提示方式越来越难。'},
      {en:'The fun is the inside jokes: round 1 clues become shortcuts in rounds 2 and 3.', zh:'好玩在于“自家梗”：第1轮的提示，到第2、3轮就成了暗号。'}
    ],
    steps: [
      {en:'The leader picks a category. The game draws 5 words. Only the leader looks.', zh:'主持人选一个类别，游戏抽出5个词。只有主持人能看。'},
      {en:'Round 1 (40 seconds): describe each word without saying it.', zh:'第1轮（40秒）：描述每个词，不能说出这个词。'},
      {en:'Round 2 (40 seconds): give just ONE word as a clue.', zh:'第2轮（40秒）：只能说一个词作为提示。'},
      {en:'Round 3 (40 seconds): act it out, no talking.', zh:'第3轮（40秒）：只能表演，不能说话。'},
      {en:'Tap Got it! 猜对了 and pick who guessed. Skip 跳过 sends a word to the back.', zh:'猜对了点“猜对了”并选是谁。点“跳过”，这个词会排到后面。'},
      {en:'After round 3, see which words got guessed in each round.', zh:'第3轮结束后，看看每轮猜对了哪些词。'}
    ],
    leader: [
      {en:'You give clues for the same 5 words, 3 rounds in a row.', zh:'同样的5个词，你要连续给三轮提示。'},
      {en:'Round 1: describe it. Round 2: say just ONE word. Round 3: act it out.', zh:'第1轮：描述。第2轮：只说一个词。第3轮：只能表演。'},
      {en:'Tap Got it! 猜对了 and pick who guessed. Skip 跳过 sends a word to the back.', zh:'猜对了点“猜对了”并选是谁。点“跳过”，这个词会排到后面。'}
    ],
    others: [
      {en:'Shout guesses in any language. 40 seconds per round.', zh:'用任何语言大声猜。每轮40秒。'},
      {en:'Remember the words and clues! They come back in rounds 2 and 3.', zh:'记住这些词和提示！第2轮和第3轮还会再出现。'},
      {en:'In round 2, think back to what the leader said in round 1.', zh:'第2轮时，想想第1轮给过什么提示。'}
    ],
    dont: [
      {en:'Round 1: don\'t say the word, spell it, or just translate it.', zh:'第1轮：不能说出这个词、不能拼写、不能直接翻译。'},
      {en:'Round 2: only one word. No extra words, no acting.', zh:'第2轮：只能说一个词，不能多说，也不能比划。'},
      {en:'Round 3: no talking, no sounds, no pointing at things in the room.', zh:'第3轮：不能说话、不能出声、不能指房间里的东西。'}
    ],
    example: {en:'Moon → R1: "Round, bright, we eat mooncakes and look at it." R2: "Mooncake." R3: point up and make a circle.', zh:'月亮 → 第1轮：“圆圆的、亮亮的，中秋节边吃月饼边看。”第2轮：“月饼。”第3轮：指着天上画个圆。'},
    points: [
      {en:'Rounds 1 and 2: each guess is +1 to the leader and +1 to the guesser.', zh:'第1、2轮：每猜对一个，给提示的人 +1，猜对的人 +1。'},
      {en:'Round 3: each guess is +2 to the leader and +2 to the guesser.', zh:'第3轮：每猜对一个，给提示的人 +2，猜对的人 +2。'},
      {en:'Guess all 5 words in a round: +2 bonus for the leader.', zh:'一轮里5个词全猜对：给提示的人再加2分。'}
    ],
    win: [
      {en:'Get the most guesses over 3 rounds. Round 3 counts double, and clearing all 5 earns the bonus.', zh:'三轮里猜对越多越好。第3轮分数加倍，5个全猜对还有奖励。'}
    ],
    edge: [
      {en:'The leader says the word or breaks the round\'s rule? Tap Foul 犯规: that word is out for this round, no points. Up to 3 fouls over the 3 rounds, then use Skip 跳过.', zh:'主持人说出了词或违反了本轮规则？点“犯规”：这个词本轮作废，没有分。三轮加起来最多3次，用完后请点“跳过”。'},
      {en:'Tapped Got it! by mistake? On the name list, pick Oops, nobody. Already picked someone? Tap Oops, undo 撤销: the points come off and the word goes back in.', zh:'误点了“猜对了”？在名单上选“没人猜到”。已经选了人？点“撤销”：分数扣回，这个词放回去。'},
      {en:'Time runs out while you pick who guessed? That guess still counts. If it was the 5th word, the +2 all-clear bonus counts too.', zh:'正在选谁猜对时时间到了？这次仍然算分。如果是第5个词，全部猜对的2分奖励也算。'},
      {en:'In round 2, use the same one-word clue every time a word comes back.', zh:'第2轮里，同一个词再出现时，要用同一个提示词。'},
      {en:'Nobody gets a word? It just stays ✗ for that round. Try again next round!', zh:'某个词没人猜出来？本轮就记 ✗，下一轮再试！'}
    ]
  };

  PD.rules.hum = {
    intro: [
      {en:'Hum a song, no words, and the family races to name it.', zh:'只哼不唱，全家抢着说出歌名。'},
      {en:'The fun is the funny humming and the "oh, THAT song!" moment.', zh:'好玩在于搞笑的哼歌，和“啊，原来是这首！”的那一刻。'}
    ],
    steps: [
      {en:'The leader picks a music era. 3 songs, 40 seconds each.', zh:'主持人选一个年代。一共3首歌，每首40秒。'},
      {en:'Only the leader looks at the song card.', zh:'只有主持人看歌名卡。'},
      {en:'Don\'t know it? Tap Swap 换一首 (once per song) for a different one.', zh:'不会这首？点“换一首”（每首歌一次）。'},
      {en:'Hum or whistle. Everyone else shouts the title.', zh:'哼或吹口哨。其他人大声说出歌名。'},
      {en:'Stuck? Tap Hint 提示, then you may say the singer\'s name.', zh:'卡住了？点“提示”，然后可以说歌手名字。'},
      {en:'Got it: tap Got it! 猜对了, pick who, then add +1 if they also named the singer.', zh:'猜对了：点“猜对了”，选是谁；如果还说出了歌手，再 +1。'}
    ],
    leader: [
      {en:'Only you look. Hum or whistle the song for everyone. 3 songs, 40 seconds each.', zh:'只有你能看。把歌哼出来或用口哨吹出来。一共3首，每首40秒。'},
      {en:'Start with the most famous part, like the chorus.', zh:'从最有名的部分开始，比如副歌。'},
      {en:'Nobody close? Tap Hint 提示, then you may say the singer\'s name.', zh:'大家都猜不到？点“提示”，然后就可以说歌手的名字。'}
    ],
    others: [
      {en:'Shout the song title. English or Chinese title both count.', zh:'大声说出歌名。中文歌名或英文歌名都算。'},
      {en:'Name the singer too for a bonus point!', zh:'同时说出歌手，可以多得1分！'},
      {en:'Think about the era on screen: 2000s pop, Mandopop, throwbacks…', zh:'想想选的是哪个年代：2000年代流行、华语流行、怀旧金曲……'}
    ],
    dont: [
      {en:'No singing words or lyrics. Just hum, "la la", or whistle.', zh:'不能唱歌词。只能哼、唱“啦啦啦”或吹口哨。'},
      {en:'Don\'t say the singer\'s name until Hint is tapped.', zh:'没点“提示”之前，不能说歌手的名字。'},
      {en:'Don\'t act out the title. Only the music counts.', zh:'不能比划歌名，只能靠旋律。'}
    ],
    example: {en:'"Baby" (Justin Bieber) → hum the "baby, baby, baby, ohhh" chorus as "mm-mm, mm-mm, mm-mm, ohhh".', zh:'《Baby》（贾斯汀·比伯）→ 把“baby, baby, baby, ohhh”那段哼成“嗯嗯，嗯嗯，嗯嗯，哦～”。'},
    points: [
      {en:'Guess the title: +2 to the guesser and +1 to the hummer.', zh:'猜出歌名：猜对的人 +2，哼歌的人 +1。'},
      {en:'After a Hint: +1 to the guesser and +1 to the hummer.', zh:'用了提示之后：猜对的人 +1，哼歌的人 +1。'},
      {en:'Named the singer too (before any Hint): +1 more to the guesser.', zh:'还说出了歌手（没用提示时）：猜对的人再 +1。'},
      {en:'Skipped or missed songs get no points.', zh:'跳过或没猜出来的歌没有分。'}
    ],
    win: [
      {en:'Name the most songs, fast, before any hint. Title plus singer is worth +3.', zh:'在提示之前抢先猜出最多的歌。歌名加歌手一共 +3 分。'}
    ],
    edge: [
      {en:'Two people shout it at once? The hummer picks who was first.', zh:'两个人同时喊出来？由哼歌的人选谁先说的。'},
      {en:'Nobody gets it in 40 seconds? No points. On to the next song.', zh:'40秒没人猜出来？没有分，下一首。'},
      {en:'Tapped Got it! by mistake? Pick Nobody yet · keep humming: the clock picks up where it stopped. Picked the wrong person? Tap Oops, undo 撤销: the points come off.', zh:'误点了“猜对了”？选“还没人猜到”：计时从停下的地方继续。选错了人？点“撤销”：分数会扣回来。'},
      {en:'Swapped and still don\'t know it? Tap Skip 跳过. That uses up the song.', zh:'换了还是不会？点“跳过”，这首就用掉了。'},
      {en:'The hummer sang a real word? That song is out: tap Skip 跳过.', zh:'哼歌的人唱出了歌词？这首作废：点“跳过”。'}
    ]
  };

  PD.rules.mostlikely = {
    intro: [
      {en:'"Who is most likely to…?" Everyone votes in secret, then the counts are revealed.', zh:'“谁最可能……？”大家秘密投票，然后揭晓票数。'},
      {en:'The fun is the big reveal and the family stories it starts.', zh:'好玩在于揭晓的那一刻，还有大家想起的家庭故事。'}
    ],
    steps: [
      {en:'The leader reads the question out loud.', zh:'主持人把问题大声读出来。'},
      {en:'The leader secretly predicts who will get the most votes.', zh:'主持人偷偷预测谁会得到最多票。'},
      {en:'Pass the phone: everyone taps one name in secret. The leader votes last.', zh:'传手机：每人秘密点一个名字。主持人最后投。'},
      {en:'Reveal: bars show how many votes each person got. Not who voted for whom.', zh:'揭晓：只显示每人得了几票，不显示谁投了谁。'},
      {en:'Points go to everyone who voted for the top person.', zh:'投给得票最多的人，都能得分。'}
    ],
    leader: [
      {en:'Read the question out loud for everyone.', zh:'把问题大声读给大家听。'},
      {en:'In secret, predict who will get the most votes. Don\'t tell!', zh:'偷偷预测谁会得到最多票。不要说出来！'},
      {en:'Then you vote too, last.', zh:'然后你也要投票，最后一个投。'}
    ],
    others: [
      {en:'When the phone comes to you, tap one name. You can even pick yourself.', zh:'手机传到你手上时，点一个名字。也可以选自己。'},
      {en:'Vote honestly: who would REALLY do this? Think about real stories.', zh:'诚实投票：谁真的最可能这样做？想想真实发生过的事。'},
      {en:'Want points? Vote for who you think most people will pick.', zh:'想得分？投给你觉得大多数人会选的那个人。'}
    ],
    dont: [
      {en:'Don\'t peek at the screen when someone else votes.', zh:'别人投票的时候，不要偷看屏幕。'},
      {en:'Don\'t tell anyone who you voted for until the reveal.', zh:'揭晓之前，不要告诉别人你投了谁。'},
      {en:'Keep it kind. It\'s all in fun, no hurt feelings!', zh:'要友善哦。这只是好玩，别伤感情！'}
    ],
    example: {en:'"Who is most likely to fall asleep during a movie?" → everyone remembers Grandpa snoring last Sunday…', zh:'“谁最可能看电影看到睡着？” → 大家都想起上周日爷爷打呼噜……'},
    points: [
      {en:'+1 to everyone who voted for the person with the most votes.', zh:'投给得票最多的人，每人 +1 分。'},
      {en:'Leader predicted right: +2. In a tie, any tied person counts.', zh:'预测对了：主持人 +2 分。平票时，选中其中任何一人都算对。'}
    ],
    win: [
      {en:'Think like the family: vote for who most people will pick. Leader: nail the prediction for +2.', zh:'跟大家想的一样：投给大多数人会选的人。主持人：预测准了 +2 分。'}
    ],
    edge: [
      {en:'Tie at the top? Everyone tied is a winner, so votes for any of them score.', zh:'最高票平票？平票的人都算赢，投给其中任何一人都得分。'},
      {en:'Can I vote for myself? Yes!', zh:'可以投自己吗？可以！'},
      {en:'Who voted for me? The reveal shows counts only. The points list does show who voted with the crowd.', zh:'谁投了我？揭晓只显示票数。不过得分名单会显示谁投中了最高票。'},
      {en:'Tapped the wrong name? Votes are final once saved, so take a breath before you tap.', zh:'点错名字了？投票保存后就不能改，点之前想一想。'}
    ]
  };

  PD.rules.guess = {
    intro: [
      {en:'How well does your family know you? The leader answers 3 questions in secret, and everyone guesses the answers.', zh:'家人有多了解你？主持人秘密回答3个问题，大家来猜答案。'},
      {en:'Like the Newlywed Game, for the whole family. The fun is the stories behind the answers.', zh:'像“新婚夫妻游戏”，全家都能玩。好玩在于每个答案背后的故事。'}
    ],
    steps: [
      {en:'Others look away. The leader answers 3 questions in secret.', zh:'其他人先别看。主持人秘密回答3个问题。'},
      {en:'None of the answers fit? The leader picks Something else.', zh:'没有合适的答案？主持人选“其他”。'},
      {en:'Pass the phone: each player guesses all 3 of the leader\'s answers.', zh:'传手机：每人猜主持人的3个答案。'},
      {en:'Reveal, one question at a time: who matched the leader?', zh:'一题一题揭晓：谁猜中了主持人的答案？'},
      {en:'The leader tells the story behind each answer.', zh:'主持人讲讲每个答案背后的故事。'}
    ],
    leader: [
      {en:'Others look away. Read each question and tap YOUR true answer.', zh:'其他人先别看。读每个问题，选出你真正的答案。'},
      {en:'Be honest! None fit? Tap Something else 其他 and tell us at the reveal.', zh:'要诚实！都不对？点“其他”，揭晓时告诉大家。'},
      {en:'After each reveal, tell the story behind your answer.', zh:'每题揭晓后，讲讲你为什么选这个答案。'}
    ],
    others: [
      {en:'In secret, tap what you think the leader picked, for all 3 questions.', zh:'偷偷选出你觉得主持人会选的答案，3题都要选。'},
      {en:'Think about the leader, not yourself. What would THEY say?', zh:'想想主持人，而不是你自己。主持人会怎么回答？'},
      {en:'Use what you know: their habits, favorite foods, past trips.', zh:'用你对他们的了解：习惯、爱吃的东西、去过的地方。'}
    ],
    dont: [
      {en:'No talking while people pick in secret.', zh:'别人秘密选的时候不要说话。'},
      {en:'Don\'t peek at anyone else\'s screen.', zh:'不要偷看别人的选择。'},
      {en:'Leader: no hints or faces to give it away!', zh:'主持人：不能给提示，也不能用表情暗示！'}
    ],
    example: {en:'"Best breakfast?" Mom picks Congee. Grandma guesses Congee too: +1 each!', zh:'“最好吃的早餐？”妈妈选了粥。奶奶也猜粥：各 +1 分！'},
    points: [
      {en:'Each question: +1 to each person who matches the leader\'s answer.', zh:'每一题：猜中主持人答案的人，每人 +1 分。'},
      {en:'Leader: +1 for each match, up to +3 per question.', zh:'主持人：每有一个人猜中 +1 分，每题最多 +3 分。'},
      {en:'Leader picked Something else: no points for that question.', zh:'主持人选了“其他”：这一题没有分。'}
    ],
    win: [
      {en:'Guessers: know the leader best and match all 3. Leader: answer honestly so your family can match you.', zh:'猜的人：最了解主持人，3题全中。主持人：诚实回答，家人才猜得中。'}
    ],
    edge: [
      {en:'None of the 4 answers fit? The leader picks Something else and tells the real answer. No points that question.', zh:'4个答案都不对？主持人选“其他”，说出真正的答案。这一题没有分。'},
      {en:'Nobody matches? No points that question, for anyone.', zh:'没人猜中？这一题大家都没有分。'},
      {en:'Tapped the wrong answer? Answers are final once saved, so check before you tap.', zh:'点错了？答案保存后不能改，点之前看清楚。'},
      {en:'Disagree with the leader\'s answer? The leader\'s answer is final. It\'s their life!', zh:'不同意主持人的答案？以主持人为准，毕竟是主持人自己的事！'}
    ]
  };

  PD.rules.funny = {
    intro: [
      {en:'Like Quiplash: two players write a funny answer to the same prompt. Everyone else votes, without knowing who wrote what.', zh:'就像“妙语连珠”：两个人给同一个题目写搞笑答案，其他人不知道是谁写的，投票选更好笑的。'},
      {en:'The fun is reading the answers out loud and the surprise of who wrote which.', zh:'好玩在于大声读答案，还有揭晓作者时的惊喜。'}
    ],
    steps: [
      {en:'The writers are the leader and one random player. Read the prompt.', zh:'写的人是主持人和随机一位玩家。先读题目。'},
      {en:'Pass the phone: each writer types an answer in secret.', zh:'传手机：两位作者秘密写答案。'},
      {en:'Pass again: everyone else taps the funnier answer in secret.', zh:'再传手机：其他人秘密点更好笑的答案。'},
      {en:'Reveal: the votes, then who wrote what.', zh:'揭晓：先看票数，再看是谁写的。'}
    ],
    leader: [
      {en:'Two writers: the leader and one more player. Read the prompt.', zh:'两个人写：主持人和另一位玩家。先读题目。'},
      {en:'In secret, type the funniest short answer you can, in English or Chinese.', zh:'偷偷写一个最搞笑的简短答案，中文英文都可以。'},
      {en:'Short is funnier! Surprise people with something silly.', zh:'越短越好笑！写点意想不到的傻话。'}
    ],
    others: [
      {en:'Voters: you don\'t know who wrote which answer.', zh:'投票的人：你不知道哪个答案是谁写的。'},
      {en:'When the phone comes to you, tap the answer that made you laugh more.', zh:'手机传到你手上时，点让你笑得更厉害的那个答案。'},
      {en:'Read both answers out loud first. It makes them funnier!', zh:'先把两个答案大声读出来，更好笑！'}
    ],
    dont: [
      {en:'No mean jokes about people at the table.', zh:'不能拿在场的人开刻薄的玩笑。'},
      {en:'Keep it family friendly for kids and grandparents.', zh:'内容要适合全家，小孩和老人都能看。'},
      {en:'Vote for the funniest answer, not your favorite person.', zh:'投最好笑的答案，不是投你最喜欢的人。'},
      {en:'Writers: don\'t say which answer is yours.', zh:'写的人：不要说哪个答案是你写的。'}
    ],
    example: {en:'"Why is the cat staring at me?" → "It\'s waiting for you to pay rent."', zh:'“猫为什么一直盯着我？” → “它在等你交房租。”'},
    points: [
      {en:'Writers get +1 for every vote their answer gets.', zh:'写的人：答案每得一票 +1 分。'},
      {en:'Get every vote, with 2 or more voters: +2 sweep bonus.', zh:'至少2人投票，且拿到全部的票：额外 +2 分。'},
      {en:'Used Need an idea? 没灵感？ without changing it: half points, rounded down.', zh:'用了“没灵感？”而且没改：分数减半，向下取整。'}
    ],
    win: [
      {en:'Make the most people laugh: every vote is +1, and a clean sweep adds +2.', zh:'逗笑最多的人：每一票 +1，全票再加 +2。'}
    ],
    edge: [
      {en:'Both writers wrote the same thing? Jinx! Nobody scores and there\'s no vote.', zh:'两人写的一模一样？撞答案！都没有分，也不用投票。'},
      {en:'Used Need an idea? If you don\'t change it, it earns half points. Change it and it\'s all yours.', zh:'用了“没灵感？”？不改的话只得一半分。改过就算你自己的。'},
      {en:'Votes tied? Both writers keep their votes. No bonus.', zh:'平票？两人各得自己的票数，没有奖励。'},
      {en:'Only one voter? No sweep bonus. It needs 2 or more voters.', zh:'只有一个人投票？没有全票奖励，至少要2人投票。'}
    ]
  };

  PD.rules.fakefacts = {
    intro: [
      {en:'Like Fibbage: everyone writes a believable fake answer to a strange-but-true fact, then tries to spot the real one.', zh:'就像“谎言大师”：每人给一个奇怪但真实的冷知识编一个假答案，然后找出真答案。'},
      {en:'The fun is fooling your family with a fake that sounds totally real.', zh:'好玩在于用一个听起来很真的假答案骗到家人。'}
    ],
    steps: [
      {en:'The leader reads the fact with a blank out loud.', zh:'主持人大声读出带空格的冷知识。'},
      {en:'Pass the phone: everyone writes a fake answer in secret. With 6+ players, 4 or 5 writers take turns so it stays quick.', zh:'传手机：每人秘密写一个假答案。6人以上时，每次轮流由4到5人来写，节奏更快。'},
      {en:'Stuck? Tap Lie for me 帮我编 to fill in one of the game\'s fakes.', zh:'想不出来？点“帮我编”，用游戏写好的一个假答案。'},
      {en:'With only a few fakes, the game adds 1 or 2 of its own.', zh:'假答案太少时，游戏会自己加1到2个。'},
      {en:'Pass again: everyone (writers or not) picks the answer they think is real.', zh:'再传手机：所有人（写没写都一样）选出自己觉得是真的答案。'},
      {en:'Reveal: each fake and who it fooled, then the real answer.', zh:'揭晓：每个假答案骗到了谁，最后是真答案。'}
    ],
    leader: [
      {en:'Read the fact out loud, blank and all. You don\'t know the answer either!', zh:'把带空格的冷知识大声读出来。你也不知道答案！'},
      {en:'Then write a FAKE answer in secret, like everyone else (if you\'re a writer this turn).', zh:'然后和大家一样，偷偷写一个假答案（如果这次轮到你写）。'},
      {en:'Last, pick the answer you think is REAL.', zh:'最后，选出你觉得是真的答案。'}
    ],
    others: [
      {en:'Make your fake believable, like a real fact would sound.', zh:'假答案要写得像真的一样。'},
      {en:'Match the style: a number for a number, a place for a place.', zh:'跟题目配合：问数字就写数字，问地方就写地方。'},
      {en:'Keep it short. English or Chinese both work.', zh:'写短一点。中文英文都可以。'}
    ],
    dont: [
      {en:'Don\'t write the real answer if you know it. Write a fake!', zh:'就算你知道真答案，也不要写出来。要写假的！'},
      {en:'You can\'t pick your own fake answer.', zh:'不能选自己写的假答案。'},
      {en:'No peeking or talking while others write or pick.', zh:'别人写或选的时候，不要偷看也不要说话。'}
    ],
    example: {en:'"An octopus has ____ hearts." Fake: "two" (sounds real!). Real: "three".', zh:'“章鱼有____颗心脏。” 假答案：“两”（听起来很像真的！）。真答案：“三”。'},
    points: [
      {en:'Pick the real answer: +2.', zh:'选中真答案：+2 分。'},
      {en:'Your fake fools someone: +1 for each person fooled.', zh:'你的假答案骗到别人：每骗到一个人 +1 分。'},
      {en:'Typing the real answer earns nothing. Write a fake instead.', zh:'写出真答案没有分，要改写一个假的。'},
      {en:'Used Lie for me? That fake is yours: +1 for each person it fools.', zh:'用了“帮我编”？那个假答案就算你的：每骗到一个人 +1 分。'}
    ],
    win: [
      {en:'Spot the truth (+2) AND write a fake that fools lots of people (+1 each).', zh:'既要找出真答案（+2），又要写出能骗到很多人的假答案（每人 +1）。'}
    ],
    edge: [
      {en:'Typed the real answer? No points. The game asks you for a different fake.', zh:'写出了真答案？没有分，游戏会请你换一个假答案。'},
      {en:'Two people wrote the same fake? It shows once, and both get the points.', zh:'两人写了同样的假答案？只显示一次，两人都得分。'},
      {en:'Picked the game\'s own fake? No points, but no penalty either.', zh:'选中了游戏自己写的假答案？没有分，也不扣分。'},
      {en:'Not a writer this turn? You still pick, and finding the real answer is still +2.', zh:'这次没轮到你写？照样要选，找出真答案一样 +2 分。'},
      {en:'Nobody found the real answer? Then only the fakers score this time.', zh:'没人找出真答案？那这次只有写假答案的人得分。'}
    ]
  };

  // Overall "How to play" screen (Home → How to play 怎么玩).
  PD.rules.overview = {
    what: [
      {en:'Pass the Dumpling is a pass-the-phone party game for the whole family. One phone, 3 to 12 players.', zh:'传饺子是全家一起玩的传手机派对游戏。一部手机，3到12人。'},
      {en:'Every screen is in English and Chinese, so grandparents and kids can all play.', zh:'每个画面都有中英文，爷爷奶奶和小朋友都能玩。'}
    ],
    flow: [
      {en:'Add everyone and sit in that order. The phone passes around the table.', zh:'输入每个人的名字，按顺序坐好。手机沿着桌子传。'},
      {en:'Everyone leads once (twice if you pick 2 laps). Each turn is about 2 minutes.', zh:'每人当一次主持人（选两轮就当两次）。每轮大约2分钟。'},
      {en:'On your turn, spin for a random mini game (or choose one), read its rules card, then lead it.', zh:'轮到你时，转一转抽一个小游戏（或自己选一个），看规则卡，然后主持。'},
      {en:'Halfway: a New Year reflection. Everyone who shares gets a point.', zh:'进行到一半：新年回顾。分享的人都得1分。'},
      {en:'At the end: everyone writes a secret lantern wish, then we crown the Dumpling King.', zh:'最后：每人写一个秘密许愿灯，然后选出“饺子王”。'}
    ],
    scoring: [
      {en:'Points add up across every mini game all night. Guess, act, fool and vote to earn them.', zh:'整晚所有小游戏的分数加在一起。猜对、表演、骗到人、投中都能得分。'},
      {en:'Most points at the end wins the crown. Tied at the top? You share the crown.', zh:'最后分数最高的人得到皇冠。最高分平手？一起分享皇冠。'},
      {en:'Each rules card says how that game scores, plus "What if…" answers to settle arguments.', zh:'每张规则卡都写着这个游戏怎么得分，还有“如果……怎么办”来解决争议。'}
    ]
  };
})();
