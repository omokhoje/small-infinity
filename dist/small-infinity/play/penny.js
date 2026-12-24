import * as T from './three.module.js';

// Wheat cent, reverse up. Dimensions in millimetres. Local +Z is the foot of the coin.
const radius = 9.525, fieldRadius = 9.1, fieldHeight = 1.37;
const size = 1024, pixels = size / (2 * fieldRadius);
const pi = Math.PI;

function inscription() {
  // The prominent letters are solids so they have true relief at grazing angles.
  const shapes = [];
  const path = (x, y, pairs) => {
    let s = new T.Shape();
    for (let i = 0; i < pairs.length; i += 2)
      s[i ? 'lineTo' : 'moveTo'](x + pairs[i], y + pairs[i+1]);
    s.closePath(); shapes.push(s);
  };
  const n = (x,y) => path(x,y,[0,0, .48,0, .48,2.14, 1.98,0, 2.5,0, 2.5,2.95, 2.02,2.95, 2.02,.82, .52,2.95, 0,2.95]);
  const e = (x,y) => path(x,y,[0,0, 2.09,0, 2.09,.44, .5,.44, .5,1.30, 1.89,1.30, 1.89,1.72, .5,1.72, .5,2.51, 2.05,2.51, 2.05,2.95, 0,2.95]);
  const o = new T.Shape(), hole = new T.Path();
  o.absellipse(-2.67, 3.325, 1.418, 1.53, 0, 2*pi, true);
  hole.absellipse(-2.67, 3.325, .89, 1.065, 0, 2*pi, false);
  o.holes.push(hole);
  shapes.push(o);
  n(-.89,1.85); e(2.04,1.85);
  const c = new T.Shape();
  c.moveTo(-2.91,.93);
  c.bezierCurveTo(-3.68,1.87,-5.41,1.48,-5.41,-.15);
  c.bezierCurveTo(-5.41,-1.87,-3.70,-2.14,-2.90,-1.21);
  c.lineTo(-3.22,-.89);
  c.bezierCurveTo(-3.95,-1.52,-4.87,-1.21,-4.87,-.15);
  c.bezierCurveTo(-4.87,.88,-3.99,1.25,-3.22,.61);
  c.closePath(); shapes.push(c);
  e(-2.51,-1.63); n(.02,-1.63);
  path(2.92,-1.63,[.97,0, 1.47,0, 1.47,2.51, 2.42,2.51, 2.42,2.95, 0,2.95, 0,2.51, .97,2.51]);
  return shapes;
}

function canvas(side = size) {
  const elem = document.createElement('canvas');
  elem.width = elem.height = side;
  return elem.getContext('2d', {willReadFrequently: true});
}

function wheat(ctx, side) {
  // A curved rachis carries two alternating ranks of grains and fine awns.
  ctx.save();
  ctx.scale(side, 1);
  const point = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
  ctx.lineCap = 'round';
  for (let i=0; i<9; i++) {
    ctx.beginPath();
    ctx.lineWidth = .057 + (i === 4 ? .027 : 0);
    const r = 7.49 + (i-4) * .178;
    for (let j = 0; j <= 22; ++j) {
      const t = j / 22;
      const a = .945 + (i-4)*.012 + t*.66;
      ctx[j ? 'lineTo' : 'moveTo'](...point(a,r + .09*Math.sin(t*pi)));
    }
    ctx.stroke();
  }
  for (let i = 0; i < 3; i++) {
    ctx.lineWidth = .07;
    ctx.beginPath();
    for (let j = 0; j<=50; ++j) {
      const t = j / 50;
      ctx[j ? 'lineTo' : 'moveTo'](...point(1.29 + 1.618*t, 7.49 + i*.086 + t*t*.86));
    }
    ctx.stroke();
  }
  for (let i=0; i<25; i++) {
    const a = 1.466 + .042*i, dir = i%2 ? -1 : 1;
    const r = 7.58 + Math.pow((a-1.29)/1.618,2)*.86;
    const w = dir*(.81 - Math.pow(i/25,4)*.31);
    ctx.beginPath();
    ctx.moveTo(...point(a+.061,r));
    ctx.bezierCurveTo(...point(a-.016,r+.1*w), ...point(a-.02,r+.64*w), ...point(a-.099,r+w));
    ctx.bezierCurveTo(...point(a+.024,r+.94*w), ...point(a+.026,r+.53*w), ...point(a+.061,r));
    ctx.fill();
  }
  ctx.restore();
}

