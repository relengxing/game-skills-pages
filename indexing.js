(() => {
  // Single-character Mandarin readings, grouped by syllable. Use v for ü.
  const groups = {
    a: '啊阿', ai: '哀埃爱', an: '俺安按暗案', ao: '傲奥', ba: '八吧巴把拔',
    bai: '摆白百败', ban: '办半扮斑板版班', bang: '帮棒榜绑',
    bao: '保包堡宝抱暴爆薄豹', bei: '倍北备悲惫杯狈碑背被贝', ben: '本',
    bi: '币庇必比毕笔蔽避闭', bian: '变编边遍', biao: '标表镖', bie: '别瘪',
    bin: '宾缤', bing: '兵冰并柄病饼', bo: '剥博拨波玻菠', bu: '不布捕步补部',
    ca: '嚓', cai: '彩才材猜菜裁财', can: '参残灿璨餐', cang: '苍藏', cao: '操草',
    ce: '测', cha: '察差查茶', chan: '产忏掺缠蝉铲', chang: '偿场嫦尝畅长',
    chao: '朝潮超', che: '澈车', chen: '尘晨沉辰陈',
    cheng: '乘城惩成承撑橙澄称程诚', chi: '吃持斥池翅赤迟齿', chong: '充冲宠',
    chou: '丑仇愁抽酬', chu: '储出初厨处楚触除', chuan: '串传川穿船',
    chuang: '创床', chui: '吹槌锤', chun: '春椿', ci: '刺次此瓷词赐', cong: '丛从聪葱',
    cui: '璀翠脆', cun: '存', cuo: '搓错', da: '大打搭答达', dai: '带待袋',
    dan: '但单弹担蛋诞', dang: '当挡档', dao: '倒刀到导岛捣盗祷稻道',
    de: '得德的', deng: '灯登等', di: '低地帝敌第', dian: '典巅店殿点电',
    diao: '钓雕', ding: '丁叮定顶', dong: '东冬冻动懂', dou: '兜斗逗都',
    du: '堵度杜毒独督读', duan: '断段短锻', dui: '兑堆对队', dun: '炖盾遁钝顿',
    duo: '多夺朵躲', e: '噩恶额饿鹅', ei: '诶', en: '恩', er: '二儿尔而耳',
    fa: '发法發罚', fan: '凡反帆烦犯番繁翻贩返饭', fang: '仿房放方防',
    fei: '啡废沸翡费非飞', fen: '份分愤焚粉粪纷', feng: '凤封枫缝蜂锋风',
    fou: '否', fu: '付伏副复夫富弗扶抚拂服氟浮福符缚腐芙蝮覆赋赴', gai: '改该',
    gan: '干感敢甘赶', gang: '刚', gao: '告稿羔镐高', ge: '个割搁格歌舸', gei: '给',
    gen: '根跟', geng: '梗', gong: '公共功宫工弓恭攻贡', gou: '勾狗苟购',
    gu: '估古咕固孤故菇骨鼓', gua: '刮瓜', guai: '怪', guan: '关冠棺灌管罐观馆',
    guang: '光广', gui: '归瑰规贵轨鬼龟', guo: '国果过锅', hai: '孩害海还骸',
    han: '函寒憾汉汗韩', hang: '航', hao: '号嚎好豪', he: '何合呵和喝核河盒赫鹤',
    hei: '黑', hen: '很恨', heng: '衡', hong: '红', hou: '候后喉',
    hu: '互呼壶户护狐胡虎', hua: '化华滑猾花话', huai: '坏怀',
    huan: '唤幻患换欢环缓', huang: '凰慌皇荒谎黄', hui: '会回徽悔毁灰烩辉',
    hun: '昏混魂', huo: '伙惑或活火获货',
    ji: '几击剂即及叽基季寂己急技挤机极棘激疾积级纪继计记辑集',
    jia: '佳假加家架浃甲贾驾', jian: '件减剑剪坚尖检煎监箭肩见践鉴键间',
    jiang: '匠奖将江降', jiao: '交叫教焦狡礁缴蕉蛟角骄',
    jie: '借姐戒捷接桔洁界皆结节街解阶', jin: '仅今尽烬禁紧近进金',
    jing: '境惊景晶精经荆警镜阱静鲸', jiu: '久九啾就救旧玖究酒',
    ju: '举俱具剧局居巨惧拒据橘狙矩', juan: '倦卷', jue: '倔决崛抉爵绝觉',
    jun: '军君均', ka: '卡咔咖', kai: '开', kan: '看', kang: '抗', kao: '烤考铐',
    ke: '克刻可壳客课颗', keng: '坑', kong: '控空', kou: '口叩扣', ku: '枯苦骷',
    kuai: '块快', kuan: '款', kuang: '狂矿', kui: '盔馈', la: '啦拉蜡辣', lai: '来莱',
    lan: '兰烂篮蓝览', lang: '浪狼', lao: '劳老', le: '乐了', lei: '类雷', leng: '冷',
    li: '丽例利力励历厉李梨狸理璃礼离立粒里隶鲤', lian: '炼联莲连链',
    liang: '两亮梁良辆量', liao: '僚料疗聊', lie: '列劣烈猎裂', lin: '临林鳞',
    ling: '令另岭灵铃陵零领', liu: '六榴流留', long: '咙笼聋龙', lou: '髅',
    lu: '噜录戮炉路露鲁鹿', luan: '乱', lun: '沦论轮', luo: '洛络罗萝落逻',
    lv: '吕履律旅滤绿虑驴', lve: '略', ma: '吗妈玛马麻', mai: '买卖埋脉迈麦',
    man: '慢满漫蛮', mang: '忙盲芒', mao: '冒帽毛猫', me: '么', mei: '每没玫美莓霉',
    men: '们门闷', meng: '梦猛', mi: '密弥秘米蜜谜谧迷麋', mian: '免冕棉眠面',
    miao: '喵妙描瞄秒', mie: '灭', min: '敏', ming: '名命明鸣',
    mo: '墨摩摸末模茉莫魔默', mou: '谋', mu: '墓幕慕木母目苜', na: '哪那',
    nai: '奶', nan: '南男腩难', nang: '囊', nao: '脑闹', ne: '呢', nei: '内', nen: '嫩',
    neng: '能', ni: '你匿尼拟泥逆', nian: '年念', niang: '娘酿', niao: '鸟', nie: '孽捏',
    nin: '您', ning: '宁', niu: '扭牛', nong: '弄', nu: '努弩怒', nuan: '暖', nuo: '诺',
    nv: '女', o: '哦', pa: '帕怕', pai: '拍排派牌', pan: '判叛盘', pao: '咆泡跑',
    pei: '培赔配', pen: '喷盆', peng: '朋烹碰', pi: '僻劈匹啤屁疲皮', pian: '偏片篇',
    piao: '嫖漂票', pin: '品拼频', ping: '凭屏平瓶评', po: '珀破迫',
    pu: '圃扑普菩蒲谱铺', qi: '七企其启器奇契弃期棋欺气起',
    qian: '乾前千掮歉浅潜遣钱', qiang: '强抢枪', qiao: '巧', qie: '且切怯窃',
    qin: '侵', qing: '庆情清请轻青', qiong: '穷', qiu: '丘囚求球秋',
    qu: '区去取屈曲趣', quan: '全券圈权泉犬', que: '却缺雀', qun: '群', ran: '然燃',
    rang: '让', rao: '绕', re: '热', ren: '人仁任刃纫认饪', ri: '日', rong: '容绒荣融',
    rou: '柔肉', ru: '入如', ruan: '软阮', rui: '锐', ruo: '弱', sai: '赛', san: '三伞散',
    sang: '丧桑', sao: '扫', se: '啬色', sen: '森', sha: '傻杀沙鲨', shan: '山扇闪',
    shang: '上伤商赏', shao: '勺哨少烧', she: '射社舌蛇设', shei: '谁',
    shen: '什沈深申神绅身', sheng: '升圣声生盛胜',
    shi: '世事使匙十史噬士失始实室市师式施时是湿狮矢石示蚀视誓识试诗适释食饰驶',
    shou: '兽受售守寿手授收狩首', shu: '书属数术束树梳殊熟舒薯赎', shua: '刷',
    shuang: '双霜', shui: '水睡税', shun: '瞬', shuo: '说', si: '丝四思斯死',
    song: '松送', su: '俗宿溯素苏诉速酥', suan: '算', sui: '岁碎随', sun: '损',
    suo: '所索锁', ta: '他塌塔她它榻獭祂踏', tai: '台太态', tan: '叹坛忐探谈贪',
    tang: '汤糖趟', tao: '套桃萄讨逃', te: '忑特', teng: '腾', ti: '体剔提替踢题',
    tian: '天甜', tiao: '条调跳', tie: '贴铁', ting: '停厅听挺汀霆',
    tong: '同桶痛瞳童筒通铜', tou: '偷头投骰', tu: '兔图土屠徒途', tuan: '团',
    tui: '推腿褪退', tun: '吞', tuo: '托脱', wa: '娃挖', wai: '外', wan: '万完晚玩',
    wang: '亡忘望王', wei: '为伪位卫危味唯喂委尾微未畏维违',
    wen: '吻文温稳纹问闻', weng: '翁', wo: '我握涡窝',
    wu: '乌五伍务午屋悟无武物舞误雾', xi: '习吸喜希息戏昔析汐洗稀系蜥袭西',
    xia: '下夏瑕', xian: '仙先咸弦显献现线衔闲限险陷鲜',
    xiang: '乡享向响想橡相箱象项香', xiao: '哮啸小效晓枭校消笑销魈',
    xie: '些写携械蝎蟹谢邪', xin: '信心新昕芯薪馨', xing: '兴幸形性星腥行醒',
    xiong: '熊雄', xiu: '休修嗅朽秀绣袖锈', xu: '序续蓄虚许须', xuan: '悬旋玄眩选',
    xue: '学血雪靴', xun: '寻巡循薰询', ya: '哑崖涯牙雅',
    yan: '厌宴岩延湮演炎烟焰盐眼研言颜魇', yang: '仰养扬杨样洋羊',
    yao: '妖摇耀药要邀钥', ye: '业也叶夜椰液野页',
    yi: '一义亦以仪伊依医已异忆意易疑疫益移翼衣遗', yin: '印因引银阴隐音饮',
    ying: '嘤影樱硬英营迎鹰', yong: '勇咏拥永用',
    you: '优又友幽忧有柚油游由诱邮鱿',
    yu: '与于余域宇御愉愚欲狱玉羽育虞裕誉语遇郁雨预鱼',
    yuan: '元原愿渊源缘远', yue: '悦月约越', yun: '云允晕运陨', za: '杂',
    zai: '仔再在宰崽栽载', zan: '暂', zang: '葬', zao: '早澡蚤躁造', ze: '则择泽',
    zei: '贼', zen: '怎', zeng: '憎赠', zha: '扎渣炸诈', zhai: '债宅', zhan: '展战斩粘',
    zhang: '掌杖章账', zhao: '召招照罩赵', zhe: '折着者这', zhen: '侦珍真针阵震',
    zheng: '争征整正证',
    zhi: '之值制只志指挚掷支智枝植止汁治滞直知秩置至致蜘质',
    zhong: '中众忠种终重钟', zhou: '咒宙州昼洲舟轴',
    zhu: '主住助嘱注烛珠祝竹蛀蛛逐铸', zhua: '抓', zhuan: '专赚转',
    zhuang: '庄状装', zhui: '坠追', zhun: '准', zhuo: '捉桌灼', zi: '咨子字紫自资',
    zong: '宗总粽纵综踪', zou: '奏走', zu: '卒族祖组诅阻', zuan: '钻',
    zui: '嘴最罪醉', zun: '尊遵', zuo: '作做左座昨',
  };
  const syllables = new Map();
  for (const [reading, characters] of Object.entries(groups)) {
    for (const character of characters) syllables.set(character, reading);
  }

  // Only adjacent characters determine these alternate readings.
  const alternate = {
    重: (_, next) => /[新复组现燃启试建置叠生]/.test(next) && 'chong',
    长: (prev, next) => /[团狱队会校船家军所首]/.test(prev) || /[大老官者]/.test(next) ? 'zhang' : null,
    调: (prev, next) => prev === '单' || /[查动遣取用换]/.test(next) ? 'diao' : null,
    行: prev => /[排卖银]/.test(prev) && 'hang',
    角: (prev, next) => /[主配]/.test(prev) || /[斗色逐]/.test(next) ? 'jue' : null,
    差: prev => prev === '邮' && 'chai',
    觉: prev => prev === '睡' && 'jiao',
    乐: prev => /[音响奏]/.test(prev) && 'yue',
    还: (prev, next) => prev === '有' || /[给款原钱债]/.test(next) ? 'huan' : null,
    校: (_, next) => /[准正对验]/.test(next) && 'jiao',
    弹: (prev, next) => prev === '反' || /[奏跳簧力性]/.test(next) ? 'tan' : null,
    嚓: prev => prev === '咔' && 'cha',
    参: (_, next) => /[液汤茸]/.test(next) && 'shen',
    藏: prev => /[宝西]/.test(prev) && 'zang',
    恶: prev => /[厌憎可]/.test(prev) && 'wu',
    屏: (_, next) => /[蔽退息]/.test(next) && 'bing',
    钥: prev => prev === '密' && 'yue',
    得: prev => prev === '不' && 'dei',
    了: (prev, next) => prev === '不' || /[解结断]/.test(next) ? 'liao' : null,
    地: prev => /[快慢轻悄]/.test(prev) && 'de',
  };

  function prepare(name) {
    const characters = Array.from(String(name ?? '').normalize('NFKC').toLowerCase());
    let pinyin = '';
    let initials = '';
    for (const [index, character] of characters.entries()) {
      const contextual = alternate[character]?.(characters[index - 1], characters[index + 1]);
      const reading = contextual || syllables.get(character) || character;
      if (!/^[a-z0-9]+$/.test(reading)) continue;
      pinyin += reading;
      initials += reading[0];
    }
    const initial = /^[a-z]/.test(initials) ? initials[0].toUpperCase() : '#';
    return { initial, pinyin, initials };
  }

  window.BookIndex = { prepare };
})();
