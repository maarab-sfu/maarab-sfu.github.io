// An orthographic renderer for the cropped Lee Perry-Smith scan. See credits.
// Render only on input. A static render remains visible until the mesh is ready.
const viewer = document.querySelector('.viewer');
const canvas = viewer.querySelector('canvas');
const ctx = canvas.getContext('2d');
const modes = [...viewer.querySelectorAll('[data-mode]')];
const W = 600, H = 480, scale = 82;
let angle = -64, mode = 'points', pending = false;
const depth = new Float32Array(W*H), light = new Float32Array(W*H);
let vertices, indices, screen, normals;

function loadMesh(buffer) {
  // Little-endian vertex count, XYZ at 1/6000 unit resolution, triangle triples.
  const count = new Uint16Array(buffer, 0, 1)[0];
  vertices = Float32Array.from(new Int16Array(buffer, 2, 3*count), x => x/6000);
  indices = Uint16Array.from(new Uint16Array(buffer, 2 + 6*count), x => x*3);
  screen = new Float32Array(vertices.length);
  normals = new Float32Array(vertices.length);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t+1], c = indices[t+2];
    for (let k = 0; k < 3; k++) {
      const i = (k+1)%3, j = (k+2)%3, v = vertices;
      const n = (v[b+i]-v[a+i])*(v[c+j]-v[a+j]) - (v[b+j]-v[a+j])*(v[c+i]-v[a+i]);
      normals[a+k] += n;
      normals[b+k] += n;
      normals[c+k] += n;
    }
  }
  for (let i=0; i<normals.length; i+=3) {
    const length = Math.hypot(normals[i], normals[i+1], normals[i+2]) || 1;
    for (let k=0; k<3; k++) normals[i+k] /= length;
  }
}

function project() {
  depth.fill(-10);
  const sin = Math.sin(angle*Math.PI/180), cos = Math.cos(angle*Math.PI/180);
  const p = screen, n = normals, v = vertices;
  const value = new Float32Array(v.length);
  for (let i=0; i<v.length; i+=3) {
    p[i] = 312 + scale*(cos*v[i] + sin*v[i+2]);
    p[i+1] = 339 - scale*v[i+1];
    p[i+2] = cos*v[i+2] - sin*v[i];
    value[i] = 0.87*n[i+1] - 0.275*(cos*n[i] + sin*n[i+2]) + 0.41*(cos*n[i+2] - sin*n[i]);
  }
  // Barycentric interpolation keeps only the nearest triangle at each pixel.
  for (let t=0; t<indices.length; t+=3) {
    const a=indices[t], b=indices[t+1], c=indices[t+2];
    const ax=p[a], ay=p[a+1], bx=p[b], by=p[b+1], cx=p[c], cy=p[c+1];
    const det = (by-cy)*(ax-cx) + (cx-bx)*(ay-cy);
    if (det >= 0) continue;
    const minX=Math.max(0,Math.floor(Math.min(ax,bx,cx))), maxX=Math.min(W-1,Math.max(ax,bx,cx));
    const minY=Math.max(0,Math.floor(Math.min(ay,by,cy))), maxY=Math.min(H-1,Math.max(ay,by,cy));
    for (let y=minY; y<=maxY; y++) {
      for (let x=minX; x<=maxX; x++) {
        const u=((by-cy)*(x-cx)+(cx-bx)*(y-cy))/det;
        const w=((cy-ay)*(x-cx)+(ax-cx)*(y-cy))/det;
        if (u<0 || w<0 || u+w>1) continue;
        const z = u*p[a+2] + w*p[b+2] + (1-u-w)*p[c+2], j = y*W+x;
        if (z <= depth[j]) continue;
        depth[j] = z;
        light[j] = u*value[a] + w*value[b] + (1-u-w)*value[c];
      }
    }
  }
}

const clamp = a => Math.min(1, Math.max(0,a));
// Composite subpixel dots into a single image instead of making one canvas
// draw call per sample. The white background blends with the stage grid.
const frame = ctx.createImageData(W*2,H*2);
const pixels = frame.data;
const colors = [[7,39,131],[7,59,186],[16,79,230],[26,97,255],[66,142,255]];

