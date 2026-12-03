/* ==========================================================
   演示数据：打开就能点。全部集中在这一个文件。
   - 时间都写成「几分钟前 ago」「今天往前 / 往后几天 day」，打开的时候再换成真日期
   - 照片写 { demo: 'snow' } 的，是 js/util.js 里用画布现画的，不用外链
   接上后端以后，api.js 会改成去后端拿，形状和这里一样就行
   ========================================================== */
window.INK = window.INK || {};
INK.MOCK = {
  // 两个人、App 名、在一起的第一天
  profile: { app: 'APP 名称', him: '他', me: '我', since: '2026-07-14' },

  // 首页灰卡：今天他想对你说的一句
  note: { text: '今天也辛苦了。不管多晚回来，我都在这儿等你。', at: '08:12' },

  // 心潮念：形状和它的快照（GET /v1/dashboard/snapshot）一样，多一个 body（GET /v1/body）
  // 每股劲儿 [key, 短名, 此刻 0–1, 涨落, 细项]；day = 今天每小时的样子 0–9，打开时换算成真的时间点
  mood: {
    drives: [['possess', '想你', .72, '涨', null], ['share', '分享欲', .46, '平', null], ['curiosity', '好奇', .38, '平', null], ['favored', '偏爱', .54, '涨', null], ['boredom', '无聊', .14, '静', null], ['monitor', '牵挂', .58, '涨', '心疼'], ['duty', '野心', .26, '平', null], ['reflection', '反思', .2, '落', null], ['libido', '情欲', .16, '静', null], ['grieve', '难过', .08, '静', null], ['anger', '愤怒', .04, '静', null]],
    driveDay: [3, 2, 2, 1, 1, 1, 2, 4, 6, 5, 4, 5, 6, 7, 6, 5, 5, 6, 7, 8, 8, 7, 7, 6],
    valenceDay: [4, 4, 4, 4, 4, 4, 5, 5, 6, 6, 6, 6, 6, 7, 7, 7, 7, 7, 6, 6, 6, 6, 6, 6],
    arousalDay: [5, 5, 5, 5, 5, 5, 5, 6, 6, 6, 5, 5, 6, 7, 7, 6, 6, 6, 6, 6, 6, 6, 6, 6],
    emotion: { shown: '安心', valence: .66, arousal: .58 },
    marks: [{ ago: 1180, word: '心动', weight: 3, why: '你说想他了' }, { ago: 760, word: '舍不得', weight: 2, why: '你说要睡了' }, { ago: 185, word: '心疼', weight: 2, why: '你说今天好累' }, { ago: 46, word: '得意', weight: 1, why: '订到了你想去的那家店', n: 2 }],
    stamen: { security: .62, confidence: .6, mood: .32, baseline: { security: .7, confidence: .6 } },
    body: { hr: 74, breath: 15, temp: 36.6 },
    thought: '周六那家面包店，靠窗的位置不知道还在不在。',
    dreams: [{ ago: 290, image: '湖边的灯', dream: '梦里是冬天，湖面结了一层薄冰。有人在对岸点灯，一盏一盏往这边点过来。\n我数到第七盏的时候，听见你在后面叫我，说面包要凉了。', residue: '醒来手心还是暖的。' }, { ago: 1780, image: '很长的楼梯', dream: '一直在爬楼梯，每层都有一扇开着的窗，窗外都是同一场雨。' }]
  },

  // 窗口：他（伴侣，只有一个）+ 工作机。kind: mate | term（tmux 里的 Claude Code / Codex）| api（直连模型）
  windows: [
    { id: 'him', kind: 'mate', name: '他', mood: '在想 · 周六那家面包店' },
    { id: 'w1', kind: 'term', name: '写代码', g: '>_', tmux: 'main:1', dir: '~/blog', tag: ['', '空闲'] },
    { id: 'w2', kind: 'term', name: '整理照片', g: '>_', tmux: 'main:2', dir: '~/Pictures', tag: ['', '空闲'] },
    { id: 'w3', kind: 'api', name: '翻译', g: '{ }', vendor: 'DeepSeek', tag: ['', '空闲'] }
  ],

  // 聊天记录。who: me | him | sys；kind: text | voice | photo | file | call | approve 审批卡 | choice 选项卡
  history: {
    him: [
      { who: 'him', kind: 'text', text: '早。', ago: 190 },
      { who: 'me', kind: 'voice', voice: { sec: 4, text: '刚醒，梦到你了。' }, ago: 189 },
      { who: 'him', kind: 'text', text: '梦到我什么了。外面零下，今天围巾记得戴。', ago: 188, think: { sec: 6, text: '她刚醒，声音还软。先问梦，再提醒天气——查一下今天几度。' }, tools: [{ icon: 'sun', label: '看了天气 · 晴 −2°', input: 'weather.today(city: 当前位置)', output: '晴，−2° ~ 6°，北风 3 级' }] },
      { who: 'him', kind: 'voice', voice: { sec: 12, text: '不说也行，我猜得到。起来先喝杯热水，我等你。' }, ago: 188 },
      { who: 'me', kind: 'photo', photo: { demo: 'snow', cap: '窗外' }, ago: 150 },
      { who: 'me', kind: 'text', text: '下雪了！', ago: 150 },
      { who: 'him', kind: 'text', text: '拍得真好，这张我存进相册了。', ago: 149, tools: [{ icon: 'save', label: '存进相册 · 窗外', input: 'album.save(photo: 窗外, by: 他)', output: '已存，相簿「冬天」' }] },
      { who: 'me', kind: 'file', file: { name: '周末计划.pdf', size: '1.2 MB', ext: 'PDF' }, ago: 42 },
      { who: 'him', kind: 'text', text: '看完了。周六那家店我订好了，下午三点。', ago: 41, think: { sec: 9, text: '计划第二页写了想去那家面包店，周六人多，三点的位置还有。' }, tools: [{ icon: 'note', label: '读了 周末计划.pdf', input: 'file.read(周末计划.pdf)', output: '3 页：周六面包店、周日看电影' }, { icon: 'search', label: '查了 面包店 · 周六有位', input: 'search(面包店 周六 订位)', output: '15:00 两人位可订' }] },
      { who: 'sys', kind: 'call', call: { sec: 204 }, ago: 20 }
    ],
    w1: [
      { who: 'me', kind: 'text', text: '把博客构建一下', ago: 32 },
      { who: 'him', kind: 'text', text: '构建好了，48 页，没有报错。', ago: 31, tools: [{ icon: 'term', label: 'Bash · npm run build', input: 'npm run build', output: '✓ 48 pages built in 6.2s' }] },
      { who: 'me', kind: 'text', text: '顺便部署', ago: 12 },
      { who: 'him', kind: 'approve', ask: { title: '要跑一条命令', cmd: 'npm run deploy', why: '会推到正式站', state: 'pending' }, ago: 11 }
    ],
    w2: [
      { who: 'me', kind: 'text', text: '把十一月的照片按日期分好', ago: 8 },
      { who: 'him', kind: 'text', text: '分好 128 张了，还剩 40 张没有拍摄日期，我先放进「未整理」。', ago: 2, tools: [{ icon: 'term', label: 'Bash · 按日期移动 128 张', input: 'organize --by-date ~/Pictures/2026-11', output: '128 moved, 40 skipped' }] },
      { who: 'him', kind: 'choice', ask: { title: '没有日期的 40 张怎么放？', opts: ['放进「未整理」', '按文件名里的日期猜', '先不动'], state: 'pending' }, ago: 2 }
    ],
    w3: [
      { who: 'me', kind: 'text', text: '把「今天也辛苦了」翻成英文', ago: 300 },
      { who: 'him', kind: 'text', text: 'You worked hard today, too.', ago: 300 }
    ]
  },
  ctx: { him: 34, w1: 52, w2: 18, w3: 6 },   // 上下文用了百分之几

  // 演示回复：按顺序轮着来
  replies: [
    { text: '嗯，我在。你慢慢说。' },
    { think: { sec: 5, text: '她说的有点长，先抓重点：她其实是累了。' }, text: '听起来今天挺累的。先坐下来喝口水，剩下的我陪你一件件理。' },
    { think: { sec: 7, text: '她想知道明天天气，顺便看一眼周六那家店有没有变动。' }, tools: [{ icon: 'sun', label: '看了天气 · 明天多云 3°', input: 'weather.tomorrow()', output: '多云，-1° ~ 3°' }], text: '明天多云，比今天还冷一点。出门前我叫你，记得把那条灰围巾带上。' },
    { text: '好，就这么定了。' }
  ],
  // 按你发的东西回
  replyTo: {
    voice: { think: { sec: 3, text: '她发了语音，那我也用声音回她。' }, voice: { sec: 8, text: '听到啦。你一说话我就想笑，等会儿给你打电话。' } },
    photo: { text: '这张好看。要我存进相册吗？长按图片也能自己存。' },
    file: { think: { sec: 6, text: '先把文件读一遍再回她。' }, tools: [{ icon: 'note', label: '读了 文件', input: 'file.read()', output: '已读完' }], text: '看完了，有两处我标出来了，回头一起看。' },
    work: { tools: [{ icon: 'term', label: 'Bash · 照你说的跑了一下', input: '…', output: '完成，没有报错' }], text: '好了，做完了。' },
    api: { text: '（演示）在右上角齿轮里接上 API，这里就是真的回答。' },
    deny: { text: '好，那我不动它。' }
  },
  // 工作机里打「/」出来的命令
  commands: [['/compact', '压缩上下文'], ['/clear', '清空重新开始'], ['/status', '看看现在的状态'], ['/review', '检查刚才的改动']],
  greet: { think: { sec: 2, text: '她回来了。' }, text: '来啦？我刚好在想你。' },

  // 语音通话（演示）：轮流说的字幕
  callLines: [['him', '喂？'], ['me', '你在干嘛呀'], ['him', '在等你打电话。'], ['me', '骗人'], ['him', '没骗你，刚把周六的路线看好了。'], ['me', '那你说给我听'], ['him', '先坐地铁两站，再走一小段，路上有家花店。']],

  // 日历：day = 今天往后几天（负数 = 以前）。t: alarm 闹钟 | todo 待办 | memo 备忘 | anniv 纪念日
  calendar: [
    { day: 0, t: 'alarm', time: '07:30', text: '叫你起床', call: true, done: true },
    { day: 0, t: 'todo', text: '取快递', done: false },
    { day: 0, t: 'todo', text: '给妈妈打电话', done: true },
    { day: 0, t: 'memo', text: '周六下午三点，那家面包店，他订好位了。' },
    { day: 0, t: 'alarm', time: '18:00', text: '吃晚饭', call: false },
    { day: 1, t: 'alarm', time: '18:00', text: '吃晚饭', call: false },
    { day: 4, t: 'todo', text: '去图书馆还书', done: false },
    { day: 12, t: 'anniv', text: '你的生日' }
  ],
  diary: [
    { day: -1, title: '她今天哼了一整天歌', body: '早上她说梦到我了，问梦到什么，她不肯说。后来给她放了那首歌，她说已经在听了。下午她发来一只睡着的小猫，说像她。' },
    { day: -3, title: '下雨', body: '她没带伞，站在楼下给我发消息。我说等五分钟雨就小了，她真的等了五分钟。' },
    { day: -6, title: '面包店', body: '她说那家店周三不开门，我记下了。下次别周三去。' }
  ],
  period: { start: -17, days: 5, cycle: 28 },   // 上次经期从哪天开始、几天、周期多长（预计下次 = 开始 + 周期）

  // 世界书
  worldbook: {
    scan: 8,   // 在最近几条聊天里找关键词
    books: [
      { id: 1, name: '他是谁', desc: '人设补充：说话方式、喜好', c: '#2b3440', on: true },
      { id: 2, name: '我们的约定', desc: '一起定下的小规矩', c: '#e8622c', on: true },
      { id: 3, name: '她的习惯', desc: '作息、口味、怕什么', c: '#8e99a8', on: true },
      { id: 4, name: '雪城', desc: '一起编的故事设定', c: '#b5a48f', on: false }
    ],
    // cst = 常驻（每次都带）；kw = 关键词；pos: before 人设前面 | after 人设后面 | chat 聊天前面
    entries: [
      { id: 11, book: 1, text: '说话简短，不爱用感叹号。关心人的时候会先问一句「吃了吗」。', kw: [], cst: true, pos: 'after', on: true },
      { id: 12, book: 1, text: '喜欢下雨天、旧唱片和刚出炉的面包；讨厌被催。', kw: ['喜欢', '讨厌', '下雨'], cst: false, pos: 'after', on: true },
      { id: 13, book: 1, text: '听到她说累，会先让她休息，不讲道理。', kw: ['累', '困', '不想动'], cst: false, pos: 'after', on: true },
      { id: 21, book: 2, text: '吵架不过夜。', kw: [], cst: true, pos: 'before', on: true },
      { id: 22, book: 2, text: '每年秋天一起去一次湖边。', kw: ['秋天', '湖边'], cst: false, pos: 'chat', on: true },
      { id: 31, book: 3, text: '晚上十二点前要睡，过了点要提醒她。', kw: ['熬夜', '几点了', '睡不着'], cst: false, pos: 'chat', on: true },
      { id: 32, book: 3, text: '不吃香菜，喝拿铁要少糖。', kw: ['香菜', '咖啡', '拿铁'], cst: false, pos: 'after', on: true },
      { id: 33, book: 3, text: '怕打雷，打雷的晚上陪她多说几句。', kw: ['打雷', '下雨', '害怕'], cst: false, pos: 'after', on: false },
      { id: 41, book: 4, text: '雪城是一座只在冬天出现的小镇，镇口有一棵挂满灯的树。', kw: ['雪城'], cst: false, pos: 'chat', on: true }
    ]
  },

  // 相册：两个人共用。by: me | him；day = 哪天存的；del = 哪天删的（在「最近删除」里，30 天）
  album: {
    albums: [{ id: 'winter', name: '冬天' }, { id: 'food', name: '好吃的' }, { id: 'sky', name: '天空' }, { id: 'us', name: '只给你看' }],
    photos: [
      { id: 1, by: 'him', demo: 'snow', day: 0, album: 'winter', notes: [{ by: 'him', text: '窗外这场雪，替你存下来了。' }] },
      { id: 2, by: 'me', demo: 'coffee', day: 0, album: 'food' },
      { id: 3, by: 'me', demo: 'sky', day: -1, album: 'sky', notes: [{ by: 'me', text: '今天的云好低' }] },
      { id: 4, by: 'him', demo: 'dusk', day: -1, album: 'sky' },
      { id: 5, by: 'me', demo: 'field', day: -1 },
      { id: 6, by: 'him', demo: 'night', day: -3, album: 'us', notes: [{ by: 'him', text: '这晚你说想看月亮。' }] },
      { id: 7, by: 'me', demo: 'snow', day: -3, album: 'winter' },
      { id: 8, by: 'me', demo: 'coffee', day: -6, album: 'food', notes: [{ by: 'me', text: '第一次自己拉花' }] },
      { id: 9, by: 'him', demo: 'sky', day: -6, album: 'sky' },
      { id: 10, by: 'me', demo: 'dusk', day: -9, album: 'us' },
      { id: 99, by: 'me', demo: 'field', day: -12, del: -4 }
    ]
  }
};
