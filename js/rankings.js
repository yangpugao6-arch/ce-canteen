/**
 * rankings.js —— 热门菜品排行榜 + 避雷榜单
 * 热门按「平均分 + 评价数量」加权排序；避雷自动收集低分菜品
 */

const Rankings = {
  tab: 'hot',        // hot 热门 | avoid 避雷
  filterStore: '全部',

  render() {
    const container = document.getElementById('page-rankings');
    container.innerHTML = `
      <div class="max-w-4xl mx-auto px-4 py-8">
        <h1 class="text-2xl font-bold mb-6">🏆 榜单</h1>
        <!-- 榜单类型切换 -->
        <div class="flex gap-2 mb-4" id="rank-tabs">
          <button class="filter-tab ${this.tab === 'hot' ? 'filter-tab-active' : ''}" data-tab="hot">🔥 热门菜品</button>
          <button class="filter-tab ${this.tab === 'avoid' ? 'filter-tab-active' : ''}" data-tab="avoid">⚠️ 避雷榜单</button>
        </div>
        <!-- 门店筛选 -->
        <div class="flex gap-2 flex-wrap mb-6" id="rank-filter"></div>
        <!-- 榜单列表 -->
        <div id="rank-list" class="space-y-3"></div>
      </div>`;

    this.renderFilter();
    this.renderList();

    // 榜单类型切换
    document.querySelectorAll('#rank-tabs [data-tab]').forEach(b => {
      b.addEventListener('click', () => {
        this.tab = b.dataset.tab;
        this.render();
      });
    });
  },

  renderFilter() {
    const tabs = ['全部', ...CONFIG.STORES];
    document.getElementById('rank-filter').innerHTML = tabs.map(s =>
      `<button data-store="${s}" class="filter-tab ${s === this.filterStore ? 'filter-tab-active' : ''}">${s}</button>`
    ).join('');
    document.querySelectorAll('#rank-filter [data-store]').forEach(b => {
      b.addEventListener('click', () => {
        this.filterStore = b.dataset.store;
        this.renderFilter();
        this.renderList();
      });
    });
  },

  // 热度分：平均分占 60% + 评价数（封顶 20 条）占 40%
  hotScore(avg, count) {
    return avg * 0.6 + Math.min(count, 20) * 0.4;
  },

  // 计算每个菜品的平均分与评价数（按当前门店筛选）
  stats() {
    return Storage.getDishes()
      .filter(d => this.filterStore === '全部' || d.store === this.filterStore)
      .map(d => {
        const reviews = Storage.getReviews().filter(r => r.dishId === d.id);
        return { dish: d, avg: Utils.avg(reviews.map(r => r.rating)), count: reviews.length };
      });
  },

  renderList() {
    const listEl = document.getElementById('rank-list');
    let items = this.stats();

    if (this.tab === 'hot') {
      // 热门：只保留有评价的，按热度分降序
      items = items.filter(x => x.count > 0)
        .sort((a, b) => this.hotScore(b.avg, b.count) - this.hotScore(a.avg, a.count));
    } else {
      // 避雷：平均分 <= 2.5 且有评价，按平均分升序（越难吃越靠前）
      items = items.filter(x => x.count > 0 && x.avg <= 2.5)
        .sort((a, b) => a.avg - b.avg);
    }

    if (items.length === 0) {
      listEl.innerHTML = `<div class="empty-state">${this.tab === 'hot' ? '暂无评价数据，快去评价吧~' : '暂无避雷菜品，食堂表现不错！'}</div>`;
      return;
    }

    listEl.innerHTML = items.map((x, i) => this.itemHTML(x, i)).join('');
    // 点击条目进入菜品详情
    listEl.querySelectorAll('.rank-item').forEach(el => {
      el.addEventListener('click', () => Dishes.openDetail(el.dataset.id));
    });
  },

  itemHTML(x, index) {
    const d = x.dish;
    const img = d.image
      ? `<img src="${d.image}" class="w-16 h-16 object-cover rounded-xl shrink-0" />`
      : `<div class="w-16 h-16 bg-campus-100 flex items-center justify-center text-2xl rounded-xl shrink-0">${CONFIG.STORE_ICONS[d.store] || '🍽️'}</div>`;
    const medal = index < 3 ? ['🥇', '🥈', '🥉'][index] : `<span class="rank-num">${index + 1}</span>`;
    const reason = this.tab === 'avoid' ? this.avoidReason(x.avg, x.count) : '';

    return `
      <div class="rank-item" data-id="${d.id}">
        ${img}
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <span class="text-lg">${medal}</span>
            <span class="font-semibold truncate">${Utils.escape(d.name)}</span>
            <span class="store-badge shrink-0">${d.store}</span>
          </div>
          <div class="mt-1 flex items-center gap-2 text-sm">
            <span>${Utils.starsHTML(x.avg)}</span>
            <span class="text-gray-400 text-xs">${x.avg}分 · ${x.count}评</span>
          </div>
          ${this.tab === 'hot'
            ? `<div class="mt-1 text-xs text-gray-400">🔥 热度 ${this.hotScore(x.avg, x.count).toFixed(1)} · ¥${d.price}</div>`
            : `<div class="mt-1 text-xs text-red-400">${reason}</div>`}
        </div>
      </div>`;
  },

  // 避雷理由（按平均分自动生成）
  avoidReason(avg, count) {
    if (avg <= 1.5) return `⚠️ 平均分仅 ${avg} 分，${count} 位同学踩雷，慎点！`;
    if (avg <= 2) return `⚠️ 评分较低（${avg} 分），多数同学不推荐`;
    return `⚠️ 评价一般（${avg} 分），性价比存疑，谨慎尝试`;
  },
};
