/* Game room rules overrides. The one-phone cards in data/rules.js talk about passing one phone;
   in the room everyone has their own phone, so these lines replace those sections for room games.
   Per game: steps, leader, others (replace the one-phone sections), short (2–3 lines for the leader's
   phone), role.leader / role.others (one line each on the phones while the host shows the rules).
   Any of dont, points, win, edge here replaces the one-phone section too (the host card shows steps,
   points, not allowed, how to win and "What if…"). Sections not given fall back to data/rules.js.
   Every line is {en, zh}.
   Timer seconds follow tonight's settings: write {t:30} for "30 s on Normal" (45 on Extended, same rounding
   as api.secs) and {fh} for the Phone on forehead round (60 or 90 s). js/views.js fills them in.
   Act it out's entry is in data/charades-room.js. */
(function () {
  var PD = window.PD = window.PD || { decks: {}, games: [], data: {} };
  PD.roomRules = PD.roomRules || {};

  PD.roomRules.overview = {
    steps: [
      { en: 'Everyone leads one 2-minute mini game. The leader spins or picks it on their phone.', zh: '每人主持一个两分钟的小游戏。主持人用手机转一转或自己选。' },
      { en: 'Watch the big screen. Your phone is your private controller: secret votes, words, wishes.', zh: '看大屏幕。手机是你的私人遥控器：秘密投票、看词、许愿。' },
      { en: 'Points add up all night. Halfway, a New Year reflection: +1 for sharing.', zh: '分数整晚累计。中途有新年回顾：分享就 +1。' },
      { en: 'At the end, everyone writes a lantern wish, then we crown the Dumpling King.', zh: '最后每人写一个许愿灯，然后揭晓饺子王。' }
    ]
  };

  // ---------------------------------------------------------------- Who's most likely
  PD.roomRules.mostlikely = {
    steps: [
      { en: 'The leader reads the question out loud.', zh: '主持人把问题大声读出来。' },
      { en: 'Everyone votes at the same time on their own phone. {t:30} seconds.', zh: '大家同时用自己的手机投票。{t:30}秒。' },
      { en: 'The leader also makes a secret prediction: who gets the most votes?', zh: '主持人还要秘密预测：谁会得最多票？' },
      { en: 'The big screen shows how many votes each person got, fewest first. Never who voted for whom.', zh: '大屏幕从少到多显示每人得几票，不显示谁投了谁。' },
      { en: 'With 6 or more players, everyone who voted for the top person gets +1. The leader gets +2 for a right prediction.', zh: '6人或以上时，投给得票最多的人各 +1 分。主持人预测对了 +2 分。' }
    ],
    leader: [
      { en: 'Read the question out loud, then tap Open voting.', zh: '大声读问题，然后点“开始投票”。' },
      { en: 'Make your secret prediction first, then vote.', zh: '先秘密预测，再投票。' }
    ],
    others: [
      { en: 'Tap one name on your phone. Yourself is allowed.', zh: '在手机上点一个名字。可以选自己。' },
      { en: 'With 6 or more players: vote for who most people will pick to score +1.', zh: '6人或以上时：投给大多数人会选的人，+1 分。' }
    ],
    dont: [
      { en: 'Don\'t peek at anyone else\'s phone while they vote.', zh: '别人投票的时候，不要偷看别人的手机。' },
      { en: 'Don\'t tell anyone who you voted for until the reveal.', zh: '揭晓之前，不要告诉别人你投了谁。' },
      { en: 'Keep it kind. It\'s all in fun, no hurt feelings!', zh: '要友善哦。这只是好玩，别伤感情！' }
    ],
    edge: [
      { en: 'Tie at the top? Everyone tied is a winner, so votes for any of them score.', zh: '最高票平票？平票的人都算赢，投给其中任何一人都得分。' },
      { en: 'Can I vote for myself? Yes!', zh: '可以投自己吗？可以！' },
      { en: 'Who voted for me? Nobody sees that. The big screen shows counts only, and your own phone tells you if you scored.', zh: '谁投了我？没人看得到。大屏幕只显示票数，你自己的手机会告诉你有没有得分。' },
      { en: 'Phone dropped before you voted? No vote from you this time. Voting ends as soon as everyone still here has voted.', zh: '还没投票手机就断了？这次就不算你的票。在场的人都投完，投票马上结束。' }
    ],
    points: [
      { en: 'Leader predicted the top person: +2. In a tie, any tied person counts.', zh: '主持人预测对了：+2 分。平票时，选中其中任何一人都算对。' },
      { en: 'With 6 or more players: +1 to everyone who voted for the top person. With fewer, votes score nothing, so nobody can work out who voted for whom.', zh: '6人或以上时：投给得票最多的人，每人 +1 分。人少时投票不计分，这样没人能猜出谁投了谁。' }
    ],
    short: [
      { en: 'Read the question out loud, then open the voting.', zh: '大声读问题，然后开始投票。' },
      { en: 'Secretly predict who gets the most votes (+2 if right), then vote.', zh: '秘密预测谁得票最多（猜对 +2），然后投票。' }
    ],
    role: {
      leader: { en: 'You read the question and make a secret prediction.', zh: '你读问题，并秘密预测。' },
      others: { en: 'Get ready to vote on your phone.', zh: '准备好用手机投票。' }
    }
  };

  // ---------------------------------------------------------------- Phone on forehead
  PD.roomRules.forehead = {
    intro: [
      { en: 'Like Heads Up: the leader holds their phone to their forehead and can\'t see the word. Everyone else shouts clues, racing a {fh}-second clock!', zh: '就像“头顶猜词”：主持人把手机举在额头上，看不到词。其他人大声给提示，和{fh}秒赛跑！' }
    ],
    steps: [
      { en: 'The leader picks a category on their phone.', zh: '主持人在手机上选一个类别。' },
      { en: 'The leader holds their phone on their forehead, screen facing out. 3-2-1, go: {fh} seconds.', zh: '主持人把手机举在额头上，屏幕朝外。倒数3-2-1，开始：{fh}秒。' },
      { en: 'Everyone else sees the word on their own phone and shouts clues at once.', zh: '其他人在自己的手机上看词，一起大声给提示。' },
      { en: 'Leader: tap the right side when you get it, left to pass.', zh: '主持人：猜对点右边，跳过点左边。' },
      { en: 'Time\'s up: check the list, fix a wrong tap with Undo, pick the best clue giver.', zh: '时间到：看清单，点错可撤销，选出提示最好的人。' }
    ],
    leader: [
      { en: 'Phone on your forehead, screen out. Don\'t peek at it or at the big screen\'s list.', zh: '手机举在额头上，屏幕朝外。不许偷看。' },
      { en: 'Shout guesses in any language. Right side = got it, left side = pass.', zh: '用任何语言大声猜。右边 = 猜对，左边 = 跳过。' }
    ],
    others: [
      { en: 'Read the word on your phone. Describe it, act it out, make its sound.', zh: '看自己手机上的词。描述、比划、学声音都可以。' },
      { en: 'Keep your phone where the leader can\'t see it!', zh: '别让主持人看到你的手机！' }
    ],
    points: [
      { en: '+1 to the leader for every word guessed in {fh} seconds.', zh: '{fh}秒内每猜对一个词，主持人 +1 分。' },
      { en: 'Passing costs nothing.', zh: '跳过不扣分。' },
      { en: 'Family bonus: the leader picks the best clue giver, +1 to them.', zh: '家庭奖励：主持人选出提示最好的人，那个人 +1 分。' }
    ],
    win: [
      { en: 'Guess as many words as you can in {fh} seconds. Clue givers: be the clearest to win the +1.', zh: '{fh}秒内猜对越多越好。给提示的人：提示最清楚的人赢 +1 分。' }
    ],
    short: [
      { en: 'Pick a category, tap Start, then hold the phone on your forehead.', zh: '选类别，点开始，然后把手机举在额头上。' },
      { en: 'Right side = got it (+1). Left side = pass.', zh: '右边 = 猜对（+1）。左边 = 跳过。' }
    ],
    role: {
      leader: { en: 'You guess! Your phone goes on your forehead.', zh: '你来猜！手机举在额头上。' },
      others: { en: 'You give clues. The word shows on your phone. Keep it hidden from the leader!', zh: '你来给提示。词会显示在你的手机上，别让主持人看到！' }
    }
  };

  // ---------------------------------------------------------------- Three ways
  PD.roomRules.threeways = {
    intro: [
      { en: 'Like Monikers or Fishbowl: the family fills a bowl with 5 to 7 words, and the same words come back for 3 rounds with harder clues each time.', zh: '就像“三轮猜词”：大家往碗里放5到7个词，同样的词连续三轮，每轮提示越来越难。' }
    ],
    steps: [
      { en: 'Everyone but the leader secretly writes 1 word or name for the bowl on their phone ({t:30} s). Stuck? Tap "Pick one for me".', zh: '除主持人外，每人在手机上秘密写一个词或名字放进碗里（{t:30}秒）。想不出来？点“帮我选一个”。' },
      { en: 'The leader picks a category. The bowl holds 5 to 7 words: family words first, deck words fill it up to 5.', zh: '主持人选一个类别。碗里有5到7个词：先放大家写的词，不够5个就用词库补上。' },
      { en: 'Round 1 ({t:40} s): the leader describes each word without saying it.', zh: '第1轮（{t:40}秒）：主持人描述每个词，不能说出这个词。' },
      { en: 'Round 2 ({t:40} s): just ONE word as a clue. Round 3 ({t:40} s): act it out, no talking.', zh: '第2轮（{t:40}秒）：只能说一个词。第3轮（{t:40}秒）：只能表演，不能说话。' },
      { en: 'Shout guesses. The leader taps Got it and picks who guessed. Your own word? You can still guess it!', zh: '大声猜。主持人点“猜对”并选是谁。是你写的词？你也可以猜！' }
    ],
    leader: [
      { en: 'Pick a category, then give clues for the same words 3 rounds in a row.', zh: '选类别，然后同样的词连续给三轮提示。' },
      { en: 'Got it → pick who guessed. Skip sends a word to the back. Foul = you broke the rule. Oops undoes the last Got it.', zh: '猜对 → 选是谁。跳过的词排到后面。犯规 = 你违反了规则。撤销 = 取消上一个猜对。' }
    ],
    others: [
      { en: 'Write one secret word or name on your phone. Inside jokes welcome!', zh: '在手机上秘密写一个词或名字。自家梗最好！' },
      { en: 'Shout guesses in any language. Remember the clues: they come back in rounds 2 and 3.', zh: '用任何语言大声猜。记住提示：第2、3轮还会用到。' }
    ],
    points: [
      { en: 'Rounds 1 and 2: each guess is +1 to the leader and +1 to the guesser.', zh: '第1、2轮：每猜对一个，给提示的人 +1，猜对的人 +1。' },
      { en: 'Round 3: each guess is +2 to the leader and +2 to the guesser.', zh: '第3轮：每猜对一个，给提示的人 +2，猜对的人 +2。' },
      { en: 'Guess every word in the bowl (5 to 7) before time runs out: +2 bonus for the leader.', zh: '时间到之前把碗里的词（5到7个）全部猜对：给提示的人再加2分。' }
    ],
    dont: [
      { en: 'Round 1: don\'t say the word, spell it, or just translate it.', zh: '第1轮：不能说出这个词、不能拼写、不能直接翻译。' },
      { en: 'Round 2: only one word. No extra words, no acting.', zh: '第2轮：只能说一个词，不能多说，也不能比划。' },
      { en: 'Round 3: no talking, no sounds, no pointing at things in the room.', zh: '第3轮：不能说话、不能出声、不能指房间里的东西。' },
      { en: 'Writers: don\'t tell anyone what you put in the bowl.', zh: '写词的人：不要告诉别人你往碗里放了什么。' }
    ],
    win: [
      { en: 'Get the most guesses over 3 rounds. Round 3 counts double, and clearing the whole bowl earns the bonus.', zh: '三轮里猜对越多越好。第3轮分数加倍，整碗全猜对还有奖励。' }
    ],
    edge: [
      { en: 'The leader says the word or breaks the round\'s rule? Tap Foul: that word is out for this round, no points.', zh: '主持人说出了词或违反了本轮规则？点“犯规”：这个词本轮作废，没有分。' },
      { en: 'Tapped Got it! by mistake? On the name list, pick Nobody. Already picked someone? Tap Oops: the points come off and the word goes back in.', zh: '误点了“猜对了”？在名单上选“没有人”。已经选了人？点“撤销”：分数扣回，这个词放回去。' },
      { en: 'Time runs out while you pick who guessed? That guess still counts. If it was the last word in the bowl, the +2 bonus counts too.', zh: '正在选谁猜对时时间到了？这次仍然算分。如果是碗里最后一个词，2分奖励也算。' },
      { en: 'In round 2, use the same one-word clue every time a word comes back.', zh: '第2轮里，同一个词再出现时，要用同一个提示词。' }
    ],
    short: [
      { en: 'Pick a category while everyone writes a word for the bowl.', zh: '大家写词的时候，你选一个类别。' },
      { en: 'R1 describe, R2 one word, R3 act ({t:40} s each). Got it → pick who guessed.', zh: '第1轮描述，第2轮一个词，第3轮表演（每轮{t:40}秒）。猜对 → 选是谁。' }
    ],
    role: {
      leader: { en: 'You give the clues. First, pick a category.', zh: '你来给提示。先选一个类别。' },
      others: { en: 'Get ready to write one secret word for the bowl.', zh: '准备好写一个秘密词放进碗里。' }
    }
  };

  // ---------------------------------------------------------------- Hum that song
  PD.roomRules.hum = {
    steps: [
      { en: 'The leader picks a music era on their phone. 3 songs, {t:40} seconds each.', zh: '主持人在手机上选一个年代。一共3首歌，每首{t:40}秒。' },
      { en: 'Only the leader\'s phone shows the song. Hum or whistle it, no words. "La-la" is OK.', zh: '只有主持人的手机显示歌名。只哼或吹口哨，不唱词。“啦啦”可以。' },
      { en: 'Everyone else: shout the title, English or Chinese. Tap Buzz on your phone when you say it.', zh: '其他人：大声说出歌名，中英文都算。说的时候在手机上点“抢答”。' },
      { en: 'Stuck? The leader taps Hint, then may say the singer\'s name.', zh: '卡住了？主持人点“提示”，然后可以说歌手名字。' },
      { en: 'Got it: the leader picks who said it first. When each song ends, the big screen shows its title.', zh: '猜对了：主持人选谁先说的。每首歌结束后，大屏幕会显示歌名。' }
    ],
    leader: [
      { en: 'Only you see the song. Hum it, no words. Start with the chorus.', zh: '只有你能看到歌。只哼不唱，从副歌开始。' },
      { en: 'Don\'t know it? Swap song (once per song).', zh: '不会？点“换一首”（每首一次）。' }
    ],
    others: [
      { en: 'Shout the title. English or Chinese both count. Tap Buzz when you say it.', zh: '大声说出歌名，中英文都算。说的时候点“抢答”。' },
      { en: 'Name the singer too for a bonus point!', zh: '同时说出歌手，可以多得1分！' }
    ],
    edge: [
      { en: 'Two people shout it at once? The Buzz order on the big screen helps; the hummer picks who was first.', zh: '两个人同时喊出来？看大屏幕上的抢答顺序，由哼歌的人选谁先说的。' },
      { en: 'Nobody gets it in {t:40} seconds? No points. The title shows, then the next song.', zh: '{t:40}秒没人猜出来？没有分。显示歌名，然后下一首。' },
      { en: 'Tapped Got it! by mistake? Pick "Nobody, keep humming": the clock picks up where it stopped. Picked the wrong person? Tap Oops and pick again.', zh: '误点了“猜对了”？选“没有人，继续”：计时从停下的地方继续。选错了人？点“撤销”重新选。' },
      { en: 'Swapped and still don\'t know it? Or sang a real word? Tap Skip. That uses up the song.', zh: '换了还是不会？或者唱出了歌词？点“跳过”，这首就用掉了。' }
    ],
    short: [
      { en: 'Pick an era. Only your phone shows the song: hum it, no words.', zh: '选年代。只有你的手机显示歌名：只哼不唱。' },
      { en: 'Got it: pick who said it first (+2, +1 after Hint; +1 for you). Mis-tap? Nobody or Oops.', zh: '猜对：选谁先说的（+2，用提示后 +1；你 +1）。点错？选“没有人”或“撤销”。' }
    ],
    role: {
      leader: { en: 'You hum! Only your phone shows the song.', zh: '你来哼歌！只有你的手机显示歌名。' },
      others: { en: 'Listen, shout the title and tap Buzz on your phone.', zh: '听歌，大声说出歌名，在手机上点“抢答”。' }
    }
  };

  // ---------------------------------------------------------------- Guess my answer
  PD.roomRules.guess = {
    steps: [
      { en: 'The leader picks how to play on their phone: All multiple choice, One typed (the usual), or All typed.', zh: '主持人在手机上选玩法：全部选择题、一题写答案（默认），或全部写答案。' },
      { en: '3 questions about the leader. Everyone answers at the same time on their own phone: {t:60} seconds for all 3, plus {t:20} for each typed question.', zh: '3个关于主持人的问题。大家同时用自己的手机回答：3题一共{t:60}秒，每道写答案的题再加{t:20}秒。' },
      { en: 'Multiple choice: the leader secretly taps their TRUE answer, everyone else guesses which one. None fit? Something else: nobody can match that one.', zh: '选择题：主持人秘密选出自己真正的答案，其他人猜是哪一个。都不对？选“其他”：这一题谁都猜不中。' },
      { en: 'Typed ✍️: the leader types their real answer, everyone else types what they think the leader wrote.', zh: '写答案题 ✍️：主持人写下自己真正的答案，其他人写出觉得主持人会写的答案。' },
      { en: 'Reveal, one question at a time. Multiple choice: counts first, then the true answer and who matched. Typed: the leader\'s answer, then each guess, and the leader marks it ✓ close enough or ✗ on their phone.', zh: '一题一题揭晓。选择题：先看每个答案几个人选，再看真答案和谁猜中了。写答案题：先看主持人的答案，再一个个看猜测，主持人在手机上判“差不多”✓ 或 ✗。' },
      { en: 'The leader tells the story behind each answer.', zh: '主持人讲讲每个答案背后的故事。' }
    ],
    leader: [
      { en: 'On your phone, pick how to play, then answer each question about YOU. Be honest!', zh: '在手机上选玩法，然后回答每个关于你的问题。要诚实！' },
      { en: 'Typed: keep it short (1 to 3 words). At the reveal you mark each guess ✓ close enough or ✗. Same idea in English or Chinese? Your call.', zh: '写答案题：简短就好（1到3个词）。揭晓时你来判每个猜测：差不多 ✓ 或 ✗。中英文意思一样？你说了算。' },
      { en: 'None of the 4 choices fit? Tap Something else and tell us at the reveal. After each reveal, tell the story.', zh: '4个选项都不对？点“其他”，揭晓时告诉大家。每题揭晓后讲讲故事。' }
    ],
    others: [
      { en: 'On your phone, guess what the leader would say, for all 3 questions: tap a choice, or type it.', zh: '在手机上猜主持人会怎么答，3题都要答：点选项，或写答案。' },
      { en: 'Think about the leader, not yourself. Typed: English or Chinese is fine. No idea? Tap I don\'t know.', zh: '想想主持人，而不是你自己。写答案题：中文英文都可以。完全不知道？点“不知道”。' }
    ],
    dont: [
      { en: 'No talking about your answers until the reveal.', zh: '揭晓之前不要说自己的答案。' },
      { en: 'Don\'t peek at anyone else\'s phone.', zh: '不要偷看别人的手机。' },
      { en: 'Leader: no hints or faces to give it away! And judge fairly: close enough means the same idea, not the same spelling.', zh: '主持人：不能给提示，也不能用表情暗示！公平判分：“差不多”是意思一样，不是拼写一样。' }
    ],
    points: [
      { en: 'Multiple choice: +1 to each person who matches the leader\'s answer.', zh: '选择题：猜中主持人答案的人，每人 +1 分。' },
      { en: 'Typed: +2 to each guess the leader marks ✓ close enough (typing it is harder).', zh: '写答案题：主持人判“差不多”✓ 的，每人 +2 分（写比选难）。' },
      { en: 'Leader: +1 for each person who got it, up to +3 per question.', zh: '主持人：每有一个人猜中 +1 分，每题最多 +3 分。' },
      { en: 'Something else, or a blank guess: no points for it.', zh: '选“其他”或没写答案：没有分。' }
    ],
    edge: [
      { en: 'Nobody matches? No points that question, for anyone.', zh: '没人猜中？这一题大家都没有分。' },
      { en: 'Same typed guess from two people? It shows once with both names, and both get the points.', zh: '两个人写的一样？只显示一次，两个人都得分。' },
      { en: 'Exact same words as the leader start as ✓. English vs Chinese, a typo, close but not quite? The leader decides, and can change any mark before Done.', zh: '和主持人一字不差的答案自动打 ✓。中英文不同、打错字、差一点？主持人说了算，按“打完分”之前都可以改。' },
      { en: '6 or more typed guesses? They all show at once, and the leader taps the close-enough ones. Guesses the leader never marks count as ✗.', zh: '6个以上的猜测？一次全部显示，主持人点“差不多”的那些。主持人没判的算 ✗。' },
      { en: 'Ran out of time or your phone dropped? Questions you didn\'t answer just don\'t count for you. Half-typed words are sent for you just before time is up.', zh: '时间到了或手机断了？没回答的题就不算你的。打了一半的字会在时间到之前自动提交。' },
      { en: 'The leader ran out of time on a question? That question has no points.', zh: '主持人没来得及回答某一题？这一题没有分。' },
      { en: 'Disagree with the leader\'s answer? The leader\'s answer is final. It\'s their life!', zh: '不同意主持人的答案？以主持人为准，毕竟是主持人自己的事！' }
    ],
    short: [
      { en: 'Pick how to play, then answer all 3 about YOU on your phone ({t:60} s, +{t:20} per typed one). None fit? Something else.', zh: '选好玩法，在手机上回答3个关于你的问题（{t:60}秒，每道写答案题加{t:20}秒）。选项都不对？选“其他”。' },
      { en: 'Typed: you mark each guess ✓ close enough or ✗. +1 to you per person who gets it (up to +3 a question). Then tell the story!', zh: '写答案题：你来判每个猜测 ✓ 或 ✗。每有一人猜中你 +1（每题最多 +3）。然后讲故事！' }
    ],
    role: {
      leader: { en: 'You pick how to play, then answer about yourself, in secret, on your phone.', zh: '你先选玩法，然后在手机上秘密回答关于自己的问题。' },
      others: { en: 'You guess what the leader will answer, on your phone: tap or type.', zh: '你在手机上猜主持人会怎么回答：点选或写。' }
    }
  };

  // ---------------------------------------------------------------- Funniest answer
  PD.roomRules.funny = {
    intro: [
      { en: 'Like Quiplash: everyone writes funny answers on their phones. Two people answer each prompt and the rest vote, then everyone writes for the Last laugh final. Nobody knows who wrote what until the reveal.', zh: '就像“妙语连珠”：每个人都在手机上写搞笑答案。每题两个人写、其他人投票，最后大家一起写“最后一笑”决赛。揭晓之前，没人知道是谁写的。' }
    ],
    steps: [
      { en: 'The leader picks how to play: Everyone writes (2 rounds), or Quick head to head (up to 3 pairs and the leader always writes, one round, {t:60} seconds to write, {t:25} seconds to vote). No pick? Everyone writes starts by itself.', zh: '主持人选玩法：人人都写（两轮），或快速对决（最多3组，主持人一定要写，只有一轮，写{t:60}秒，投票{t:25}秒）。没选的话，自动开始“人人都写”。' },
      { en: 'Round 1: up to 4 prompts, two writers on each. With 3 or 4 players everyone answers 2 prompts. With 9 or more, 8 writers take turns across the night.', zh: '第一轮：最多4题，每题两个人写。3到4人时每人写2题。9人以上时，每次轮流8个人写。' },
      { en: 'Write on your own phone: {t:60} seconds for all your prompts. Stuck? Tap Give me a joke.', zh: '在自己的手机上写：所有题目一共{t:60}秒。想不出来？点“给我一个笑话”。' },
      { en: 'One prompt at a time, the big screen shows the two answers as A and B, with no names. Everyone who didn\'t write it votes on their phone. {t:20} seconds.', zh: '一题一题来，大屏幕显示两个答案A和B，不显示名字。没写这题的人在手机上投票。{t:20}秒。' },
      { en: 'Reveal: the votes, who voted for which, and who wrote what.', zh: '揭晓：票数、谁投了哪个，还有是谁写的。' },
      { en: 'Last laugh: everyone answers the same prompt ({t:45} seconds). All the answers show with no names. Everyone picks 3 favorites, never their own ({t:30} seconds). Every vote counts double.', zh: '最后一笑：每个人回答同一个题目（{t:45}秒）。所有答案不显示名字。每人选3个最好笑的，不能投自己（{t:30}秒）。每票双倍分。' }
    ],
    leader: [
      { en: 'Pick Everyone writes or Quick on your phone. Then you write too, like everyone.', zh: '在手机上选“人人都写”或“快速对决”。然后你也和大家一样写。' },
      { en: 'Short is funnier! Read the answers out loud when they show.', zh: '越短越好笑！答案出来时大声读一遍。' }
    ],
    others: [
      { en: 'Writing? Your phone shows your prompts one at a time. Not writing in round 1? You vote on every prompt, and you write in the final.', zh: '轮到你写？手机会一题一题显示你的题目。第一轮没轮到写？每题你都投票，决赛你也要写。' },
      { en: 'You never vote on your own answer, and nobody knows who wrote which until the reveal.', zh: '不能投自己的答案。揭晓之前，没人知道哪个答案是谁写的。' }
    ],
    dont: [
      { en: 'No mean jokes about people in the room. Keep it family friendly.', zh: '不能拿在场的人开刻薄的玩笑。内容要适合全家。' },
      { en: 'Vote for the funniest answer, not your favorite person.', zh: '投最好笑的答案，不是投你最喜欢的人。' },
      { en: 'Writers: don\'t say which answer is yours.', zh: '写的人：不要说哪个答案是你写的。' }
    ],
    points: [
      { en: 'Round 1: +1 for every vote your answer gets.', zh: '第一轮：答案每得一票 +1 分。' },
      { en: 'Sweep: every vote, with 3 or more votes: +1 bonus.', zh: '全票：拿到全部的票，且至少3票：额外 +1 分。' },
      { en: 'Last laugh: +2 for every vote.', zh: '最后一笑：每得一票 +2 分。' },
      { en: 'Give me a joke left unchanged: it shows as the game\'s joke and earns half, rounded down.', zh: '用了“给我一个笑话”而且没改：显示为游戏的笑话，分数减半，向下取整。' },
      { en: 'Quick head to head: +1 per vote, +2 for a sweep with 2 or more voters. Need an idea? left unchanged: half.', zh: '快速对决：每票 +1，至少2人投票且全票再 +2。用了“没灵感？”不改：减半。' }
    ],
    win: [
      { en: 'Make the most people laugh. The Last laugh counts double, so save a good one!', zh: '逗笑最多的人。最后一笑双倍分，留一个好笑的！' }
    ],
    edge: [
      { en: 'Same answer as your opponent? Jinx! No vote, no points. In the Last laugh, same answers share one card nobody can vote for.', zh: '和对手写得一样？撞答案！不投票，都没有分。最后一笑里，一样的答案合成一张卡，谁都不能投。' },
      { en: 'No answer when time runs out, or you left? Round 1: the game writes a joke for you. It gets voted like any answer, but nobody gets its points. Last laugh: no answer, no card. (Quick: the other answer gets every vote, no sweep.)', zh: '时间到还没写，或者离开了？第一轮：游戏帮你写一个笑话，照样投票，但谁都不得分。最后一笑：没写就没有卡。（快速对决：另一个答案拿到所有票，没有全票奖励。）' },
      { en: 'Votes tied? Both keep their votes. No bonus. Nobody votes? No points for that prompt.', zh: '平票？各得自己的票数，没有奖励。没人投票？这题都没有分。' },
      { en: 'Unkind answer? The VIP can hide one answer per turn while people vote. It scores 0. In round 1 the other answer then gets every vote; in the Last laugh, votes on it go back to their voters.', zh: '答案不合适？投票时，VIP每轮可以隐藏一个答案，它得0分。第一轮另一个答案拿到所有票；最后一笑里，投给它的票退回去重投。' },
      { en: 'English, Chinese or both are fine, up to 60 characters.', zh: '中文、英文或混着写都可以，最多60个字。' }
    ],
    short: [
      { en: 'Pick a way to play, then write funny answers on your phone ({t:60} s).', zh: '先选玩法，然后在手机上写搞笑答案（{t:60}秒）。' },
      { en: 'Vote A or B: +1 per vote, sweep +1. Last laugh: pick 3 favorites, votes x2.', zh: '投A或B：每票 +1，全票再 +1。最后一笑：选3个最好笑的，每票双倍。' }
    ],
    role: {
      leader: { en: 'You pick how to play, then you write too!', zh: '你来选玩法，然后你也要写！' },
      others: { en: 'Get ready: your phone will show prompts to write, or answers to vote on.', zh: '准备好：手机会显示要写的题目，或者要投票的答案。' }
    }
  };

  // ---------------------------------------------------------------- Fake or fact
  PD.roomRules.fakefacts = {
    steps: [
      { en: 'The leader reads the fact with a blank out loud.', zh: '主持人大声读出带空格的冷知识。' },
      { en: 'Everyone, the leader too, writes a believable FAKE answer on their own phone. {t:45} seconds.', zh: '每个人（包括主持人）在自己的手机上写一个像真的假答案。{t:45}秒。' },
      { en: 'Stuck? Tap "Lie for me" and the game writes one for you.', zh: '想不出来？点“帮我编”，游戏帮你写一个。' },
      { en: 'All the answers show on the big screen and your phone. Pick the one you think is REAL. {t:25} seconds.', zh: '所有答案显示在大屏幕和手机上。选出你觉得是真的那个。{t:25}秒。' },
      { en: 'Reveal: who fooled whom, then the real answer.', zh: '揭晓：谁骗到了谁，最后是真答案。' }
    ],
    leader: [
      { en: 'Read the fact out loud, then tap Start writing.', zh: '大声读冷知识，然后点“开始写”。' },
      { en: 'You write a fake and pick too, just like everyone.', zh: '你也要写假答案、选答案，和大家一样。' }
    ],
    others: [
      { en: 'Make your fake sound real: a number for a number, a place for a place.', zh: '假答案要像真的：问数字写数字，问地方写地方。' },
      { en: 'Keep it short. English or Chinese both work.', zh: '写短一点。中文英文都可以。' }
    ],
    dont: [
      { en: 'Don\'t write the real answer. You\'ll be asked for a fake one.', zh: '不要写真答案，会让你重写一个假的。' },
      { en: 'You can\'t pick your own fake.', zh: '不能选自己写的假答案。' },
      { en: 'No peeking at anyone else\'s phone.', zh: '不要偷看别人的手机。' }
    ],
    points: [
      { en: '+1 for every person your fake fools. +2 for finding the real answer. The game\'s own fakes cost nothing.', zh: '你的假答案每骗到一个人 +1。找到真答案 +2。选到游戏的假答案不扣分。' }
    ],
    edge: [
      { en: 'Typed the real answer? No points. The game asks you for a different fake.', zh: '写出了真答案？没有分，游戏会请你换一个假答案。' },
      { en: 'Two people wrote the same fake? It shows once, and both get the points.', zh: '两人写了同样的假答案？只显示一次，两人都得分。' },
      { en: 'Only a few fakes? The game adds 1 or 2 of its own. Picking one costs nothing.', zh: '假答案太少？游戏会自己加1到2个。选到它们不扣分。' },
      { en: 'Nobody found the real answer? Then only the fakers score this time.', zh: '没人找出真答案？那这次只有写假答案的人得分。' }
    ],
    short: [
      { en: 'Read the fact out loud, then start the writing.', zh: '大声读冷知识，然后开始写。' },
      { en: 'Everyone writes a fake (+1 per person fooled), then finds the real one (+2).', zh: '每人写一个假答案（骗到一人 +1），再找出真答案（+2）。' }
    ],
    role: {
      leader: { en: 'You read the fact out loud, then write a fake like everyone.', zh: '你读冷知识，然后和大家一样写假答案。' },
      others: { en: 'Get ready to write a fake answer on your phone.', zh: '准备好用手机写一个假答案。' }
    }
  };
  // ---------------------------------------------------------------- Picture cards (word diet, Dec 31)
  // The short, icon-first rules card: at most 3 picture steps (icon + 2-5 words + short Chinese), one points line,
  // and a game-picker tagline. The full rules above stay one tap away behind "More · 详细".
  PD.ruleCards = {
    overview: {
      icon: '🥟',
      pics: [
        { i: '🎲', en: 'Lead one game', zh: '轮流主持' },
        { i: '📱', en: 'Play on your phone', zh: '用手机玩' },
        { i: '🏮', en: 'Wishes at the end', zh: '最后许愿' }
      ],
      pts: { en: '🏆 Most points = Dumpling King', zh: '得分最多是饺子王' }
    },
    forehead: {
      icon: '📱', tag: { en: 'Guess the word on your head', zh: '头顶猜词' },
      pics: [
        { i: '📱', en: 'Phone on forehead', zh: '手机放额头' },
        { i: '🗣️', en: 'Everyone shouts clues', zh: '大家给提示' },
        { i: '✅', en: 'Right side = got it', zh: '右边＝猜对' }
      ],
      pts: { en: '✅ +1 per word · 🌟 +1 best clue', zh: '猜对 +1 · 最佳提示 +1' }
    },
    charades: {
      icon: '🎭', tag: { en: 'Act it out, no talking', zh: '不说话表演' },
      pics: [
        { i: '🎭', en: 'Act it out', zh: '表演' },
        { i: '🤐', en: 'No talking', zh: '不说话' },
        { i: '🙋', en: 'Shout the answer', zh: '大声猜' }
      ],
      pts: { en: '⚡ +1 per word · 🎬 classic +2', zh: '每词 +1 · 经典 +2' }
    },
    threeways: {
      icon: '🥣', tag: { en: 'One bowl, three rounds', zh: '一碗词，三轮' },
      pics: [
        { i: '✍️', en: 'Write a secret word', zh: '写秘密词' },
        { i: '🗣️', en: 'Describe, one word, act', zh: '描述·一词·表演' },
        { i: '🙋', en: 'Shout guesses', zh: '大声猜' }
      ],
      pts: { en: '✅ +1 each (round 3: +2) · 🥣 +2 empty bowl', zh: '每猜对 +1（第3轮 +2）· 全猜对 +2' }
    },
    hum: {
      icon: '🎤', tag: { en: 'Hum it, guess the song', zh: '哼歌猜歌名' },
      pics: [
        { i: '🎤', en: 'Hum, no words', zh: '只哼不唱' },
        { i: '🔔', en: 'Buzz on your phone', zh: '手机抢答' },
        { i: '🎵', en: 'Say the title', zh: '说出歌名' }
      ],
      pts: { en: '🎯 +2 guesser · 🎤 +1 hummer', zh: '猜对 +2 · 哼歌 +1' }
    },
    mostlikely: {
      icon: '🗳️', tag: { en: 'Who\'s most likely? Vote!', zh: '谁最可能？投票！' },
      pics: [
        { i: '📢', en: 'Read it out', zh: '读问题' },
        { i: '🗳️', en: 'Vote in secret', zh: '秘密投票' },
        { i: '📊', en: 'See the counts', zh: '看票数' }
      ],
      pts: { en: '🎯 +1 vote the top pick · 🔮 +2 leader guess', zh: '投中最多票 +1 · 主持人猜中 +2' }
    },
    guess: {
      icon: '🤔', tag: { en: 'How well do we know you?', zh: '你有多懂我？' },
      pics: [
        { i: '🤫', en: 'Leader answers secretly', zh: '主持人秘密回答' },
        { i: '🤔', en: 'Guess their answer', zh: '猜答案' },
        { i: '✅', en: 'Match to score', zh: '猜中得分' }
      ],
      pts: { en: '✅ +1 match · ✍️ +2 typed', zh: '选中 +1 · 写中 +2' }
    },
    funny: {
      icon: '😂', tag: { en: 'Write the funniest answer', zh: '写最搞笑的答案' },
      pics: [
        { i: '✍️', en: 'Write something funny', zh: '写搞笑答案' },
        { i: '🗳️', en: 'Vote the funniest', zh: '投最好笑的' },
        { i: '😂', en: 'Last laugh final', zh: '最后一笑' }
      ],
      pts: { en: '😂 +1 per vote · 🏁 final +2 per vote', zh: '每票 +1 · 决赛每票 +2' }
    },
    fakefacts: {
      icon: '🕵️', tag: { en: 'Spot the real answer', zh: '找出真答案' },
      pics: [
        { i: '✍️', en: 'Write a fake 🤫', zh: '写假答案' },
        { i: '🔍', en: 'Find the real one', zh: '找真答案' },
        { i: '😈', en: 'Fool your family', zh: '骗过家人' }
      ],
      pts: { en: '🎯 +2 real · 😈 +1 per fool', zh: '找到真的 +2 · 骗到一人 +1' }
    }
  };
})();
