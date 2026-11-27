/**
 * auth.js —— 注册、登录、退出与当前用户管理
 */

const Auth = {
  // 注册：交由后端校验（姓名/学号/手机号格式、唯一性、密码哈希）并签发令牌
  // data = { name, studentId, phone, password, nickname, gender, ethnic, province }
  async register(data) {
    const res = await Storage.register(data);
    if (res && res.ok) {
      Storage.setToken(res.token);
      Storage.setCurrentUser(res.user);
    }
    return res || { ok: false, msg: '注册失败，请稍后重试' };
  },

  // 登录：identifier 支持学号或手机号，交由后端校验
  async login(identifier, password) {
    const res = await Storage.login(identifier, password);
    if (res && res.ok) {
      Storage.setToken(res.token);
      Storage.setCurrentUser(res.user);
    }
    return res || { ok: false, msg: '登录失败，请稍后重试' };
  },

  // 退出登录
  logout() {
    Storage.logout();
  },

  // 当前登录用户
  current() {
    return Storage.getCurrentUser();
  },

  // 是否已登录
  isLogin() {
    return !!this.current();
  },

  // 根据积分计算当前称号
  getTitle(points) {
    let title = CONFIG.TITLES[0];
    for (const t of CONFIG.TITLES) {
      if (points >= t.min) title = t;
    }
    return title;
  },

  // 计算下一称号（无则返回 null）
  getNextTitle(points) {
    return CONFIG.TITLES.find(t => t.min > points) || null;
  },

  // 给指定用户加分
  addPoints(userId, delta) {
    const user = Storage.findUserById(userId);
    if (!user) return;
    Storage.updateUser(userId, { points: (user.points || 0) + delta });
  },
};
