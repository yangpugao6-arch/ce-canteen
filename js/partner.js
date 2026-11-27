/**
 * partner.js —— 饭搭子匹配
 * 设置用餐标签，匹配同偏好用户并发起邀约
 */

const Partner = {
  tab: 'find', // find 找饭搭 | mine 我的邀约

  render() {
    const container = document.getElementById('page-partner');
    container.innerHTML = `
      <div class="max-w-4xl mx-auto px-4 py-8">
        <h1 class="text-2xl font-bold mb-6">🤝 饭搭子匹配</h1>
        <div class="flex gap-2 mb-6" id="partner-tabs">
          <button class="filter-tab ${this.tab === 'find' ? 'filter-tab-active' : ''}" data-tab="find">🔍 找饭搭</button>
          <button class="filter-tab ${this.tab === 'mine' ? 'filter-tab-active' : ''}" data-tab="mine">💌 我的邀约</button>
        </div>
        <div id="partner-content"></div>
      </div>`;

    document.querySelectorAll('#partner-tabs [data-tab]').forEach(b => {
      b.addEventListener('click', () => {
        this.tab = b.dataset.tab;
        this.render();
      });
    });
    this.renderContent();
  },

  renderContent() {
    if (this.tab === 'find') this.renderFind();
    else this.renderMine();
  },

  /* ============ 找饭搭 ============ */
  renderFind() {
    const el = document.getElementById('partner-content');
    if (!Auth.isLogin()) {
      el.innerHTML = `<div class="empty-state bg-white rounded-2xl shadow-soft">请先登录后再匹配饭搭子</div>`;
      return;
    }
    const user = Auth.current();
    const myMatch = Storage.getMatches().find(m => m.userId === user.id);

    if (!myMatch) {
      // 未设置标签，展示设置表单
      el.innerHTML = this.tagFormHTML(null);
      this.bindTagForm(null);
    } else {
      // 已设置标签，展示匹配列表
      el.innerHTML = `
        <div class="bg-white rounded-2xl shadow-soft p-4 mb-5 flex items-center justify-between gap-3">
          <div class="text-sm text-gray-600 flex flex-wrap gap-1.5">${this.matchTagHTML(myMatch)}</div>
          <button id="edit-tags" class="text-sm text-campus-600 hover:underline shrink-0">修改标签</button>
        </div>
        <div id="partner-list" class="space-y-3"></div>`;
      document.getElementById('edit-tags').addEventListener('click', () => {
        el.innerHTML = this.tagFormHTML(myMatch);
        this.bindTagForm(myMatch);
      });
      this.renderMatchList();
    }
  },

  // 标签设置表单
  tagFormHTML(existing) {
    const m = existing || {};
    const times = m.timeSlots || [];
    const timeChecks = CONFIG.MEAL_TIMES.map(t =>
      `<label class="flex items-center gap-1.5 text-sm cursor-pointer">
        <input type="checkbox" class="cal-check" name="pt-time" value="${t}" ${times.includes(t) ? 'checked' : ''} /> ${t}
      </label>`).join('');
    return `
      <div class="bg-white rounded-2xl shadow-soft p-5">
        <h3 class="font-bold mb-4">设置我的干饭标签</h3>
        <div class="space-y-4">
          <div>
            <label class="field-label">用餐时段（可多选）</label>
            <div class="flex gap-3 flex-wrap">${timeChecks}</div>
          </div>
          <div>
            <label class="field-label">口味偏好</label>
            <select id="pt-taste" class="input">${CONFIG.TASTES.map(t => `<option ${m.taste === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
          </div>
          <div>
            <label class="field-label">常去食堂</label>
            <select id="pt-store" class="input">${CONFIG.STORES.map(s => `<option ${m.store === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
          </div>
          <div>
            <label class="field-label">预算</label>
            <select id="pt-budget" class="input">${CONFIG.BUDGETS.map(b => `<option ${m.budget === b ? 'selected' : ''}>${b}</option>`).join('')}</select>
          </div>
          <div>
            <label class="field-label">是否愿意拼单</label>
            <div class="flex gap-4">
              <label class="flex items-center gap-1.5 text-sm cursor-pointer"><input type="radio" name="pt-group" value="愿意" class="accent-campus-500" ${m.wantGroup !== '不愿意' ? 'checked' : ''} /> 愿意</label>
              <label class="flex items-center gap-1.5 text-sm cursor-pointer"><input type="radio" name="pt-group" value="不愿意" class="accent-campus-500" ${m.wantGroup === '不愿意' ? 'checked' : ''} /> 不愿意</label>
            </div>
          </div>
          <button id="pt-save" class="btn-primary w-full">保存标签</button>
        </div>
      </div>`;
  },

  bindTagForm(existing) {
    document.getElementById('pt-save').addEventListener('click', () => {
      const timeSlots = [...document.querySelectorAll('input[name="pt-time"]:checked')].map(c => c.value);
      if (timeSlots.length === 0) return Utils.toast('请至少选择一个用餐时段', 'error');
      const data = {
        userId: Auth.current().id,
        timeSlots,
        taste: document.getElementById('pt-taste').value,
        store: document.getElementById('pt-store').value,
        budget: document.getElementById('pt-budget').value,
        wantGroup: document.querySelector('input[name="pt-group"]:checked').value,
        createdAt: Date.now(),
      };
      const matches = Storage.getMatches();
      if (existing) {
        const idx = matches.findIndex(m => m.userId === existing.userId);
        matches[idx] = { ...matches[idx], ...data };
      } else {
        data.id = Utils.uid();
        matches.push(data);
      }
      Storage.saveMatches(matches);
      Utils.toast('标签已保存');
      this.renderFind();
    });
  },

  // 标签展示
  matchTagHTML(m) {
    const tags = [...(m.timeSlots || [])];
    if (m.taste) tags.push(m.taste);
    if (m.store) tags.push(m.store);
    if (m.budget) tags.push(m.budget);
    tags.push(m.wantGroup === '愿意' ? '愿意拼单' : '不拼单');
    return tags.map(t => `<span class="store-badge">${t}</span>`).join('');
  },

  // 匹配度：相同项计分（时段有交集算 1 分）
  matchScore(a, b) {
    let score = 0;
    if (a.taste === b.taste) score++;
    if (a.store === b.store) score++;
    if (a.budget === b.budget) score++;
    if (a.wantGroup === b.wantGroup) score++;
    if (a.timeSlots.some(t => b.timeSlots.includes(t))) score++;
    return score;
  },

  // 匹配列表
  renderMatchList() {
    const el = document.getElementById('partner-list');
    const me = Storage.getMatches().find(m => m.userId === Auth.current().id);
    const others = Storage.getMatches().filter(m => m.userId !== Auth.current().id);
    if (others.length === 0) {
      el.innerHTML = `<div class="empty-state bg-white rounded-2xl shadow-soft">还没有其他同学设置标签，稍后再来看看~</div>`;
      return;
    }
    const scored = others.map(m => ({ m, score: this.matchScore(me, m) }))
      .sort((a, b) => b.score - a.score);

    el.innerHTML = scored.map(({ m, score }) => {
      const u = Storage.findUserById(m.userId);
      const nickname = u ? u.nickname : '同学';
      return `
        <div class="bg-white rounded-2xl shadow-soft p-4">
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-2">
              <span class="w-9 h-9 rounded-full bg-campus-500 text-white flex items-center justify-center font-bold">${Utils.escape((nickname || '同')[0])}</span>
              <div>
                <div class="font-semibold">${Utils.escape(nickname)}</div>
                <div class="text-xs text-gray-400">匹配度 ${score * 20}%</div>
              </div>
            </div>
            <button class="btn-primary !py-1.5 !px-4 text-sm" data-invite="${m.userId}">发起邀约</button>
          </div>
          <div class="mt-3 flex flex-wrap gap-1.5">${this.matchTagHTML(m)}</div>
        </div>`;
    }).join('');

    el.querySelectorAll('[data-invite]').forEach(btn => {
      btn.addEventListener('click', () => this.invite(btn.dataset.invite));
    });
  },

  // 发起邀约
  invite(toUserId) {
    const me = Auth.current();
    if (toUserId === me.id) return;
    const invitations = Storage.getInvitations();
    // 防止重复邀约
    if (invitations.some(i => i.fromUserId === me.id && i.toUserId === toUserId && i.status === 'pending')) {
      return Utils.toast('已经向 TA 发起过邀约了', 'info');
    }
    invitations.push({
      id: Utils.uid(),
      fromUserId: me.id,
      toUserId,
      status: 'pending',
      createdAt: Date.now(),
    });
    Storage.saveInvitations(invitations);
    // 匹配饭搭 +3
    Points.addPoints(me.id, CONFIG.POINT_RULES.MATCH_SUCCESS);
    Points.refreshAchievements(me.id);
    App.renderAuthArea();
    Utils.toast('邀约已发送，+3 积分');
  },

  /* ============ 我的邀约 ============ */
  renderMine() {
    const el = document.getElementById('partner-content');
    if (!Auth.isLogin()) {
      el.innerHTML = `<div class="empty-state bg-white rounded-2xl shadow-soft">请先登录</div>`;
      return;
    }
    const me = Auth.current();
    const invitations = Storage.getInvitations();
    const received = invitations.filter(i => i.toUserId === me.id);
    const sent = invitations.filter(i => i.fromUserId === me.id);

    const nameOf = (id) => {
      const u = Storage.findUserById(id);
      return u ? u.nickname : '同学';
    };
    const statusText = { pending: '待接受', accepted: '已接受', rejected: '已拒绝' };

    el.innerHTML = `
      <div class="space-y-6">
        <div>
          <h3 class="font-bold mb-3">我收到的邀约 (${received.length})</h3>
          <div class="space-y-3">
            ${received.length === 0 ? '<div class="empty-state bg-white rounded-2xl shadow-soft">暂无收到的邀约</div>' :
              received.map(i => `
                <div class="bg-white rounded-2xl shadow-soft p-4 flex items-center justify-between gap-3">
                  <div>
                    <div class="font-semibold">${Utils.escape(nameOf(i.fromUserId))} 想和你做饭搭子</div>
                    <div class="text-xs text-gray-400 mt-1">${Utils.formatTime(i.createdAt)} · ${statusText[i.status]}</div>
                  </div>
                  ${i.status === 'pending' ? `
                    <div class="flex gap-2 shrink-0">
                      <button class="btn-primary !py-1.5 !px-3 text-sm" data-accept="${i.id}">接受</button>
                      <button class="btn-cancel !py-1.5 !px-3 text-sm" data-reject="${i.id}">拒绝</button>
                    </div>` : `<span class="text-xs text-gray-400 shrink-0">${statusText[i.status]}</span>`}
                </div>`).join('')}
          </div>
        </div>
        <div>
          <h3 class="font-bold mb-3">我发出的邀约 (${sent.length})</h3>
          <div class="space-y-3">
            ${sent.length === 0 ? '<div class="empty-state bg-white rounded-2xl shadow-soft">还没有发出过邀约</div>' :
              sent.map(i => `
                <div class="bg-white rounded-2xl shadow-soft p-4 flex items-center justify-between gap-3">
                  <div>
                    <div class="font-semibold">邀约了 ${Utils.escape(nameOf(i.toUserId))}</div>
                    <div class="text-xs text-gray-400 mt-1">${Utils.formatTime(i.createdAt)} · ${statusText[i.status]}</div>
                  </div>
                  <span class="text-xs text-gray-400 shrink-0">${statusText[i.status]}</span>
                </div>`).join('')}
          </div>
        </div>
      </div>`;

    // 接受邀约
    el.querySelectorAll('[data-accept]').forEach(btn => {
      btn.addEventListener('click', () => {
        const invitations = Storage.getInvitations();
        const inv = invitations.find(x => x.id === btn.dataset.accept);
        if (!inv) return;
        inv.status = 'accepted';
        Storage.saveInvitations(invitations);
        Points.addPoints(me.id, CONFIG.POINT_RULES.MATCH_SUCCESS);
        Points.refreshAchievements(me.id);
        App.renderAuthArea();
        Utils.toast('已接受，配对成功 +3 积分');
        this.renderMine();
      });
    });
    // 拒绝邀约
    el.querySelectorAll('[data-reject]').forEach(btn => {
      btn.addEventListener('click', () => {
        const invitations = Storage.getInvitations();
        const inv = invitations.find(x => x.id === btn.dataset.reject);
        if (!inv) return;
        inv.status = 'rejected';
        Storage.saveInvitations(invitations);
        Utils.toast('已拒绝');
        this.renderMine();
      });
    });
  },
};