function dot(x,y,r,opacity,color) {
  const left=Math.max(0,Math.floor(x-r)), right=Math.min(W*2-1,Math.ceil(x+r));
  const top=Math.max(0,Math.floor(y-r)), bottom=Math.min(H*2-1,Math.ceil(y+r));
  for (let v=top; v<=bottom; v++) {
    for (let u=left; u<=right; u++) {
      const dx=u+0.5-x, dy=v+0.5-y;
      const coverage = clamp(r+0.5-Math.sqrt(dx*dx+dy*dy))*opacity;
      if (!coverage) continue;
      const k=(v*W*2+u)*4;
      for (let i=0; i<3; i++) pixels[k+i] += (color[i]-pixels[k+i])*coverage;
    }
  }
}

function render() {
  pending = false;
  project();
  ctx.setTransform(2,0,0,2,0,0);
  pixels.fill(255);
  let seed = 311;
  const random = () => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) / 4294967296);

  for (let y=0; y<H; y++) {
    for (let x=0; x<W; x++) {
      const j = y*W+x, z = depth[j];
      if (z === -10) continue;
      const fade = clamp((y-317)/135), edge = clamp((x-321)/140);
      const shade = clamp(0.71-0.78*light[j]);
      if (mode === 'points') {
        if (random() > 0.62 || y%2 === 1) continue;
        const scatter = Math.max(edge*edge,fade*fade);
        const burst = random() < 0.064 + scatter*1.15;
        const spread = burst ? 17 + 159*random() : 0.6;
        const px = x + (random()-.45+edge*.26)*spread;
        const py = y + (random()-.5)*spread*.78;
        const radius = (0.41+random()*.57)*(0.35+shade*1.59) * (burst ? 0.55+random() : 1);
        const color = colors[Math.floor(clamp(0.76-shade*.76+random()*.25)*4.99)];
        const opacity = clamp((0.64+random()*.36)*(1-fade)*(burst ? .64 : 1));
        dot(px*2,py*2,radius*2,opacity,color);
      } else {
        const opacity = (1-fade)*(mode==='mesh' ? 0.04 + 0.34*shade : clamp((z+2.2)*.14+.45*shade));
        const start = (y*2*W+x)*8;
        for (let i=0; i<3; i++) {
          const k=start+i, next=k+W*8;
          pixels[k]=pixels[k+4]=pixels[next]=pixels[next+4]=255-(255-colors[2][i])*opacity;
        }
      }
    }
  }
  ctx.putImageData(frame,0,0);
  if (mode === 'mesh') {
    ctx.lineWidth = 0.55;
    ctx.strokeStyle = '#0851e9';
    for (let i=0; i<indices.length; i+=3) {
      const a=indices[i], b=indices[i+1], c=indices[i+2], p=screen;
      const x=Math.round((p[a]+p[b]+p[c])/3), y=Math.round((p[a+1]+p[b+1]+p[c+1])/3);
      if (depth[y*W+x] - (p[a+2]+p[b+2]+p[c+2])/3 > 0.06) continue;
      ctx.globalAlpha = 0.55*clamp((465-y)/120);
      ctx.beginPath();
      ctx.moveTo(p[a],p[a+1]);
      ctx.lineTo(p[b],p[b+1]);
      ctx.lineTo(p[c],p[c+1]);
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  canvas.setAttribute('aria-valuenow', angle);
  canvas.setAttribute('aria-valuetext', angle + ' degrees');
}

function rotate(degrees) {
  angle = Math.round(Math.max(-105,Math.min(105,degrees)));
  if (!pending) requestAnimationFrame(render);
  pending = true;
}

function activate() {
  render();
  viewer.classList.add('ready');
  let drag;
  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, angle };
  });
  canvas.addEventListener('pointermove', e => {
    if (drag) rotate(drag.angle + (e.clientX-drag.x)*240/canvas.clientWidth);
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('keydown', e => {
    const actions = { ArrowLeft: angle-5, ArrowRight: angle+5, ArrowUp: angle+5, ArrowDown: angle-5, Home: -105, End: 105 };
    if (e.key in actions) { e.preventDefault(); rotate(actions[e.key]); }
  });
  viewer.querySelector('[data-reset]').onclick = () => rotate(-64);
  modes.forEach(button => button.onclick = () => {
    mode = button.dataset.mode;
    modes.forEach(el => el.setAttribute('aria-pressed', el === button));
    render();
  });
}

fetch('/assets/scan.bin')
  .then(r => { if (!r.ok) throw new Error('No mesh'); return r.arrayBuffer(); })
  .then(loadMesh).then(activate).catch(() => viewer.classList.remove('ready'));
