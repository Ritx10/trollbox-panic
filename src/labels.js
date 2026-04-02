import * as THREE from 'three';

export function createLabelSprite(text, options = {}) {
  const {
    background = 'rgba(24, 14, 44, 0.85)',
    foreground = '#ffffff',
    border = '#ff8bd1',
    fontSize = 22,
    padding = 12,
  } = options;

  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const font = `bold ${fontSize}px Courier New`;
  context.font = font;
  const metrics = context.measureText(text);
  const width = Math.ceil(metrics.width + padding * 2);
  const height = Math.ceil(fontSize + padding * 2);

  canvas.width = width;
  canvas.height = height;

  context.font = font;
  context.fillStyle = background;
  roundRect(context, 0, 0, width, height, 10);
  context.fill();
  context.strokeStyle = border;
  context.lineWidth = 4;
  context.stroke();
  context.fillStyle = foreground;
  context.textBaseline = 'middle';
  context.fillText(text, padding, height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.NearestFilter;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(width * 0.018, height * 0.018, 1);
  return sprite;
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.lineTo(x + width - radius, y);
  context.quadraticCurveTo(x + width, y, x + width, y + radius);
  context.lineTo(x + width, y + height - radius);
  context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  context.lineTo(x + radius, y + height);
  context.quadraticCurveTo(x, y + height, x, y + height - radius);
  context.lineTo(x, y + radius);
  context.quadraticCurveTo(x, y, x + radius, y);
  context.closePath();
}
