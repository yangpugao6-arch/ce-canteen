/**
 * dishes.js —— 菜品库、菜品详情、上传菜品、评价
 */

const Dishes = {
  filterStore: '全部',
  _upImageData: '', // 上传表单暂存的图片 base64

  /* ============ 通用弹窗 ============ */
  createModal(innerHTML) {
    const overlay = document.createElement('div');
    overlay.className = 'fixed inset-0 z-[100]';
    overlay.innerHTML = `
      <div class="absolute inset-0 bg-black/40" data-close></div>
      <div class="relative z-10 min-h-full flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl shadow-soft-lg w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto">${innerHTML}</div>
      </div>`;
    document.body.appendChild(overlay);
    // 所有带 data-close 的元素（遮罩、✕、取消按钮）点击关闭
    overlay.querySelectorAll('[data-close]').forEach(el => {
      el.addEventListener('click', () => this.closeModal(overlay));
    });
    return overlay;
  },
  closeModal(el) { el.remove(); },

  /* ============ 菜品库页面 ============ */
  render() {
    const container = document.getElementById('page-dishes');
    container.innerHTML = `
      <div class="max-w-6xl mx-auto px-4 py-8">
        <div class="flex items-center justify-between mb-6">
          <h1 class="text-2xl font-bold">🍽️ 菜品库</h1>
          <button id="btn-upload" class="btn-primary">＋ 上传菜品</button>
        </div>
        <div id="dish-filter" class="flex gap-2 flex-wrap mb-6"></div>
        <div id="dish-grid" class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4"></div>
      </div>`;
    this.renderFilter();
    this.renderGrid();
    document.getElementById('btn-upload').addEventListener('click', () => this.openUpload());
  },

  renderFilter() {
    const tabs = ['全部', ...CONFIG.STORES];
    document.getElementById('dish-filter').innerHTML = tabs.map(s =>
      `<button data-store="${s}" class="filter-tab ${s === this.filterStore ? 'filter-tab-active' : ''}">${CONFIG.STORE_ICONS[s] || '🍽️'} ${s}</button>`
    ).join('');
    document.querySelectorAll('#dish-filter [data-store]').forEach(b => {
      b.addEventListener('click', () => {
        this.filterStore = b.dataset.store;
        this.renderFilter();
        this.renderGrid();
      });
    });
  },

  renderGrid() {
    let dishes = Storage.getDishes();
    if (this.filterStore !== '全部') dishes = dishes.filter(d => d.store === this.filterStore);

    const grid = document.getElementById('dish-grid');
    if (dishes.length === 0) {
      grid.innerHTML = `<div class="col-span-full empty-state">暂无菜品，快来上传第一个吧~</div>`;
      return;
    }
    grid.innerHTML = dishes.map(d => this.cardHTML(d)).join('');
    grid.querySelectorAll('.dish-card').forEach(card => {
      card.addEventListener('click', () => this.openDetail(card.dataset.id));
    });
  },

  // 菜品卡片
  cardHTML(d) {
    const reviews = Storage.getReviews().filter(r => r.dishId === d.id);
    const avg = Utils.avg(reviews.map(r => r.rating));
    const img = d.image
      ? `<img src="${d.image}" alt="${Utils.escape(d.name)}" class="w-full h-36 object-cover">`
      : `<div class="w-full h-36 bg-campus-100 flex items-center justify-center text-4xl">${CONFIG.STORE_ICONS[d.store] || '🍽️'}</div>`;
    return `
      <div class="dish-card" data-id="${d.id}">
        <div class="overflow-hidden">${img}</div>
        <div class="p-3">
          <div class="font-semibold truncate">${Utils.escape(d.name)}</div>
          <div class="flex items-center justify-between mt-1">
            <span class="store-badge">${CONFIG.STORE_ICONS[d.store]} ${d.store}</span>
            <span class="text-xs text-gray-500">¥${d.price}</span>
          </div>
          <div class="flex items-center justify-between mt-2">
            <span class="text-sm">${Utils.starsHTML(avg)} <span class="text-xs text-gray-400">${reviews.length}评</span></span>
            <span class="text-xs text-orange-400">🔥${d.calories}千卡</span>
          </div>
        </div>
      </div>`;
  },

  /* ============ 上传菜品 ============ */
  openUpload() {
    if (!Auth.isLogin()) {
      Utils.toast('请先登录后再上传菜品', 'info');
      App.openAuthModal('login');
      return;
    }
    this._upImageData = '';
    const modal = this.createModal(`
      <h3 class="text-lg font-bold mb-4">📤 上传菜品</h3>
      <form id="upload-form" class="space-y-3">
        <div>
          <label class="field-label">选择门店</label>
          <select id="up-store" class="input">${CONFIG.STORES.map(s => `<option value="${s}">${s}</option>`).join('')}</select>
        </div>
        <div>
          <label class="field-label">菜品名称</label>
          <input id="up-name" type="text" class="input" placeholder="如：番茄炒蛋盖饭" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="field-label">价格（元）</label>
            <input id="up-price" type="number" min="0" step="0.5" class="input" placeholder="如：12.5" />
          </div>
          <div>
            <label class="field-label">预估热量（千卡）</label>
            <input id="up-calories" type="number" min="0" class="input" placeholder="如：550" />
          </div>
        </div>
        <div>
          <label class="field-label">上传图片</label>
          <input id="up-image" type="file" accept="image/*" class="input" />
          <div id="up-preview" class="mt-2 hidden"><img id="up-preview-img" class="w-32 h-32 object-cover rounded-xl" /></div>
        </div>
        <p class="text-xs text-gray-400">⚠️ 热量为学生估算值，仅供参考，不代表精准营养</p>
        <div class="flex gap-3">
          <button type="button" class="btn-cancel flex-1" data-close>取消</button>
          <button type="submit" class="btn-primary flex-1">提交</button>
        </div>
      </form>`);

    // 图片预览
    document.getElementById('up-image').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      this._upImageData = await Utils.compressImage(file);
      document.getElementById('up-preview-img').src = this._upImageData;
      document.getElementById('up-preview').classList.remove('hidden');
    });

    // 提交
    document.getElementById('upload-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('up-name').value.trim();
      const price = parseFloat(document.getElementById('up-price').value);
      const calories = parseFloat(document.getElementById('up-calories').value);
      const store = document.getElementById('up-store').value;

      if (!name) return Utils.toast('请填写菜品名称', 'error');
      if (isNaN(price) || price <= 0) return Utils.toast('请填写正确的价格', 'error');
      if (isNaN(calories) || calories <= 0) return Utils.toast('请填写预估热量', 'error');

      const dish = {
        id: Utils.uid(),
        name, store, price, calories,
        image: this._upImageData,
        userId: Auth.current().id,
        createdAt: Date.now(),
      };
      const dishes = Storage.getDishes();
      dishes.push(dish);
      Storage.saveDishes(dishes);

      // 积分与成就（上传审核通过视为立即生效）
      Points.addPoints(Auth.current().id, CONFIG.POINT_RULES.UPLOAD_DISH);
      Points.refreshAchievements(Auth.current().id);

      Utils.toast(`上传成功，+${CONFIG.POINT_RULES.UPLOAD_DISH} 积分`);
      this.closeModal(modal);
      this.renderGrid();
      App.renderAuthArea();
    });
  },

  /* ============ 菜品详情 + 评价 ============ */
  openDetail(id) {
    const dish = Storage.getDishes().find(d => d.id === id);
    if (!dish) return;
    const reviews = Storage.getReviews().filter(r => r.dishId === id).sort((a, b) => b.createdAt - a.createdAt);
    const avg = Utils.avg(reviews.map(r => r.rating));
    const uploader = Storage.findUserById(dish.userId);

    const img = dish.image
      ? `<img src="${dish.image}" class="w-full max-h-56 object-cover rounded-xl" />`
      : `<div class="w-full h-40 bg-campus-100 flex items-center justify-center text-6xl rounded-xl">${CONFIG.STORE_ICONS[dish.store] || '🍽️'}</div>`;

    const reviewHTML = reviews.length === 0
      ? `<div class="empty-state">还没有评价，来抢沙发~</div>`
      : reviews.map(r => this.reviewItemHTML(r)).join('');

    const login = Auth.isLogin();

    const modal = this.createModal(`
      <div class="flex items-start justify-between">
        <h3 class="text-xl font-bold">${Utils.escape(dish.name)}</h3>
        <button class="text-gray-400 text-xl hover:text-gray-600 px-1" data-close>✕</button>
      </div>
      <div class="mt-3">${img}</div>
      <div class="mt-3 flex flex-wrap gap-2 text-sm">
        <span class="store-badge">${CONFIG.STORE_ICONS[dish.store]} ${dish.store}</span>
        <span class="px-2 py-0.5 bg-gray-100 rounded-full text-gray-600">¥${dish.price}</span>
        <span class="px-2 py-0.5 bg-orange-50 text-orange-600 rounded-full">🔥 约 ${dish.calories} 千卡</span>
      </div>
      <p class="mt-2 text-xs text-gray-400">⚠️ 热量为学生估算值，仅供参考，不代表精准营养</p>

      <div class="mt-4 flex items-center gap-3">
        <span class="text-3xl font-bold text-amber-500">${avg}</span>
        <div>
          <div class="text-lg">${Utils.starsHTML(avg)}</div>
          <div class="text-xs text-gray-400">${reviews.length} 条评价${uploader ? ' · 上传者：' + Utils.escape(uploader.nickname) : ''}</div>
        </div>
      </div>

      <div class="mt-5 border-t pt-4">
        <h4 class="font-semibold mb-3">同学评价 (${reviews.length})</h4>
        <div class="space-y-3">${reviewHTML}</div>
      </div>

      ${login ? `
      <form id="review-form" class="mt-5 border-t pt-4 space-y-3">
        <div>
          <label class="field-label">打分</label>
          <div class="flex gap-1 text-2xl" id="review-stars">
            ${[1, 2, 3, 4, 5].map(i => `<span data-star="${i}" class="cursor-pointer text-gray-300">★</span>`).join('')}
          </div>
        </div>
        <div>
          <label class="field-label">文字评价</label>
          <textarea id="review-content" class="input" rows="2" placeholder="说说味道、分量、性价比..."></textarea>
        </div>
        <div>
          <label class="field-label">晒图（可选，带图 +3 积分）</label>
          <input id="review-image" type="file" accept="image/*" class="input" />
          <div id="review-preview" class="mt-2 hidden"><img id="review-preview-img" class="w-24 h-24 object-cover rounded-xl" /></div>
        </div>
        <button type="submit" class="btn-primary w-full">提交评价</button>
      </form>` : `
      <div class="mt-5 border-t pt-4 text-center">
        <p class="text-sm text-gray-400 mb-3">登录后即可评价</p>
        <button id="detail-login-btn" class="btn-primary">去登录</button>
      </div>`}
    `);

    this.bindDetail(modal, dish.id, login);
  },

  // 单条评价 HTML
  reviewItemHTML(r) {
    const author = Storage.findUserById(r.userId);
    const nickname = author ? author.nickname : '同学';
    const img = r.image ? `<img src="${r.image}" class="mt-2 w-28 h-28 object-cover rounded-xl" />` : '';
    return `
      <div class="review-item">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="w-7 h-7 rounded-full bg-campus-100 text-campus-700 flex items-center justify-center text-sm font-bold">${Utils.escape((nickname || '同')[0])}</span>
            <span class="text-sm font-medium">${Utils.escape(nickname)}</span>
          </div>
          <span class="text-xs text-gray-400">${Utils.formatTime(r.createdAt)}</span>
        </div>
        <div class="mt-1">${Utils.starsHTML(r.rating)}</div>
        ${r.content ? `<p class="mt-1 text-sm text-gray-600">${Utils.escape(r.content)}</p>` : ''}
        ${img}
        <div class="mt-2">
          <button class="like-btn text-xs text-gray-400 hover:text-red-400 transition" data-like="${r.id}">❤️ ${r.likes || 0}</button>
        </div>
      </div>`;
  },

  // 绑定详情弹窗内的交互（评分、晒图、提交、点赞）
  bindDetail(modal, dishId, login) {
    // 星级输入
    let rating = 0;
    const stars = modal.querySelectorAll('#review-stars [data-star]');
    const setStars = (v) => {
      rating = v;
      stars.forEach(s => {
        const sv = parseInt(s.dataset.star);
        s.classList.toggle('text-amber-400', sv <= v);
        s.classList.toggle('text-gray-300', sv > v);
      });
    };
    stars.forEach(s => s.addEventListener('click', () => setStars(parseInt(s.dataset.star))));

    // 晒图预览
    let reviewImageData = '';
    const reviewImgInput = modal.querySelector('#review-image');
    if (reviewImgInput) {
      reviewImgInput.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        reviewImageData = await Utils.compressImage(file);
        modal.querySelector('#review-preview-img').src = reviewImageData;
        modal.querySelector('#review-preview').classList.remove('hidden');
      });
    }

    // 提交评价
    const form = modal.querySelector('#review-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const content = modal.querySelector('#review-content').value.trim();
        if (rating < 1) return Utils.toast('请先打分（1-5 星）', 'error');
        if (!content && !reviewImageData) return Utils.toast('请填写文字评价或上传图片', 'error');

        const user = Auth.current();
        const review = {
          id: Utils.uid(),
          dishId,
          userId: user.id,
          rating,
          content,
          image: reviewImageData,
          likes: 0,
          createdAt: Date.now(),
        };
        const reviews = Storage.getReviews();
        reviews.push(review);
        Storage.saveReviews(reviews);

        // 积分（带每日上限）+ 成就
        const gained = Points.addReviewPoints(user.id, !!reviewImageData);
        if (gained > 0) Utils.toast(`评价成功，+${gained} 积分`);
        else Utils.toast('评价成功（今日评价积分已达上限）');
        Points.refreshAchievements(user.id);

        this.closeModal(modal);
        this.openDetail(dishId); // 重新渲染详情
        App.renderAuthArea();
      });
    }

    // 点赞
    modal.querySelectorAll('[data-like]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!Auth.isLogin()) {
          Utils.toast('请先登录', 'info');
          return;
        }
        const reviewId = btn.dataset.like;
        const reviews = Storage.getReviews();
        const r = reviews.find(x => x.id === reviewId);
        if (!r) return;
        if (r.userId === Auth.current().id) return Utils.toast('不能给自己的评价点赞', 'info');

        r.likes = (r.likes || 0) + 1;
        Storage.saveReviews(reviews);
        // 每 10 赞给作者 +2
        if (r.likes % 10 === 0 && r.userId) {
          Points.addPoints(r.userId, CONFIG.POINT_RULES.REVIEW_LIKES_10);
          Utils.toast('已送出点赞 ❤️');
        } else {
          Utils.toast('点赞成功');
        }
        btn.textContent = `❤️ ${r.likes}`;
      });
    });

    // 未登录去登录
    const loginBtn = modal.querySelector('#detail-login-btn');
    if (loginBtn) loginBtn.addEventListener('click', () => {
      this.closeModal(modal);
      App.openAuthModal('login');
    });
  },
};
