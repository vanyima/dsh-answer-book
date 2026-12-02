/* 答案之书 · 客户端半端
 *
 * 一个物件，两种状态：
 *   1. 右下角一本 62×86 的小书（和下班倒计时同一套拖动与记忆位置的逻辑）；
 *      点一下整页暗下来，书从中间翻开；
 *   2. 翻开之后是「对开精装」：左页留白——没有「你问的是」，也没有问题；
 *      右页只有一句答案。再翻一页，页片飞过，答案在中途换。
 *
 * 题库是人工挑的短句，不用模型生成：一旦生成长句，体裁就散了。抽取走洗牌袋，
 * 一轮之内不放回，避免连续重复。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-answer-book',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useCallback, useEffect, useLayoutEffect, useRef, useState } = React;

    const NS = 'dsh-answer-book';
    const POS_KEY = 'dsh-answer-book.pos.v1';
    const COUNT_KEY = 'dsh-answer-book.count.v1';
    const CORNER_W = 62;
    const CORNER_H = 86;

    // ------------------------------------------------------------------ copy

    const ZH = {
      'dialog.title': '答案之书',
      'cover.title': '答案之书',
      'cover.sub': 'THE BOOK OF ANSWERS',
      'cover.seal': '翻',
      'book.says': '它说',
      'book.note': '第 {page} 页 · 累计第 {n} 次',
      'book.flipAria': '再翻一页',
      'ask.tag': '答案之书',
      'ask.placeholder': '在心里想一个问题，或者写下来',
      'ask.inputLabel': '你的问题',
      'ask.send': '问',
      'ask.hint': 'Enter 发送 · Esc 收起',
      'seal': '答',
      'corner.title': '答案之书',
      'corner.label': '答案之书 · 写下你的问题',
    };

    const EN = {
      'dialog.title': 'Book of Answers',
      'cover.title': 'Book of Answers',
      'cover.sub': '答案之书',
      'cover.seal': 'OPEN',
      'book.says': 'IT SAYS',
      'book.note': 'Page {page} · #{n} in total',
      'book.flipAria': 'Another page',
      'ask.tag': 'Book of Answers',
      'ask.placeholder': 'Think of a question, or write it down',
      'ask.inputLabel': 'Your question',
      'ask.send': 'Ask',
      'ask.hint': 'Enter to ask · Esc to close',
      'seal': 'A',
      'corner.title': '答案之书',
      'corner.label': 'Book of Answers · write your question',
    };

    // ------------------------------------------------------------------ answers
    // Short, handwritten in tone. `hl` is the word the pink highlighter sits
    // under; it must be a substring of `t`.

    const ANSWERS_ZH = [
      // The original short answers keep their indices, so every page number
      // printed before this change still points at the same sentence.
      { t: "去做就是了。", hl: "去做" },
      { t: "再等三天。", hl: "再等" },
      { t: "答案在问题外面。", hl: "问题外面" },
      { t: "先睡一觉。", hl: "睡一觉" },
      { t: "你已经知道了。", hl: "已经知道" },
      { t: "不值得，但不试试会一直想。", hl: "不值得" },
      { t: "值得，但要小一点。", hl: "小一点" },
      { t: "换一个问法。", hl: "换一个" },
      { t: "去问那个你最不想问的人。", hl: "最不想问" },
      { t: "今天不行，明天可以。", hl: "明天" },
      { t: "从最坏处打算，从最小处开始。", hl: "最小处" },
      { t: "这次听直觉。", hl: "直觉" },
      { t: "这次别听直觉。", hl: "别听" },
      { t: "把它写下来就清楚了。", hl: "写下来" },
      { t: "少问一个人。", hl: "少问" },
      { t: "再多问一个人。", hl: "多问" },
      { t: "先做一个丑陋的版本。", hl: "丑陋" },
      { t: "你缺的不是答案，是截止日期。", hl: "截止日期" },
      { t: "别急，还没到那一步。", hl: "还没到" },
      { t: "到了，就是现在。", hl: "就是现在" },
      { t: "会后悔，但后悔得不多。", hl: "不多" },
      { t: "不会后悔，但会寂寞。", hl: "寂寞" },
      { t: "这件事没有你想的那么重要。", hl: "那么重要" },
      { t: "这件事比你想的更重要。", hl: "更重要" },
      { t: "先拒绝，再看对方的反应。", hl: "先拒绝" },
      { t: "说出口，别发消息。", hl: "说出口" },
      { t: "别在晚上做这个决定。", hl: "晚上" },
      { t: "让它在桌上放一晚。", hl: "放一晚" },
      { t: "需要一个证人。", hl: "证人" },
      { t: "其实你只是想听人说「可以」。", hl: "可以" },

      // ── 毒舌 · 直说 ──
      { who: "直说", t: "不想去就直说，别拿天气当借口。", hl: "别拿天气" },
      { who: "直说", t: "可以，但你会后悔；不行，你也会后悔。挑个便宜的后悔。", hl: "便宜的后悔" },
      { who: "毒舌", t: "你不是缺机会，你是缺一个不熬夜的晚上。", hl: "不熬夜" },
      { who: "毒舌", t: "这事儿黄了，但黄得挺体面。", hl: "挺体面" },
      { who: "直说", t: "两个都想要，就是两个都得不到。", hl: "两个都得不到" },
      { who: "直说", t: "你不是需要答案，你需要放假。", hl: "放假" },
      { who: "直说", t: "去了会后悔三天，不去会后悔三年。", hl: "三年" },
      { who: "直说", t: "你心里有数，只是不想承认。", hl: "不想承认" },
      { who: "直说", t: "你不是在问答案，你是在找人背锅。", hl: "背锅" },
      { who: "直说", t: "这问题问得，答案都不好意思出来。", hl: "不好意思" },
      { who: "直说", t: "能拖就拖，拖到最后就不用选了。", hl: "拖到最后" },
      { who: "直说", t: "先做了再说，做完再后悔。", hl: "做完再后悔" },

      // ── 客服腔 ──
      { who: "客服腔", t: "亲，这边建议您先冷静，答案正在排队为您服务。", hl: "排队" },
      { who: "客服腔", t: "亲，该问题超出我的权限，已为您转接命运。", hl: "转接命运" },
      { who: "客服腔", t: "亲，退换货可以，退换人生不行哦。", hl: "退换人生" },
      { who: "客服腔", t: "亲，您的问题已记录，将在三个工作日内继续没有回音。", hl: "三个工作日" },
      { who: "客服腔", t: "亲，您的答案正在派送，请保持手机畅通。", hl: "保持手机畅通" },
      { who: "客服腔", t: "亲，好评返现，差评返厂。", hl: "返厂" },
      { who: "银行客服", t: "您好，您的耐心余额不足，请及时充值。", hl: "余额不足" },
      { who: "自动回复", t: "您好，我目前不在工位，答案也一样。", hl: "不在工位" },
      { who: "邮件", t: "此邮件由系统自动发送，请勿回复。", hl: "请勿回复" },

      // ── 系统提示 ──
      { who: "系统提示", t: "答案加载失败：请检查你的决心是否联网。", hl: "决心" },
      { who: "系统提示", t: "检测到你在反复横跳，已为你开启省电模式。", hl: "反复横跳" },
      { who: "系统提示", t: "该答案需要更新至最新版本的我。", hl: "最新版本" },
      { who: "系统提示", t: "内存不足，建议先删掉几个旧执念。", hl: "旧执念" },
      { who: "系统提示", t: "操作成功，但没有任何变化。", hl: "没有任何变化" },
      { who: "系统提示", t: "答案正在输入……对方已取消。", hl: "对方已取消" },

      // ── 甲方 · 老板 · HR ──
      { who: "甲方腔", t: "方向没问题，再改一版，感觉不对。", hl: "感觉不对" },
      { who: "甲方腔", t: "我要的是一种……你懂吧？就是那种感觉。", hl: "那种感觉" },
      { who: "甲方腔", t: "要高级，要年轻，要传统，要不出钱。", hl: "不出钱" },
      { who: "老板说", t: "这事儿你牵头，资源没有，年底看结果。", hl: "资源没有" },
      { who: "老板说", t: "年轻人不要总想着答案，要多想想公司。", hl: "想想公司" },
      { who: "领导说", t: "这个事呢，我们高度重视，正在研究。", hl: "正在研究" },
      { who: "领导说", t: "我简单说两句——（两小时后）", hl: "两句" },
      { who: "HR 说", t: "回去等通知吧——这句话本身就是答案。", hl: "等通知" },
      { who: "HR 说", t: "我们是个大家庭，所以周末也要回家加班。", hl: "大家庭" },
      { who: "HR 说", t: "你的答案很优秀，但岗位已经招满了。", hl: "招满了" },
      { who: "乙方说", t: "好的呢，马上改，第 18 版了。", hl: "第 18 版" },
      { who: "乙方说", t: "收到，这就改，改完还是第一版好。", hl: "第一版好" },
      { who: "会议纪要", t: "会上海阔天空，会后无人落实。", hl: "无人落实" },
      { who: "会议邀请", t: "主题：讨论答案；时长：两小时；结论：无。", hl: "结论：无" },
      { who: "周报", t: "本周主要工作：思考；下周计划：继续思考。", hl: "继续思考" },
      { who: "OKR", t: "目标：找到答案；关键结果：找到了问题。", hl: "找到了问题" },
      { who: "KPI", t: "答案未达标，请下季度继续努力。", hl: "未达标" },
      { who: "审计", t: "该答案缺少发票，不予报销。", hl: "发票" },
      { who: "财务", t: "预算不够，建议先回答便宜的。", hl: "预算不够" },
      { who: "法务", t: "此答案仅供参考，不构成任何承诺。", hl: "仅供参考" },

      // ── 妈妈 · 亲戚 ──
      { who: "妈妈说", t: "你看隔壁小孩，人家答案都问出来了。", hl: "隔壁小孩" },
      { who: "妈妈说", t: "我不管，反正我吃过的盐比你吃过的饭多。", hl: "吃过的盐" },
      { who: "亲戚说", t: "工资多少？对象呢？答案呢？", hl: "对象呢" },
      { who: "奶奶说", t: "别急，先把这碗汤喝了。", hl: "这碗汤" },
      { who: "大爷", t: "年轻人，听我一句——我也没想明白。", hl: "我也没想明白" },

      // ── 玄学 · 算命 · 星座 ──
      { who: "算命先生", t: "此卦上上签，但需本人到场，签不代领。", hl: "本人到场" },
      { who: "算命先生", t: "你印堂发亮，适合明天再问一次。", hl: "明天再问" },
      { who: "算命先生", t: "你命里有，但不在今天。", hl: "不在今天" },
      { who: "星座", t: "水逆期间不建议做决定，建议做头发。", hl: "做头发" },
      { who: "星座", t: "本周宜早睡，忌反复确认。", hl: "忌反复确认" },
      { who: "塔罗", t: "牌面说可以，但牌面也说我收费。", hl: "收费" },
      { who: "玄学", t: "信则有，不信则省下一笔咨询费。", hl: "省下" },
      { who: "玄学", t: "转发这条答案，七天内会有答案。", hl: "七天内" },
      { who: "锦鲤", t: "你已被答案选中，请回复「1」。", hl: "回复「1」" },
      { who: "彩票", t: "恭喜获得「再来一次」机会。", hl: "再来一次" },

      // ── 中二 · 动漫 · 译制片 ──
      { who: "中二病", t: "封印解除吧，反正后果你自己扛。", hl: "封印解除" },
      { who: "中二病", t: "这就是命运石之门的选择，别问了。", hl: "命运石之门" },
      { who: "动漫", t: "去吧，用你的方式，把这件事搞砸得漂亮一点。", hl: "搞砸得漂亮" },
      { who: "热血漫", t: "只要不放弃，就还有机会再失败一次。", hl: "再失败一次" },
      { who: "译制片", t: "哦，我亲爱的朋友，这真是个糟糕的主意。", hl: "糟糕的主意" },
      { who: "译制片", t: "看在你诚心诚意的份上，我建议你三思。", hl: "三思" },
      { who: "译制片", t: "上帝啊，你居然还在等一个答案。", hl: "上帝啊" },

      // ── 新闻 · 通报 · 公告 ──
      { who: "新闻联播", t: "本台消息：你的问题已引起广泛关注，暂无后续。", hl: "暂无后续" },
      { who: "通报", t: "情况属实，已批评教育，当事人表示情绪稳定。", hl: "情绪稳定" },
      { who: "公告", t: "因不可抗力，本次答案延期发布，具体时间另行通知。", hl: "另行通知" },

      // ── 成功学 · 鸡汤 ──
      { who: "成功学", t: "只要足够想，宇宙就会帮你——宇宙最近很忙。", hl: "很忙" },
      { who: "成功学", t: "先定一个小目标，比如先承认自己不想干。", hl: "小目标" },
      { who: "鸡汤", t: "所有的失去，都会以另一种方式失去。", hl: "另一种方式" },
      { who: "鸡汤", t: "你要悄悄努力，然后惊艳所有人——包括你自己。", hl: "悄悄努力" },
      { who: "鸡汤", t: "别怕，最坏的结果也就是被生活再教育一次。", hl: "再教育" },

      // ── 咸鱼 · 摆烂 ──
      { who: "咸鱼说", t: "躺着也能到明天，何必站着。", hl: "躺着" },
      { who: "摆烂", t: "不选也是一种选，选的是不选。", hl: "不选" },
      { who: "摆烂", t: "今天先算了，明天再算，后天再说。", hl: "先算了" },
      { who: "咸鱼说", t: "努力不一定成功，但不努力真的很舒服。", hl: "很舒服" },
      { who: "咸鱼说", t: "今天适合什么都不做，明天也适合。", hl: "什么都不做" },

      // ── 程序员 · 产品 · AI ──
      { who: "程序员说", t: "不是 bug，是特性；不是拖延，是排期。", hl: "特性" },
      { who: "程序员说", t: "先跑起来，报错再说。", hl: "报错再说" },
      { who: "产品经理", t: "这个需求很简单，用户点一下就行。", hl: "点一下" },
      { who: "互联网黑话", t: "我们要打通底层逻辑，形成闭环，赋能这个答案。", hl: "闭环" },
      { who: "AI 说", t: "作为一个大语言模型，我不能替你后悔。", hl: "不能替你" },

      // ── 医生 · 健身 · 心理 ──
      { who: "医生说", t: "多喝水，早睡，以及别再问这本书了。", hl: "多喝水" },
      { who: "医生", t: "建议观察三天，若无好转，再观察三天。", hl: "观察三天" },
      { who: "健身教练", t: "再练一组，答案会从汗里出来。", hl: "再练一组" },
      { who: "心理咨询", t: "你怎么看？——很好，答案是你刚才说的那句。", hl: "你怎么看" },

      // ── 猫 · 狗 ──
      { who: "猫说", t: "喵。翻译：先给我开个罐头。", hl: "罐头" },
      { who: "猫说", t: "这个家我说了算，答案也是。", hl: "我说了算" },
      { who: "狗说", t: "汪！不管你选什么，我都觉得你超棒。", hl: "超棒" },

      // ── 弹幕 · 网友 ──
      { who: "弹幕", t: "前面的，你问反了！", hl: "问反了" },
      { who: "弹幕", t: "建议直接问本人，别在这儿抽卡。", hl: "抽卡" },
      { who: "网友", t: "我朋友说可以，我朋友就是我。", hl: "我朋友就是我" },
      { who: "网友", t: "蹲一个后续，顺便蹲一个答案。", hl: "蹲一个后续" },

      // ── 前任 · 情感 ──
      { who: "前任说", t: "已读不回，就是回答了。", hl: "已读不回" },
      { who: "情感博主", t: "他不回你消息，不是忙，是答案。", hl: "不是忙" },
      { who: "情感博主", t: "先爱自己，再爱别人，最后再爱一次自己。", hl: "先爱自己" },
      { who: "闺蜜说", t: "分。下一个更乖。", hl: "下一个" },

      // ── 游戏 · 电竞 ──
      { who: "游戏说", t: "该答案需要通关二周目才能解锁。", hl: "二周目" },
      { who: "游戏说", t: "存档已损坏，请从初心处重新开始。", hl: "初心" },
      { who: "电竞", t: "别急，先发育，后期一波带走。", hl: "先发育" },

      // ── 禅意 · 佛系 ──
      { who: "禅意", t: "问即是答，答即是不答，先交停车费。", hl: "停车费" },
      { who: "禅意", t: "放下吧——我说的是手机。", hl: "手机" },
      { who: "佛系", t: "随缘，但不是随便。", hl: "随缘" },

      // ── 律师 · 公文 ──
      { who: "律师说", t: "建议保留证据，尤其是你说「随便」的那一刻。", hl: "保留证据" },
      { who: "律师说", t: "可以，但请先签这份免责声明。", hl: "免责声明" },
      { who: "公文", t: "关于此事，原则同意，具体再议。", hl: "原则同意" },

      // ── 直播间 · 广告 ──
      { who: "直播间", t: "家人们，这个答案不要九十九，只要你的勇气。", hl: "不要九十九" },
      { who: "直播间", t: "三、二、一，上链接——上的是你的遗憾。", hl: "上链接" },
      { who: "广告", t: "不是所有答案都叫答案，但这句是。", hl: "这句是" },

      // ── 说明书 · 天气 · 快递 ──
      { who: "说明书", t: "请置于儿童接触不到的地方，答案可能噎人。", hl: "噎人" },
      { who: "天气预报", t: "局部地区有答案，出门请带伞。", hl: "局部地区" },
      { who: "天气预报", t: "答案转小雨，局部有转机。", hl: "转机" },
      { who: "快递说", t: "您的答案已签收，签收人：命运。", hl: "命运" },
      { who: "外卖说", t: "骑手已取餐，答案正在路上，预计超时。", hl: "超时" },

      // ── 老师 · 论文 · 答辩 ──
      { who: "老师说", t: "这题超纲了，但考试要考。", hl: "超纲" },
      { who: "论文说", t: "该问题具有重要的研究价值，建议未来研究。", hl: "未来研究" },
      { who: "答辩", t: "感谢老师的提问，这个问题我下来再思考。", hl: "下来再思考" },

      // ── 相亲 · 婚恋 ──
      { who: "相亲角", t: "我妈把我的条件写成了招聘启事。", hl: "招聘启事" },
      { who: "相亲角", t: "条件可以放宽，答案不能将就。", hl: "不能将就" },

      // ── 街头 · 服务台 ──
      { who: "食堂阿姨", t: "手抖了一下，答案就这么多。", hl: "手抖" },
      { who: "出租车司机", t: "这事儿啊，得看你怎么想。", hl: "怎么想" },
      { who: "机场广播", t: "前往「答案」的旅客请注意，您乘坐的航班已取消。", hl: "已取消" },
      { who: "地铁广播", t: "前方到站：答案。请从右侧车门下车。", hl: "右侧车门" },
      { who: "酒店前台", t: "先生，您预订的答案已超售，为您升级成问题。", hl: "超售" },
      { who: "咖啡师", t: "您的答案好了，在第二个窗口取。", hl: "第二个窗口" },
      { who: "店员", t: "这个答案最后一件，不试穿不能走。", hl: "最后一件" },
      { who: "保安", t: "这里不能停车，也不能停摆。", hl: "停摆" },
      { who: "物业", t: "此事已上报，预计下周继续上报。", hl: "下周" },
      { who: "保洁阿姨", t: "让一让，我要拖地，顺便拖走你的纠结。", hl: "拖走" },

      // ── 无厘头 ──
      { who: "荒诞", t: "答案是 42，但问题你还没想好。", hl: "42" },
      { who: "荒诞", t: "建议先养一盆绿萝，它比你想得开。", hl: "绿萝" },
      { who: "荒诞", t: "把这页撕下来吃掉，答案就在你心里。", hl: "吃掉" },
      { who: "荒诞", t: "当你读到这句话时，答案已经跑了。", hl: "已经跑了" },
      { who: "荒诞", t: "此事涉及天机，天机今天休息。", hl: "今天休息" },
      { who: "荒诞", t: "你上辈子问过，答案是不行。", hl: "上辈子" },
      { who: "荒诞", t: "已为您呼叫答案，当前排队第 999 位。", hl: "999 位" },
      { who: "荒诞", t: "两个黄鹂鸣翠柳，答案自己会飞走。", hl: "会飞走" },

      // ── 温柔 ──
      { who: "它说", t: "慢慢来，比较快。", hl: "慢慢来" },
      { who: "它说", t: "先照顾好自己的身体，再谈宏大的事。", hl: "身体" },
      { who: "它说", t: "你不欠任何人一个立刻的答案。", hl: "不欠" },
      { who: "它说", t: "这次可以选那个让你睡得着的。", hl: "睡得着" },

      // ── 打工人 ──
      { who: "打工人", t: "周一不是开始，是续命。", hl: "续命" },
      { who: "打工人", t: "下班不积极，思想有问题。", hl: "思想有问题" },
      { who: "打工人", t: "摸鱼不是偷懒，是给灵魂充电。", hl: "给灵魂充电" },
      { who: "打工人", t: "工资到账那一刻，你就是自己的甲方。", hl: "自己的甲方" },
      { who: "打卡机", t: "迟到一分钟，人生慢半拍。", hl: "慢半拍" },
      { who: "工位", t: "工位上的绿萝都升职了，你呢？", hl: "绿萝" },
      { who: "周会", t: "这个会开完，我们就可以开下一个会了。", hl: "下一个会" },
      { who: "团建", t: "团建就是换个地方加班，还要喊口号。", hl: "喊口号" },
      { who: "年终奖", t: "年终奖会有的，就像春天会来，但不确定哪一年。", hl: "哪一年" },
      { who: "离职信", t: "世界那么大，钱包那么小，再等等。", hl: "钱包那么小" },
      { who: "通勤", t: "地铁挤一挤，梦想就瘦了。", hl: "梦想就瘦了" },
      { who: "涨薪", t: "涨薪申请已提交，正在等待宇宙回复。", hl: "宇宙回复" },
      { who: "调休", t: "调休不是假，是预支的疲惫。", hl: "预支的疲惫" },
      { who: "副业", t: "副业还没开始，主业已经快不行了。", hl: "主业已经" },
      { who: "午饭", t: "中午吃什么，是打工人每天唯一的战略决策。", hl: "战略决策" },
      { who: "咖啡", t: "咖啡不是饮料，是续命协议。", hl: "续命协议" },
      { who: "加班", t: "加班到十点，电梯都比你先下班。", hl: "电梯" },
      { who: "裁员", t: "公司优化了你，你优化了睡眠。", hl: "优化了睡眠" },
      { who: "简历", t: "简历上写「抗压能力强」，其实就是被压惯了。", hl: "被压惯了" },
      { who: "面试", t: "面试官问你的缺点，你说太爱工作，他信了。", hl: "他信了" },
      { who: "同事", t: "同事之间最深的默契，是一起假装很忙。", hl: "假装很忙" },
      { who: "工牌", t: "工牌一戴，谁都不爱。", hl: "谁都不爱" },
      { who: "日报", t: "日报写了三百字，实际工作三分钟。", hl: "三百字" },
      { who: "体检报告", t: "体检报告比年终总结更诚实。", hl: "更诚实" },
      { who: "颈椎", t: "颈椎响了，是在替你鼓掌。", hl: "鼓掌" },
      { who: "周五", t: "周五下午的班，是一周里最像假的班。", hl: "最像假的班" },
      { who: "假期", t: "假期余额不足，且不支持充值。", hl: "不支持充值" },
    ];

    const ANSWERS_EN = [
      // The original short answers keep their indices, so every page number
      // printed before this change still points at the same sentence.
      { t: "Just do it.", hl: "do it" },
      { t: "Wait three days.", hl: "three days" },
      { t: "The answer is outside the question.", hl: "outside" },
      { t: "Sleep on it first.", hl: "Sleep on it" },
      { t: "You already know.", hl: "already know" },
      { t: "Not worth it — but you'll keep wondering.", hl: "Not worth it" },
      { t: "Worth it, but make it smaller.", hl: "smaller" },
      { t: "Ask it differently.", hl: "differently" },
      { t: "Ask the person you least want to ask.", hl: "least want" },
      { t: "Not today. Tomorrow works.", hl: "Tomorrow" },
      { t: "Plan for the worst, start from the smallest.", hl: "smallest" },
      { t: "This time, trust your gut.", hl: "gut" },
      { t: "This time, don't trust your gut.", hl: "don't trust" },
      { t: "Write it down and it will clear up.", hl: "Write it down" },
      { t: "Ask one person fewer.", hl: "one person fewer" },
      { t: "Ask one more person.", hl: "one more" },
      { t: "Make an ugly first version.", hl: "ugly" },
      { t: "You don't lack an answer, you lack a deadline.", hl: "deadline" },
      { t: "Not yet. You're not there.", hl: "Not yet" },
      { t: "It's time. Now.", hl: "Now" },
      { t: "You'll regret it, but not much.", hl: "not much" },
      { t: "You won't regret it, but you'll be lonely.", hl: "lonely" },
      { t: "It matters less than you think.", hl: "less" },
      { t: "It matters more than you think.", hl: "more" },
      { t: "Say no first, then watch.", hl: "Say no first" },
      { t: "Say it out loud. Don't text.", hl: "out loud" },
      { t: "Don't decide this at night.", hl: "at night" },
      { t: "Leave it on the table overnight.", hl: "overnight" },
      { t: "You need a witness.", hl: "witness" },
      { t: "You just want someone to say yes.", hl: "yes" },

      // ── Straight talk ──
      { who: "Straight", t: "Do not ask. The answer is you loved them.", hl: "loved them" },
      { who: "Straight", t: "Yes, but there is no need.", hl: "no need" },
      { who: "Straight", t: "No, but yes.", hl: "but yes" },
      { who: "Straight", t: "The way you asked means you do not want to.", hl: "do not want to" },
      { who: "Straight", t: "Eat it. You will regret it tomorrow anyway.", hl: "tomorrow" },
      { who: "Straight", t: "The answer is in your wallet. Go look.", hl: "wallet" },
      { who: "Straight", t: "Make money first. Talk later.", hl: "Make money first" },
      { who: "Straight", t: "You already decided, did you not?", hl: "already decided" },
      { who: "Straight", t: "You do not need an answer. You need a day off.", hl: "a day off" },
      { who: "Straight", t: "Go, regret it for three days. Stay, regret it for three years.", hl: "three years" },
      { who: "Straight", t: "Put the phone down. The answer is not running away.", hl: "phone" },
      { who: "Straight", t: "This needs more budget.", hl: "budget" },
      { who: "Straight", t: "Stop waiting. They will not reply.", hl: "not reply" },
      { who: "Straight", t: "Do it first, regret it later.", hl: "regret it later" },
      { who: "Straight", t: "You are not looking for an answer. You are looking for someone to blame.", hl: "blame" },
      { who: "Straight", t: "Slow is fast.", hl: "Slow is fast" },
      { who: "Straight", t: "Take care of your body before the grand plans.", hl: "body" },
      { who: "Straight", t: "You do not owe anyone an instant answer.", hl: "do not owe" },

      // ── Support ──
      { who: "Support", t: "Dear customer, your answer is in another queue.", hl: "another queue" },
      { who: "Support", t: "Your request is beyond my permission. Transferring you to Fate.", hl: "Fate" },
      { who: "Support", t: "Returns are fine. Returning a life is not.", hl: "life" },
      { who: "Support", t: "Your question is logged and will stay unanswered for three business days.", hl: "three business days" },

      // ── System ──
      { who: "System", t: "Answer failed to load. Check that your resolve is online.", hl: "resolve" },
      { who: "System", t: "Insufficient memory. Delete a few old grudges first.", hl: "grudges" },
      { who: "System", t: "This answer requires the latest version of me.", hl: "latest version" },
      { who: "System", t: "Operation succeeded. Nothing changed.", hl: "Nothing changed" },

      // ── Client · Boss · HR ──
      { who: "Client", t: "Love the direction. Change everything, keep the vibe.", hl: "keep the vibe" },
      { who: "Client", t: "Make it premium, young, traditional, and free.", hl: "free" },
      { who: "Boss", t: "You lead this. There is no budget. Results by December.", hl: "no budget" },
      { who: "HR", t: "We will keep your answer on file. Forever.", hl: "on file" },
      { who: "HR", t: "We are a family here, so weekends are family time too.", hl: "family" },
      { who: "Meeting notes", t: "Much was said. Nothing was done.", hl: "Nothing was done" },
      { who: "OKR", t: "Goal: find the answer. Key result: found the question.", hl: "found the question" },

      // ── Mom · Relatives ──
      { who: "Mom", t: "The neighbor's kid already has an answer.", hl: "neighbor's kid" },
      { who: "Mom", t: "Because I said so. That is the answer.", hl: "said so" },
      { who: "Auntie", t: "Salary? Partner? Answer? Any of them?", hl: "Salary" },

      // ── Fortune · Stars ──
      { who: "Fortune teller", t: "A lucky sign — but you must collect it in person.", hl: "in person" },
      { who: "Fortune teller", t: "It is in your fate, just not today.", hl: "not today" },
      { who: "Horoscope", t: "Mercury is retrograde. Do not decide; do your hair.", hl: "your hair" },
      { who: "Tarot", t: "The cards say yes, but the cards also charge a fee.", hl: "fee" },

      // ── Chuuni · Drama ──
      { who: "Chuuni", t: "Release the seal. Consequences are your problem.", hl: "the seal" },
      { who: "Anime", t: "Go, and mess it up beautifully.", hl: "beautifully" },
      { who: "Drama dub", t: "Oh, my dear friend, that is a terrible idea.", hl: "terrible idea" },
      { who: "Drama dub", t: "God, you are still waiting for an answer.", hl: "God" },

      // ── News · Notice ──
      { who: "News", t: "Breaking: your question has drawn wide attention. No follow-up.", hl: "No follow-up" },
      { who: "Notice", t: "Due to force majeure, the answer is postponed until further notice.", hl: "further notice" },

      // ── Hustle ·鸡汤 ──
      { who: "Hustle", t: "Want it hard enough and the universe helps — it is busy.", hl: "busy" },
      { who: "Hustle", t: "Set a small goal first: admit you do not want to.", hl: "small goal" },
      { who: "Motivation", t: "All that you lose will be lost again, in a different way.", hl: "different way" },

      // ── Slacker ──
      { who: "Slacker", t: "Doing nothing is also a choice. A good one.", hl: "also a choice" },
      { who: "Slacker", t: "Effort may not work. No effort is very comfortable.", hl: "very comfortable" },
      { who: "Slacker", t: "Today is for nothing. Tomorrow too.", hl: "Tomorrow too" },

      // ── Dev · PM · AI ──
      { who: "Dev", t: "It is not a bug, it is a feature. Not delay, scheduling.", hl: "feature" },
      { who: "PM", t: "This is simple. The user just taps once.", hl: "taps once" },
      { who: "Tech speak", t: "We need to close the loop and empower this answer.", hl: "close the loop" },
      { who: "AI", t: "As a language model, I cannot regret this for you.", hl: "cannot regret" },

      // ── Doctor · Trainer ──
      { who: "Doctor", t: "Drink water, sleep early, and stop asking this book.", hl: "Drink water" },
      { who: "Doctor", t: "Observe for three days. If no better, observe for three more.", hl: "three more" },
      { who: "Trainer", t: "One more set. The answer comes out in sweat.", hl: "One more set" },
      { who: "Therapist", t: "How do you feel? Great — that was the answer.", hl: "How do you feel" },

      // ── Cat · Dog ──
      { who: "Cat", t: "Meow. Translation: open a can first.", hl: "a can" },
      { who: "Cat", t: "I run this place. I also run this answer.", hl: "run this place" },
      { who: "Dog", t: "Woof. Whatever you pick, I think you are great.", hl: "you are great" },

      // ── Danmaku · Internet ──
      { who: "Danmaku", t: "You asked it backwards!", hl: "backwards" },
      { who: "Danmaku", t: "Ask the person, not the book.", hl: "the person" },
      { who: "Internet", t: "My friend says yes. My friend is me.", hl: "My friend is me" },
      { who: "Internet", t: "Waiting for the follow-up, and for an answer.", hl: "follow-up" },

      // ── Ex · Romance ──
      { who: "Ex", t: "Read but no reply — that is the answer.", hl: "no reply" },
      { who: "Romance", t: "He is not busy. He is the answer.", hl: "not busy" },
      { who: "Bestie", t: "Dump them. The next one is nicer.", hl: "next one" },

      // ── Game ──
      { who: "Gamer", t: "This answer unlocks on New Game Plus.", hl: "New Game Plus" },
      { who: "Gamer", t: "Save file corrupted. Restart from your original intention.", hl: "original intention" },

      // ── Zen ──
      { who: "Zen", t: "Ask is answer; answer is no answer. Parking is $5.", hl: "Parking" },
      { who: "Zen", t: "Let it go — I mean the phone.", hl: "the phone" },
      { who: "Zen", t: "Go with the flow. Not with just anyone.", hl: "the flow" },

      // ── Lawyer ──
      { who: "Lawyer", t: "Keep the evidence, especially the moment you said \"whatever\".", hl: "evidence" },
      { who: "Lawyer", t: "Yes, but sign this waiver first.", hl: "waiver" },

      // ── Live · Ads ──
      { who: "Live stream", t: "Family, this answer is not $99. It only costs your courage.", hl: "courage" },
      { who: "Live stream", t: "Three, two, one — link is up. So is your regret.", hl: "link is up" },
      { who: "Ad", t: "Not every answer is an answer, but this one is.", hl: "this one" },

      // ── Manual · Weather · Courier ──
      { who: "Manual", t: "Keep away from children. This answer may choke.", hl: "choke" },
      { who: "Weather", t: "Scattered answers today. Bring an umbrella.", hl: "Scattered answers" },
      { who: "Courier", t: "Your answer has been delivered. Signed: Fate.", hl: "Fate" },
      { who: "Takeout", t: "Rider has your answer. ETA: delayed.", hl: "delayed" },

      // ── Teacher · Paper ──
      { who: "Teacher", t: "This is beyond the syllabus, but it is on the exam.", hl: "on the exam" },
      { who: "Paper", t: "This question has great research value. Future work.", hl: "Future work" },
      { who: "Defense", t: "Thank you for the question. I will think about it offline.", hl: "offline" },

      // ── Blind date ──
      { who: "Blind date", t: "My mom turned my profile into a job posting.", hl: "job posting" },
      { who: "Blind date", t: "Lower your standards, not your answer.", hl: "Lower your standards" },

      // ── Street · Service ──
      { who: "Canteen lady", t: "My hand shook. That is all the answer you get.", hl: "hand shook" },
      { who: "Taxi driver", t: "Well, it depends on how you look at it.", hl: "how you look" },
      { who: "Airport", t: "Passengers for \"Answer\": your flight has been cancelled.", hl: "cancelled" },
      { who: "Hotel", t: "Sir, your answer is overbooked. We upgraded you to a question.", hl: "overbooked" },
      { who: "Barista", t: "Your answer is ready at the second window.", hl: "second window" },
      { who: "Security", t: "No parking here. No spiraling either.", hl: "spiraling" },

      // ── Absurd ──
      { who: "Absurd", t: "The answer is 42. You still have not asked the question.", hl: "42" },
      { who: "Absurd", t: "Eat this page. The answer is inside you now.", hl: "inside you" },
      { who: "Absurd", t: "Answer is typing… the other party cancelled.", hl: "cancelled" },
      { who: "Absurd", t: "You asked this last life. It was no.", hl: "last life" },
      { who: "Absurd", t: "Answer queue position: 999.", hl: "999" },

      // ── Office worker ──
      { who: "Office worker", t: "Monday is not a start. It is a survival round.", hl: "survival round" },
      { who: "Office worker", t: "Leaving on time is a personality flaw here.", hl: "personality flaw" },
      { who: "Office worker", t: "Slacking is not laziness. It is charging your soul.", hl: "charging your soul" },
      { who: "Office worker", t: "The moment pay lands, you are your own client.", hl: "your own client" },
      { who: "Time clock", t: "One minute late, half a beat behind your life.", hl: "half a beat" },
      { who: "Desk", t: "The office plant got promoted. What about you?", hl: "got promoted" },
      { who: "Weekly meeting", t: "Once this meeting ends, we can start the next one.", hl: "the next one" },
      { who: "Team building", t: "Team building is overtime with a slogan.", hl: "a slogan" },
      { who: "Year-end bonus", t: "The bonus will come, like spring — some year.", hl: "some year" },
      { who: "Quitting", t: "The world is big. Your wallet is small. Wait.", hl: "wallet is small" },
      { who: "Commute", t: "Squeeze into the subway and your dreams get thinner.", hl: "get thinner" },
      { who: "Raise", t: "Raise request submitted. Awaiting a reply from the universe.", hl: "the universe" },
      { who: "Comp time", t: "Comp time is not a day off. It is borrowed exhaustion.", hl: "borrowed exhaustion" },
      { who: "Side hustle", t: "The side hustle has not started. The main job is already dying.", hl: "already dying" },
      { who: "Lunch", t: "What to eat at noon is the only strategy an office worker has.", hl: "only strategy" },
      { who: "Coffee", t: "Coffee is not a drink. It is a life-support agreement.", hl: "life-support" },
      { who: "Overtime", t: "At ten, even the elevator clocks out before you.", hl: "before you" },
      { who: "Layoff", t: "The company optimized you. You optimized your sleep.", hl: "optimized your sleep" },
      { who: "Résumé", t: "Your résumé says 'works well under pressure'. You are just used to it.", hl: "used to it" },
      { who: "Interview", t: "Asked for your weakness, you said you work too hard. They believed it.", hl: "believed it" },
      { who: "Coworker", t: "The deepest bond between coworkers is pretending to be busy.", hl: "pretending to be busy" },
      { who: "Badge", t: "Put on the badge, love nothing.", hl: "love nothing" },
      { who: "Daily report", t: "Three hundred words in the report, three minutes of work.", hl: "three minutes" },
      { who: "Health check", t: "The health report is more honest than the year-end review.", hl: "more honest" },
      { who: "Neck", t: "Your neck cracked. It was applauding.", hl: "applauding" },
      { who: "Friday", t: "Friday afternoon is the only fake workday of the week.", hl: "fake workday" },
      { who: "Vacation", t: "Vacation balance is low, and top-ups are not supported.", hl: "not supported" },
    ];
    // A page number is decoration, but it is fixed to the entry, so "page 37"
    // always means the same sentence.
    const pageOf = (index) => String(7 + index * 3).padStart(3, '0');

    // --------------------------------------------------------------- sfx pools
    // Each action draws a main word and a smaller echo word, so the comic beat
    // changes every time instead of repeating one 「ペラッ」. The margin word
    // and the tilt are drawn separately, which multiplies the combinations.

    const OPEN_SFX = [
      ['バタンッ', 'ドン'], ['パタン', 'パッ'], ['シャキーン', 'キラ'],
      ['バサッ', 'バサバサ'], ['ドンッ', 'ズドン'], ['パチン', 'パチッ'],
    ];
    const FLIP_SFX = [
      ['ペラッ', 'サッ'], ['パラッ', 'ラッ'], ['ペラリ', 'ペラ'],
      ['バサッ', 'ササッ'], ['めくるっ', 'シャッ'], ['パラパラ', 'ララッ'],
      ['ピラッ', 'ピシッ'], ['スパッ', 'パン'], ['シャッ', 'シャキッ'],
      ['バラバラ', 'バサバサ'], ['ぺらん', 'ぺら'], ['ザッ', 'ザザッ'],
    ];
    const CLOSE_SFX = [
      ['パタン', 'プルッ'], ['バタン', 'ドサッ'], ['ピシャッ', 'パタリ'],
    ];
    const STAMP_SFX = [['ペタッ', 'ペタ'], ['ペタン', 'タン'], ['ポン', 'ポンッ']];
    const ASK_SFX = [['ピシッ', 'シャキ'], ['パッ', 'ピピッ'], ['シャキッ', 'キラ']];
    const SIDE_SFX = ['キラ', 'サワ', 'ドキ', 'ワク', 'パチ', 'ピコ', 'ザワ', 'ふわ'];

    const pick = (list) => list[Math.floor(Math.random() * list.length)];

    // -------------------------------------------------------------------- css

    const CSS = `
.ab-root{
  position:fixed;inset:0;z-index:70;pointer-events:none;
  color:var(--ab-ink);
  --ab-paper:var(--sk-paper,#fdfcff);
  --ab-paper2:var(--sk-paper2,#f8f6ff);
  --ab-card:#ffffff;
  --ab-cover:#2a2444;
  --ab-ink:var(--sk-ink,#1d1a4a);
  --ab-pink:var(--sk-pink,#ff5fa8);
  --ab-violet:var(--sk-line,#5a4fd8);
  --ab-lav:var(--sk-lav,#b8b3ff);
  --ab-cast:var(--sk-cast,#b8b3ff);
  --ab-scrim:rgba(20,17,31,.46);
  --ab-ink2:color-mix(in srgb,var(--ab-ink) 66%,transparent);
  --ab-ink3:color-mix(in srgb,var(--ab-ink) 50%,transparent);
  --ab-line:color-mix(in srgb,var(--ab-ink) 18%,transparent);
  --ab-hair:color-mix(in srgb,var(--ab-ink) 10%,transparent);
  --ab-serif:'Songti SC','Noto Serif CJK SC','STSong','SimSun',serif;
  --ab-ui:-apple-system,BlinkMacSystemFont,'PingFang SC','Helvetica Neue',sans-serif;
  --ab-mono:ui-monospace,'SF Mono',Menlo,Consolas,monospace;
  --ab-spring:cubic-bezier(.2,1.3,.4,1);
  --ab-book-scale:1;
}
body[data-ds-dark-theme] .ab-root{
  --ab-paper:var(--sk-paper,#14111f);
  --ab-paper2:#221d3a;
  --ab-card:#1c1830;
  --ab-cover:#221d3a;
  --ab-ink:var(--sk-ink,#efeaff);
  --ab-pink:var(--sk-pink,#ff7ab8);
  --ab-violet:var(--sk-line,#8f8df7);
  --ab-lav:var(--sk-lav,#4a3fa0);
  --ab-cast:var(--sk-cast,rgba(90,79,216,.55));
  --ab-scrim:rgba(6,4,12,.64);
}
.ab-root *{box-sizing:border-box}
.ab-root button{font-family:inherit}
.ab-sr{
  position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;
  clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0;
}

/* ── the corner book ─────────────────────────────────────────────────────── */
.ab-corner{
  position:fixed;width:62px;height:86px;padding:0;border:0;background:none;
  pointer-events:auto;cursor:grab;touch-action:none;user-select:none;
  -webkit-user-select:none;-webkit-tap-highlight-color:transparent;
  transform:rotate(-.5deg);transition:transform 180ms var(--ab-spring);
}
.ab-corner:focus-visible{outline:2px dashed var(--ab-violet);outline-offset:4px;border-radius:3px}
.ab-corner[data-dragging='1']{cursor:grabbing;transform:rotate(1.5deg) scale(.98)}
.ab-cb-pages{
  position:absolute;left:4px;top:11px;width:53px;height:69px;
  background:var(--ab-paper);border:2px solid var(--ab-ink);border-radius:2px 4px 4px 2px;
  box-shadow:2px 2px 0 var(--ab-paper2),3px 3px 0 var(--ab-line);
  transform:rotate(-1.3deg);transition:transform 220ms var(--ab-spring);
}
.ab-cb-cover{
  position:absolute;left:0;top:6px;width:55px;height:72px;
  background:var(--ab-cover);border:2px solid var(--ab-ink);border-radius:2px 4px 4px 2px;
  box-shadow:4px 6px 0 var(--ab-cast);transform:rotate(-3deg);transform-origin:50% 100%;
  transition:transform 220ms var(--ab-spring),box-shadow 220ms var(--ab-spring);
}
.ab-cb-spine{
  position:absolute;left:0;top:0;bottom:0;width:9px;border-right:1px solid rgba(253,252,255,.2);
  border-radius:2px 0 0 2px;
  background:linear-gradient(90deg,rgba(0,0,0,.42),rgba(0,0,0,0) 88%);
}
.ab-cb-frame{position:absolute;inset:5px 6px 5px 12px;border:1px solid rgba(253,252,255,.32)}
.ab-cb-title{
  position:absolute;right:6px;top:9px;writing-mode:vertical-rl;text-orientation:upright;
  font-family:var(--ab-serif);font-size:8px;line-height:1;letter-spacing:.2em;color:#fdfcff;
}
.ab-cb-seal{
  position:absolute;right:7px;bottom:7px;width:14px;height:14px;display:grid;place-items:center;
  border:1.5px solid var(--ab-pink);border-radius:2px;
  background:color-mix(in srgb,var(--ab-cover) 72%,transparent);
  color:#ff9ac6;font-family:var(--ab-serif);font-size:8px;transform:rotate(-6deg);
}
.ab-cb-ribbon{
  position:absolute;left:30px;top:3px;width:6px;height:21px;z-index:3;
  background:var(--ab-pink);box-shadow:inset 1.5px 0 0 rgba(29,26,74,.66);
  clip-path:polygon(0 0,100% 0,100% 100%,50% 70%,0 100%);
  transform:rotate(2deg);transform-origin:50% 0;
}
.ab-corner:hover .ab-cb-cover,
.ab-corner:focus-visible .ab-cb-cover{
  transform:rotate(-1.4deg) translateY(-4px) scale(1.04);box-shadow:4px 8px 0 var(--ab-pink);
}
.ab-corner:hover .ab-cb-pages{transform:rotate(-.6deg) translate(1px,-1px)}
.ab-corner:hover .ab-cb-ribbon{animation:abCbSway 1.4s ease-in-out infinite}
@keyframes abCbSway{0%,100%{transform:rotate(2deg)}50%{transform:rotate(9deg)}}
.ab-corner:active .ab-cb-cover{
  transform:rotate(-1.8deg) translateY(1px) scale(.99);box-shadow:2px 3px 0 var(--ab-cast);
}
.ab-cb-grip{
  position:absolute;left:-7px;top:50%;transform:translateY(-50%);
  display:flex;flex-direction:column;gap:2px;opacity:0;transition:opacity 150ms ease;
}
.ab-cb-grip i{width:3px;height:3px;border-radius:50%;background:var(--ab-ink3)}
.ab-corner:hover .ab-cb-grip{opacity:.8}

