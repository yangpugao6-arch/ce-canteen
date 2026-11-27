/**
 * config.js —— 全局配置与常量
 * 存放门店、称号、成就、积分规则等静态配置，方便统一修改
 */

const CONFIG = {
  // 门店列表
  STORES: ['一食堂', '二食堂', '肯德基'],

  // 门店图标（emoji，用于卡片展示）
  STORE_ICONS: {
    '一食堂': '🍚',
    '二食堂': '🍜',
    '肯德基': '🍗',
  },

  // 门店简介
  STORE_DESC: {
    '一食堂': '家常菜、盖浇饭、面食窗口',
    '二食堂': '麻辣香锅、自选快餐、特色小吃',
    '肯德基': '炸鸡汉堡、薯条可乐、校内快餐',
  },

  // 民族列表（56 个民族）
  ETHNIC_GROUPS: [
    '汉族', '蒙古族', '回族', '藏族', '维吾尔族', '苗族', '彝族', '壮族', '布依族',
    '朝鲜族', '满族', '侗族', '瑶族', '白族', '土家族', '哈尼族', '哈萨克族', '傣族',
    '黎族', '傈僳族', '佤族', '畲族', '高山族', '拉祜族', '水族', '东乡族', '纳西族',
    '景颇族', '柯尔克孜族', '土族', '达斡尔族', '仫佬族', '羌族', '布朗族', '撒拉族',
    '毛南族', '仡佬族', '锡伯族', '阿昌族', '普米族', '塔吉克族', '怒族', '乌孜别克族',
    '俄罗斯族', '鄂温克族', '德昂族', '保安族', '裕固族', '京族', '塔塔尔族', '独龙族',
    '鄂伦春族', '赫哲族', '门巴族', '珞巴族', '基诺族',
  ],

  // 省份列表（34 个省级行政区）
  PROVINCES: [
    '北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林', '黑龙江', '上海', '江苏',
    '浙江', '安徽', '福建', '江西', '山东', '河南', '湖北', '湖南', '广东', '广西',
    '海南', '重庆', '四川', '贵州', '云南', '西藏', '陕西', '甘肃', '青海', '宁夏',
    '新疆', '香港', '澳门', '台湾',
  ],

  // 数据集合键名（与后端 server.py 的集合一一对应）
  KEY: {
    USERS: 'users',                 // 所有注册用户（共享）
    CURRENT_USER: 'ce_current_user', // 当前登录用户 id（本机会话，存 localStorage）
    CURRENT_USER_DATA: 'ce_current_user_data', // 当前登录用户完整信息（本机会话，存 localStorage）
    TOKEN: 'ce_token',              // 登录令牌（本机会话，存 localStorage）
    DISHES: 'dishes',               // 菜品库（共享）
    REVIEWS: 'reviews',             // 评价列表（共享）
    MATCHES: 'matches',             // 饭搭子标签（共享）
    INVITATIONS: 'invitations',     // 饭搭邀约（共享）
    ORDERS: 'orders',               // 拼单代买（共享）
  },

  // 积分规则
  POINT_RULES: {
    UPLOAD_DISH: 5,       // 上传菜品审核通过 +5
    REVIEW_WITH_PHOTO: 3, // 带图评价 +3
    REVIEW_TEXT: 1,       // 纯文字评价 +1
    REVIEW_LIKES_10: 2,   // 评价每被点赞 10 次 +2
    GROUP_SUCCESS: 4,     // 成功拼单 +4
    MATCH_SUCCESS: 3,     // 匹配饭搭 +3
    DAILY_SIGN: 1,        // 每日签到 +1
    DAILY_REVIEW_CAP: 10, // 每日评价积分上限，防止刷分
  },

  // 饭搭子标签选项
  MEAL_TIMES: ['早餐', '午餐', '晚餐', '夜宵'],
  TASTES: ['清淡', '微辣', '麻辣', '甜口', '咸鲜', '重口味'],
  BUDGETS: ['10元以下', '10-20元', '20-30元', '30元以上'],

  // 拼单状态流转
  GROUP_STATUS: ['招募中', '已成团', '已完成'],

  // 避雷阈值：平均分 <= 该值视为避雷菜
  AVOID_THRESHOLD: 2.5,

  // 称号列表（按积分由低到高，hidden 表示隐藏成就称号）
  TITLES: [
    { name: '干饭萌新', min: 0 },
    { name: '食堂观光客', min: 5 },
    { name: '点菜小白', min: 15 },
    { name: '初阶觅食者', min: 30 },
    { name: '食堂侦察兵', min: 50 },
    { name: '避雷大师', min: 80 },
    { name: '菜品收藏家', min: 120 },
    { name: '饭搭牵线官', min: 170 },
    { name: '拼单搭子王', min: 230 },
    { name: '热量观察员', min: 300 },
    { name: '食堂品鉴官', min: 380 },
    { name: '美味捕手', min: 470 },
    { name: '全校食评家', min: 570 },
    { name: '干饭执政官', min: 680 },
    { name: '一饭封神', min: 800 },
    { name: '食堂活地图', min: 930 },
    { name: '肯德基常驻选手', min: 1070, hidden: true },
    { name: '反踩雷先锋', min: 1220 },
    { name: '万人饭搭', min: 1380 },
    { name: '热量管理大师', min: 1550 },
    { name: '盲选欧皇', min: 1730, hidden: true },
    { name: '无私代购侠', min: 1920, hidden: true },
  ],

  // 成就列表
  ACHIEVEMENTS: [
    { id: 'first_post', name: '初次投稿', desc: '上传第一个菜品', icon: '📤' },
    { id: 'review_master', name: '评价达人', desc: '累计评价 10 条', icon: '📝' },
    { id: 'three_store', name: '三店通吃', desc: '在三家门店都评价过', icon: '🏪' },
    { id: 'avoid_master', name: '避雷先锋', desc: '标记 5 个避雷菜', icon: '⚠️' },
    { id: 'partner_many', name: '搭子多多', desc: '成功匹配 3 位饭搭', icon: '🤝' },
    { id: 'group_veteran', name: '拼单老手', desc: '完成 3 次拼单', icon: '🛒' },
    { id: 'sign_master', name: '签到达人', desc: '累计签到 7 天', icon: '📅' },
    { id: 'photo_master', name: '拍照狂魔', desc: '发布 5 条带图评价', icon: '📷' },
    { id: 'lottery_master', name: '抽签狂魔', desc: '抽签 20 次', icon: '🎲' },
  ],
};
