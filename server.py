# -*- coding: utf-8 -*-
"""
食遇食堂测评系统 —— 轻量后端（Flask + SQLite / PostgreSQL）
让多位同学通过浏览器共用同一份数据。

本地运行（SQLite）：
  运行前安装依赖：  python -m pip install flask
  启动：            python server.py
  访问：            http://localhost:8000

云托管运行（PostgreSQL，如 Render + Supabase）：
  设置环境变量 DATABASE_URL（形如 postgresql://user:pass@host:5432/dbname），
  依赖会多装 psycopg2-binary，启动方式改为 gunicorn server:app。
  未设置 DATABASE_URL 时自动回退到本地 SQLite（data.db）。

安全说明：
- 前端静态文件走白名单路由，/server.py、/data.db 等源码与数据库不可直接下载。
- /api/data 对用户敏感字段（姓名/学号/手机号/密码）做脱敏，匿名浏览看不到隐私。
- 所有写操作（/api/save、/api/user/patch）必须携带登录令牌，匿名请求返回 401。
- 注册/登录由后端完成密码哈希与校验，前端不再明文处理密码。
"""
import os
import re
import json
import time
import hashlib
import secrets
import sqlite3
from flask import Flask, request, jsonify, send_from_directory

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, 'data.db')

# 云托管时提供 PostgreSQL 连接串；本地留空则使用 SQLite。
DATABASE_URL = os.environ.get('DATABASE_URL', '').strip()
IS_POSTGRES = bool(DATABASE_URL)
if IS_POSTGRES:
    import psycopg2

# 不设置 static_folder，改用白名单路由只放行前端文件，
# 避免 server.py（后端源码）和 data.db（数据库）被直接下载。
app = Flask(__name__)

# 允许的数据集合键（与前端 js/config.js 的 KEY 对应）
COLLECTIONS = {'users', 'dishes', 'reviews', 'matches', 'invitations', 'orders'}

# 密码加盐（演示用，非生产级）
PASSWORD_SALT = 'ce@2026_salt'

# 登录会话：token -> user_id（内存态，重启后需重新登录）
SESSIONS = {}

# 用户敏感字段（/api/data 与写接口均不放行）
SENSITIVE_FIELDS = {'name', 'studentId', 'phone', 'password'}

# 用户资料中允许前端改写的非敏感字段（积分/成就等游戏数据）
PATCHABLE_FIELDS = {
    'points', 'achievements', 'signDays', 'lastSignDate',
    'reviewDate', 'reviewToday', 'lotteryCount', 'partnerTags',
}


_KV_SCHEMA = ('CREATE TABLE IF NOT EXISTS kv('
              'collection TEXT NOT NULL,'
              'id TEXT NOT NULL,'
              'data TEXT NOT NULL,'
              'PRIMARY KEY(collection, id))')


def _pg_connect():
    """连接 PostgreSQL，托管库（如 Supabase）通常要求 SSL"""
    url = DATABASE_URL
    if 'sslmode' not in url:
        url += ('&' if '?' in url else '?') + 'sslmode=require'
    return psycopg2.connect(url)


def _conn():
    if IS_POSTGRES:
        return _pg_connect()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """初始化数据库（通用 JSON 文档存储，按 collection+id 主键）"""
    conn = _conn()
    try:
        if IS_POSTGRES:
            cur = conn.cursor()
            cur.execute(_KV_SCHEMA)
            conn.commit()
            cur.close()
        else:
            conn.execute(_KV_SCHEMA)
            conn.commit()
    finally:
        conn.close()


def read_all():
    """读取全部集合数据，返回 { collection: [item, ...] }"""
    conn = _conn()
    try:
        if IS_POSTGRES:
            cur = conn.cursor()
            cur.execute('SELECT collection, data FROM kv')
            pairs = [(r[0], r[1]) for r in cur.fetchall()]
            cur.close()
        else:
            pairs = [(r['collection'], r['data'])
                     for r in conn.execute('SELECT collection, data FROM kv').fetchall()]
    finally:
        conn.close()
    result = {k: [] for k in COLLECTIONS}
    for col, data in pairs:
        if col in result:
            try:
                result[col].append(json.loads(data))
            except Exception:
                pass
    return result