/* ── the veil ────────────────────────────────────────────────────────────── */
.ab-veil{
  position:fixed;inset:0;z-index:71;display:grid;place-items:center;
  padding:0 24px 48px;background:var(--ab-scrim);
  opacity:0;visibility:hidden;pointer-events:none;overscroll-behavior:contain;
  /* A little longer on the way out, so the closing beat is actually seen. */
  transition:opacity 320ms ease,visibility 0s linear 320ms;
}
.ab-veil[data-open='1']{opacity:1;visibility:visible;pointer-events:auto;transition:opacity 220ms ease,visibility 0s}
.ab-veil::before{
  content:'';position:absolute;inset:0;pointer-events:none;
  background-image:radial-gradient(rgba(253,252,255,.16) 1px,transparent 1.1px);
  background-size:6px 6px;opacity:.5;
}
.ab-book-wrap{position:relative;display:grid;place-items:center;transform:scale(var(--ab-book-scale));transform-origin:center center}

/* ── the book ────────────────────────────────────────────────────────────── */
.ab-book{
  position:relative;width:704px;height:402px;perspective:1900px;transform-origin:50% 50%;
  outline:none;transition:transform 560ms cubic-bezier(.16,.8,.24,1) 140ms;
}
.ab-book[data-stage='closed']{
  cursor:pointer;transform:translateX(-25%) rotate(-1.2deg);
  filter:drop-shadow(8px 8px 0 color-mix(in srgb,var(--ab-ink) 30%,transparent));
}
.ab-book[data-stage='open']{
  cursor:pointer;transform:translateX(0) rotate(-.4deg);
  filter:drop-shadow(6px 6px 0 color-mix(in srgb,var(--ab-ink) 22%,transparent));
}
.ab-book[data-stage='open']:hover{
  filter:drop-shadow(9px 9px 0 color-mix(in srgb,var(--ab-ink) 26%,transparent));
}.ab-book[data-stage='open']:focus-visible{outline:2px dashed var(--ab-pink);outline-offset:6px}
.ab-book[data-stage='closed']:hover{transform:translateX(-25%) rotate(-1.2deg) translateY(-4px)}
.ab-book[data-stage='closed']:hover .ab-cover-face{box-shadow:inset 0 0 0 3px var(--ab-pink)}
.ab-book-stage{position:absolute;inset:0;transform-style:preserve-3d}

