/**
 * points.js —— 积分与成就系统（共享模块）
 * 供菜品评价、上传、社交、抽签等模块统一调用
 */

const Points = {
  // 给指定用户加分
  addPoints(userId, delta) {
    if (!userId || !delta) return;
    const user = Storage.findUserById(userId);
    if (!user) return;
    Storage.updateUser(userId, { points: (user.points || 0) + delta });
  },

  // 解锁成就（已解锁则跳过）
  unlock(userId, achievementId) {
    const user = Storage.findUserById(userId);
    if (!user || user.achievements.includes(achievementId)) return;
    Storage.updateUser(userId, { achievements: [...user.achievements, achievementId] });
    const a = CONFIG.ACHIEVEMENTS.find(x => x.id === achievementId);
    if (a) Utils.toast(`🏆 解锁成就：${a.name}`);
  },

  // 评价积分（带每日上限，防止刷分）
  // 返回实际获得的积分
  addReviewPoints(userId, hasImage) {
    const user = Storage.findUserById(userId);
    if (!user) return 0;
    const today = Utils.todayStr();
    const reviewToday = user.reviewDate === today ? (user.reviewToday || 0) : 0;
    const remaining = CONFIG.POINT_RULES.DAILY_REVIEW_CAP - reviewToday;
    if (remaining <= 0) {
      Storage.updateUser(userId, { reviewDate: today, reviewToday });
      return 0;
    }
    const delta = Math.min(remaining, hasImage ? CONFIG.POINT_RULES.REVIEW_WITH_PHOTO : CONFIG.POINT_RULES.REVIEW_TEXT);
    Storage.updateUser(userId, {
      points: (user.points || 0) + delta,
      reviewDate: today,
      reviewToday: reviewToday + delta,
    });
    return delta;
  },

  // 刷新用户全部成就（根据当前数据计算，幂等）
  refreshAchievements(userId) {
    const user = Storage.findUserById(userId);
    if (!user) return;
    const dishes = Storage.getDishes();
    const reviews = Storage.getReviews();
    const myDishes = dishes.filter(d => d.userId === userId);
    const myReviews = reviews.filter(r => r.userId === userId);

    // 初次投稿：上传第一个菜品
    if (myDishes.length >= 1) this.unlock(userId, 'first_post');
    // 评价达人：累计评价 10 条
    if (myReviews.length >= 10) this.unlock(userId, 'review_master');
    // 拍照狂魔：发布 5 条带图评价
    if (myReviews.filter(r => r.image).length >= 5) this.unlock(userId, 'photo_master');
    // 三店通吃：在三家门店都评价过
    const stores = new Set(myReviews.map(r => {
      const d = dishes.find(x => x.id === r.dishId);
      return d ? d.store : null;
    }).filter(Boolean));
    if (stores.size >= 3) this.unlock(userId, 'three_store');
    // 避雷先锋：给 5 个菜品打了低分（≤2 星）
    if (myReviews.filter(r => r.rating <= 2).length >= 5) this.unlock(userId, 'avoid_master');

    // 搭子多多：成功匹配（已接受的邀约）3 位饭搭
    const invitations = Storage.getInvitations();
    const matched = invitations.filter(i =>
      (i.fromUserId === userId || i.toUserId === userId) && i.status === 'accepted'
    ).length;
    if (matched >= 3) this.unlock(userId, 'partner_many');

    // 拼单老手：完成 3 次拼单（成员身份 + 已完成）
    const orders = Storage.getOrders();
    const completed = orders.filter(o => o.status === '已完成' && o.members.includes(userId)).length;
    if (completed >= 3) this.unlock(userId, 'group_veteran');

    // 签到达人：累计签到 7 天
    if ((user.signDays || 0) >= 7) this.unlock(userId, 'sign_master');

    // 抽签狂魔：抽签 20 次
    if ((user.lotteryCount || 0) >= 20) this.unlock(userId, 'lottery_master');
  },

  // 每日签到（+1 积分，每天仅一次）
  signIn(userId) {
    const user = Storage.findUserById(userId);
    if (!user) return { ok: false, msg: '请先登录' };
    const today = Utils.todayStr();
    if (user.lastSignDate === today) return { ok: false, msg: '今天已经签到过啦' };
    const signDays = (user.signDays || 0) + 1;
    Storage.updateUser(userId, {
      signDays,
      lastSignDate: today,
      points: (user.points || 0) + CONFIG.POINT_RULES.DAILY_SIGN,
    });
    if (signDays >= 7) this.unlock(userId, 'sign_master');
    return { ok: true, signDays };
  },

  // 记录抽签次数（用于「抽签狂魔」成就）
  countLottery(userId) {
    const user = Storage.findUserById(userId);
    if (!user) return;
    const count = (user.lotteryCount || 0) + 1;
    Storage.updateUser(userId, { lotteryCount: count });
    if (count >= 20) this.unlock(userId, 'lottery_master');
  },
};
