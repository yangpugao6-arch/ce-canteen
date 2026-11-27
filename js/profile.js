/**
 * profile.js —— 个人中心
 * 展示：昵称、性别、脱敏学号、积分、称号、每日签到、称号图鉴、已解锁成就、我的评价、我上传的菜品
 */

const Profile = {
  render() {
    const container = document.getElementById('page-profile');
    const user = Auth.current();

    // 未登录提示
    if (!user) {
      container.innerHTML = `
        <div class="max-w-6xl mx-auto px-4 py-20 text-center">
          <div class="text-6xl">🔒</div>
          <p class="mt-4 text-gray-500">请先登录后查看个人中心</p>
          <button id="profile-login-btn" class="btn-primary mt-6">去登录</button>
        </div>`;
      document.getElementById('profile-login-btn').addEventListener('click', () => App.openAuthModal('login'));
      return;
    }

    const title = Auth.getTitle(user.points);
    const next = Auth.getNextTitle(user.points);
    // 距离下一称号的进度百分比
    const progress = next ? Math.floor((user.points - title.min) / (next.min - title.min) * 100) : 100;
    const signedToday = user.lastSignDate === Utils.todayStr();

    // 已解锁成就 & 我的评价 & 我上传的菜品
    const unlocked = CONFIG.ACHIEVEMENTS.filter(a => user.achievements.includes(a.id));
    const myReviews = Storage.getReviews().filter(r => r.userId === user.id);
    const myDishes = Storage.getDishes().filter(d => d.userId === user.id);

    // 成就九宫格
    const achievementGrid = CONFIG.ACHIEVEMENTS.map(a => {
      const done = user.achievements.includes(a.id);
      return `
        <div class="achievement-card ${done ? 'unlocked' : 'locked'}">
          <div class="text-3xl">${done ? a.icon : '🔒'}</div>
          <div class="mt-1 text-sm font-semibold ${done ? 'text-gray-800' : 'text-gray-400'}">${a.name}</div>
          <div class="text-xs text-gray-400">${a.desc}</div>
        </div>`;
    }).join('');

    // 称号图鉴（隐藏称号未解锁时显示为？？？）
    const titleGallery = CONFIG.TITLES.map(t => {
      const unlocked = user.points >= t.min;
      const hidden = t.hidden && !unlocked;
      const current = title.name === t.name;
      const cls = current ? 'title-current' : (unlocked ? 'title-unlocked' : 'title-locked');
      return `<span class="title-item ${cls}">${hidden ? '🔒 ？？？' : '🎖 ' + t.name}</span>`;
    }).join('');

    // 我的评价（空态）
    const reviewList = myReviews.length === 0
      ? `<div class="empty-state">还没有评价，快去发现校园美味吧~</div>`
      : myReviews.map(r => `<div class="card-item">${Utils.escape(r.content || '（图片评价）')}</div>`).join('');

    // 我上传的菜品（空态）
    const dishList = myDishes.length === 0
      ? `<div class="empty-state">还没有上传菜品，分享你的食堂发现吧~</div>`
      : myDishes.map(d => `<div class="card-item">${Utils.escape(d.name)}</div>`).join('');

    container.innerHTML = `
      <div class="max-w-4xl mx-auto px-4 py-8 space-y-6">
        <!-- 个人信息卡片 -->
        <div class="bg-white rounded-2xl shadow-soft p-6">
          <div class="flex flex-col sm:flex-row sm:items-center gap-5">
            <!-- 头像 -->
            <div class="w-20 h-20 rounded-full bg-campus-500 text-white flex items-center justify-center text-3xl font-bold shrink-0">
              ${Utils.escape((user.nickname || '食')[0])}
            </div>
            <!-- 基本信息 -->
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <h2 class="text-xl font-bold text-gray-800">${Utils.escape(user.nickname)}</h2>
                <span class="gender-tag ${user.gender === '男' ? 'gender-male' : 'gender-female'}">${user.gender === '男' ? '♂ 男' : '♀ 女'}</span>
                <span class="title-badge">🎖 ${title.name}</span>
              </div>
              <p class="mt-2 text-sm text-gray-500">学号：${Utils.maskStudentId(user.studentId)}　手机：${Utils.maskPhone(user.phone)}</p>
              <p class="mt-1 text-sm text-gray-500">姓名：${Utils.escape(user.name)}${user.ethnic ? '　民族：' + Utils.escape(user.ethnic) : ''}${user.province ? '　省份：' + Utils.escape(user.province) : ''}</p>
            </div>
            <!-- 积分 -->
            <div class="text-center shrink-0">
              <div class="text-3xl font-bold text-campus-600">${user.points}</div>
              <div class="text-xs text-gray-400">当前积分</div>
            </div>
          </div>
          <!-- 称号进度 -->
          <div class="mt-5">
            <div class="flex justify-between text-xs text-gray-500 mb-1">
              <span>${title.name}</span>
              <span>${next ? '下一称号：' + next.name + '（还需 ' + (next.min - user.points) + ' 分）' : '已达最高称号'}</span>
            </div>
            <div class="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div class="h-full bg-gradient-to-r from-campus-400 to-campus-600 transition-all" style="width:${progress}%"></div>
            </div>
          </div>
          <!-- 每日签到 -->
          <div class="mt-4 flex items-center justify-between bg-campus-50 rounded-xl px-4 py-3">
            <div>
              <div class="text-sm font-semibold">📅 每日签到</div>
              <div class="text-xs text-gray-400">已累计签到 ${user.signDays || 0} 天，签到 +${CONFIG.POINT_RULES.DAILY_SIGN} 积分</div>
            </div>
            <button id="btn-signin" class="btn-primary !py-2 !px-4" ${signedToday ? 'disabled' : ''}>${signedToday ? '今日已签到' : '签到'}</button>
          </div>
        </div>

        <!-- 称号图鉴 -->
        <div class="bg-white rounded-2xl shadow-soft p-6">
          <h3 class="section-title">🎖 称号图鉴 <span class="text-sm text-gray-400 font-normal">(${CONFIG.TITLES.filter(t => user.points >= t.min).length}/${CONFIG.TITLES.length})</span></h3>
          <div class="mt-4">${titleGallery}</div>
        </div>

        <!-- 已解锁成就 -->
        <div class="bg-white rounded-2xl shadow-soft p-6">
          <h3 class="section-title">🏆 已解锁成就 <span class="text-sm text-gray-400 font-normal">(${unlocked.length}/${CONFIG.ACHIEVEMENTS.length})</span></h3>
          <div class="grid grid-cols-3 md:grid-cols-5 gap-3 mt-4">
            ${achievementGrid}
          </div>
        </div>

        <!-- 我的评价 -->
        <div class="bg-white rounded-2xl shadow-soft p-6">
          <h3 class="section-title">📝 我的评价 <span class="text-sm text-gray-400 font-normal">(${myReviews.length})</span></h3>
          <div class="mt-4 space-y-2">${reviewList}</div>
        </div>

        <!-- 我上传的菜品 -->
        <div class="bg-white rounded-2xl shadow-soft p-6">
          <h3 class="section-title">🍽️ 我上传的菜品 <span class="text-sm text-gray-400 font-normal">(${myDishes.length})</span></h3>
          <div class="mt-4 space-y-2">${dishList}</div>
        </div>
      </div>`;

    // 签到按钮（未禁用时绑定）
    const signBtn = document.getElementById('btn-signin');
    if (signBtn && !signBtn.disabled) {
      signBtn.addEventListener('click', () => {
        const res = Points.signIn(user.id);
        if (res.ok) {
          Utils.toast(`签到成功，累计 ${res.signDays} 天，+${CONFIG.POINT_RULES.DAILY_SIGN} 积分`);
        } else {
          Utils.toast(res.msg, 'info');
        }
        App.renderAuthArea();
        this.render();
      });
    }
  },
};