.ab-cast-shadow{
  position:absolute;left:50%;top:0;width:50%;height:100%;z-index:3;transform-origin:left center;
  background:linear-gradient(90deg,rgba(16,12,38,.34),rgba(16,12,38,0) 74%);
  opacity:0;pointer-events:none;
}
.ab-book[data-stage='open'] .ab-cast-shadow{animation:abCastLift 700ms cubic-bezier(.3,.7,.2,1) both}
@keyframes abCastLift{
  0%{opacity:.9;transform:scaleX(1)}
  55%{opacity:.32}
  100%{opacity:0;transform:scaleX(.16)}
}
.ab-spine-light{
  position:absolute;left:50%;top:5%;width:2px;height:90%;z-index:8;transform:translateX(-50%);
  background:linear-gradient(180deg,transparent,#fff 24%,#fff 76%,transparent);
  filter:blur(1.6px);opacity:0;pointer-events:none;
}
.ab-book[data-stage='open'] .ab-spine-light{animation:abSpineLight 1000ms ease-out 180ms both}
@keyframes abSpineLight{0%{opacity:0}26%{opacity:.95}58%{opacity:.42}100%{opacity:0}}
.ab-glow{
  position:absolute;left:50%;top:50%;width:1040px;height:700px;z-index:0;pointer-events:none;
  transform:translate(-50%,-50%) scale(.72);
  background:radial-gradient(46% 44% at 50% 50%,
    rgba(255,200,226,.6),rgba(255,95,168,.38) 30%,rgba(184,179,255,.26) 52%,rgba(184,179,255,0) 76%);
  opacity:0;transition:opacity 600ms ease 160ms,transform 1100ms cubic-bezier(.2,.8,.2,1) 160ms;
}
.ab-book[data-stage='open'] .ab-glow{
  opacity:1;transform:translate(-50%,-50%) scale(1);
  animation:abGlowBloom 1500ms ease-out 220ms both;
}
@keyframes abGlowBloom{
  0%{opacity:0;transform:translate(-50%,-50%) scale(.6)}
  26%{opacity:1;transform:translate(-50%,-50%) scale(1.06)}
  58%{opacity:.9}
  100%{opacity:.92;transform:translate(-50%,-50%) scale(1)}
}
body[data-ds-dark-theme] .ab-glow{
  background:radial-gradient(46% 44% at 50% 50%,
    rgba(255,190,220,.42),rgba(255,122,184,.32) 30%,rgba(143,141,247,.3) 52%,rgba(143,141,247,0) 76%);
}
.ab-book-pages{
  position:absolute;inset:0;z-index:2;display:flex;justify-content:flex-end;
  filter:none;transition:filter 760ms ease 180ms,box-shadow 900ms ease 200ms;
}
.ab-book[data-stage='open'] .ab-book-pages{
  filter:drop-shadow(7px 7px 0 color-mix(in srgb,var(--ab-ink) 26%,transparent)) drop-shadow(0 0 26px rgba(255,95,168,.34));
  box-shadow:0 0 72px 10px rgba(255,95,168,.26);
  transition:filter 760ms ease 180ms,box-shadow 1000ms ease 260ms;
}
.ab-book-pages::before{
  content:'';position:absolute;inset:-1px;z-index:5;pointer-events:none;opacity:0;
  background:radial-gradient(62% 62% at 50% 46%,rgba(255,244,250,.92),rgba(255,244,250,0) 72%);
}
.ab-book[data-stage='open'] .ab-book-pages::before{animation:abFlash 640ms ease-out 400ms}
@keyframes abFlash{0%{opacity:0}18%{opacity:.5}100%{opacity:0}}
body[data-ds-dark-theme] .ab-book-pages::before{
  background:radial-gradient(62% 62% at 50% 46%,rgba(255,220,240,.34),rgba(255,220,240,0) 72%);
}
.ab-book-pages::after{
  content:'';position:absolute;top:5px;right:-7px;bottom:-7px;width:10px;z-index:-1;
  background:var(--ab-paper);border:1.5px solid var(--ab-ink);border-left:none;border-radius:0 3px 3px 0;
  box-shadow:3px 3px 0 var(--ab-paper2),4px 4px 0 var(--ab-line);
}
.ab-page{
  position:relative;width:50%;height:100%;background:var(--ab-paper);
  border:2px solid var(--ab-ink);padding:30px 28px 24px;overflow:hidden;
}
/* The right page is the only page with words on it. */
.ab-page-right{
  border-left:1px solid var(--ab-line);border-radius:0 4px 4px 0;
  display:flex;flex-direction:column;justify-content:center;
}
.ab-page-right::after{
  content:'';position:absolute;inset:0;pointer-events:none;transform:translateX(-130%);
  background:linear-gradient(105deg,transparent 36%,rgba(255,255,255,.55) 48%,transparent 60%);
}
body[data-ds-dark-theme] .ab-page-right::after{
  background:linear-gradient(105deg,transparent 36%,rgba(255,255,255,.16) 48%,transparent 60%);
}
.ab-book[data-stage='open'] .ab-page-right::after{animation:abPageShine 900ms ease-out 430ms}
@keyframes abPageShine{0%{transform:translateX(-130%)}100%{transform:translateX(130%)}}
.ab-page-right::before{
  content:'';position:absolute;top:0;left:0;bottom:0;width:26px;opacity:.5;pointer-events:none;
  background:linear-gradient(90deg,color-mix(in srgb,var(--ab-ink) 12%,transparent),transparent);
}
.ab-page-no{
  position:absolute;top:16px;right:20px;
  font-family:var(--ab-mono);font-size:9.5px;color:var(--ab-ink3);letter-spacing:.08em;
}
.ab-page-label{
  font-family:var(--ab-mono);font-size:9px;letter-spacing:.2em;color:var(--ab-ink3);
  text-transform:uppercase;
}
.ab-answer{
  margin-top:12px;font-family:var(--ab-serif);font-size:31px;font-weight:600;
  line-height:1.6;letter-spacing:.01em;color:var(--ab-ink);overflow-wrap:anywhere;
}
/* Longer parody answers step down instead of pushing the seal off the page. */
.ab-answer[data-size='md']{font-size:27px;line-height:1.58}
.ab-answer[data-size='sm']{font-size:22.5px;line-height:1.52}
.ab-answer .ab-hl{
  background:linear-gradient(transparent 56%,color-mix(in srgb,var(--ab-pink) 44%,transparent) 56%);
  padding:0 1px;
}
.ab-answer-note{margin-top:22px;font-size:10.5px;color:var(--ab-ink3);letter-spacing:.04em}
.ab-seal{
  display:grid;place-items:center;width:30px;height:30px;border:1.5px solid var(--ab-pink);
  border-radius:50%;color:var(--ab-pink);font-family:var(--ab-serif);font-size:13px;
  opacity:.82;transform:rotate(-8deg);
}
.ab-page-seal{position:absolute;right:26px;bottom:22px;width:28px;height:28px;font-size:13px}

/* ── the cover: hinged on the spine, swings open over the left page ──────── */
.ab-cover{
  position:absolute;left:50%;top:0;width:50%;height:100%;z-index:6;
  transform-origin:left center;transform-style:preserve-3d;
  transition:transform 880ms cubic-bezier(.42,0,.58,1);
}
.ab-book[data-stage='open'] .ab-cover{transform:rotateY(-180deg);pointer-events:none}
.ab-cover-face{
  position:absolute;inset:0;backface-visibility:hidden;overflow:hidden;
  border:2px solid var(--ab-ink);border-radius:3px 0 0 3px;background:var(--ab-cover);
}
.ab-cover-face::before{content:'';position:absolute;inset:12px;border:1px solid rgba(253,252,255,.36);pointer-events:none}
.ab-ct{
  position:absolute;left:0;right:0;top:96px;text-align:center;
  font-family:var(--ab-serif);font-size:34px;color:#fdfcff;letter-spacing:.16em;line-height:1.3;
  padding-left:.16em;
}
.ab-cs{
  position:absolute;left:0;right:0;top:208px;text-align:center;
  font-family:var(--ab-mono);font-size:8px;letter-spacing:.34em;color:rgba(253,252,255,.62);
}
.ab-cline{
  position:absolute;left:50%;top:190px;width:46px;height:1.5px;transform:translateX(-50%);
  background:rgba(253,252,255,.42);
}
.ab-cseal{
  position:absolute;right:30px;bottom:52px;width:34px;height:34px;display:grid;place-items:center;
  border:1.5px solid rgba(255,95,168,.9);border-radius:50%;color:#ff9ac6;
  font-family:var(--ab-serif);font-size:15px;transform:rotate(-8deg);
}
.ab-cspine{
  position:absolute;left:0;top:0;bottom:0;width:12px;
  background:linear-gradient(90deg,rgba(0,0,0,.32),transparent);
  border-right:1px solid rgba(253,252,255,.22);
}
/* The back of the cover is the left page of the spread. It is paper and
 * nothing else: no 「你问的是」, no question. */
.ab-cover-back{
  transform:rotateY(180deg);background:var(--ab-paper);border-radius:3px 0 0 3px;
}
.ab-cover-back::before{display:none}
.ab-cover-back::after{
  content:'';position:absolute;top:0;right:0;bottom:0;width:26px;opacity:.5;
  background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--ab-ink) 12%,transparent));
}

