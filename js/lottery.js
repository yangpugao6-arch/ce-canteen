/**
 * lottery.js —— 今天吃什么抽签
 * 可筛选门店、预算、是否避开避雷菜，随机抽菜品，可重抽
 */

const Lottery = {
  store: '全部',
  budget: '',      // '' 表示不限
  avoidBad: false, // 是否避开避雷菜

  render() {
    const container = document.getElementById('page-lottery');
    container.innerHTML = `
      <div class="max-w-4xl mx-auto px-4 py-8">
        <h1 class="text-2xl font-bold mb-2">🎲 今天吃什么</h1>
        <p class="text-sm text-gray-400 mb-6">选择困难？交给命运吧！</p>

        <!-- 筛选面板 -->
        <div class="bg-white rounded-2xl shadow-soft p-5 mb-5">
          <div class="space-y-4">
            <div>
              <label class="field-label">门店</label>
              <div class="flex gap-2 flex-wrap" id="lot-store"></div>
            </div>
            <div>
              <label class="field-label">预算上限</label>
              <select id="lot-budget" class="input">
                <option value="">不限</option>
                <option value="10">10 元以内</option>
                <option value="15">15 元以内</option>
                <option value="20">20 元以内</option>
                <option value="30">30 元以内</option>
              </select>
            </div>
            <label class="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" id="lot-avoid" class="cal-check" ${this.avoidBad ? 'checked' : ''} /> 避开避雷菜（低分菜品）
            </label>
          </div>
          <button id="lot-draw" class="btn-primary w-full mt-5">🎲 抽一签</button>
        </div>

        <!-- 结果区 -->
        <div id="lot-result"></div>
      </div>`;

    this.renderStoreTabs();
    document.getElementById('lot-budget').value = this.budget;
    document.getElementById('lot-budget').addEventListener('change', (e) => { this.budget = e.target.value; });
    document.getElementById('lot-avoid').addEventListener('change', (e) => { this.avoidBad = e.target.checked; });
    document.getElementById('lot-draw').addEventListener('click', () => this.draw());
  },

  renderStoreTabs() {
    const tabs = ['全部', ...CONFIG.STORES];
    document.getElementById('lot-store').innerHTML = tabs.map(s =>
      `<button data-store="${s}" class="filter-tab ${s === this.store ? 'filter-tab-active' : ''}">${s}</button>`
    ).join('');
    document.querySelectorAll('#lot-store [data-store]').forEach(b => {
      b.addEventListener('click', () => {
        this.store = b.dataset.store;
        this.renderStoreTabs();
      });
    });
  },

  // 按筛选条件构建候选池
  pool() {
    let dishes = Storage.getDishes();
    if (this.store !== '全部') dishes = dishes.filter(d => d.store === this.store);
    if (this.budget) dishes = dishes.filter(d => d.price <= parseFloat(this.budget));
    if (this.avoidBad) {
      dishes = dishes.filter(d => {
        const reviews = Storage.getReviews().filter(r => r.dishId === d.id);
        return Utils.avg(reviews.map(r => r.rating)) > CONFIG.AVOID_THRESHOLD;
      });
    }
    return dishes;
  },

  draw() {
    const dishes = this.pool();
    if (dishes.length === 0) {
      document.getElementById('lot-result').innerHTML = `<div class="empty-state bg-white rounded-2xl shadow-soft">没有符合条件的菜品，试试放宽筛选~</div>`;
      return;
    }
    const dish = dishes[Math.floor(Math.random() * dishes.length)];

    // 记录抽签次数（登录用户，用于「抽签狂魔」成就）
    if (Auth.isLogin()) {
      Points.countLottery(Auth.current().id);
      App.renderAuthArea();
    }

    this.renderResult(dish);
  },

  renderResult(dish) {
    const img = dish.image
      ? `<img src="${dish.image}" class="w-full h-44 object-cover" />`
      : `<div class="w-full h-44 bg-campus-100 flex items-center justify-center text-6xl">${CONFIG.STORE_ICONS[dish.store] || '🍽️'}</div>`;
    document.getElementById('lot-result').innerHTML = `
      <div class="bg-white rounded-2xl shadow-soft overflow-hidden">
        <div class="bg-campus-500 text-white text-sm px-4 py-2 font-semibold">🎉 今天就吃这个！</div>
        ${img}
        <div class="p-5">
          <div class="flex items-center gap-2">
            <h3 class="text-xl font-bold">${Utils.escape(dish.name)}</h3>
            <span class="store-badge">${CONFIG.STORE_ICONS[dish.store]} ${dish.store}</span>
          </div>
          <div class="mt-3 flex flex-wrap gap-3 text-sm text-gray-500">
            <span>💰 ¥${dish.price}</span>
            <span class="text-orange-500">🔥 约 ${dish.calories} 千卡</span>
          </div>
          <p class="mt-2 text-xs text-gray-400">⚠️ 热量为学生估算值，仅供参考，不代表精准营养</p>
          <div class="mt-4 flex gap-3">
            <button id="lot-again" class="btn-primary flex-1">🔄 再抽一次</button>
            <button id="lot-detail" class="btn-cancel flex-1">查看详情</button>
          </div>
        </div>
      </div>`;
    document.getElementById('lot-again').addEventListener('click', () => this.draw());
    document.getElementById('lot-detail').addEventListener('click', () => Dishes.openDetail(dish.id));
  },
};
