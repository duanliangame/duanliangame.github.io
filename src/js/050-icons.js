/* ---------- 图标 IC：全部为原创矢量，按 ID 取用 ---------- */
const IC_PAL = {
  CH_JIN:  { c: '#ef4a2e', d: '#2a0f0a', e: '#ffb347' },
  CH_LAN:  { c: '#2cb7b2', d: '#0a2627', e: '#a6f0e6' },
  CH_YUE:  { c: '#d79a3c', d: '#291e0e', e: '#9a9186' },
  CH_YING: { c: '#8399de', d: '#121828', e: '#d3dbff' },
  CH_LING: { c: '#4fc08a', d: '#0e2519', e: '#f0cf63' },
  AS:      { c: '#d6a44a', d: '#1d1814', e: '#efe9df' },
  GR:      { c: '#cdb27a', d: '#1d1814', e: '#7fe0a8' },
  SYS:     { c: '#e8432b', d: '#1d1814', e: '#bfe9ff' },
};
const IC_TOK = { b: '#efe9df', k: '#0d0a09', r: '#e8432b', w: '#ffffff', g: '#7fe0a8', y: '#f0cf63', p: '#e9d8a6' };
const IC_FRAME = {
  CH_JIN: 'M24 3.5C35.3 3.5 44.5 12.7 44.5 24S35.3 44.5 24 44.5 3.5 35.3 3.5 24 12.7 3.5 24 3.5Z',
  CH_LAN: 'M24 3.5C39 3.5 44.5 9 44.5 24S39 44.5 24 44.5 3.5 39 3.5 24 9 3.5 24 3.5Z',
  CH_YUE: 'M24 3.5L42 13.75V34.25L24 44.5L6 34.25V13.75Z',
  CH_YING: 'M24 2.5L45.5 24L24 45.5L2.5 24Z',
  CH_LING: 'M24 3.5C34.5 3.5 39.5 10.5 39.5 20V29.5L44.5 37V43H3.5V37L8.5 29.5V20C8.5 10.5 13.5 3.5 24 3.5Z',
  AS: 'M24 3.5L42 9.5V24C42 34 34.5 41 24 45C13.5 41 6 34 6 24V9.5Z',
  GR: 'M11 4.5H37Q43.5 4.5 43.5 11V37Q43.5 43.5 37 43.5H11Q4.5 43.5 4.5 37V11Q4.5 4.5 11 4.5Z',
  SYS: 'M24 3.5C35.3 3.5 44.5 12.7 44.5 24S35.3 44.5 24 44.5 3.5 35.3 3.5 24 12.7 3.5 24 3.5Z',
};

/* 母题：以原点为中心，只用 M L C Q Z，可平移 / 缩放 / 旋转 */
const MOTIF = {
  FLAME: 'M0 0C-5.5 0 -8 -4 -7 -8.5C-6.4 -11.2 -4.6 -12.4 -3.6 -14.8C-2.6 -12.6 -2.2 -11 -1.6 -9.6C-0.4 -13.2 1.6 -16.4 4.4 -20C4.6 -15.6 7.6 -12.6 8 -8C8.4 -3.4 5 0 0 0Z',
  DROP: 'M0 -11C0 -11 -7 -2.5 -7 2.5C-7 6.5 -4 9.5 0 9.5C4 9.5 7 6.5 7 2.5C7 -2.5 0 -11 0 -11Z',
  BELL: 'M-7.5 5.5C-7.5 1 -7.2 -2.5 -6.6 -4.8C-5.6 -8.6 -3.4 -10.2 0 -10.2C3.4 -10.2 5.6 -8.6 6.6 -4.8C7.2 -2.5 7.5 1 7.5 5.5L10 8.4L-10 8.4Z',
  ROCK: 'M-9 6L-10.5 -1.5L-5 -8.5L3.5 -9.5L9.5 -4L10.5 4.5L5 9.5L-4.5 9.5Z',
  BLADE: 'M0 -23L2.8 -6.5L-2.8 -6.5Z',
  FIST: 'M-8 -7.5L4.5 -7.5C7.3 -7.5 9 -5.6 9 -2.8L9 3.2C9 6 7 8 4.2 8L-5 8C-7.3 8 -9 6.3 -9 4L-9 -6C-9 -6.9 -8.7 -7.5 -8 -7.5Z',
  FIST_LN: 'M-1.6 -7.5L-1.6 -0.5M3.6 -7.5L3.6 -0.5M-9 1L0 1C2.2 1 2.2 4.4 0 4.4L-8.4 4.4',
  FOOT: 'M0 -9C3.4 -9 4.6 -4.8 4.1 0C3.6 5 2.4 9 0 9C-2.4 9 -3.6 5 -4.1 0C-4.6 -4.8 -3.4 -9 0 -9Z',
  LINK: 'M-8 -5.5L8 -5.5C11 -5.5 13.5 -3 13.5 0C13.5 3 11 5.5 8 5.5L-8 5.5C-11 5.5 -13.5 3 -13.5 0C-13.5 -3 -11 -5.5 -8 -5.5Z',
  STAR4: 'M0 -12L2.4 -2.4L12 0L2.4 2.4L0 12L-2.4 2.4L-12 0L-2.4 -2.4Z',
};
function icT(path, x, y, s = 1, r = 0) {
  const a = r * Math.PI / 180, cs = Math.cos(a) * s, sn = Math.sin(a) * s;
  if (/[^MLCQZ\d\s.\-]/.test(path)) throw new Error('icT: only M L C Q Z');
  const nums = []; let out = '';
  for (const tok of path.match(/[MLCQZ]|-?\d*\.?\d+/g)) {
    if (/[MLCQZ]/.test(tok)) { out += tok; continue; }
    nums.push(+tok);
    if (nums.length === 2) { const [px, py] = nums; out += `${+(px * cs - py * sn + x).toFixed(2)} ${+(px * sn + py * cs + y).toFixed(2)} `; nums.length = 0; }
  }
  return out.trim();
}
const icC = (x, y, r) => `M${x - r} ${y}A${r} ${r} 0 1 0 ${x + r} ${y}A${r} ${r} 0 1 0 ${x - r} ${y}Z`;
const MO = MOTIF;