function textureSet(shapes) {
  let seed = 1071955;
  const random = () => ((seed = Math.imul(1664525,seed) + 1013904223 | 0) >>> 0)/4294967296;
  const ctx = canvas(), layer = canvas();
  const read = c => c.getImageData(0,0,size,size);
  const reset = c => {
    c.setTransform(1,0,0,1,0,0);
    c.fillStyle = '#000';
    c.fillRect(0,0,size,size);
    c.setTransform(pixels,0,0,pixels,size/2,size/2);
    c.fillStyle = c.strokeStyle = '#fff';
  };
  reset(ctx);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = 'bold 100px Arial, sans-serif';
  function lettering(text, cx, cy, width, height) {
    ctx.save();
    ctx.translate(cx,cy);
    const gap = 9, advances = Array.from(text, ch=>ctx.measureText(ch).width+gap);
    const total = advances.reduce((a,b)=>a+b,0)-gap;
    ctx.scale(width/total, height/70);
    let x = -total/2;
    advances.forEach((w,i)=>{ctx.fillText(text[i], x+(w-gap)/2, 2); x+=w;});
    ctx.restore();
  }
  lettering('UNITED STATES',0,2.91,10.56,.97);
  lettering('OF AMERICA',0,4.30,8.94,.97);
  const motto = 'E·PLURIBUS·UNUM';
  for (let i=0; i<motto.length; i++) {
    ctx.save();
    ctx.rotate((i-7)*.116);
    if (motto[i]==='·') { ctx.beginPath(); ctx.arc(0,-7.91,.13,0,2*pi); ctx.fill(); }
    else lettering(motto[i], 0,-7.91, motto[i]==='I' ? .18 : motto[i]==='M' ? .83 : .675, .977);
    ctx.restore();
  }
  wheat(ctx, 1); wheat(ctx, -1);
  const detail = read(ctx).data;
  // A contact shadow beneath the raised denomination.
  reset(ctx);
  ctx.scale(1,-1);
  for (let s of shapes) {
    const seg = s.extractPoints(20);
    ctx.beginPath();
    for (let pts of [seg.shape,...seg.holes]) {
      for (let i=0; i<pts.length; i++) ctx[i?'lineTo':'moveTo'](pts[i].x,pts[i].y);
      ctx.closePath();
    }
    ctx.fill('evenodd');
  }
  const glyphs = read(ctx).data;
  // Dark oxide, verdigris and pits at several spatial scales.
  const clouds = () => {
    layer.fillStyle = '#808080';
    layer.fillRect(0,0,size,size);
    for (let [side,alpha] of [[8,.70],[18,.37],[44,.30],[96,.18],[240,.12],[480,.10]]) {
      let oct = canvas(side), im = oct.createImageData(side,side);
      for(let k=0; k<im.data.length; k+=4) {
        im.data[k]=random()*255;
        im.data[k+3]=255;
      }
      oct.putImageData(im,0,0);
      layer.globalAlpha = alpha;
      layer.drawImage(oct.canvas,0,0,size,size);
    }
    layer.globalAlpha = 1;
    return read(layer).data;
  };
  const cloudsA = clouds(), cloudsB = clouds();
  reset(ctx);
  for (let i=0; i<1150; i++) {
    const x = 18*random()-9, y = 18*random()-9, a = random()*2*pi;
    const len = .045 + (random()**6)*2.42;
    ctx.beginPath(); ctx.moveTo(x,y);
    ctx.lineTo(x+Math.sin(a)*len,y+Math.cos(a)*len);
    ctx.lineWidth = .005 + .017*random();
    ctx.globalAlpha = .07 + .55*random();
    ctx.stroke();
  }
  ctx.globalAlpha=1;
  const wear = read(ctx).data;
  const base = ctx.createImageData(size,size), norm = ctx.createImageData(size,size);
  const heights = new Float32Array(size*size);
  const p = base.data, b = norm.data, row = size*4;
  const offsets = [24,6*row,4*row+16,4*row-16];
  const clamp = a => Math.min(1, Math.max(0,a));
  for (let y=0, i=0; y<size; ++y) {
    const dy = (y-size*.5) / pixels;
    for (let x=0; x<size; ++x,++i) {
      const k = i*4, dx = (x-size*.5)/pixels;
      const d = dx*dx+dy*dy;
      const edge = clamp((d-72)*.091);
      const h = detail[k] / 255, g = glyphs[k] / 255;
      const a = (cloudsA[k]-128) / 35, m = (cloudsB[k]-128) / 28;
      const pit = random() < .003 ? random() : 0;
      const grain = random()-.5;
      const ox = clamp((m*1.35 + a*.27 + edge*.63+grain*.60-1.35)*1.6);
      const cut = wear[k]/255;
      heights[i] = h * 3.65 + grain*.105 - pit*.57 - cut*.79 + ox*.12;
      let shadow = 0;
      if(x>6 && y>6 && x<size-7 && y<size-7) {
        for (let t of offsets) {
          shadow += (glyphs[k-t]+glyphs[k+t])*(1-g) + (detail[k-t]+detail[k+t])*(1-h)*.7;
        }
        shadow *= .00049;
      }
      const light = grain*14 + a*19 + m*4 - edge*39 + cut*42 - pit*57 - shadow*98 + h*32 + g*35;
      const amount = ox*(1-.73*g-.52*h);
      p[k] = (181+light)*(1-amount) + (54+light*.52)*amount;
      p[k+1] = (96+light*.83)*(1-amount) + (105+light*.53)*amount;
      p[k+2] = (58+light*.66)*(1-amount) + (92+light*.50)*amount;
      p[k+3] = 255;
    }
  }
  // Separable smoothing gives each grain of wheat and every small letter a rolled bevel.
  const tmp = new Float32Array(heights.length);
  for (let i=2; i<heights.length-2; i++)
    tmp[i] = (heights[i-2]+4*heights[i-1]+6*heights[i]+4*heights[i+1]+heights[i+2])*.0625;
  for (let i=size*2; i<heights.length-size*2; i++)
    heights[i] = (tmp[i-size*2]+4*tmp[i-size]+6*tmp[i]+4*tmp[i+size]+tmp[i+size*2])*.0625;
  for (let i=0; i<heights.length; i++) {
    const k=i*4;
    let u=(heights[i-1]-heights[i+1])*.65 + (random()-.5)*.095;
    let v=(heights[i+size]-heights[i-size])*.65 + (random()-.5)*.095;
    const s = 127/Math.sqrt(1+u*u+v*v);
    b[k]=128+u*s; b[k+1]=128+v*s; b[k+2]=128+s; b[k+3]=255;
  }
  const bake = (img, context, color) => {
    context.putImageData(img,0,0);
    const tex = new T.CanvasTexture(context.canvas);
    if(color) tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };
  return [bake(base,ctx,true), bake(norm,layer,false)];
}

