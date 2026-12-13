// Fully local teaching example. No requests are made with the selected file.
const lab = document.querySelector('.lab');
const [original, edited] = lab.querySelectorAll('canvas');
const [first, second] = lab.querySelectorAll('code');
const file = lab.querySelector('input[type="file"]');
const alertText = document.querySelector('[role="alert"]');
const example = '/images/flexmark.webp';
const small = document.createElement('canvas');
small.width = 9;
small.height = 8;
const low = small.getContext('2d', { willReadFrequently: true });
low.imageSmoothingQuality = 'high';

function fingerprint(source) {
  low.drawImage(source, 0, 0, 9, 8);
  const rgba = low.getImageData(0, 0, 9, 8).data;
  const luminance = i => rgba[4*i]*0.299 + rgba[4*i+1]*0.587 + rgba[4*i+2]*0.114;
  const bits = [];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const i = y*9+x;
      bits.push(Number(luminance(i) > luminance(i+1)));
    }
  }
  return bits;
}

function hex(bits) {
  return bits.join('').match(/.{4}/g).map(n => parseInt(n,2).toString(16)).join('');
}

function compare() {
  const effect = lab.querySelector(':checked').value;
  const {width:w, height:h} = original;
  const out = edited.getContext('2d');
  out.save();
  if (effect === 'flip') {
    out.translate(w, 0);
    out.scale(-1, 1);
  }
  if (effect === 'crop') {
    out.drawImage(original, w/4, h/4, w/2, h/2, 0, 0, w, h);
  } else if (effect === 'resize') {
    const scaled = document.createElement('canvas');
    scaled.width = Math.max(1, Math.round(w/8));
    scaled.height = Math.max(1, Math.round(h/8));
    scaled.getContext('2d').drawImage(original, 0, 0, scaled.width, scaled.height);
    out.drawImage(scaled, 0, 0, w, h);
  } else {
    out.drawImage(original, 0, 0);
  }
  out.restore();
  const a = fingerprint(original), b = fingerprint(edited);
  first.textContent = hex(a);
  second.textContent = hex(b);
  const changes = a.map((bit,i) => bit !== b[i]);
  const count = changes.filter(Boolean).length;
  lab.querySelector('output').textContent = count + ' of 64 bits changed';
  lab.querySelector('.bits').replaceChildren(...changes.map(changed => {
    const box = document.createElement('span');
    if (changed) box.className = 'changed';
    return box;
  }));
}

let request = 0;
async function load(url) {
  const id = ++request;
  alertText.textContent = '';
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    if (id !== request) return;
    const ratio = Math.min(1, 1100/Math.max(image.width, image.height));
    for (const canvas of [original,edited]) {
      canvas.width = Math.max(1, Math.round(image.width*ratio));
      canvas.height = Math.max(1, Math.round(image.height*ratio));
    }
    const ctx = original.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, original.width, original.height);
    ctx.drawImage(image, 0, 0, original.width, original.height);
    compare();
    lab.hidden = false;
  } catch {
    if (id === request) alertText.textContent = 'Could not open the photo. Try a JPEG, PNG or WebP image.';
  } finally {
    if (url.startsWith('blob:')) URL.revokeObjectURL(url);
  }
}
lab.querySelector('fieldset').addEventListener('change', compare);
file.addEventListener('change', () => {
  if (file.files[0]) load(URL.createObjectURL(file.files[0]));
});
lab.querySelector('#sample').onclick = () => { file.value = ''; load(example); };
load(example);