def upsert(key, items):
    """按 id 合并写入某个集合（同 id 覆盖，不同 id 保留）"""
    conn = _conn()
    try:
        if IS_POSTGRES:
            cur = conn.cursor()
            for it in items:
                if not isinstance(it, dict) or 'id' not in it:
                    continue
                cur.execute(
                    'INSERT INTO kv(collection, id, data) VALUES(%s,%s,%s) '
                    'ON CONFLICT(collection, id) DO UPDATE SET data = EXCLUDED.data',
                    (key, it['id'], json.dumps(it, ensure_ascii=False)))
            conn.commit()
            cur.close()
        else:
            for it in items:
                if not isinstance(it, dict) or 'id' not in it:
                    continue
                conn.execute(
                    'INSERT OR REPLACE INTO kv(collection, id, data) VALUES(?,?,?)',
                    (key, it['id'], json.dumps(it, ensure_ascii=False)))
            conn.commit()
    finally:
        conn.close()


def get_user_by_id(uid):
    """按 id 读取单个用户（含敏感字段，仅供后端内部使用）"""
    conn = _conn()
    try:
        if IS_POSTGRES:
            cur = conn.cursor()
            cur.execute('SELECT data FROM kv WHERE collection=%s AND id=%s', ('users', uid))
            row = cur.fetchone()
            cur.close()
            data = row[0] if row else None
        else:
            row = conn.execute(
                'SELECT data FROM kv WHERE collection=? AND id=?',
                ('users', uid)).fetchone()
            data = row['data'] if row else None
    finally:
        conn.close()
    return json.loads(data) if data else None


def find_user_by(field, value):
    """按字段查找用户（内部使用）"""
    for u in read_all()['users']:
        if u.get(field) == value:
            return u
    return None


def hash_pw(pw):
    return hashlib.sha256((pw + PASSWORD_SALT).encode('utf-8')).hexdigest()


def new_token():
    return secrets.token_hex(32)


def public_user(u):
    """去掉密码后返回给前端的完整用户对象（本人视角）"""
    return {k: v for k, v in u.items() if k != 'password'}


def mask_user(u):
    """对用户做脱敏，只保留公开字段 + 脱敏后的姓名/学号/手机号"""
    out = {k: v for k, v in u.items() if k not in SENSITIVE_FIELDS}
    name = u.get('name') or ''
    out['nameMasked'] = name[0] + '*' * max(0, len(name) - 1) if name else ''
    sid = u.get('studentId') or ''
    out['studentIdMasked'] = sid[:3] + '****' + sid[-2:] if len(sid) > 5 else sid
    phone = u.get('phone') or ''
    out['phoneMasked'] = phone[:3] + '****' + phone[-4:] if len(phone) >= 7 else phone
    return out


def current_user():
    """从 Authorization: Bearer <token> 解析当前登录用户，未登录返回 None"""
    auth = request.headers.get('Authorization', '')
    if auth.startswith('Bearer '):
        token = auth[7:].strip()
        uid = SESSIONS.get(token)
        if uid:
            return get_user_by_id(uid)
    return None


@app.route('/')
def index():
    return send_from_directory(BASE_DIR, 'index.html')


# 仅放行前端静态资源目录（css / js），其余路径一律 404
@app.route('/css/<path:filename>')
def css(filename):
    return send_from_directory(os.path.join(BASE_DIR, 'css'), filename)


@app.route('/js/<path:filename>')
def js(filename):
    return send_from_directory(os.path.join(BASE_DIR, 'js'), filename)


@app.route('/api/data', methods=['GET'])
def api_data():
    data = read_all()
    data['users'] = [mask_user(u) for u in data['users']]
    return jsonify(data)