export function makePenny() {
  const coin = new T.Group();
  coin.name = 'Wheat cent';
  const letters = inscription(), [map,normalMap] = textureSet(letters);
  const copper = new T.MeshStandardMaterial({map, normalMap, roughness:.448, metalness:.42});
  const edge = new T.MeshStandardMaterial({map,roughness:.39, metalness:.39});
  const field = new T.CircleGeometry(fieldRadius,160);
  const die = new T.ExtrudeGeometry(letters,{depth:.044, steps:1, curveSegments:16, bevelEnabled:true,
    bevelSegments:3, bevelThickness:.04, bevelSize:.045});
  const coords = die.attributes.position, uv = die.attributes.uv;
  for(let i=0;i<coords.count;i++)
    uv.setXY(i, .5+coords.getX(i)/(fieldRadius*2), .5+coords.getY(i)/(fieldRadius*2));
  function piece(geometry,mat,y,rotated) {
    const mesh = new T.Mesh(geometry,mat);
    if(rotated) mesh.rotation.x=-pi/2;
    mesh.position.y=y;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    coin.add(mesh);
  }
  piece(field,copper,fieldHeight,true);
  piece(die,copper,fieldHeight+.032,true);
  const section = [[0,.035],[9.16,.035],[9.26,0],[9.38,0],[9.46,.028],[9.509,.083],
    [radius,.16],[radius,1.358],[9.505,1.434],[9.46,1.489],[9.399,1.516],[9.329,1.52],
    [9.244,1.515],[9.194,1.488],[9.17,1.416],[9.144,1.388],[fieldRadius,fieldHeight]];
  const rim = new T.LatheGeometry(section.map(([x,y])=>new T.Vector2(x,y)),160);
  // A plain edge with burnished lips. Reuse a narrow piece of the patina away from inscriptions.
  const ruv = rim.attributes.uv;
  for(let i=0; i<ruv.count; ++i) {
    const j=i%section.length, a=ruv.getX(i)*pi*2;
    const r = .354 + (section[j][1]/1.52 - .5)*.012;
    ruv.setXY(i,.5 + r*Math.sin(a), .5 + r*Math.cos(a));
  }
  piece(rim,edge,0,false);
  return coin;
}
