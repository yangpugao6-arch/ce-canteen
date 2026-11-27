/**
 * storage.js —— 数据层（多人在线版）
 * 所有共享数据统一存到后端（Flask + SQLite），前端用内存缓存做同步读写；
 * 仅「当前登录用户」保存在浏览器 localStorage（属于本机会话，不共享）。
 * 对外接口与原 localStorage 版本一致，业务模块无需改动。
 */

const Storage = {
  // 内存缓存（启动时从后端加载，供各模块同步读取）
  _data: {
    [CONFIG.KEY.USERS]: [],
    [CONFIG.KEY.DISHES]: [],
    [CONFIG.KEY.REVIEWS]: [],
    [CONFIG.KEY.MATCHES]: [],
    [CONFIG.KEY.INVITATIONS]: [],
    [CONFIG.KEY.ORDERS]: [],
  },
  // 串行化的写入队列，保证写入顺序、刷新前先把未完成的写入落库
  _pending: Promise.resolve(),

  /* ---------- 后端通信（自动携带登录令牌） ---------- */
  _api(path, method, body) {
    const headers = { 'Content-Type': 'application/json' };
    const token = this.getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;
    return fetch(path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    }).then(r => r.json());
  },

  // 初始化：从后端加载全部数据到内存
  async init() {
    const data = await this._api('/api/data', 'GET');
    if (data) this._data = { ...this._data, ...data };
  },

  // 刷新：等待未完成的写入后重新拉取（页面切换时调用，能看到他人最新数据）
  async refresh() {
    await this._pending;
    const data = await this._api('/api/data', 'GET');
    if (data) this._data = { ...this._data, ...data };
  },

  // 写入某集合：更新内存 + 异步同步到后端（按 id 合并）
  _set(key, value) {
    this._data[key] = value;
    const items = value;
    this._pending = this._pending
      .then(() => this._api('/api/save', 'POST', { key, items }))
      .catch(e => console.error('数据同步失败:', key, e));
  },

  /* ---------- 通用读写 ---------- */
  get(key, defaultVal = null) {
    return key in this._data ? this._data[key] : defaultVal;
  },
  set(key, value) {
    this._set(key, value);
  },
  remove(key) {
    this._set(key, []);
  },

  /* ---------- 登录令牌（本机会话，localStorage） ---------- */
  getToken() {
    try { return localStorage.getItem(CONFIG.KEY.TOKEN) || null; } catch (e) { return null; }
  },
  setToken(token) {
    try {
      if (token) localStorage.setItem(CONFIG.KEY.TOKEN, token);
      else localStorage.removeItem(CONFIG.KEY.TOKEN);
    } catch (e) { /* ignore */ }
  },

  /* ---------- 认证接口（后端校验密码、签发令牌） ---------- */
  register(data) {
    return this._api('/api/register', 'POST', data);
  },
  login(account, password) {
    return this._api('/api/login', 'POST', { account, password });
  },
  logout() {
    const token = this.getToken();
    this.setToken(null);
    this.setCurrentUser(null);
    if (token) {
      // 通知后端令牌失效（结果不影响本地登出）
      fetch('/api/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
      }).catch(() => {});
    }
  },

  /* ---------- 用户（脱敏列表 + 当前用户完整信息） ---------- */
  getUsers() { return this.get(CONFIG.KEY.USERS, []); },
  // 脱敏后的用户列表里已不含姓名/学号/手机号，仅用于展示昵称等公开信息
  findUserById(id) { return this.getUsers().find(u => u.id === id); },
  // 改写用户资料（积分/成就等非敏感字段）：本地同步 + 后端异步落库
  updateUser(id, patch) {
    const users = this.getUsers();
    const idx = users.findIndex(u => u.id === id);
    if (idx >= 0) users[idx] = { ...users[idx], ...patch };
    // 若改的是当前登录用户，同步本机保存的完整信息
    if (id === this.getCurrentUserId()) {
      const me = this.getCurrentUser();
      if (me) this.setCurrentUser({ ...me, ...patch });
    }
    this._pending = this._pending
      .then(() => this._api('/api/user/patch', 'POST', { userId: id, patch }))
      .catch(e => console.error('用户数据同步失败:', id, e));
  },

  /* ---------- 当前登录用户（本机会话，localStorage 存完整信息） ---------- */
  getCurrentUserId() {
    const u = this.getCurrentUser();
    return u ? u.id : null;
  },
  setCurrentUserId(id) {
    try {
      if (id) localStorage.setItem(CONFIG.KEY.CURRENT_USER, id);
      else localStorage.removeItem(CONFIG.KEY.CURRENT_USER);
    } catch (e) { /* ignore */ }
  },
  getCurrentUser() {
    try {
      const s = localStorage.getItem(CONFIG.KEY.CURRENT_USER_DATA);
      return s ? JSON.parse(s) : null;
    } catch (e) { return null; }
  },
  setCurrentUser(user) {
    try {
      if (user) localStorage.setItem(CONFIG.KEY.CURRENT_USER_DATA, JSON.stringify(user));
      else localStorage.removeItem(CONFIG.KEY.CURRENT_USER_DATA);
    } catch (e) { /* ignore */ }
    this.setCurrentUserId(user ? user.id : null);
  },

  /* ---------- 菜品 / 评价 ---------- */
  getDishes() { return this.get(CONFIG.KEY.DISHES, []); },
  saveDishes(list) { this.set(CONFIG.KEY.DISHES, list); },
  getReviews() { return this.get(CONFIG.KEY.REVIEWS, []); },
  saveReviews(list) { this.set(CONFIG.KEY.REVIEWS, list); },

  /* ---------- 社交（饭搭 / 拼单） ---------- */
  getMatches() { return this.get(CONFIG.KEY.MATCHES, []); },
  saveMatches(list) { this.set(CONFIG.KEY.MATCHES, list); },
  getInvitations() { return this.get(CONFIG.KEY.INVITATIONS, []); },
  saveInvitations(list) { this.set(CONFIG.KEY.INVITATIONS, list); },
  getOrders() { return this.get(CONFIG.KEY.ORDERS, []); },
  saveOrders(list) { this.set(CONFIG.KEY.ORDERS, list); },
};