@app.route('/api/register', methods=['POST'])
def api_register():
    body = request.get_json(silent=True) or {}
    name = (body.get('name') or '').strip()
    student_id = (body.get('studentId') or '').strip()
    phone = (body.get('phone') or '').strip()
    password = body.get('password') or ''
    nickname = (body.get('nickname') or '').strip()
    gender = body.get('gender') or ''
    ethnic = (body.get('ethnic') or '').strip()
    province = (body.get('province') or '').strip()

    if not name or not student_id or not phone or not password or not nickname or not gender:
        return jsonify({'ok': False, 'msg': '请填写完整的注册信息'}), 400
    if not re.match(r'^[\u4e00-\u9fa5·]+$', name):
        return jsonify({'ok': False, 'msg': '姓名仅支持汉字和间隔号「·」'}), 400
    if not re.match(r'^\d{8}$', student_id):
        return jsonify({'ok': False, 'msg': '学号需为 8 位数字'}), 400
    if not re.match(r'^1\d{10}$', phone):
        return jsonify({'ok': False, 'msg': '请输入正确的 11 位手机号'}), 400
    if len(password) < 6:
        return jsonify({'ok': False, 'msg': '密码至少 6 位'}), 400
    if find_user_by('studentId', student_id):
        return jsonify({'ok': False, 'msg': '该学号已注册，请直接登录'}), 400
    if find_user_by('phone', phone):
        return jsonify({'ok': False, 'msg': '该手机号已注册'}), 400

    user = {
        'id': secrets.token_hex(8),
        'name': name,
        'studentId': student_id,
        'phone': phone,
        'password': hash_pw(password),
        'nickname': nickname,
        'gender': gender,
        'ethnic': ethnic,
        'province': province,
        'points': 0,
        'achievements': [],
        'signDays': 0,
        'lastSignDate': None,
        'reviewToday': 0,
        'reviewDate': None,
        'createdAt': int(time.time() * 1000),
    }
    upsert('users', [user])
    token = new_token()
    SESSIONS[token] = user['id']
    return jsonify({'ok': True, 'token': token, 'user': public_user(user)})


@app.route('/api/login', methods=['POST'])
def api_login():
    body = request.get_json(silent=True) or {}
    account = (body.get('account') or '').strip()
    password = body.get('password') or ''
    if not account or not password:
        return jsonify({'ok': False, 'msg': '请输入账号和密码'}), 400
    user = find_user_by('studentId', account) or find_user_by('phone', account)
    if not user:
        return jsonify({'ok': False, 'msg': '账号不存在，请先注册'}), 400
    if user.get('password') != hash_pw(password):
        return jsonify({'ok': False, 'msg': '密码错误'}), 400
    token = new_token()
    SESSIONS[token] = user['id']
    return jsonify({'ok': True, 'token': token, 'user': public_user(user)})


@app.route('/api/logout', methods=['POST'])
def api_logout():
    auth = request.headers.get('Authorization', '')
    if auth.startswith('Bearer '):
        SESSIONS.pop(auth[7:].strip(), None)
    return jsonify({'ok': True})


@app.route('/api/save', methods=['POST'])
def api_save():
    if not current_user():
        return jsonify({'ok': False, 'msg': '请先登录'}), 401
    body = request.get_json(silent=True) or {}
    key = body.get('key')
    items = body.get('items')
    if key not in COLLECTIONS or not isinstance(items, list):
        return jsonify({'ok': False, 'msg': '参数错误'}), 400
    if key == 'users':
        return jsonify({'ok': False, 'msg': '无权修改用户数据'}), 403
    upsert(key, items)
    return jsonify({'ok': True})


@app.route('/api/user/patch', methods=['POST'])
def api_user_patch():
    if not current_user():
        return jsonify({'ok': False, 'msg': '请先登录'}), 401
    body = request.get_json(silent=True) or {}
    uid = body.get('userId')
    patch = body.get('patch')
    if not uid or not isinstance(patch, dict):
        return jsonify({'ok': False, 'msg': '参数错误'}), 400
    target = get_user_by_id(uid)
    if not target:
        return jsonify({'ok': False, 'msg': '用户不存在'}), 404
    # 只放行非敏感的游戏数据字段，姓名/学号/手机号/密码永远无法被改写
    for k, v in patch.items():
        if k in PATCHABLE_FIELDS:
            target[k] = v
    upsert('users', [target])
    return jsonify({'ok': True})


# 模块加载即初始化数据库，兼容 gunicorn server:app 与 python server.py 两种启动方式
init_db()


if __name__ == '__main__':
    # host=0.0.0.0 允许局域网访问；threaded 支持多人同时访问
    port = int(os.environ.get('PORT', '8000'))
    app.run(host='0.0.0.0', port=port, threaded=True, debug=False)
