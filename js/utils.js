/**
 * utils.js —— 通用工具函数
 */

const Utils = {
  // 生成唯一 id
  uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  },

  // 简单密码哈希（课程设计演示用，非安全用途）
  hash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) & 0xffffffff;
    }
    return 'h' + h.toString(16);
  },

  // 学号脱敏：保留前 3 位 + 后 2 位，中间打码
  maskStudentId(sid) {
    if (!sid) return '';
    if (sid.length <= 5) return sid[0] + '****';
    return sid.slice(0, 3) + '****' + sid.slice(-2);
  },

  // 手机号脱敏：138****1234
  maskPhone(phone) {
    if (!phone) return '';
    return phone.slice(0, 3) + '****' + phone.slice(-4);
  },

  // 格式化时间戳为 yyyy-mm-dd hh:mm
  formatTime(ts) {
    const d = new Date(ts);
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  },

  // 今天的日期字符串 yyyy-mm-dd
  todayStr() {
    const d = new Date();
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  },

  // 转义 HTML，防止 XSS（用于把用户输入渲染到页面）
  escape(str) {
    const div = document.createElement('div');
    div.textContent = str == null ? '' : String(str);
    return div.innerHTML;
  },

  // 轻量级提示（Toast）
  toast(msg, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'fixed top-20 right-4 z-[9999] flex flex-col gap-2';
      document.body.appendChild(container);
    }
    const el = document.createElement('div');
    const color = type === 'error' ? 'bg-red-500' : type === 'info' ? 'bg-blue-500' : 'bg-green-500';
    el.className = `text-white px-4 py-2.5 rounded-xl shadow-lg text-sm ${color} toast-item`;
    el.textContent = msg;
    container.appendChild(el);
    // 2.2 秒后淡出移除
    setTimeout(() => {
      el.style.transition = 'all .3s';
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      setTimeout(() => el.remove(), 300);
    }, 2200);
  },

  // 计算平均分（保留 1 位小数）
  avg(nums) {
    if (!nums || nums.length === 0) return 0;
    const sum = nums.reduce((a, b) => a + b, 0);
    return Math.round((sum / nums.length) * 10) / 10;
  },

  // 生成星级展示（★ 实心 / 灰色）
  starsHTML(rating) {
    const r = Math.round(rating || 0);
    let html = '';
    for (let i = 1; i <= 5; i++) {
      html += `<span class="${i <= r ? 'text-amber-400' : 'text-gray-300'}">★</span>`;
    }
    return html;
  },

  // 图片压缩后转 base64（限制尺寸与质量，避免 localStorage 溢出）
  compressImage(file, maxSize = 600, quality = 0.7) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = reject;
        img.src = e.target.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  },

  // 通用确认弹窗（用于风险提示等），点击确认后回调 onConfirm
  confirm(title, message, onConfirm) {
    const overlay = document.createElement('div');
    overlay.className = 'fixed inset-0 z-[110]';
    overlay.innerHTML = `
      <div class="absolute inset-0 bg-black/40"></div>
      <div class="relative z-10 min-h-full flex items-center justify-center p-4">
        <div class="bg-white rounded-2xl shadow-soft-lg w-full max-w-sm p-6 text-center">
          <div class="text-4xl">⚠️</div>
          <h3 class="mt-2 font-bold text-lg">${title}</h3>
          <p class="mt-2 text-sm text-gray-500 text-left leading-relaxed">${message}</p>
          <div class="mt-5 flex gap-3">
            <button class="btn-cancel flex-1" data-cancel>再想想</button>
            <button class="btn-primary flex-1" data-ok>我已知晓</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    overlay.querySelector('[data-cancel]').addEventListener('click', () => overlay.remove());
    overlay.querySelector('[data-ok]').addEventListener('click', () => {
      overlay.remove();
      onConfirm && onConfirm();
    });
  },
};