/* ── page turn ───────────────────────────────────────────────────────────── */
.ab-turn-sheet{
  position:absolute;left:50%;top:0;width:50%;height:100%;display:none;z-index:4;
  background:linear-gradient(90deg,var(--ab-paper2),var(--ab-paper));
  border:2px solid var(--ab-ink);border-left:none;border-radius:0 4px 4px 0;
  transform-origin:left center;transform-style:preserve-3d;backface-visibility:visible;
}
.ab-turn-sheet[data-run='1']{display:block;animation:abTurn 660ms cubic-bezier(.3,.8,.2,1) forwards}
.ab-turn-sheet[data-run='1']::after{
  content:'';position:absolute;inset:0;
  background:linear-gradient(90deg,transparent 40%,color-mix(in srgb,var(--ab-ink) 16%,transparent));
  animation:abTurnShade 660ms ease forwards;
}
@keyframes abTurn{0%{transform:rotateY(0deg)}100%{transform:rotateY(-172deg)}}
@keyframes abTurnShade{0%,100%{opacity:0}55%{opacity:1}}

/* ── manga beats ─────────────────────────────────────────────────────────
 * One beat per action. Each beat picks a main word, a smaller echo word, a
 * vertical marginal word and a random tilt, so two page turns never look the
 * same. The layers are: speed lines, halftone dots, a jagged burst, an impact
 * ring, the word, the echo, the margin word and three sparkles. */
