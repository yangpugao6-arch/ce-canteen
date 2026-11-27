/**
 * app.js —— 应用主入口
 * 负责导航栏渲染、登录状态、页面切换、登录注册弹窗
 */

const App = {
  currentPage: 'home',

  // 导航菜单
  menus: [
    { id: 'home', label: '首页', icon: '🏠' },
    { id: 'dishes', label: '菜品', icon: '🍽️' },
    { id: 'rankings', label: '榜单', icon: '🏆' },
    { id: 'calorie', label: '热量', icon: '⚖️' },
    { id: 'lottery', label: '抽签', icon: '🎲' },
    { id: 'partner', label: '饭搭', icon: '🤝' },
    { id: 'groupbuy', label: '拼单', icon: '🛒' },
    { id: 'profile', label: '我的', icon: '👤' },
  ],

  async init() {
    // 先从后端加载共享数据（失败则降级为空数据并提示）
    try {
      await Storage.init();
    } catch (e) {
      console.error('连接后端失败:', e);
      Utils.toast('无法连接后端服务，数据可能无法共享', 'error');
    }
    this.renderNav();
    this.bindNav();
    this.bindLogo();
    this.bindAuthModal();
    this.bindHeroButtons();
    this.showPage('home');
  },

  /* ============ 导航渲染 ============ */
  renderNav() {
    // 桌面导航
    document.getElementById('nav-links').innerHTML = this.menus.map(m =>
      `<button data-page="${m.id}" class="nav-link px-3 py-2 rounded-lg text-sm font-medium text-gray-700 hover:bg-campus-100 transition">${m.icon} ${m.label}</button>`
    ).join('');
    // 移动端下拉导航
    document.getElementById('mobile-menu').innerHTML = this.menus.map(m =>
      `<button data-page="${m.id}" class="mobile-link block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-gray-700 hover:bg-campus-100">${m.icon} ${m.label}</button>`
    ).join('');
    this.renderAuthArea();
  },

  // 渲染右上角登录态
  renderAuthArea() {
    const navAuth = document.getElementById('nav-auth');
    const user = Auth.current();
    if (user) {
      navAuth.innerHTML = `
        <button id="btn-profile" class="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-campus-100 transition">
          <span class="w-8 h-8 rounded-full bg-campus-500 text-white flex items-center justify-center font-bold">${Utils.escape((user.nickname || '食')[0])}</span>
          <span class="text-sm font-medium text-gray-700 hidden sm:inline">${Utils.escape(user.nickname)}</span>
          <span class="text-xs bg-campus-100 text-campus-700 px-2 py-0.5 rounded-full">${user.points}分</span>
        </button>
        <button id="btn-logout" class="text-sm text-gray-500 hover:text-red-500 px-2 py-1 transition">退出</button>
      `;
      document.getElementById('btn-profile').addEventListener('click', () => this.showPage('profile'));
      document.getElementById('btn-logout').addEventListener('click', () => {
        Auth.logout();
        this.renderAuthArea();
        this.showPage('home');
        Utils.toast('已退出登录');
      });
    } else {
      navAuth.innerHTML = `
        <button id="btn-login" class="btn-primary !py-2 !px-4">登录 / 注册</button>
      `;
      document.getElementById('btn-login').addEventListener('click', () => this.openAuthModal('login'));
    }
  },

  /* ============ 事件绑定 ============ */
  bindNav() {
    // 统一的导航点击处理（桌面 + 移动端）
    const handle = (e) => {
      const btn = e.target.closest('[data-page]');
      if (!btn) return;
      const page = btn.dataset.page;
      // 未登录访问个人中心时拦截
      if (page === 'profile' && !Auth.isLogin()) {
        this.openAuthModal('login');
        Utils.toast('请先登录', 'info');
        return;
      }
      this.showPage(page);
    };
    document.getElementById('nav-links').addEventListener('click', handle);
    document.getElementById('mobile-menu').addEventListener('click', handle);

    // 移动端菜单开关
    document.getElementById('menu-toggle').addEventListener('click', () => {
      document.getElementById('mobile-menu').classList.toggle('hidden');
    });
  },

  bindLogo() {
    document.getElementById('logo-home').addEventListener('click', (e) => {
      e.preventDefault();
      this.showPage('home');
    });
  },

  // 首页按钮：开始探索滚动到功能区；抽签按钮、功能卡片跳转对应页面
  bindHeroButtons() {
    document.getElementById('btn-explore').addEventListener('click', () => {
      document.getElementById('feature-section').scrollIntoView({ behavior: 'smooth' });
    });
    document.getElementById('btn-lottery').addEventListener('click', () => this.showPage('lottery'));
    // 功能区卡片点击跳转到对应模块
    document.querySelectorAll('.feature-card').forEach(card => {
      card.addEventListener('click', () => {
        const page = card.dataset.page;
        if (!page) return;
        // 个人中心需登录
        if (page === 'profile' && !Auth.isLogin()) {
          this.openAuthModal('login');
          Utils.toast('请先登录', 'info');
          return;
        }
        this.showPage(page);
      });
    });
  },

  /* ============ 页面切换 ============ */
  async showPage(id) {
    // 切换页面前先同步最新共享数据（失败则继续用本地缓存）
    try { await Storage.refresh(); } catch (e) { /* 后端不可用，忽略 */ }
    this.currentPage = id;
    document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
    const target = document.getElementById('page-' + id);
    if (target) target.classList.remove('hidden');

    // 高亮当前导航
    document.querySelectorAll('[data-page]').forEach(b => {
      const active = b.dataset.page === id;
      b.classList.toggle('bg-campus-100', active);
      b.classList.toggle('text-campus-700', active);
    });
    document.getElementById('mobile-menu').classList.add('hidden');

    // 页面渲染钩子
    if (id === 'profile') Profile.render();
    if (id === 'home') this.renderHomeStats();
    if (id === 'dishes') Dishes.render();
    if (id === 'rankings') Rankings.render();
    if (id === 'calorie') Calorie.render();
    if (id === 'lottery') Lottery.render();
    if (id === 'partner') Partner.render();
    if (id === 'groupbuy') GroupBuy.render();
    window.scrollTo({ top: 0 });
  },

  // 首页统计：菜品数 / 评价数 / 用户数
  renderHomeStats() {
    const dishes = Storage.getDishes().length;
    const reviews = Storage.getReviews().length;
    const users = Storage.getUsers().length;
    document.getElementById('home-stats').innerHTML = `
      <div class="stat-card">
        <div class="text-2xl font-bold">${dishes}</div>
        <div class="text-xs opacity-80">收录菜品</div>
      </div>
      <div class="stat-card">
        <div class="text-2xl font-bold">${reviews}</div>
        <div class="text-xs opacity-80">同学评价</div>
      </div>
      <div class="stat-card">
        <div class="text-2xl font-bold">${users}</div>
        <div class="text-xs opacity-80">注册同学</div>
      </div>`;
  },

  /* ============ 登录 / 注册弹窗 ============ */
  bindAuthModal() {
    // 填充民族、省份下拉选项
    document.getElementById('reg-ethnic').innerHTML =
      '<option value="">请选择</option>' +
      CONFIG.ETHNIC_GROUPS.map(e => `<option value="${e}">${e}</option>`).join('');
    document.getElementById('reg-province').innerHTML =
      '<option value="">请选择</option>' +
      CONFIG.PROVINCES.map(p => `<option value="${p}">${p}</option>`).join('');

    // 关闭
    document.getElementById('auth-close').addEventListener('click', () => this.closeAuthModal());
    document.getElementById('auth-overlay').addEventListener('click', () => this.closeAuthModal());

    // Tab 切换
    document.querySelectorAll('.auth-tab').forEach(tab => {
      tab.addEventListener('click', () => this.switchAuthTab(tab.dataset.tab));
    });
    // 表单底部的切换链接
    document.getElementById('goto-register').addEventListener('click', () => this.switchAuthTab('register'));
    document.getElementById('goto-login').addEventListener('click', () => this.switchAuthTab('login'));

    // 登录提交
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const identifier = document.getElementById('login-identifier').value.trim();
      const password = document.getElementById('login-password').value;
      if (!identifier || !password) {
        Utils.toast('请输入账号和密码', 'error');
        return;
      }
      const res = await Auth.login(identifier, password);
      if (res.ok) {
        Utils.toast(`欢迎回来，${res.user.nickname}！`);
        this.closeAuthModal();
        this.renderAuthArea();
        this.showPage('home');
      } else {
        Utils.toast(res.msg, 'error');
      }
    });

    // 注册提交
    document.getElementById('register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const gender = document.querySelector('input[name="reg-gender"]:checked');
      const data = {
        name: document.getElementById('reg-name').value.trim(),
        studentId: document.getElementById('reg-student').value.trim(),
        phone: document.getElementById('reg-phone').value.trim(),
        nickname: document.getElementById('reg-nickname').value.trim(),
        gender: gender ? gender.value : '',
        ethnic: document.getElementById('reg-ethnic').value,
        province: document.getElementById('reg-province').value,
        password: document.getElementById('reg-password').value,
      };
      const confirm = document.getElementById('reg-confirm').value;

      if (data.password !== confirm) return Utils.toast('两次输入的密码不一致', 'error');
      if (data.password.length < 6) return Utils.toast('密码至少 6 位', 'error');
      if (!/^1\d{10}$/.test(data.phone)) return Utils.toast('请输入正确的 11 位手机号', 'error');

      const res = await Auth.register(data);
      if (res.ok) {
        Utils.toast(`注册成功，欢迎 ${res.user.nickname}！`);
        this.closeAuthModal();
        this.renderAuthArea();
        this.showPage('home');
      } else {
        Utils.toast(res.msg, 'error');
      }
    });
  },

  openAuthModal(tab = 'login') {
    document.getElementById('auth-modal').classList.remove('hidden');
    this.switchAuthTab(tab);
  },

  closeAuthModal() {
    document.getElementById('auth-modal').classList.add('hidden');
  },

  switchAuthTab(tab) {
    document.querySelectorAll('.auth-tab').forEach(t => {
      t.classList.toggle('auth-tab-active', t.dataset.tab === tab);
    });
    document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
    document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
  },
};

// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => App.init());