/* 层：[路径, 填充, 描边, 线宽, 透明度, 虚线] —— 颜色 c / d / e 取自所属调色板，b k r w g y p 为公共色 */
const ICONS = {
  /* —— 烬：火 —— */
  MV_JIN_L: { fam: 'CH_JIN', l: [
    [icT(MO.FLAME, 19, 18.5, .5, -90), 'c'], [icT(MO.FLAME, 19, 24.5, .66, -90), 'e'], [icT(MO.FLAME, 19, 30.5, .5, -90), 'c'],
    [icT(MO.FIST, 29, 24.5, 1.15), 'b'], [icT(MO.FIST_LN, 29, 24.5, 1.15), null, 'k', 1.9]] },
  MV_JIN_H: { fam: 'CH_JIN', l: [
    ['M7.5 33C7.5 21 16 11.5 28 9', null, 'c', 3], ['M11.5 37C12 27 18 19 26 15.5', null, 'e', 2, .7],
    ['M16 42L22.5 30C23.5 27.5 25 26 27 24.6L33.4 13.4C34.6 11.4 37.4 11.6 38.2 13.8L40 18.6C40.6 20.6 39.2 22.4 37.2 22.2L31.4 21.6L28.6 30.4C27.8 32.8 26.6 34.6 24.8 36L22 43.6Z', 'b'],
    ['M23.4 31L28.2 33M25.2 27.2L29.8 29.2', null, 'c', 2], ['M33.6 14.6L39.2 19', null, 'k', 1.6], [icT(MO.FLAME, 40.5, 13, .46, 40), 'c']] },
  MV_JIN_S: { fam: 'CH_JIN', l: [
    [icT(MO.FLAME, 24, 17.5, .62), 'c'], [icT(MO.FLAME, 24, 17.5, .36), 'e'], [icT(MO.FLAME, 16.5, 21, .36, -18), 'e'], [icT(MO.FLAME, 31.5, 21, .36, 18), 'e'],
    ['M18.5 33V24.5M23 32.5V21.5M27.5 32.5V22M32 33V25.5', null, 'b', 4.4],
    ['M16 30.5H34.5V35.5C34.5 40 31 43 25.5 43C20 43 16 40 16 36Z', 'b'], ['M16.5 35L12 30', null, 'b', 4.4]] },
  MV_JIN_FS: { fam: 'CH_JIN', l: [
    ['M5 16H13M4 32H12', null, 'b', 2, .6],
    [icT(MO.FLAME, 28, 24, 1.05, -90), 'c'], [icT(MO.FLAME, 28, 24, .62, -90), 'e'],
    ['M41 24L27.5 16Q30.5 24 27.5 32Z', 'b']] },
  MV_JIN_FIN: { fam: 'CH_JIN', l: [
    [icT(MO.FLAME, 24, 43, 1.75), 'c'], [icT(MO.FLAME, 24, 43, 1.1), 'e'],
    ['M16 23C16 20.6 17.8 19 20 19H30.6C33 19 34.6 20.8 34.6 23V31.4C34.6 35.8 31.2 39.4 26.6 39.4H22C18.6 39.4 16 36.8 16 33.4Z', 'b'],
    ['M20.6 19V25.6M25.3 19V25.6M30 19V25.6M16.2 28.6H26.8C28.6 28.6 28.6 32 26.8 32H16.6', null, 'k', 1.8]] },
  MECH_EMBER: { fam: 'CH_JIN', l: [
    [icT(MO.FLAME, 24, 32, .82), 'c'], [icT(MO.FLAME, 24, 32, .46), 'e'],
    ...[0, 1, 2, 3, 4, 5].map(i => { const a = (i / 6) * Math.PI * 2 - Math.PI / 2; return [icC(24 + Math.cos(a) * 15.5, 24 + Math.sin(a) * 15.5, i < 3 ? 2.7 : 2.2), i < 3 ? 'e' : 'c', null, 0, i < 3 ? 1 : .55]; })] },

  /* —— 澜：水 —— */
  MV_LAN_L: { fam: 'CH_LAN', l: [
    [icT(MO.DROP, 24, 20, 1.08), 'b'], ['M20.6 15.5C18.9 18 18 20.5 18.4 23', null, 'c', 1.8],
    ['M10.5 33.5C15 30.2 33 30.2 37.5 33.5', null, 'c', 2.6], ['M15 38.5C19 36.4 29 36.4 33 38.5', null, 'c', 2.2, .65]] },
  MV_LAN_H: { fam: 'CH_LAN', l: [
    ['M9 35.5C9 21.5 21 10.5 36.5 11.5C30.5 14 27 18.5 26.4 23C30.5 20.4 36 20.8 40 24.3C33 24.3 27.5 28.3 25 33.8C22 40 13 41 9 35.5Z', 'b'],
    ['M13.2 33.4C14.4 24.6 21 17.4 29.4 15.2', null, 'c', 2.2], ['M31.5 27.5C33.5 26.6 35.5 26.6 37.5 27.4', null, 'c', 2, .7]] },
  MV_LAN_S: { fam: 'CH_LAN', l: [
    ['M24 24C24 22 26 21.2 27.5 22.5C29.5 24.4 28.2 28.4 24.6 29C20.2 29.6 17.6 25.6 18.5 21.6C19.8 16.2 26.8 14.4 31 17.9C35.6 21.8 34.6 29.8 29.2 33.4C22.8 37.6 13.6 34.6 11.6 27.2', null, 'b', 3.6],
    ['M35.4 11.8C40.4 16.6 41.6 25.4 37.8 31.6', null, 'c', 2.4], ['M12.8 36.4C7.6 31.6 6.6 22.6 10.4 16.4', null, 'c', 2.4, .7]] },
  MV_LAN_FS: { fam: 'CH_LAN', l: [
    ['M6 17.5C10 14.5 13.5 20.5 17.5 17.5S25 14.5 29 17.5', null, 'c', 2.6], ['M4.5 24.5C8.5 21.5 12 27.5 16 24.5S23.5 21.5 27.5 24.5S33.5 27 36 24.5', null, 'b', 3],
    ['M6 31.5C10 28.5 13.5 34.5 17.5 31.5S25 28.5 29 31.5', null, 'c', 2.6], ['M33.5 13.5L42 24.5L33.5 35.5', null, 'b', 3.6]] },
  MV_LAN_FIN: { fam: 'CH_LAN', l: [
    ['M5.5 41C5.5 24.5 16.5 9 32.5 9C40.5 9 44.5 15 42.5 21C41 25.6 35 26.4 33.4 22.6C32.2 19.8 34.6 17.6 37 18.6C35.4 14.6 30.4 13.4 26.4 16.4C20 21.2 19 31 23.6 36.8C26 39.8 29.6 41 33.4 41Z', 'b'],
    ['M10.5 39.5C11 27 18.5 16 29 13.6', null, 'c', 2.4], ['M33 41H43M36.5 36.5H43', null, 'c', 2.4, .75],
    ['M37 18.6L39.4 15.4M35 19L36.2 15', null, 'c', 1.6]] },
  MECH_FLOW: { fam: 'CH_LAN', l: [
    ['M12.5 21C14.6 13.6 21 9.6 28.6 10.6', null, 'b', 3.2], ['M25.6 6.6L29.6 10.6L25.2 14', null, 'b', 3.2],
    ['M35.5 27C33.4 34.4 27 38.4 19.4 37.4', null, 'b', 3.2], ['M22.4 41.4L18.4 37.4L22.8 34', null, 'b', 3.2],
    [icT(MO.DROP, 24, 24.5, .62), 'c']] },

  /* —— 岳：山石 —— */
  MV_YUE_L: { fam: 'CH_YUE', l: [
    ['M38.5 15L42.5 12M40 24.5H45.5M38.5 34L42.5 37', null, 'c', 2.6],
    [icT(MO.FIST, 24, 24.5, 1.32), 'b'], [icT(MO.FIST_LN, 24, 24.5, 1.32), null, 'k', 2.1],
    [icC(17, 18.6, 1.1), 'e'], [icC(29.5, 30.5, 1.1), 'e'], [icC(21, 31, .9), 'e']] },
  MV_YUE_H: { fam: 'CH_YUE', l: [
    ['M7 31C7.6 21.4 12.4 14 19.6 10.6', null, 'c', 2.8], [icC(10, 37.5, 1.6), 'e'], [icC(15, 40.5, 1.2), 'e'],
    [icT(MO.ROCK, 27, 25.5, 1.3), 'b'], ['M25.4 13.6L28.4 21.2L24 26.6L27.2 34.6', null, 'k', 2], ['M28.4 21.2L33.6 23', null, 'k', 1.6]] },
  MV_YUE_S: { fam: 'CH_YUE', l: [
    ['M8 36.5L18.5 18L23.5 25.5L29.5 14.5L40.5 36.5Z', 'b'], ['M18.5 18L15.2 24L18 23L19.8 25.6M29.5 14.5L26.4 20.4L29.6 19.2L31.4 22', null, 'k', 1.6],
    ['M5 31C3 27 3 22 5 18M43 31C45 27 45 22 43 18', null, 'c', 2.6], ['M3.5 40H44.5', null, 'c', 2.8]] },
  MV_YUE_FS: { fam: 'CH_YUE', l: [
    ['M3.5 21H10M5 27H12M3.5 33H9', null, 'c', 2.4],
    [icT(MO.ROCK, 14.5, 17, .42, 20), 'e'], [icT(MO.ROCK, 17.5, 33, .55, -25), 'e'], [icT(MO.ROCK, 31, 25, .98, 10), 'b'],
    ['M28 17.5L31.2 25.4L27.4 30', null, 'k', 1.8]] },
  MV_YUE_FIN: { fam: 'CH_YUE', l: [
    [icC(31.5, 16.5, 7), 'c'],
    ['M4.5 38L16.5 19.5L22.5 28L29.5 17L43.5 38Z', 'b'], ['M16.5 19.5L13.4 24.6L16.4 23.6L18 26M29.5 17L26.4 22L29.6 21L31.4 23.6', null, 'k', 1.6],
    ['M10 43L13.5 39M24 44.5V40M37.5 43L34 39', null, 'c', 2.2]] },
  MECH_ARMOR: { fam: 'CH_YUE', l: [
    ['M13.5 9.5H34.5L37 37.5H11Z', 'b'], ['M18 31.5V22.5M24 31.5V15.5M30 31.5V22.5M16.6 31.5H31.4', null, 'k', 2.8],
    ['M7 42H41', null, 'c', 3], [icC(16, 13.4, .9), 'e'], [icC(33, 35, .9), 'e']] },

  /* —— 影：刃与月 —— */
  MV_YING_L: { fam: 'CH_YING', l: [
    ['M8 40L38 10', null, 'c', 1.3, .7],
    [icT(MO.BLADE, 20, 28, 1.25, 45), 'b'], [icT('M-6.5 -6.5L6.5 -6.5', 20, 28, 1.25, 45), null, 'c', 2.6],
    [icT('M0 -5.5L0 3.5', 20, 28, 1.25, 45), null, 'e', 3], [icT(MO.STAR4, 39, 9, .38), 'w']] },
  MV_YING_H: { fam: 'CH_YING', l: [
    ['M30.5 7.5C21.5 8.6 14 16 14 25.2C14 34.4 21.5 41.6 30.5 41.6C24.4 38.4 20.8 32.4 20.8 24.8C20.8 17.4 24.4 11 30.5 7.5Z', 'b'],
    ['M33.5 13.5C38.4 17.6 39.6 27 35.6 33.6', null, 'c', 2.4], ['M37.4 9.6C44 15.6 45 29 39.6 37.6', null, 'c', 1.8, .55]] },
  MV_YING_S: { fam: 'CH_YING', l: [
    [icT(MO.BLADE, 13.6, 38, 1.25, 42), 'c', null, 0, .45], [icT(MO.BLADE, 37.6, 38, 1.25, -42), 'c', null, 0, .45],
    [icT(MO.BLADE, 12, 37, 1.25, 42), 'b'], [icT(MO.BLADE, 36, 37, 1.25, -42), 'b'],
    [icT('M-6 -6.5L6 -6.5', 12, 37, 1.25, 42), null, 'c', 2.6], [icT('M-6 -6.5L6 -6.5', 36, 37, 1.25, -42), null, 'c', 2.6],
    [icT('M0 -5.5L0 2', 12, 37, 1.25, 42), null, 'e', 3], [icT('M0 -5.5L0 2', 36, 37, 1.25, -42), null, 'e', 3],
    [icT(MO.STAR4, 24, 23.7, .3), 'w']] },
  MV_YING_FS: { fam: 'CH_YING', l: [
    ['M4 20.5H13M3 26H10', null, 'c', 2.2, .8],
    ['M6 32C16 21.5 29.5 16.5 43 17C31.5 20.5 19.5 26 8.5 35Z', 'b'], ['M13 29C21 23.4 30 20.2 38 19.2', null, 'c', 1.5],
    [icT(MO.STAR4, 41.5, 16.5, .34), 'w']] },
  MV_YING_FIN: { fam: 'CH_YING', l: [
    [icC(24, 24, 15), null, 'c', 2, .8, '3 3.4'],
    [icT(MO.BLADE, 24, 29, 1.2, 0), null, 'e', 1.6, .9, '2.4 2'],
    [icT(MO.STAR4, 24, 24, .95), 'b'], [icT(MO.STAR4, 24, 24, .42, 45), 'w']] },
  MECH_SHADOW: { fam: 'CH_YING', l: [
    [icT(MO.FOOT, 15, 31.5, .9, -16), 'c', null, 0, .6], ...[[11.2, 21.6, 1.5], [14.4, 20.6, 1.3], [17.2, 21, 1.15], [19.4, 22.4, 1]].map(([x, y, r]) => [icC(x, y, r), 'c', null, 0, .6]),
    [icT(MO.FOOT, 33, 22.5, .9, 16), 'b'], ...[[28.6, 12.8, 1], [30.8, 11.4, 1.15], [33.6, 11, 1.3], [36.8, 12, 1.5]].map(([x, y, r]) => [icC(x, y, r), 'b']),
    ['M18.6 42C26.6 43.4 33.6 39.4 35.2 33.4', null, 'b', 2.2, .9, '2.6 2.6'], ['M31.4 34.6L35.4 32.6L37.4 36.6', null, 'b', 2.4]] },

  /* —— 铃：铃与声 —— */
  MV_LING_L: { fam: 'CH_LING', l: [
    [icT(MO.BELL, 23, 25, 1.25), 'b'], ['M23 12.2V8.6', null, 'b', 3], [icC(23, 37.6, 2.4), 'c'],
    ['M33.5 13.5L37.5 9.5M36.5 18.5L41.5 17', null, 'e', 2.4]] },
  MV_LING_H: { fam: 'CH_LING', l: [
    [icC(10.5, 24, 3.4), 'c'],
    ['M17.5 17C20.6 21 20.6 27 17.5 31', null, 'b', 3], ['M24.5 12C29.6 19 29.6 29 24.5 36', null, 'b', 3], ['M32 7.5C39 16.5 39 31.5 32 40.5', null, 'e', 3]] },
  MV_LING_S: { fam: 'CH_LING', l: [
    ['M8.5 16C5 21 5 27 8.5 32M39.5 16C43 21 43 27 39.5 32', null, 'c', 2.6], ['M13 19.6C11.4 22.4 11.4 25.6 13 28.4M35 19.6C36.6 22.4 36.6 25.6 35 28.4', null, 'e', 2.2],
    [icT(MO.BELL, 24, 24.5, 1.2), 'b'], ['M24 12.2V8.4', null, 'b', 3], [icC(24, 37, 2.4), 'c'], [icT(MO.STAR4, 24, 22, .32), 'e']] },
  MV_LING_FS: { fam: 'CH_LING', l: [
    ['M5 18H13M3.5 25H12.5M5 32H13', null, 'c', 2.4],
    [icT(MO.BELL, 28, 25, 1.08, 14), 'b'], [icT('M0 -10.2L0 -13.6', 28, 25, 1.08, 14), null, 'b', 3], [icC(25.2, 36.4, 2.2), 'c']] },
  MV_LING_FIN: { fam: 'CH_LING', l: [
    ['M6.5 14C2.5 20 2.5 28 6.5 34M41.5 14C45.5 20 45.5 28 41.5 34', null, 'c', 2.2, .7],
    ['M20 12.5C20 7.6 28 7.6 28 12.5', null, 'b', 3],
    ['M15.5 12.5H32.5C33.6 12.5 34.5 13.4 34.5 14.5V32.5C34.5 34.6 36 36.2 38 36.8V39.5H10V36.8C12 36.2 13.5 34.6 13.5 32.5V14.5C13.5 13.4 14.4 12.5 15.5 12.5Z', 'b'],
    ['M13.5 19H34.5M13.5 30H34.5', null, 'k', 1.8], [icC(19, 24.5, 1.4), 'k'], [icC(24, 24.5, 1.4), 'k'], [icC(29, 24.5, 1.4), 'k'],
    ['M18 43.5H30', null, 'e', 2.6]] },
  MECH_BELL: { fam: 'CH_LING', l: [
    [icT(MO.BELL, 24, 17, .66), 'e', 'k', 1.4], [icT(MO.BELL, 15, 31, .66), 'e', 'k', 1.4], [icT(MO.BELL, 33, 31, .66), 'e', 'k', 1.4],
    [icC(24, 23.7, 1.4), 'c'], [icC(15, 37.7, 1.4), 'c'], [icC(33, 37.7, 1.4), 'c']] },

  /* —— 通用 —— */
  SK_BRK: { fam: 'SYS', l: [
    ['M22 14.5H13C8.6 14.5 5.5 17.6 5.5 21.6C5.5 25.6 8.6 28.6 13 28.6H19.5', null, 'b', 3.8],
    ['M26 19.4H35C39.4 19.4 42.5 22.4 42.5 26.4C42.5 30.4 39.4 33.5 35 33.5H28.5', null, 'b', 3.8],
    ['M25.5 7.5L21.6 19.4L27 22L22.4 40.5', null, 'c', 2.8], [icC(30, 11, 1.4), 'e'], [icC(17.6, 37.4, 1.2), 'e']] },
  MV_DASH: { fam: 'SYS', l: [
    ['M3.5 24H9', null, 'c', 2.6], ['M12.5 14L22.5 24L12.5 34', null, 'b', 4], ['M24 14L34 24L24 34', null, 'b', 4], ['M35.5 14L44 24L35.5 34', null, 'c', 3, .65]] },
  MV_BDASH: { fam: 'SYS', l: [
    ['M39 24H44.5', null, 'c', 2.6], ['M35.5 14L25.5 24L35.5 34', null, 'b', 4], ['M24 14L14 24L24 34', null, 'b', 4], ['M12.5 14L4 24L12.5 34', null, 'c', 3, .65]] },
  MECH_PARRY: { fam: 'SYS', l: [
    ['M27.5 8.5L39.5 13V23.5C39.5 31.5 34 37 27.5 40C21 37 15.5 31.5 15.5 23.5V13Z', 'b'], ['M27.5 14.5V34', null, 'k', 1.6, .5],
    ['M3.5 33L13 26.5', null, 'e', 2.8], ['M13.5 21.5L5.5 14.5M8.6 13.6L5.2 14.2L5.8 17.6', null, 'e', 2.4], [icT(MO.STAR4, 14.5, 24.5, .5), 'w']] },
  MECH_CANCEL: { fam: 'SYS', l: [
    ['M28 5.5L14 26H23.4L19.4 42.5L35.5 19.5H25.6Z', 'b', 'c', 1.8]] },

  /* —— 外援 —— */
  AS_GUARD: { fam: 'AS', col: '#aab3bd', l: [
    ['M13.5 8H34.5V29.5C34.5 35.5 29.5 39.6 24 42C18.5 39.6 13.5 35.5 13.5 29.5Z', 'b'], ['M24 8V42M13.5 21H34.5', null, 'c', 2.4],
    [icC(24, 21, 3.4), 'c'], [icC(17, 12, 1), 'k'], [icC(31, 12, 1), 'k'], [icC(17, 30, 1), 'k'], [icC(31, 30, 1), 'k']] },
  AS_ARCHER: { fam: 'AS', col: '#d6a44a', l: [
    ['M15 7C27.5 13 27.5 35 15 41', null, 'b', 3.2], ['M15 7V41', null, 'e', 1.2, .8],
    ['M8 24H39', null, 'b', 2.4], ['M41.5 24L34.5 19.8V28.2Z', 'b'], ['M7.5 24L4.5 20.5M7.5 24L4.5 27.5M11 24L8 20.5M11 24L8 27.5', null, 'c', 2]] },
  AS_HOUND: { fam: 'AS', col: '#c08a54', l: [
    ['M12 40L13.8 28C14 23 16 19.6 19.2 17.4L20.4 8L25.8 14.6C29.2 14.2 32.2 15.4 34.6 17.8L41.6 20.4C43.2 21 43.6 23 42.4 24.2L40 26.4L34.8 26.6C33.4 30.2 30.2 32.8 26.2 33.6L23.4 40Z', 'b'],
    ['M20.4 8L25.8 14.6L21.2 16.8Z', 'c'], [icC(30.8, 20.6, 1.6), 'k'], [icC(42.6, 21.8, 1.4), 'k'], ['M34.6 26.6C32.8 27.6 30.6 27.8 28.6 27.4', null, 'k', 1.4],
    ['M14.6 33.6L25.8 35.6', null, 'c', 3.2], [icC(20.4, 37.6, 1.6), 'y']] },
  AS_HEALER: { fam: 'AS', col: '#6fd39a', l: [
    ['M24 11C21.4 11 20.4 13.6 21.2 16.4C17.2 18.4 15.4 22.4 16.8 25.6C13.4 28.4 12.8 33.4 15.2 37.2C18.4 41.6 29.6 41.6 32.8 37.2C35.2 33.4 34.6 28.4 31.2 25.6C32.6 22.4 30.8 18.4 26.8 16.4C27.6 13.6 26.6 11 24 11Z', 'b'],
    ['M17.6 25.4H30.4', null, 'c', 2.4], ['M24 11C26.6 6.4 31.6 5.4 35 7.4C32 10.4 27.6 11.4 24 11Z', 'c'], ['M24 29.5V36.5M20.5 33H27.5', null, 'c', 2.2]] },

  /* —— 携带道具 —— */
  GR_NONE: { fam: 'GR', l: [[icC(24, 24, 12), null, 'b', 2.4, .55, '3.2 3.2'], ['M17 31L31 17', null, 'b', 2.4, .55]] },
  GR_JADE: { fam: 'GR', l: [
    [icC(24, 22, 13), 'g'], [icC(24, 22, 4.8), 'd'], [icC(24, 22, 9), null, 'k', 1, .35],
    [icC(24, 11.8, 1.1), 'k'], [icC(33.6, 25.4, 1.1), 'k'], [icC(14.4, 25.4, 1.1), 'k'], ['M24 35V44', null, 'r', 2.6]] },
  GR_GLASS: { fam: 'GR', l: [
    ['M13.5 8H34.5M13.5 40H34.5', null, 'c', 3.2],
    ['M16.5 9C16.5 17 22.4 19.8 22.4 24C22.4 28.2 16.5 31 16.5 39H31.5C31.5 31 25.6 28.2 25.6 24C25.6 19.8 31.5 17 31.5 9Z', null, 'b', 2.4],
    ['M19 38.4C19.6 34.6 22.4 32.4 24 31.4C25.6 32.4 28.4 34.6 29 38.4Z', 'y'], ['M19.4 13.4H28.6C27.6 16.6 25 18.4 24 19.2C23 18.4 20.4 16.6 19.4 13.4Z', 'y'], ['M24 22.5V30', null, 'y', 1.4]] },
  GR_BUCKLE: { fam: 'GR', l: [
    ['M9 15H27C30.4 15 32.5 17.2 32.5 20.4V27.6C32.5 30.8 30.4 33 27 33H9C5.8 33 4 30.8 4 27.6V20.4C4 17.2 5.8 15 9 15Z', null, 'b', 3.2], ['M18.2 18.5V29.5', null, 'b', 3],
    ['M33.5 24H38.5', null, 'c', 3], ['M38.5 18.4C42.6 18.4 44.4 21 44.4 24C44.4 27 42.6 29.6 38.5 29.6', null, 'c', 3], ['M36.6 14.6L39.8 12M37.6 33.4L40.6 36', null, 'r', 1.8]] },
  GR_FAN: { fam: 'GR', l: [
    ['M24 39L7 20.5C13.5 10.5 34.5 10.5 41 20.5Z', 'b'],
    ['M24 39L12.5 15.6M24 39L18 12.8M24 39L24 12M24 39L30 12.8M24 39L35.5 15.6', null, 'k', 1.3, .6],
    ['M7 20.5L24 39L41 20.5', null, 'c', 2.6], [icC(24, 38.4, 2.6), 'c']] },
  GR_TALISMAN: { fam: 'GR', l: [
    ['M15.5 6.5H32.5V39.5L24 43.5L15.5 39.5Z', 'p'],
    ['M19.5 11.5H28.5M24 11.5V19M19 19H29M20.6 25.4C22.6 23.4 25.4 23.4 27.4 25.4M19.5 31H28.5M24 31V37', null, 'r', 2.3]] },

};
ICONS.MECH_DASH = ICONS.MV_DASH;
ICONS.MV_YING_BS = ICONS.MECH_SHADOW;
/* —— v0.7 新增图标 —— */
Object.assign(IC_PAL, {
  CH_SHUANG: { c: '#7fd0ee', d: '#0c2230', e: '#e6f9ff' },
  CH_LEI: { c: '#b98bff', d: '#1c1030', e: '#ffe066' },
});
Object.assign(IC_FRAME, {
  CH_SHUANG: 'M17 3.5H31L44.5 17V31L31 44.5H17L3.5 31V17Z',
  CH_LEI: 'M24 3L45 18.5L37 44H11L3 18.5Z',
});
Object.assign(MOTIF, {
  ICE: 'M0 -16L4 -7L3.4 9L0 16L-3.4 9L-4 -7Z',
  BOLT: 'M2 -16L-7 2L-1 2L-4 16L8 -3L2 -3Z',
});
const icFlake = (cx, cy, r) => { let d = ''; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, ca = Math.cos(a), sa = Math.sin(a), bx = cx + ca * r * .62, by = cy + sa * r * .62;
  d += `M${cx} ${cy}L${(cx + ca * r).toFixed(2)} ${(cy + sa * r).toFixed(2)}`;
  for (const s of [-1, 1]) { const b = a + s * .75; d += `M${bx.toFixed(2)} ${by.toFixed(2)}L${(bx + Math.cos(b) * r * .34).toFixed(2)} ${(by + Math.sin(b) * r * .34).toFixed(2)}`; } }
  return d; };
