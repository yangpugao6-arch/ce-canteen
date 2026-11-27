/**
 * groupbuy.js —— 拼单代买广场
 * 发布拼单/代买，加入拼单，状态流转（招募中 → 已成团 → 已完成）
 * 交易风险自担提示
 */

const GroupBuy = {
  filterStatus: '全部',

  render() {
    const container = document.getElementById('page-groupbuy');
    container.innerHTML = `
      <div class="max-w-4xl mx-auto px-4 py-8">
        <div class="flex items-center justify-between mb-2">
          <h1 class="text-2xl font-bold">🛒 拼单代买广场</h1>
          <button id="gb-publish" class="btn-primary">＋ 发布拼单</button>
        </div>
        <div class="bg-orange-50 border border-orange-100 text-orange-600 text-xs rounded-xl px-3 py-2 mb-5">
          ⚠️ 本区域仅提供信息展示，交易请自行甄别，风险自担
        </div>
        <div class="flex gap-2 flex-wrap mb-5" id="gb-filter"></div>
        <div id="gb-list" class="space-y-3"></div>
      </div>`;

    this.renderFilter();
    this.renderList();
    document.getElementById('gb-publish').addEventListener('click', () => this.openPublish());
  },

  renderFilter() {
    const tabs = ['全部', ...CONFIG.GROUP_STATUS];
    document.getElementById('gb-filter').innerHTML = tabs.map(s =>
      `<button data-status="${s}" class="filter-tab ${s === this.filterStatus ? 'filter-tab-active' : ''}">${s}</button>`
    ).join('');
    document.querySelectorAll('#gb-filter [data-status]').forEach(b => {
      b.addEventListener('click', () => {
        this.filterStatus = b.dataset.status;
        this.renderFilter();
        this.renderList();
      });
    });
  },

  renderList() {
    let orders = Storage.getOrders().sort((a, b) => b.createdAt - a.createdAt);
    if (this.filterStatus !== '全部') orders = orders.filter(o => o.status === this.filterStatus);

    const el = document.getElementById('gb-list');
    if (orders.length === 0) {
      el.innerHTML = `<div class="empty-state bg-white rounded-2xl shadow-soft">暂无拼单，快来发布一个吧~</div>`;
      return;
    }
    const me = Auth.current();
    el.innerHTML = orders.map(o => this.orderHTML(o, me)).join('');

    el.querySelectorAll('[data-join]').forEach(b => b.addEventListener('click', () => this.join(b.dataset.join)));
    el.querySelectorAll('[data-complete]').forEach(b => b.addEventListener('click', () => this.complete(b.dataset.complete)));
  },

  orderHTML(o, me) {
    const leader = Storage.findUserById(o.userId);
    const isLeader = me && me.id === o.userId;
    const isMember = me && o.members.includes(me.id);
    const statusColor = {
      '招募中': 'bg-campus-100 text-campus-700',
      '已成团': 'bg-amber-100 text-amber-700',
      '已完成': 'bg-gray-100 text-gray-500',
    }[o.status];
    const memberNames = o.members.map(id => {
      const u = Storage.findUserById(id);
      return u ? u.nickname : '同学';
    }).join('、');

    return `
      <div class="bg-white rounded-2xl shadow-soft p-4">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="store-badge">${CONFIG.STORE_ICONS[o.store]} ${o.store}</span>
            <span class="text-xs px-2 py-0.5 rounded-full ${statusColor}">${o.status}</span>
          </div>
          <span class="text-xs text-gray-400 shrink-0">发起人：${Utils.escape(leader ? leader.nickname : '同学')}</span>
        </div>
        <div class="mt-2 text-sm text-gray-700">🍱 ${Utils.escape(o.items)}</div>
        <div class="mt-2 text-xs text-gray-400">
          ⏰ 截止：${Utils.escape(o.deadline)} · 📍 取餐点：${Utils.escape(o.pickupPoint)} · 已加入 ${o.members.length} 人
        </div>
        <div class="mt-1 text-xs text-gray-400">成员：${Utils.escape(memberNames)}</div>
        <div class="mt-3 flex gap-2">
          ${!me ? '' : o.status === '招募中' && !isMember ? `<button class="btn-primary !py-1.5 !px-3 text-sm" data-join="${o.id}">加入拼单</button>` : ''}
          ${isLeader && o.status !== '已完成' ? `<button class="btn-cancel !py-1.5 !px-3 text-sm" data-complete="${o.id}">标记完成</button>` : ''}
        </div>
      </div>`;
  },

  // 发布（先弹风险提示）
  openPublish() {
    if (!Auth.isLogin()) {
      Utils.toast('请先登录后发布拼单', 'info');
      App.openAuthModal('login');
      return;
    }
    Utils.confirm(
      '交易风险提示',
      '本拼单 / 代买仅提供信息展示，实际交易请自行甄别。平台不参与交易、不承担任何责任，交易风险自担。',
      () => this.openPublishForm()
    );
  },

  openPublishForm() {
    const modal = Dishes.createModal(`
      <h3 class="text-lg font-bold mb-4">🛒 发布拼单 / 代买</h3>
      <form id="gb-form" class="space-y-3">
        <div>
          <label class="field-label">门店</label>
          <select id="gb-store" class="input">${CONFIG.STORES.map(s => `<option value="${s}">${s}</option>`).join('')}</select>
        </div>
        <div>
          <label class="field-label">菜品清单</label>
          <textarea id="gb-items" class="input" rows="2" placeholder="如：两杯可乐 + 一份薯条"></textarea>
        </div>
        <div>
          <label class="field-label">截止时间</label>
          <input id="gb-deadline" type="datetime-local" class="input" />
        </div>
        <div>
          <label class="field-label">取餐点</label>
          <input id="gb-pickup" type="text" class="input" placeholder="如：二食堂西门" />
        </div>
        <div class="flex gap-3">
          <button type="button" class="btn-cancel flex-1" data-close>取消</button>
          <button type="submit" class="btn-primary flex-1">发布</button>
        </div>
      </form>`);

    document.getElementById('gb-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const store = document.getElementById('gb-store').value;
      const items = document.getElementById('gb-items').value.trim();
      const deadline = document.getElementById('gb-deadline').value;
      const pickupPoint = document.getElementById('gb-pickup').value.trim();
      if (!items) return Utils.toast('请填写菜品清单', 'error');
      if (!deadline) return Utils.toast('请选择截止时间', 'error');
      if (!pickupPoint) return Utils.toast('请填写取餐点', 'error');

      const me = Auth.current();
      const order = {
        id: Utils.uid(),
        userId: me.id,
        store, items,
        deadline: deadline.replace('T', ' '),
        pickupPoint,
        status: '招募中',
        members: [me.id],
        createdAt: Date.now(),
      };
      const orders = Storage.getOrders();
      orders.push(order);
      Storage.saveOrders(orders);

      Utils.toast('发布成功，等待同学加入~');
      Dishes.closeModal(modal);
      this.renderList();
    });
  },

  // 加入（先弹风险提示）
  join(orderId) {
    if (!Auth.isLogin()) {
      Utils.toast('请先登录', 'info');
      return;
    }
    const me = Auth.current();
    const orders = Storage.getOrders();
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    if (o.userId === me.id) return Utils.toast('这是你自己发布的拼单', 'info');
    if (o.members.includes(me.id)) return Utils.toast('你已经加入了', 'info');
    if (o.status !== '招募中') return Utils.toast('该拼单已结束招募', 'info');
    Utils.confirm(
      '交易风险提示',
      '加入拼单后请自行与发起人联系交易，平台仅提供信息展示，风险自担。',
      () => this.doJoin(orderId)
    );
  },

  doJoin(orderId) {
    const me = Auth.current();
    const orders = Storage.getOrders();
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    if (!o.members.includes(me.id)) o.members.push(me.id);
    // 达到 2 人自动成团
    if (o.members.length >= 2 && o.status === '招募中') o.status = '已成团';
    Storage.saveOrders(orders);
    Utils.toast('加入成功');
    this.renderList();
  },

  // 标记完成：给所有成员 +4 并刷新成就
  complete(orderId) {
    const me = Auth.current();
    const orders = Storage.getOrders();
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    if (o.userId !== me.id) return;
    if (o.status === '已完成') return;
    o.status = '已完成';
    Storage.saveOrders(orders);
    o.members.forEach(mid => {
      Points.addPoints(mid, CONFIG.POINT_RULES.GROUP_SUCCESS);
      Points.refreshAchievements(mid);
    });
    App.renderAuthArea();
    Utils.toast('拼单已完成，全员 +4 积分');
    this.renderList();
  },
};
