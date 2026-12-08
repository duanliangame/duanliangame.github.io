/* ---------- 六、按键 ---------- */
const ACTIONS = { left: '左移', right: '右移', up: '往里走（双击侧闪）', down: '往外走（双击侧闪）', l: '轻击', h: '重击（贴身+前 = 投）', s: '特技（+前 = 前冲技）', brk: '破链 / 燃链', fin: '终结技（连段达标）', ast: '呼叫外援', ev: '闪避（配合方向：前冲 / 后撤 / 侧闪）', sig: '专属键（磐举盾 · 隼跳 · 傀换手 · 雷蓄力 · 弦装填 · 烬散热 · 霜收刀 · 影影印 · 澜换潮）' };
const KEYMAP = {
  P1: { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'], l: ['KeyJ'], h: ['KeyK'], s: ['KeyL'], brk: ['KeyI'], fin: ['KeyO'], ast: ['KeyU'], ev: ['Space'], sig: ['KeyH'] },
  P2: { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'], l: ['Comma', 'Numpad1'], h: ['Period', 'Numpad2'], s: ['Slash', 'Numpad3'], brk: ['Semicolon', 'Numpad5'], fin: ['Quote', 'Numpad6'], ast: ['KeyM', 'Numpad4'], ev: ['Enter', 'Numpad0'], sig: ['KeyN', 'Numpad8'] },
};
const KN = { Space: '空格', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", Enter: '回车', NumpadDecimal: '小键盘.' };
const keyName = c => KN[c] || (c.startsWith('Key') ? c.slice(3) : c.startsWith('Numpad') ? '小键盘' + c.slice(6) : c);

/* ---------- 七、设置项 SET ---------- */
const SETTINGS = [
  { group: 'video', id: 'SET_GRAPHICS', label: '画质', key: 'GRAPHICS', note: '自动按屏幕大小调整，低画质减少场景特效', opts: [['auto', '自动'], ['low', '低'], ['high', '高']] },
  { group: 'video', id: 'SET_FPS', label: '帧率上限', key: 'FPS_LIMIT', note: '只影响画面刷新', opts: [[60, '60 FPS'], [30, '30 FPS']] },
  { group: 'video', id: 'SET_SKETCH', label: '画风', key: 'SKETCH', opts: [[true, '手绘'], [false, '简洁']] },
  { group: 'video', id: 'SET_SHAKE', label: '屏幕震动', key: 'SHAKE', opts: [[true, '开'], [false, '关']] },
  { group: 'video', id: 'SET_CAMERA', label: '动态镜头', key: 'CAMERA', note: '连段时镜头推近', opts: [[true, '开'], [false, '关']] },
  { group: 'video', id: 'SET_UIFX', label: '界面过渡', key: 'UI_FX', note: '分步选择和换页时的动画；系统开了「减少动画」时只淡入淡出', opts: [['push', '推进'], ['blade', '刀光'], ['chain', '断链'], ['off', '关']] },
  { group: 'video', id: 'SET_GLASS', label: '琉璃浮层', key: 'GLASS', note: '暂停菜单、弹窗和提示条半透明磨砂，对战画面不变；系统开了「降低透明度」或「增强对比度」时自动用实色', opts: [[true, '开'], [false, '关']] },
  { group: 'audio', id: 'SET_SOUND', label: '音效', key: 'SOUND', opts: [[true, '开'], [false, '关']] },
  { group: 'audio', id: 'SET_VOLUME', label: '音效音量', key: 'SFX_VOLUME', range: true },
  { group: 'controls', id: 'SET_STICK', label: '触屏摇杆', key: 'STICK_MODE', opts: [['float', '跟随手指'], ['fixed', '固定位置']] },
  { group: 'controls', id: 'SET_KEYHINT', label: '对战键位提示', key: 'KEY_HINTS', note: '每局开头 10 秒和训练模式里，在屏幕下方显示键位', opts: [[true, '开'], [false, '关']] },
  { group: 'controls', id: 'SET_VIBRATE', label: '手机振动', key: 'VIBRATE', note: '适用于支持振动的设备', opts: [[true, '开'], [false, '关']] },
];
const DEFAULTS = Object.fromEntries(SETTINGS.map(s => [s.key, CFG[s.key]]));
const SAVE_KEY = 'duanlian.settings.v1';
try {
  const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
  for (const { key, range, opts } of SETTINGS) {
    const value = saved?.[key];
    if (range ? Number.isInteger(value) && value >= 0 && value <= 100 : opts.some(([v]) => v === value)) CFG[key] = value;
  }
} catch (e) {}
const saveSettings = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(Object.fromEntries(SETTINGS.map(s => [s.key, CFG[s.key]])))); } catch (e) {} };