const IC_PALM = ['M18.5 33V22.5M23 32.5V19.5M27.5 32.5V20M32 33V23.5', 'M16 30.5H34.5V35.5C34.5 40 31 43 25.5 43C20 43 16 40 16 36Z', 'M16.5 35L12 30'];
Object.assign(ICONS, {
  /* —— 霜：冰 —— */
  MV_SHUANG_L: { fam: 'CH_SHUANG', l: [
    [icT(MOTIF.ICE, 22, 26, 1.4, 40), 'b'], [icT('M0 -16L0 16', 22, 26, 1.4, 40), null, 'c', 1.4],
    [icT(MOTIF.STAR4, 37.5, 9.5, .4), 'e'], [icC(10, 13, 1.3), 'e'], [icC(38, 34, 1.1), 'e'], [icC(12, 38, 1), 'e']] },
  MV_SHUANG_H: { fam: 'CH_SHUANG', l: [
    ['M8 35C9 21 21 11 36 10C30 14 26.5 18 25.6 22.5L29.5 21L26.6 26.4L31 26L25.4 31.4C21.6 38.6 12.6 40.4 8 35Z', 'b'],
    ['M12.6 33C13.8 24.4 20.6 16.8 29 14.6', null, 'c', 2], [icT(MOTIF.STAR4, 37, 25, .3), 'e'], [icT(MOTIF.STAR4, 34, 34, .24), 'e']] },
  MV_SHUANG_S: { fam: 'CH_SHUANG', l: [
    [icFlake(24, 24, 16), null, 'b', 3], [icC(24, 24, 4), 'c'], [icC(24, 24, 1.6), 'e']] },
  MV_SHUANG_FS: { fam: 'CH_SHUANG', l: [
    ['M3.5 21H9M3.5 27H9', null, 'c', 2.4],
    [icT(MOTIF.ICE, 16, 15, .62, 90), 'e', null, 0, .85], [icT(MOTIF.ICE, 16, 33, .62, 90), 'e', null, 0, .85],
    [icT(MOTIF.ICE, 28, 24, 1.2, 90), 'b'], [icT('M0 -16L0 16', 28, 24, 1.2, 90), null, 'c', 1.4]] },
  MV_SHUANG_FIN: { fam: 'CH_SHUANG', l: [
    [icT(MOTIF.ICE, 13.5, 30, .9, -24), 'e'], [icT(MOTIF.ICE, 34.5, 30, .9, 24), 'e'],
    [icT(MOTIF.ICE, 24, 23, 1.32), 'b'], [icT('M0 -16L0 16', 24, 23, 1.32), null, 'c', 1.4], ['M7 41.5H41', null, 'c', 2.8]] },
  MECH_FROST: { fam: 'CH_SHUANG', l: [
    [icFlake(24, 28, 10), null, 'b', 2.6], [icC(24, 28, 2.4), 'c'],
    ...[0, 1, 2, 3, 4].map(i => { const a = Math.PI * (-.86 + i * .18), x = 24 + Math.cos(a) * 17.5, y = 28 + Math.sin(a) * 17.5; return [icT('M0 -3.2L2.4 0L0 3.2L-2.4 0Z', x, y, 1, a * 180 / Math.PI), i < 3 ? 'c' : 'e', null, 0, i < 3 ? 1 : .5]; })] },

  /* —— 雷：电 —— */
  MV_LEI_L: { fam: 'CH_LEI', l: [
    [IC_PALM[0], null, 'b', 4.4], [IC_PALM[1], 'b'], [IC_PALM[2], null, 'b', 4.4],
    [icT(MOTIF.BOLT, 13, 12, .42, -24), 'e'], [icT(MOTIF.BOLT, 36, 12, .42, 24), 'e'], [icT(MOTIF.BOLT, 25, 8.5, .32), 'e']] },
  MV_LEI_H: { fam: 'CH_LEI', l: [
    ['M6.5 33L12 26L8.5 24L15 16L11.5 14L18.5 7.5', null, 'e', 2.6],
    ['M16 42L22.5 30C23.5 27.5 25 26 27 24.6L33.4 13.4C34.6 11.4 37.4 11.6 38.2 13.8L40 18.6C40.6 20.6 39.2 22.4 37.2 22.2L31.4 21.6L28.6 30.4C27.8 32.8 26.6 34.6 24.8 36L22 43.6Z', 'b'],
    ['M23.4 31L28.2 33M25.2 27.2L29.8 29.2', null, 'c', 2], [icT(MOTIF.BOLT, 41, 11, .34, 30), 'e']] },
  MV_LEI_S: { fam: 'CH_LEI', l: [
    [icT(MOTIF.BOLT, 24, 20, 1.08), 'e', 'k', 1.2], ['M9.5 41C14 37.2 34 37.2 38.5 41', null, 'c', 2.6],
    ['M9 32L5 29M39 32L43 29M14 27L11 22M34 27L37 22', null, 'c', 2]] },
  MV_LEI_FS: { fam: 'CH_LEI', l: [
    ['M3.5 18H10M3.5 30H10', null, 'c', 2.4], [icT(MOTIF.BOLT, 25, 24, 1.05, 90), 'e', 'k', 1.2], ['M37.5 16.5L44 24L37.5 31.5', null, 'b', 3]] },
  MV_LEI_FIN: { fam: 'CH_LEI', l: [
    ['M11 20C9 14 15 10 19.5 12.5C21 7.5 29 7 31 12.5C35.5 10.5 40 14 38.5 19C41 20.5 40 24 37 24H12.5C9.5 24 8.5 21 11 20Z', 'b'],
    [icT(MOTIF.BOLT, 15, 33, .52, 12), 'e'], [icT(MOTIF.BOLT, 24, 35, .66), 'e'], [icT(MOTIF.BOLT, 33, 33, .52, -12), 'e'],
    ['M15.5 19H34', null, 'c', 1.6, .6]] },
  MECH_THUNDER: { fam: 'CH_LEI', l: [
    [icC(12, 15.5, 3.4), 'c'], [icC(12, 24, 3.4), 'c'], [icC(12, 32.5, 3.4), 'c', null, 0, .4],
    [icT(MOTIF.BOLT, 29, 24, 1.05), 'e', 'k', 1.2]] },

  /* —— 新系统 —— */
  MECH_BURN: { fam: 'SYS', l: [
    [icT(MOTIF.FLAME, 19.5, 26, .8), '#ff7a3c'], [icT(MOTIF.FLAME, 29.5, 24, .62), 'y'], [icT(MOTIF.FLAME, 24.5, 26, .42), '#fff3c4'],
    [icT(MOTIF.LINK, 24, 33, .98, -16), null, 'b', 3.4]] },
  MECH_WALL: { fam: 'SYS', l: [
    ['M28 7.5H42.5V40.5H28Z', 'b'], ['M28 15.5H42.5M28 24H42.5M28 32.5H42.5M35 7.5V15.5M31.5 15.5V24M38.5 15.5V24M35 24V32.5M31.5 32.5V40.5M38.5 32.5V40.5', null, 'k', 1.4, .55],
    ['M28 24L33.5 20L31.6 14.6M28 24L34.5 28.6L32.6 34.4M28 24L36 24.6', null, 'c', 2],
    ['M4 17H13M3 24H11M4 31H13', null, 'e', 2.2], [icT(MOTIF.STAR4, 23, 24, .72), 'w']] },
  MV_THROW: { fam: 'SYS', l: [
    ['M6 42.5H42', null, 'c', 2.6], ['M11.5 36C9.5 20.5 18 11 27 11C35 11 40.5 17 40.5 26.5', null, 'b', 3.6],
    ['M35.6 23.4L40.5 28.4L44.6 22.6', null, 'b', 3.4], [icC(11.5, 37.5, 4.2), 'c'], [icC(11.5, 37.5, 1.6), 'w']] },

  /* —— 新携带道具 —— */
  GR_BOOTS: { fam: 'GR', l: [
    ['M4 16H12.5M6 23H14M3 30H12', null, 'e', 2.2],
    ['M17 8.5H27.5V27C27.5 29.2 29 30.6 31 31.1L38.5 33.1C41 33.7 42 35.6 42 37.6V39.5H15.5V36L17 30Z', 'b'], ['M15.5 39.5H42', null, 'c', 2.8], ['M17 13H27.5', null, 'c', 2]] },
  GR_MIRROR: { fam: 'GR', l: [
    [icC(24, 22, 15), '#c9a15a'], [icC(24, 22, 11), '#e8e3d4'], [icC(24, 22, 2.8), 'c'],
    [icT(MOTIF.STAR4, 18.5, 16.5, .38), 'w'], ['M24 37V44.5', null, 'r', 2.6], [icC(24, 22, 13), null, 'k', 1, .3]] },

  /* —— 新外援 —— */
  AS_FALCON: { fam: 'AS', col: '#9db4c8', l: [
    ['M23 20C17 13.5 10 11.5 3.5 13.5C9.5 16.5 15 21 21 25.5Z', 'b'], ['M25 20C31 13.5 38 11.5 44.5 13.5C38.5 16.5 33 21 27 25.5Z', 'b'],
    ['M11 15.5L17 19.5M37 15.5L31 19.5', null, 'c', 1.6],
    ['M24 31C20.6 27.5 20.6 21 24 16.5C27.4 21 27.4 27.5 24 31Z', 'b'], ['M22 16.5L24 9L26 16.5Z', 'c'],
    [icC(24, 32.6, 3.4), 'b'], ['M22.6 35L24 39.5L25.4 35Z', 'y']] },
  AS_MONK: { fam: 'AS', col: '#e09a4a', l: [
    [icC(25, 27, 15.5), null, 'c', 2.2, .9],
    [IC_PALM[0], null, 'b', 4.4], [IC_PALM[1], 'b'], [IC_PALM[2], null, 'b', 4.4],
    [icC(9.5, 34, 2), 'y'], [icC(11.5, 39, 2), 'y'], [icC(15.5, 42.6, 2), 'y']] },
});
ICONS.MECH_THROW = ICONS.MV_THROW;
Object.assign(ICONS, {
  MV_SIDE: { fam: 'SYS', l: [
    ['M6 38L18 12M30 38L42 12', null, 'c', 1.8, .7], [icC(12.5, 33, 4), 'b', null, 0, .4],
    ['M13.5 34C19 29 27 21.5 33.5 16.5', null, 'b', 3.2, .95, '3.6 3.2'], ['M27.6 15.4L34.6 15.8L33.6 22.6', null, 'b', 3.2], [icC(35.5, 16, 4.2), 'b']] },
  MECH_DEPTH: { fam: 'SYS', l: [
    ['M15 13H33L43.5 39H4.5Z', null, 'b', 2.4], ['M24 13V39M19.5 13L14 39M28.5 13L34 39', null, 'c', 1.2, .6],
    [icC(21, 19.5, 2.6), 'c'], [icC(27.5, 32, 4.2), 'b'], ['M38 18V30M35 21L38 17.5L41 21M35 27L38 30.5L41 27', null, 'e', 1.8]] },
});
ICONS.MV_SIDE_U = ICONS.MV_SIDE_D = ICONS.MECH_SIDE = ICONS.MV_SIDE;
function icSVG(id, o = {}) {
  const ic = ICONS[id]; if (!ic) return '';
  const P = { ...IC_PAL[ic.fam], ...(ic.col ? { c: ic.col } : {}) }, col = t => t == null ? 'none' : (P[t] || IC_TOK[t] || t);
  const sz = o.px ? ` width="${o.px}" height="${o.px}"` : '';
  let s = `<svg xmlns="http://www.w3.org/2000/svg" class="ic" viewBox="0 0 48 48"${sz} aria-hidden="true">`;
  if (o.grey) s += '<defs><filter id="g"><feColorMatrix type="saturate" values="0"/></filter></defs><g filter="url(#g)" opacity=".5">';
  if (o.badge !== false) s += `<path d="${IC_FRAME[ic.fam]}" fill="${P.d}" stroke="${P.c}" stroke-width="2.4" stroke-linejoin="round"/>`;
  else s += '<g transform="translate(24 24) scale(1.12) translate(-24 -24)">';
  for (const [d, f, st, w, op, dash] of ic.l)
    s += `<path d="${d}" fill="${col(f)}"${st ? ` stroke="${col(st)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"` : ''}${op != null && op < 1 ? ` opacity="${op}"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  if (o.badge === false) s += '</g>';
  if (o.grey) s += '</g>';
  return s + '</svg>';
}