.ab-fx{position:absolute;inset:0;z-index:9;pointer-events:none;overflow:visible}
.ab-fx > *{position:absolute;opacity:0;will-change:transform,opacity}
.ab-fx[data-run='1'] > *{animation-duration:640ms;animation-timing-function:ease-out;animation-fill-mode:both}
.ab-fx-lines{
  left:50%;top:32%;width:560px;height:380px;transform:translate(-50%,-50%) scale(.55);
  background:repeating-conic-gradient(from 0deg at 50% 50%,
    color-mix(in srgb,var(--ab-ink) 74%,transparent) 0deg .7deg,transparent .7deg 5.6deg);
  -webkit-mask-image:radial-gradient(closest-side,transparent 28%,#000 42%,transparent 82%);
  mask-image:radial-gradient(closest-side,transparent 28%,#000 42%,transparent 82%);
}
.ab-fx-dots{
  left:50%;top:29%;width:240px;height:166px;
  transform:translate(-50%,-50%) rotate(-6deg) scale(.6);
  background-image:radial-gradient(var(--ab-pink) 1.7px,transparent 1.8px);
  background-size:7px 7px;
  -webkit-mask-image:radial-gradient(closest-side,#000 24%,transparent 74%);
  mask-image:radial-gradient(closest-side,#000 24%,transparent 74%);
}
.ab-fx-burst{
  left:50%;top:25%;width:258px;height:190px;
  transform:translate(-50%,-50%) rotate(var(--ab-rot,-8deg)) scale(.45);
  background:color-mix(in srgb,var(--ab-pink) 17%,var(--ab-paper));
  clip-path:polygon(50% 0,58% 17%,75% 7%,70% 26%,92% 22%,79% 40%,100% 50%,79% 60%,
    92% 78%,70% 74%,75% 93%,58% 83%,50% 100%,42% 83%,25% 93%,30% 74%,8% 78%,21% 60%,
    0 50%,21% 40%,8% 22%,30% 26%,25% 7%,42% 17%);
}
.ab-fx-ring{
  left:50%;top:27%;width:180px;height:180px;margin:-90px 0 0 -90px;
  border:2.5px solid var(--ab-pink);border-radius:50%;
}
.ab-fx-word{
  left:50%;top:25%;transform:translate(-50%,-50%) rotate(var(--ab-rot,-8deg)) scale(1.7);
  font-family:var(--ab-serif);font-style:italic;font-weight:700;font-size:37px;line-height:1;
  white-space:nowrap;color:var(--ab-ink);
  text-shadow:2px 0 0 var(--ab-paper),-2px 0 0 var(--ab-paper),0 2px 0 var(--ab-paper),0 -2px 0 var(--ab-paper),
    2px 2px 0 var(--ab-paper),-2px -2px 0 var(--ab-paper),2px -2px 0 var(--ab-paper),-2px 2px 0 var(--ab-paper),
    4px 5px 0 var(--ab-pink);
}
.ab-fx-sub{
  left:calc(50% - var(--ab-subx,92px));top:calc(25% + var(--ab-suby,48px));
  transform:translate(-50%,-50%) rotate(var(--ab-srot,10deg)) scale(.4);
  font-family:var(--ab-serif);font-style:italic;font-weight:700;font-size:18px;line-height:1;
  white-space:nowrap;color:var(--ab-ink);
  text-shadow:1.5px 0 0 var(--ab-paper),-1.5px 0 0 var(--ab-paper),0 1.5px 0 var(--ab-paper),0 -1.5px 0 var(--ab-paper),
    3px 3px 0 var(--ab-pink);
}
.ab-fx-side{
  left:calc(50% - 172px);top:12%;
  writing-mode:vertical-rl;text-orientation:upright;
  font-family:var(--ab-serif);font-size:12px;letter-spacing:.26em;color:var(--ab-ink2);
  transform:rotate(var(--ab-srot,8deg)) scaleY(.5);
}
.ab-fx-spark{
  width:19px;height:19px;background:var(--ab-pink);
  clip-path:polygon(50% 0,61% 39%,100% 50%,61% 61%,50% 100%,39% 61%,0 50%,39% 39%);
}
.ab-fx-spark[data-i='1']{left:calc(50% - 152px);top:15%}
.ab-fx-spark[data-i='2']{left:calc(50% + 132px);top:45%;width:12px;height:12px;background:var(--ab-violet)}
.ab-fx-spark[data-i='3']{left:calc(50% + 58px);top:66%;width:9px;height:9px}
.ab-fx[data-kind='open'] .ab-fx-word{top:23%;font-size:41px}
.ab-fx[data-kind='open'] .ab-fx-lines{top:30%}
.ab-fx[data-kind='open'] .ab-fx-burst{top:23%;width:300px;height:220px}
.ab-fx[data-kind='open'] .ab-fx-side{top:15%}
.ab-fx[data-kind='close'] .ab-fx-word{top:34%;font-size:31px}
.ab-fx[data-kind='close'] .ab-fx-lines{top:36%;opacity:.4}

.ab-fx[data-run='1'] .ab-fx-lines{animation-name:abFxLines}
.ab-fx[data-run='1'] .ab-fx-dots{animation-name:abFxDots}
.ab-fx[data-run='1'] .ab-fx-burst{animation-name:abFxBurst}
.ab-fx[data-run='1'] .ab-fx-ring{animation-name:abFxRing;animation-duration:560ms}
.ab-fx[data-run='1'] .ab-fx-word{animation-name:abFxWord;animation-duration:680ms}
.ab-fx[data-run='1'] .ab-fx-sub{animation-name:abFxSub;animation-duration:600ms;animation-delay:80ms}
.ab-fx[data-run='1'] .ab-fx-side{animation-name:abFxSide;animation-duration:700ms;animation-delay:40ms}
.ab-fx[data-run='1'] .ab-fx-spark{animation-name:abFxSpark;animation-duration:560ms}
.ab-fx[data-run='1'] .ab-fx-spark[data-i='2']{animation-delay:70ms}
.ab-fx[data-run='1'] .ab-fx-spark[data-i='3']{animation-delay:150ms}
@keyframes abFxLines{
  0%{opacity:0;transform:translate(-50%,-50%) scale(.5) rotate(-5deg)}
  13%{opacity:.95}
  58%{opacity:.55}
  100%{opacity:0;transform:translate(-50%,-50%) scale(1.22) rotate(3deg)}
}
@keyframes abFxDots{
  0%{opacity:0;transform:translate(-50%,-50%) rotate(-6deg) scale(.55)}
  17%{opacity:.75}
  100%{opacity:0;transform:translate(-50%,-50%) rotate(-2deg) scale(1.18)}
}
@keyframes abFxBurst{
  0%{opacity:0;transform:translate(-50%,-50%) rotate(var(--ab-rot,-8deg)) scale(.35)}
  16%{opacity:.58;transform:translate(-50%,-50%) rotate(var(--ab-rot,-8deg)) scale(1.02)}
  56%{opacity:.42}
  100%{opacity:0;transform:translate(-50%,-50%) rotate(var(--ab-rot,-8deg)) scale(1.14)}
}
@keyframes abFxRing{
  0%{opacity:0;transform:scale(.18)}
  14%{opacity:.85}
  100%{opacity:0;transform:scale(1.95)}
}
@keyframes abFxWord{
  0%{opacity:0;transform:translate(-50%,-50%) rotate(var(--ab-rot,-8deg)) scale(1.78)}
  14%{opacity:1;transform:translate(-50%,-50%) rotate(var(--ab-rot,-8deg)) scale(.9)}
  25%{transform:translate(-50%,-50%) rotate(var(--ab-rot,-8deg)) scale(1.08)}
  36%{transform:translate(-50%,-50%) rotate(var(--ab-rot,-8deg)) scale(1)}
  76%{opacity:1;transform:translate(-50%,-50%) rotate(var(--ab-rot,-8deg)) scale(1)}
  100%{opacity:0;transform:translate(-50%,-50%) rotate(calc(var(--ab-rot,-8deg) + 4deg)) scale(.84)}
}
@keyframes abFxSub{
  0%{opacity:0;transform:translate(-50%,-50%) rotate(var(--ab-srot,10deg)) scale(.35)}
  22%{opacity:1;transform:translate(-50%,-50%) rotate(var(--ab-srot,10deg)) scale(1.18)}
  40%{transform:translate(-50%,-50%) rotate(var(--ab-srot,10deg)) scale(1)}
  100%{opacity:0;transform:translate(-50%,-50%) rotate(calc(var(--ab-srot,10deg) + 6deg)) scale(1.04)}
}
@keyframes abFxSide{
  0%{opacity:0;transform:rotate(var(--ab-srot,8deg)) scaleY(.4)}
  24%{opacity:.85}
  100%{opacity:0;transform:rotate(var(--ab-srot,8deg)) scaleY(1.1) translateY(-8px)}
}
@keyframes abFxSpark{
  0%{opacity:0;transform:scale(.2) rotate(14deg)}
  28%{opacity:1;transform:scale(1.25) rotate(14deg)}
  46%{transform:scale(1) rotate(14deg)}
  100%{opacity:0;transform:scale(.3) rotate(40deg) translateY(-6px)}
}

/* the little stamp that lands with a new answer, and the slip's own beat */
.ab-seal-fx{
  position:absolute;right:20px;bottom:56px;pointer-events:none;
  font-family:var(--ab-serif);font-style:italic;font-weight:700;font-size:11px;
  color:var(--ab-pink);opacity:0;transform:rotate(9deg);
  animation:abSealFx 760ms ease-out 250ms both;
}
@keyframes abSealFx{
  0%{opacity:0;transform:scale(1.7) rotate(9deg)}
  16%{opacity:.95;transform:scale(.92) rotate(9deg)}
  28%{transform:scale(1) rotate(9deg)}
  70%{opacity:.75}
  100%{opacity:0;transform:translateY(-7px) rotate(9deg)}
}
.ab-ask-sfx{
  position:absolute;left:92px;top:-18px;pointer-events:none;
  font-family:var(--ab-serif);font-style:italic;font-weight:700;font-size:15px;
  color:var(--ab-pink);transform:rotate(8deg);
  animation:abAskSfx 700ms ease-out both;
}
@keyframes abAskSfx{
  0%{opacity:0;transform:scale(.4) rotate(8deg)}
  18%{opacity:1;transform:scale(1.16) rotate(8deg)}
  48%{opacity:.9;transform:scale(1) rotate(8deg)}
  100%{opacity:0;transform:translateY(-11px) rotate(8deg)}
}

/* ── the question slip, pinned above the corner book ───────────────────── */
.ab-ask{
  position:fixed;z-index:72;width:340px;pointer-events:auto;
  padding:13px 15px 12px;background:var(--ab-paper);border:2px solid var(--ab-ink);
  border-radius:2px;box-shadow:7px 7px 0 var(--ab-cast);
  animation:abAskIn 190ms cubic-bezier(.2,1.3,.4,1) both;
}
@keyframes abAskIn{from{opacity:0;transform:translateY(8px) scale(.97)}to{opacity:1;transform:none}}
.ab-ask::before{
  content:'';position:absolute;inset:0;pointer-events:none;opacity:.8;
  background-image:radial-gradient(color-mix(in srgb,var(--ab-ink) 15%,transparent) 1px,transparent 1.1px);
  background-size:7px 7px;
  -webkit-mask-image:radial-gradient(38% 52% at 96% 6%,#000 0%,transparent 76%);
  mask-image:radial-gradient(38% 52% at 96% 6%,#000 0%,transparent 76%);
}
.ab-ask-head{display:flex;align-items:center;justify-content:space-between;position:relative}
.ab-ask-tag{
  padding:2px 8px 3px;background:var(--ab-ink);color:var(--ab-paper);
  font-size:10px;font-weight:800;line-height:1.3;letter-spacing:.18em;transform:rotate(-1deg);
}
.ab-ask-head .ab-seal{width:24px;height:24px;font-size:11px;transform:rotate(6deg)}
.ab-ask-form{display:flex;align-items:flex-end;gap:8px;margin-top:15px;position:relative}
.ab-ask-input{
  flex:1;min-width:0;background:none;border:0;border-bottom:1.5px dashed var(--ab-ink3);
  padding:3px 2px 6px;font-family:var(--ab-serif);font-size:16px;line-height:1.4;color:var(--ab-ink);
  outline:none;border-radius:0;
}
.ab-ask-input::placeholder{
  color:var(--ab-ink3);font-family:var(--ab-ui);font-size:12px;letter-spacing:.02em;
}
.ab-ask-input:focus{border-bottom-color:var(--ab-pink);border-bottom-style:solid}
.ab-ask-send{
  flex:none;height:30px;padding:0 11px;border:1.5px solid var(--ab-ink);border-radius:7px;
  background:var(--ab-ink);color:var(--ab-paper);font-size:12px;font-weight:700;letter-spacing:.12em;
  box-shadow:2px 2px 0 var(--ab-pink);cursor:pointer;
  transition:transform 130ms var(--ab-spring),box-shadow 130ms var(--ab-spring);
}
.ab-ask-send:hover{transform:translate(-1px,-1px);box-shadow:3px 3px 0 var(--ab-pink)}
.ab-ask-send:active{transform:translate(1px,2px);box-shadow:1px 1px 0 var(--ab-pink)}
.ab-ask-send:focus-visible{outline:2px dashed var(--ab-pink);outline-offset:3px}
.ab-ask-foot{
  margin-top:9px;display:flex;justify-content:space-between;gap:8px;position:relative;
  font-family:var(--ab-mono);font-size:9px;color:var(--ab-ink3);letter-spacing:.06em;
}

/* ── small windows keep the spread readable instead of clipping it ──────── */
@media (max-width:980px){.ab-root{--ab-book-scale:.84}}
@media (max-width:780px){.ab-root{--ab-book-scale:.68}}
@media (max-width:620px){.ab-root{--ab-book-scale:.52}}

@media (prefers-reduced-motion:reduce){
  .ab-root *,.ab-root *::before,.ab-root *::after{
    animation:none !important;transition:none !important;
  }
}
`;

    // --------------------------------------------------------------- storage

    const readPos = () => {
      try {
        const raw = localStorage.getItem(POS_KEY);
        const p = raw ? JSON.parse(raw) : null;
        return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null;
      } catch {
        return null;
      }
    };
    const savePos = (pos) => {
      try {
        localStorage.setItem(POS_KEY, JSON.stringify(pos));
      } catch {
        /* private mode: the book simply does not remember */
      }
    };
    const clampPos = (x, y) => {
      const maxX = Math.max(8, window.innerWidth - CORNER_W - 8);
      const maxY = Math.max(8, window.innerHeight - CORNER_H - 8);
      return { x: Math.min(Math.max(8, Math.round(x)), maxX), y: Math.min(Math.max(8, Math.round(y)), maxY) };
    };

    // The spread counts every answer the book has ever dealt, not just today's.
    // v1 stored { d, n } and reset at midnight; that shape is still read once so
    // an existing installation continues from its current number.
    const readCount = () => {
      try {
        const raw = localStorage.getItem(COUNT_KEY);
        const p = raw ? JSON.parse(raw) : null;
        const n = typeof p === 'number' ? p : p && p.n;
        if (Number.isFinite(n) && n > 0) return n;
      } catch {
        /* ignore */
      }
      return 0;
    };
    const saveCount = (n) => {
      try {
        localStorage.setItem(COUNT_KEY, String(n));
      } catch {
        /* ignore */
      }
    };

    // -------------------------------------------------------------- answers

    const shuffle = (n) => {
      const order = Array.from({ length: n }, (_, i) => i);
      for (let i = order.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = order[i];
        order[i] = order[j];
        order[j] = t;
      }
      return order;
    };

    const drawNext = (bagRef, size, prev) => {
      let bag = bagRef.current;
      if (!bag || bag.cursor >= bag.order.length) {
        bag = { order: shuffle(size), cursor: 0 };
        bagRef.current = bag;
      }
      let index = bag.order[bag.cursor];
      bag.cursor += 1;
      if (index === prev && bag.cursor < bag.order.length) {
        index = bag.order[bag.cursor];
        bag.cursor += 1;
      }
      return index;
    };

    // ------------------------------------------------------------- rendering

    const Highlighted = ({ item }) => {
      const { t, hl } = item;
      if (!hl) return t;
      const i = t.indexOf(hl);
      if (i < 0) return t;
      return [
        t.slice(0, i),
        h('span', { key: 'hl', className: 'ab-hl' }, hl),
        t.slice(i + hl.length),
      ];
    };

    const reducedMotion = () =>
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function Root({ t, lang }) {
      const answers = lang() === 'en' ? ANSWERS_EN : ANSWERS_ZH;

      const bagRef = useRef(null);
      const [index, setIndex] = useState(() => drawNext(bagRef, answers.length, -1));
      const [count, setCount] = useState(readCount);
      const [open, setOpen] = useState(false);
      const [stage, setStage] = useState('closed');
      const [turning, setTurning] = useState(false);
      const [pos, setPos] = useState(() => {
        const saved = readPos();
        return saved ? clampPos(saved.x, saved.y) : clampPos(window.innerWidth - CORNER_W - 20, window.innerHeight - CORNER_H - 78);
      });
      const [dragging, setDragging] = useState(false);
      const [askOpen, setAskOpen] = useState(false);
      const [question, setQuestion] = useState('');
      const [askPos, setAskPos] = useState(null);
      const [fxBeat, setFxBeat] = useState(null);
      const [stampBeat, setStampBeat] = useState(null);
      const [askBeat, setAskBeat] = useState(null);

      const posRef = useRef(pos);
      const indexRef = useRef(index);
      const countRef = useRef(count);
      const dragRef = useRef(null);
      const movedRef = useRef(false);
      const timersRef = useRef([]);
      const openedAtRef = useRef(0);
      const fxSeqRef = useRef(0);
      const stampSeqRef = useRef(0);
      const askSeqRef = useRef(0);

      const cornerRef = useRef(null);
      const bookRef = useRef(null);
      const veilRef = useRef(null);
      const askRef = useRef(null);
      const inputRef = useRef(null);

      useEffect(() => {
        posRef.current = pos;
      }, [pos]);

      const after = (ms, fn) => {
        const id = setTimeout(fn, ms);
        timersRef.current.push(id);
        return id;
      };
      const clearTimers = () => {
        timersRef.current.forEach((id) => clearTimeout(id));
        timersRef.current = [];
      };
      useEffect(
        () => () => {
          timersRef.current.forEach((id) => clearTimeout(id));
          timersRef.current = [];
        },
        [],
      );

      useEffect(() => {
        const onResize = () => {
          const next = clampPos(posRef.current.x, posRef.current.y);
          setPos(next);
          savePos(next);
        };
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
      }, []);

      const bumpCount = useCallback(() => {
        const next = countRef.current + 1;
        countRef.current = next;
        setCount(next);
        saveCount(next);
      }, []);

      const fireFx = useCallback((kind) => {
        const pool = kind === 'open' ? OPEN_SFX : kind === 'close' ? CLOSE_SFX : FLIP_SFX;
        const [word, sub] = pick(pool);
        fxSeqRef.current += 1;
        setFxBeat({
          seq: fxSeqRef.current,
          kind,
          word,
          sub,
          side: pick(SIDE_SFX),
          rot: `${(Math.random() * 14 - 7).toFixed(1)}deg`,
          srot: `${(Math.random() * 22 - 11).toFixed(1)}deg`,
          subx: `${Math.round(74 + Math.random() * 54)}px`,
          suby: `${Math.round(34 + Math.random() * 30)}px`,
        });
      }, []);

      const stampNow = useCallback(() => {
        const [word] = pick(STAMP_SFX);
        stampSeqRef.current += 1;
        setStampBeat({ seq: stampSeqRef.current, word });
      }, []);

      const askNow = useCallback(() => {
        const [word] = pick(ASK_SFX);
        askSeqRef.current += 1;
        setAskBeat({ seq: askSeqRef.current, word });
      }, []);

      const openAsk = useCallback(() => {
        // The veil already owns the frame; nothing behind it may open the slip.
        if (open) return;
        setQuestion('');
        setAskPos(null);
        askNow();
        setAskOpen(true);
      }, [askNow, open]);

      const dismissAsk = useCallback(() => {
        setAskOpen(false);
        setQuestion('');
        if (cornerRef.current) cornerRef.current.focus({ preventScroll: true });
      }, []);

      // The question is the ritual, not data: it is never shown on the spread,
      // never stored, and gone the moment the book opens.
      const submitAsk = useCallback(
        (event) => {
          if (event) event.preventDefault();
          clearTimers();
          setAskOpen(false);
          setQuestion('');
          setStage('closed');
          setTurning(false);
          openedAtRef.current = 0;
          setOpen(true);
          bumpCount();
          after(240, () => {
            openedAtRef.current = Date.now();
            setStage('open');
          });
          // Let the cover finish swinging first: the beat is the spread
          // landing, not a word shouted at a closed book.
          after(780, () => fireFx('open'));
        },
        [bumpCount, fireFx],
      );

      const closeDialog = useCallback(() => {
        clearTimers();
        fireFx('close');
        setTurning(false);
        openedAtRef.current = 0;
        setOpen(false);
        after(260, () => setStage('closed'));
        after(30, () => {
          if (cornerRef.current) cornerRef.current.focus({ preventScroll: true });
        });
      }, [fireFx]);

      const openCover = useCallback(() => {
        openedAtRef.current = Date.now();
        setStage((current) => (current === 'closed' ? 'open' : current));
        after(620, () => fireFx('open'));
      }, [fireFx]);

      const advance = useCallback(() => {
        const next = drawNext(bagRef, answers.length, indexRef.current);
        indexRef.current = next;
        setIndex(next);
        bumpCount();
        stampNow();
      }, [answers.length, bumpCount, stampNow]);

      const flip = useCallback(() => {
        if (!open || stage !== 'open' || turning) return;
        // The cover is still swinging: a second click would eat the answer.
        if (openedAtRef.current && Date.now() - openedAtRef.current < 850) return;
        if (reducedMotion()) {
          advance();
          return;
        }
        fireFx('flip');
        setTurning(true);
        after(300, advance);
        after(720, () => setTurning(false));
      }, [advance, fireFx, open, stage, turning]);

      // Focus moves to the spread once it has opened, so Space turns the page.
      useEffect(() => {
        if (!open) return undefined;
        const id = setTimeout(() => {
          if (bookRef.current) bookRef.current.focus({ preventScroll: true });
        }, 300);
        return () => clearTimeout(id);
      }, [open]);

      useEffect(() => {
        if (!open) return undefined;
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            closeDialog();
            return;
          }
          if (event.key !== 'Tab') return;
          const root = veilRef.current;
          if (!root) return;
          const nodes = Array.from(root.querySelectorAll('button:not([disabled]), [tabindex]:not([tabindex="-1"])'));
          if (!nodes.length) return;
          const first = nodes[0];
          const last = nodes[nodes.length - 1];
          const active = document.activeElement;
          if (event.shiftKey) {
            if (active === first || active === bookRef.current || !root.contains(active)) {
              event.preventDefault();
              last.focus();
            }
          } else if (active === last) {
            event.preventDefault();
            first.focus();
          }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
      }, [closeDialog, open]);

      // ------------------------------------------------------ the question slip
      // Pinned above the corner book (below it when there is no room), measured
      // so a long placeholder or a narrow window cannot push it off-screen.
      useLayoutEffect(() => {
        if (!askOpen) return undefined;
        const place = () => {
          const el = askRef.current;
          if (!el) return;
          const w = el.offsetWidth || 340;
          const h = el.offsetHeight || 132;
          const maxLeft = Math.max(12, window.innerWidth - w - 12);
          const left = Math.min(Math.max(12, posRef.current.x + CORNER_W - w), maxLeft);
          const above = posRef.current.y - 12 - h >= 12;
          const top = above
            ? posRef.current.y - 12 - h
            : Math.min(window.innerHeight - h - 12, posRef.current.y + CORNER_H + 12);
          setAskPos({ left, top });
        };
        place();
        window.addEventListener('resize', place);
        return () => window.removeEventListener('resize', place);
      }, [askOpen]);

      useEffect(() => {
        if (!askOpen) return undefined;
        const id = setTimeout(() => {
          if (inputRef.current) inputRef.current.focus({ preventScroll: true });
        }, 60);
        return () => clearTimeout(id);
      }, [askOpen]);

      useEffect(() => {
        if (!askOpen) return undefined;
        const onDown = (event) => {
          const node = event.target;
          if (node instanceof Element && (node.closest('.ab-ask') || node.closest('.ab-corner'))) return;
          setAskOpen(false);
          setQuestion('');
        };
        const onKey = (event) => {
          if (event.key !== 'Escape') return;
          event.preventDefault();
          setAskOpen(false);
          setQuestion('');
          if (cornerRef.current) cornerRef.current.focus({ preventScroll: true });
        };
        document.addEventListener('pointerdown', onDown, true);
        document.addEventListener('keydown', onKey);
        return () => {
          document.removeEventListener('pointerdown', onDown, true);
          document.removeEventListener('keydown', onKey);
        };
      }, [askOpen]);

      // ------------------------------------------------------------- drag
      const onPointerDown = (event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        dragRef.current = {
          id: event.pointerId,
          sx: event.clientX,
          sy: event.clientY,
          ox: posRef.current.x,
          oy: posRef.current.y,
          moved: false,
        };
        movedRef.current = false;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          /* capture is a nicety; the drag still tracks without it */
        }
      };

      const onPointerMove = (event) => {
        const drag = dragRef.current;
        if (!drag || drag.id !== event.pointerId) return;
        const dx = event.clientX - drag.sx;
        const dy = event.clientY - drag.sy;
        if (!drag.moved) {
          if (Math.abs(dx) + Math.abs(dy) < 4) return;
          drag.moved = true;
          movedRef.current = true;
          setDragging(true);
        }
        setPos(clampPos(drag.ox + dx, drag.oy + dy));
      };

      const onPointerUp = (event) => {
        const drag = dragRef.current;
        if (!drag || drag.id !== event.pointerId) return;
        dragRef.current = null;
        setDragging(false);
        if (drag.moved) {
          const next = clampPos(
            drag.ox + (event.clientX - drag.sx),
            drag.oy + (event.clientY - drag.sy),
          );
          posRef.current = next;
          setPos(next);
          savePos(next);
        }
        try {
          event.currentTarget.releasePointerCapture(event.pointerId);
        } catch {
          /* already released */
        }
      };

      const onCornerKeyDown = (event) => {
        const step = event.shiftKey ? 16 : 8;
        let dx = 0;
        let dy = 0;
        if (event.key === 'ArrowLeft') dx = -step;
        else if (event.key === 'ArrowRight') dx = step;
        else if (event.key === 'ArrowUp') dy = -step;
        else if (event.key === 'ArrowDown') dy = step;
        else return;
        event.preventDefault();
        const next = clampPos(posRef.current.x + dx, posRef.current.y + dy);
        setPos(next);
        savePos(next);
      };

      const onCornerClick = (event) => {
        event.stopPropagation();
        if (movedRef.current) {
          movedRef.current = false;
          return;
        }
        if (askOpen) dismissAsk();
        else openAsk();
      };

      const onBookClick = () => {
        if (stage === 'closed') openCover();
        else flip();
      };

      const onBookKeyDown = (event) => {
        if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'Spacebar') return;
        event.preventDefault();
        if (stage === 'closed') openCover();
        else flip();
      };

      const onVeilClick = (event) => {
        // Clicking the paper or the book keeps the book open; anything else on
        // the darkened frame closes it.
        if (event.target instanceof Element && event.target.closest('.ab-book-wrap')) return;
        closeDialog();
      };

      const item = answers[index % answers.length];
      const page = pageOf(index % answers.length);
      const note = t('book.note', { page, n: Math.max(1, count) });
      const english = lang() === 'en';
      const letters = item.t.length;
      const size = letters > (english ? 58 : 30) ? 'sm' : letters > (english ? 34 : 18) ? 'md' : 'lg';
      // The line above the answer is the voice of the entry, not a fixed label:
      // 「客服腔」, 「妈妈说」, 「系统提示」, 「前任说」 all get their own page.
      const voice = item.who || t('book.says');

      const fx = fxBeat
        ? h(
            'div',
            {
              key: fxBeat.seq,
              className: 'ab-fx',
              'data-kind': fxBeat.kind,
              'data-run': '1',
              'aria-hidden': 'true',
              style: {
                '--ab-rot': fxBeat.rot,
                '--ab-srot': fxBeat.srot,
                '--ab-subx': fxBeat.subx,
                '--ab-suby': fxBeat.suby,
              },
            },
            h('span', { className: 'ab-fx-lines' }),
            h('span', { className: 'ab-fx-dots' }),
            h('span', { className: 'ab-fx-burst' }),
            h('span', { className: 'ab-fx-ring' }),
            h('span', { className: 'ab-fx-word' }, fxBeat.word),
            h('span', { className: 'ab-fx-sub' }, fxBeat.sub),
            h('span', { className: 'ab-fx-side' }, fxBeat.side),
            h('span', { className: 'ab-fx-spark', 'data-i': '1' }),
            h('span', { className: 'ab-fx-spark', 'data-i': '2' }),
            h('span', { className: 'ab-fx-spark', 'data-i': '3' }),
          )
        : null;

      const corner = h(
        'button',
        {
          ref: cornerRef,
          type: 'button',
          className: 'ab-corner',
          'data-dragging': dragging ? '1' : '0',
          'aria-label': t('corner.label'),
          title: t('corner.label'),
          style: { left: `${pos.x}px`, top: `${pos.y}px` },
          onPointerDown,
          onPointerMove,
          onPointerUp,
          onPointerCancel: onPointerUp,
          onClick: onCornerClick,
          onKeyDown: onCornerKeyDown,
        },
        h('span', { className: 'ab-cb-pages', 'aria-hidden': 'true' }),
        h(
          'span',
          { className: 'ab-cb-cover', 'aria-hidden': 'true' },
          h('span', { className: 'ab-cb-spine' }),
          h('span', { className: 'ab-cb-frame' }),
          h('span', { className: 'ab-cb-title' }, t('corner.title')),
          h('span', { className: 'ab-cb-seal' }, t('seal')),
          h('span', { className: 'ab-cb-ribbon' }),
        ),
        h('span', { className: 'ab-cb-grip', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')),
      );

      const veil = h(
        'div',
        {
          ref: veilRef,
          className: 'ab-veil',
          'data-open': open ? '1' : '0',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': t('dialog.title'),
          onClick: onVeilClick,
        },
        h(
          'div',
          { className: 'ab-book-wrap' },
          h(
            'div',
            {
              ref: bookRef,
              className: 'ab-book',
              'data-stage': stage,
              role: 'button',
              tabIndex: 0,
              'aria-label': stage === 'open' ? t('book.flipAria') : t('dialog.title'),
              onClick: onBookClick,
              onKeyDown: onBookKeyDown,
            },
            h('div', { className: 'ab-glow', 'aria-hidden': 'true' }),
            h(
              'div',
              { className: 'ab-book-stage' },
              h('div', { className: 'ab-cast-shadow', 'aria-hidden': 'true' }),
              h(
                'div',
                { className: 'ab-book-pages' },
                h(
                  'div',
                  { className: 'ab-page ab-page-right' },
                  h('div', { className: 'ab-page-no' }, page),
                  h('div', { className: 'ab-page-label' }, voice),
                  h('div', { className: 'ab-answer', 'data-size': size }, h(Highlighted, { item })),
                  h('div', { className: 'ab-answer-note' }, note),
                  h('span', { className: 'ab-seal ab-page-seal' }, t('seal')),
                  stampBeat
                    ? h(
                        'span',
                        { key: stampBeat.seq, className: 'ab-seal-fx', 'aria-hidden': 'true' },
                        stampBeat.word,
                      )
                    : null,
                ),
              ),
              h('div', { className: 'ab-turn-sheet', 'data-run': turning ? '1' : '0', 'aria-hidden': 'true' }),
              h(
                'div',
                { className: 'ab-cover' },
                h(
                  'div',
                  { className: 'ab-cover-face ab-cover-front' },
                  h('div', { className: 'ab-cspine' }),
                  h('div', { className: 'ab-ct' }, t('cover.title')),
                  h('div', { className: 'ab-cline' }),
                  h('div', { className: 'ab-cs' }, t('cover.sub')),
                  h('div', { className: 'ab-cseal' }, t('cover.seal')),
                ),
                // The left page of the spread: blank paper, on purpose.
                h('div', { className: 'ab-cover-face ab-cover-back', 'aria-hidden': 'true' }),
              ),
              h('div', { className: 'ab-spine-light', 'aria-hidden': 'true' }),
            ),
            fx,
          ),
        ),
      );

      const ask = askOpen
        ? h(
            'form',
            {
              ref: askRef,
              className: 'ab-ask',
              role: 'dialog',
              'aria-label': t('ask.tag'),
              style: askPos
                ? { left: `${askPos.left}px`, top: `${askPos.top}px` }
                : { left: '-9999px', top: '-9999px' },
              onSubmit: submitAsk,
            },
            askBeat
              ? h(
                  'span',
                  { key: askBeat.seq, className: 'ab-ask-sfx', 'aria-hidden': 'true' },
                  askBeat.word,
                )
              : null,
            h(
              'div',
              { className: 'ab-ask-head' },
              h('span', { className: 'ab-ask-tag' }, t('ask.tag')),
              h('span', { className: 'ab-seal' }, t('seal')),
            ),
            h(
              'div',
              { className: 'ab-ask-form' },
              h('input', {
                ref: inputRef,
                className: 'ab-ask-input',
                type: 'text',
                value: question,
                maxLength: 120,
                placeholder: t('ask.placeholder'),
                'aria-label': t('ask.inputLabel'),
                onChange: (event) => setQuestion(event.target.value),
              }),
              h('button', { type: 'submit', className: 'ab-ask-send' }, t('ask.send')),
            ),
            h('div', { className: 'ab-ask-foot' }, h('span', {}, t('ask.hint'))),
          )
        : null;

      const live = open && stage === 'open'
        ? h(
            'div',
            { className: 'ab-sr', 'aria-live': 'polite' },
            `${item.who ? `${item.who}：` : ''}${item.t} ${note}`,
          )
        : null;

      return h('div', { className: 'ab-root', 'data-answer-book': '' }, corner, ask, veil, live);
    }

    // ----------------------------------------------------------------- apply

    const makeTranslate = (locale) => (key, params) => {
      let value = null;
      if (locale) {
        try {
          const bound = locale.bind(NS);
          const hit = bound(key);
          if (typeof hit === 'string' && hit) value = hit;
        } catch {
          /* fall through to the dictionary */
        }
      }
      if (!value) value = ZH[key] || EN[key] || key;
      if (params) {
        value = value.replace(/\{(\w+)\}/g, (match, name) =>
          params[name] === undefined ? match : String(params[name]),
        );
      }
      return value;
    };

    return {
      inject: ['slots'],
      apply(ctx) {
        const locale = ctx.get('locale');
        if (locale) {
          ctx.effect(() => {
            try {
              return locale.register(NS, 'zh', ZH);
            } catch {
              return () => {};
            }
          });
          ctx.effect(() => {
            try {
              return locale.register(NS, 'en', EN);
            } catch {
              return () => {};
            }
          });
        }

        const t = makeTranslate(locale);
        const lang = () => {
          try {
            const active = locale && locale.getLocale ? locale.getLocale().active : null;
            if (typeof active !== 'string') return 'zh';
            return active.toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
          } catch {
            return 'zh';
          }
        };

        ctx.effect(() => {
          const style = document.createElement('style');
          style.setAttribute('data-dsh-answer-book-style', '');
          style.textContent = CSS;
          document.head.appendChild(style);
          return () => style.remove();
        });

        ctx.slots.inject('shell.overlay', () =>
          ctx.slots.register({ name: 'shell.overlay', id: 'answer-book', order: 41 }, () => h(Root, { t, lang })),
        );
      },
    };
  },
});
