/* Local-draft combat effects. Timing and placement come from the actual move and entity. */
function portraitPoly(c, points, fill, stroke, width = 1) {
  c.beginPath();
  points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath();
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
}

const DRAGON_PLATE = Object.fromEntries(Object.entries({
  horns: 'M-15-19 Q-27-36-49-37 L-65-53 Q-60-39-54-33 L-74-37 Q-63-26-45-26 L-38-15Z M-18-22 Q-22-44-38-55 L-32-39 L-49-48 Q-42-32-30-21Z',
  mane: 'M-15-24 Q-38-30-61-14 L-44-14-68 3-47 0-62 18-36 9-45 29-19 17-2 2Z',
  skull: 'M-34-4 Q-36-22-15-29 L1-25 11-18 30-16 Q35-25 42-17 L43-10 38-6 17-4 5 1-12 6-28 5Z',
  cheek: 'M-27-9 Q-18-20-4-15 L-12-5-1-7-10 2-25 9-21 0-34 3Z',
  brow: 'M-17-21 L-4-22 13-14 4-12-8-15Z',
  jaw: 'M-18 0 Q-8 6 3 6 L32 1 39-2 36 5 Q17 17-6 16 L-24 8Z',
  teeth: 'M8-3 L12 7 15-4Z M19-5 L22 1 25-6Z M29-7 L32-1 34-8Z',
  hornEdge: 'M-55-37 Q-35-29-22-20 M-40-39 L-28-28',
  etch: 'M-24-12 L-18-16 M-24-5 L-15-11 M-21 2 L-11-5 M12-13 Q21-10 28-12 M32-15 L36-16',
  eye: 'M-8-15 Q1-19 9-13 Q0-7-8-15Z'
}).map(([name,path]) => [name,new Path2D(path)]));
const dragonFaces = new Map();
function dragonFace(light,dark,hi) {
  const key=light+dark+hi;
  if(dragonFaces.has(key))return dragonFaces.get(key);
  const image=document.createElement('canvas');
  image.width=320;image.height=232;
  const c=image.getContext('2d');c.scale(4,4);c.translate(36,34);
  const shade=c.createLinearGradient(-9,-30,4,13);
  shade.addColorStop(0,hi);shade.addColorStop(.28,light);shade.addColorStop(.70,light);shade.addColorStop(1,dark);
  c.lineJoin='round';c.fillStyle=shade;c.fill(DRAGON_PLATE.skull);
  c.strokeStyle=INK;c.lineWidth=1.4;c.stroke(DRAGON_PLATE.skull);
  c.fillStyle=dark;c.fill(DRAGON_PLATE.cheek);c.stroke(DRAGON_PLATE.cheek);
  // 颊部覆鳞沿颧骨错排，鼻梁单独留光，让眼睛在小尺寸也能辨认。
  for(let row=0;row<3;row++)for(let col=0;col<4-row;col++){
    const x=-24+col*4.2+row*2.1,y=-15+row*4.2-col*.55;
    c.strokeStyle=row%2?light:hi;c.lineWidth=.78;
    c.beginPath();c.moveTo(x-2,y+1);c.quadraticCurveTo(x+.8,y+2.2,x+3,y-1);c.stroke();
  }
  c.fillStyle=dark;c.fill(DRAGON_PLATE.brow);c.strokeStyle=INK;c.lineWidth=1.1;c.stroke(DRAGON_PLATE.brow);
  c.save();c.translate(-1,2.7);c.fillStyle=INK;c.fill(DRAGON_PLATE.eye);
  c.fillStyle=hi;c.beginPath();c.ellipse(.3,-13.8,5.3,2.65,-.18,0,Math.PI*2);c.fill();
  c.fillStyle=INK;c.beginPath();c.ellipse(1.4,-13.9,1.15,2.45,.18,0,Math.PI*2);c.fill();
  c.fillStyle='#fff';c.fillRect(2,-15.5,1.35,1.05);c.restore();
  c.strokeStyle=hi;c.lineWidth=1;c.stroke(DRAGON_PLATE.etch);
  c.fillStyle=dark;c.beginPath();c.ellipse(36,-14.1,2.6,1.5,-.25,0,Math.PI*2);c.fill();
  c.strokeStyle=hi;c.beginPath();c.moveTo(-12,-25);c.lineTo(0,-23);c.lineTo(8,-18);c.stroke();
  dragonFaces.set(key,image);return image;
}
function equippedDragonHead(c,t,light,dark,hi) {
  const paint=(shape,color,edge=true)=>{
    c.fillStyle=color; c.fill(shape);
    if(edge){c.strokeStyle=INK;c.lineWidth=1.6;c.stroke(shape);}
  };
  c.save(); c.lineJoin='round'; c.lineCap='round';
  paint(DRAGON_PLATE.horns,light); c.strokeStyle=hi;c.lineWidth=1.4;c.stroke(DRAGON_PLATE.hornEdge);
  c.strokeStyle=dark;c.lineWidth=1.15;
  for(let i=0;i<4;i++)line(c,[-32-i*5,-23-i*1.7],[-29-i*5,-27-i*1.7]);
  c.save();c.rotate(.055*Math.sin(t*.19));paint(DRAGON_PLATE.mane,dark);c.restore();
  c.strokeStyle=light;c.lineWidth=1.35;
  for(let j=0;j<4;j++){
    c.beginPath();c.moveTo(-22,-16+j*5);c.quadraticCurveTo(-36,-13+j*5,-47-j*1.8,-9+j*6);c.stroke();
  }
  c.save();c.translate(-9,3);c.rotate(.14+.19*Math.sin(t*.26));c.translate(9,-3);
  paint(DRAGON_PLATE.jaw,dark);
  c.strokeStyle=light;c.lineWidth=2;c.beginPath();c.moveTo(-9,11);c.quadraticCurveTo(9,15,31,4);c.stroke();c.restore();
  paint(DRAGON_PLATE.teeth,hi,false);
  c.drawImage(dragonFace(light,dark,hi),-36,-34,80,58);
  for(let side=0;side<2;side++){
    const curl=Math.sin(t*.15+side)*5;
    c.strokeStyle=side?light:hi;c.lineWidth=side?1.3:2;
    c.beginPath();c.moveTo(32,-9+side*3);
    c.bezierCurveTo(58,-18-curl,62,21+curl,37,23+side*8);
    c.bezierCurveTo(11,27+curl,-2,14+side*9,-22,30+curl);c.stroke();
  }
  c.restore();
}

