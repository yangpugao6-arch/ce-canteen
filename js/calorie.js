/**
 * calorie.js —— 热量估算
 * 单菜品热量展示 + 多选自动合计总热量，标注仅供参考
 */

const Calorie = {
  selected: new Set(), // 已勾选的菜品 id
  filterStore: '全部',

  render() {
    const container = document.getElementById('page-calorie');
    container.innerHTML = `
      <div class="max-w-4xl mx-auto px-4 py-8">
        <h1 class="text-2xl font-bold">⚖️ 热量估算</h1>
        <p class="mt-2 text-sm text-gray-400">勾选多个菜品自动合计总热量，轻松估算一顿饭的热量~</p>
        <div class="mt-3 bg-orange-50 border border-orange-100 text-orange-600 text-xs rounded-xl px-3 py-2">
          ⚠️ 热量为学生估算值，仅供参考，不代表精准营养
        </div>
        <!-- 合计栏（吸顶） -->
        <div id="cal-summary" class="sticky top-16 z-30 bg-white rounded-xl shadow-soft p-4 mt-4 mb-4"></div>
        <!-- 门店筛选 -->
        <div class="flex gap-2 flex-wrap mb-4" id="cal-filter"></div>
        <!-- 菜品勾选列表 -->
        <div id="cal-list" class="space-y-2"></div>
      </div>`;

    this.renderFilter();
    this.renderList();
  },

  renderFilter() {
    const tabs = ['全部', ...CONFIG.STORES];
    document.getElementById('cal-filter').innerHTML = tabs.map(s =>
      `<button data-store="${s}" class="filter-tab ${s === this.filterStore ? 'filter-tab-active' : ''}">${s}</button>`
    ).join('');
    document.querySelectorAll('#cal-filter [data-store]').forEach(b => {
      b.addEventListener('click', () => {
        this.filterStore = b.dataset.store;
        this.renderFilter();
        this.renderList();
      });
    });
  },

  renderList() {
    let dishes = Storage.getDishes();
    if (this.filterStore !== '全部') dishes = dishes.filter(d => d.store === this.filterStore);

    const listEl = document.getElementById('cal-list');
    if (dishes.length === 0) {
      listEl.innerHTML = `<div class="empty-state">菜品库还是空的，先去上传菜品吧~</div>`;
      this.renderSummary();
      return;
    }

    listEl.innerHTML = dishes.map(d => {
      const checked = this.selected.has(d.id);
      return `
        <label class="cal-item">
          <input type="checkbox" class="cal-check" data-id="${d.id}" data-cal="${d.calories}" ${checked ? 'checked' : ''} />
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2">
              <span class="font-medium truncate">${Utils.escape(d.name)}</span>
              <span class="store-badge shrink-0">${d.store}</span>
            </div>
            <div class="text-xs text-gray-400 mt-0.5">¥${d.price}</div>
          </div>
          <span class="text-sm font-semibold text-orange-500 shrink-0">🔥 ${d.calories} 千卡</span>
        </label>`;
    }).join('');

    listEl.querySelectorAll('.cal-check').forEach(cb => {
      cb.addEventListener('change', () => {
        if (cb.checked) this.selected.add(cb.dataset.id);
        else this.selected.delete(cb.dataset.id);
        this.renderSummary();
      });
    });

    this.renderSummary();
  },

  // 合计栏渲染
  renderSummary() {
    const bar = document.getElementById('cal-summary');
    const dishes = Storage.getDishes();
    const total = [...this.selected].reduce((sum, id) => {
      const d = dishes.find(x => x.id === id);
      return sum + (d ? d.calories : 0);
    }, 0);

    bar.innerHTML = `
      <div class="flex items-center justify-between">
        <div class="text-sm text-gray-600">
          已选 <span class="font-bold text-campus-600">${this.selected.size}</span> 道 · 合计
          <span class="font-bold text-orange-500 text-xl">${total}</span> 千卡
        </div>
        <button id="cal-clear" class="text-sm text-gray-400 hover:text-red-400 transition">清空</button>
      </div>`;
    document.getElementById('cal-clear').addEventListener('click', () => {
      this.selected.clear();
      this.renderList();
    });
  },
};