const IC_ALIAS = { MV_AS_ARROW: 'AS_ARCHER', MV_AS_HOUND: 'AS_HOUND', MV_AS_FALCON: 'AS_FALCON', MV_AS_MONK: 'AS_MONK' };
const icFor = id => ICONS[id] ? id : IC_ALIAS[id] || null;
const IC_CV = {};
function icCanvas(id, badge = true, grey = false) {
  const k = id + (badge ? '' : '~n') + (grey ? '~g' : '');
  if (k in IC_CV) return IC_CV[k];
  IC_CV[k] = null;
  const im = new Image();
  im.onload = () => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; cv.getContext('2d').drawImage(im, 0, 0, 128, 128); IC_CV[k] = cv; };
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(icSVG(id, { badge, grey, px: 128 }));
  return null;
}
function drawIc(c, id, x, y, size, badge = true, grey = false) {
  id = icFor(id); if (!id) return;
  const cv = icCanvas(id, badge, grey); if (cv) c.drawImage(cv, x - size / 2, y - size / 2, size, size);
}
for (const id of Object.keys(ICONS)) { icCanvas(id); icCanvas(id, true, true); }

const PAGES = [
  { id: 'PG_TITLE', name: '标题 / 模式选择', desc: '碎片式模式按钮（对战电脑在最上面，其余分出战 / 江湖 / 行囊 / 系统四组，点一组再展开）、可打断的天枢七链、角色展台、今日试炼、战绩与配色；左上是赞助作者；背景是电脑自动对战演示，可隐藏界面观战' },
  { id: 'PG_WORLD', name: '世界观', desc: '缚州与天枢链：概述与势力、七相人物档案、地图（可直接在该场景开战）、编年、残卷' },
  { id: 'PG_EVENT', name: '裂链之夜（活动）', desc: '天枢七链：七场剧情人机战，每场三个目标（★），通关解锁残卷；每日试炼；链印解锁标题页配色。进度存在本机' },
  { id: 'PG_STORY', name: '剧情 · 断链纪', desc: '卷一 · 裂链：八章，过场影片 + 副本闯关（链影、试炼、遗物、首领），每章三颗星；进度存本机' },
  { id: 'PG_MAIL', name: '邮箱 · 公告', desc: '本机信件（剧情来信、链印）、联网信件（好友互寄、官方信件）、写信、更新公告与后台公告' },
  { id: 'PG_SELECT', name: '备战（角色 / 道具 / 外援 / 场景）', desc: '双方各选角色、携带道具与外援，再选场景；训练模式下选择木桩行为' },
  { id: 'PG_BATTLE', name: '对战', desc: '画布绘制战斗与 HUD；触屏设备显示虚拟按键' },
  { id: 'PG_PAUSE', name: '暂停', desc: 'Esc / P 打开' },
  { id: 'PG_RESULT', name: '结算', desc: '胜负与本场数据' },
  { id: 'PG_MOVES', name: '招式与系统', desc: '规则说明、掉落阶段图、招式表、按键表' },
  { id: 'PG_CODEX', name: '设定 ID 表', desc: '所有数据表 ID 汇总（本页）' },
  { id: 'PG_SETTINGS', name: '设置', desc: '账户、画面、声音和操作' },
];
const EVENTS = {
  EV_ROUND_START: '回合开始', EV_CHAIN_START: '起手命中，连段开始', EV_CHAIN_HIT: '连段中每次命中',
  EV_DROP_COMMIT: '越过阶段阈值，暂存伤害结算（掉落）', EV_CHAIN_DROP: '对手挣脱硬直，连段中断', EV_CHAIN_REPEAT: '同招重复过多，连段中断',
  EV_CHAIN_END: '连段以其他方式结束（破链 / 终结 / 时间到 / 击倒）', EV_BREAK: '守方破链', EV_FINISH: '终结技命中',
  EV_PARRY: '闪避成功（侧闪 / 后撤步的无敌时间里躲开攻击）', EV_ASSIST: '呼叫外援', EV_MECH: '角色特性触发', EV_BURN: '燃链', EV_WALL: '撞墙', EV_THROW: '投技命中', EV_KO: '击倒', EV_TIMEUP: '时间到',
};
const DUMMY = [
  { id: 'DM_STAND', key: 'stand', name: '站立', desc: '不动，不破链' },
  { id: 'DM_DODGE', key: 'dodge', name: '一直闪避', desc: '看准出招就侧闪：练习追身和压制' },
  { id: 'DM_BREAK', key: 'break', name: '自动破链', desc: '能量常满，会在阈值前破链' },
  { id: 'DM_CPU', key: 'cpu', name: '电脑', desc: '普通难度 AI' },
];
const AI_LEVELS = [
  { id: 'AI_EASY', name: '简单', react: 24, guard: .15, drop: .1, smart: 0, linkMin: 10, linkMax: 20, agg: .45, fin: .08, parry: 0 },
  { id: 'AI_NORMAL', name: '普通', react: 12, guard: .4, drop: .04, smart: .45, linkMin: 4, linkMax: 11, agg: .65, fin: .2, parry: .2 },
  { id: 'AI_HARD', name: '困难', react: 5, guard: .68, drop: .01, smart: 1, linkMin: 1, linkMax: 5, agg: .85, fin: .35, parry: .45 },
];
const HOOKS = {};
const on = (ev, fn) => (HOOKS[ev] = HOOKS[ev] || []).push(fn);

