import * as THREE from 'three';
import { createLabelSprite } from './labels.js';
import { createSpacetimeBridge } from './spacetime.js';

const WORLD_VERSION = 1;
const SEGMENT_WIDTH = 22;
const SEGMENT_BUFFER_AHEAD = 7;
const SEGMENT_BUFFER_BEHIND = 2;
const GHOST_LIMIT_NEAR_START = 4;
const GHOST_LIMIT_DEFAULT = 8;
const STORAGE_KEY_BEST = 'trollbox-panic.best-score';
const GRAVITY = -34;
const MOVE_SPEED = 10;
const JUMP_SPEED = 14;
const PLAYER_SIZE = { width: 1.2, height: 2.2 };

const ui = {
  score: document.querySelector('#score'),
  best: document.querySelector('#best'),
  deaths: document.querySelector('#deaths'),
  ghostCount: document.querySelector('#ghost-count'),
  status: document.querySelector('#status'),
  message: document.querySelector('#message'),
};

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x120f24);

const aspect = window.innerWidth / window.innerHeight;
const cameraSize = 11;
const camera = new THREE.OrthographicCamera(
  -cameraSize * aspect,
  cameraSize * aspect,
  cameraSize,
  -cameraSize,
  0.1,
  100
);
camera.position.set(0, 4, 20);
camera.lookAt(0, 2, 0);

scene.add(new THREE.AmbientLight(0xffffff, 1.25));

const rimLight = new THREE.DirectionalLight(0xff9fd6, 2.4);
rimLight.position.set(-8, 12, 10);
scene.add(rimLight);

const fillLight = new THREE.DirectionalLight(0x7de2ff, 1.1);
fillLight.position.set(8, 6, 8);
scene.add(fillLight);

const platforms = [];
const hazards = [];
const activeSegments = new Map();

const keys = new Set();
const justPressed = new Set();
let lastTime = performance.now();
let deaths = 0;
let maxDistance = 0;
let currentScore = 0;
let localBest = Number(localStorage.getItem(STORAGE_KEY_BEST) ?? 0);
let messageTimer = 4;
let socialBridge;

ui.best.textContent = String(localBest);

const player = createCharacter({
  bodyColor: 0x75ffbf,
  accentColor: 0xff76c5,
  faceColor: 0x221533,
  eyeColor: 0x111111,
});
player.group.position.set(0, 2.5, 0);
scene.add(player.group);

const playerState = {
  x: 0,
  y: 2.5,
  vx: 0,
  vy: 0,
  grounded: false,
  alive: true,
};

const ghostStates = [];

window.addEventListener('keydown', (event) => {
  if (!keys.has(event.code)) justPressed.add(event.code);
  keys.add(event.code);
  if (event.code === 'KeyR') restartRun('OKAY LET US TRY THAT AGAIN');
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
});

window.addEventListener('resize', () => {
  const aspectRatio = window.innerWidth / window.innerHeight;
  camera.left = -cameraSize * aspectRatio;
  camera.right = cameraSize * aspectRatio;
  camera.top = cameraSize;
  camera.bottom = -cameraSize;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

init();

async function init() {
  socialBridge = await createSpacetimeBridge({
    onStatus: (status) => {
      ui.status.textContent = status;
    },
    onGhosts: (ghosts) => syncLiveGhosts(ghosts),
  });

  buildInitialSegments();
  createMockGhosts();
  requestAnimationFrame(loop);
}

function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.033);
  lastTime = now;

  updatePlayer(dt);
  updateCharacterPose(player, dt, playerState);
  updateWorldAroundPlayer();
  updateGhosts(dt, now * 0.001);
  updateCamera(dt);
  updateUI(dt);
  publishPresence();

  renderer.render(scene, camera);
  justPressed.clear();
  requestAnimationFrame(loop);
}

function updatePlayer(dt) {
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  const wantsJump =
    justPressed.has('Space') || justPressed.has('ArrowUp') || justPressed.has('KeyW');

  const horizontal = Number(right) - Number(left);
  playerState.vx = horizontal * MOVE_SPEED;

  if (wantsJump && playerState.grounded) {
    playerState.vy = JUMP_SPEED;
    playerState.grounded = false;
    showMessage('THE JUMP BUTTON IS PROBABLY FINE');
  }

  playerState.vy += GRAVITY * dt;
  playerState.x += playerState.vx * dt;

  resolveHorizontalCollisions();

  playerState.y += playerState.vy * dt;
  playerState.grounded = false;
  resolveVerticalCollisions();

  if (intersectsHazard()) {
    endRun('A VERY FRIENDLY SPIKE SAYS HELLO');
    return;
  }

  if (playerState.y < -8) {
    endRun('THE FLOOR DISAGREED WITH YOU');
    return;
  }

  maxDistance = Math.max(maxDistance, playerState.x);
  currentScore = Math.max(0, Math.floor(maxDistance * 10));

  player.group.position.set(playerState.x, playerState.y, 0);
}

function resolveHorizontalCollisions() {
  const box = getPlayerBounds();
  for (const platform of platforms) {
    if (!intersects(box, platform.bounds)) continue;
    if (playerState.vx > 0) {
      playerState.x = platform.bounds.minX - PLAYER_SIZE.width * 0.5;
    } else if (playerState.vx < 0) {
      playerState.x = platform.bounds.maxX + PLAYER_SIZE.width * 0.5;
    }
  }
}

function resolveVerticalCollisions() {
  const box = getPlayerBounds();
  for (const platform of platforms) {
    if (!intersects(box, platform.bounds)) continue;
    const previousBottom = box.minY - playerState.vy * 0.016;
    if (playerState.vy <= 0 && previousBottom >= platform.bounds.maxY - 0.35) {
      playerState.y = platform.bounds.maxY + PLAYER_SIZE.height * 0.5;
      playerState.vy = 0;
      playerState.grounded = true;
      return;
    }
    if (playerState.vy > 0) {
      playerState.y = platform.bounds.minY - PLAYER_SIZE.height * 0.5;
      playerState.vy = 0;
    }
  }
}

function updateCamera(dt) {
  const targetX = Math.max(0, playerState.x + 5.5);
  camera.position.x += (targetX - camera.position.x) * Math.min(1, dt * 4);
}

function updateUI(dt) {
  ui.score.textContent = String(currentScore);
  ui.best.textContent = String(localBest);
  ui.deaths.textContent = String(deaths);
  const ghostBudget = playerState.x < 20 ? GHOST_LIMIT_NEAR_START : GHOST_LIMIT_DEFAULT;
  ui.ghostCount.textContent = String(Math.min(ghostBudget, ghostStates.length));

  messageTimer -= dt;
  if (messageTimer <= 0) {
    ui.message.textContent = 'WELCOME TO THE NICE SAFE RUN';
  }
}

function publishPresence() {
  socialBridge?.publishPresence({
    worldVersion: WORLD_VERSION,
    segmentIndex: Math.floor(playerState.x / SEGMENT_WIDTH),
    x: Number(playerState.x.toFixed(3)),
    y: Number(playerState.y.toFixed(3)),
    isAlive: playerState.alive,
    displayName: 'You',
  });
}

function updateWorldAroundPlayer() {
  const currentSegment = Math.floor(playerState.x / SEGMENT_WIDTH);
  for (let index = currentSegment - SEGMENT_BUFFER_BEHIND; index <= currentSegment + SEGMENT_BUFFER_AHEAD; index += 1) {
    if (!activeSegments.has(index)) {
      activeSegments.set(index, buildSegment(index));
    }
  }

  for (const [index, segment] of activeSegments) {
    if (index < currentSegment - SEGMENT_BUFFER_BEHIND || index > currentSegment + SEGMENT_BUFFER_AHEAD) {
      segment.dispose();
      activeSegments.delete(index);
    }
  }
}

function buildInitialSegments() {
  for (let index = -1; index <= 5; index += 1) {
    activeSegments.set(index, buildSegment(index));
  }
}

function buildSegment(segmentIndex) {
  const objects = [];
  const segmentX = segmentIndex * SEGMENT_WIDTH;
  const baseY = -1.5 + Math.floor(hash01(segmentIndex + 13) * 3) * 0.75;
  const platformCount = segmentIndex <= 0 ? 1 : 1 + Math.floor(hash01(segmentIndex + 31) * 2);

  for (let i = 0; i < platformCount; i += 1) {
    const width = 8 + Math.floor(hash01(segmentIndex * 11 + i * 17) * 5);
    const offset = i === 0 ? 1 : 8 + Math.floor(hash01(segmentIndex * 19 + i) * 8);
    const height = 1.5;
    const y = baseY + i * 1.75;
    const x = segmentX + offset;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(width, height, 3),
      new THREE.MeshStandardMaterial({ color: i === 0 ? 0x6040ff : 0x8f7bff, flatShading: true })
    );
    mesh.position.set(x, y, 0);
    scene.add(mesh);

    const entry = {
      mesh,
      bounds: {
        minX: x - width * 0.5,
        maxX: x + width * 0.5,
        minY: y - height * 0.5,
        maxY: y + height * 0.5,
      },
    };
    platforms.push(entry);
    objects.push(() => {
      removeEntry(platforms, entry);
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    });

    if (segmentIndex > 0 && hash01(segmentIndex * 23 + i * 5) > 0.72) {
      const spikeX = x + width * 0.25;
      const spike = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 1.1, 1.1),
        new THREE.MeshStandardMaterial({ color: 0xff6b8a, transparent: true, opacity: 0.5 })
      );
      spike.position.set(spikeX, y + height * 0.5 + 0.55, 0);
      scene.add(spike);
      const hazard = {
        mesh: spike,
        bounds: {
          minX: spikeX - 0.6,
          maxX: spikeX + 0.6,
          minY: y + height * 0.5,
          maxY: y + height * 0.5 + 1.1,
        },
      };
      hazards.push(hazard);
      objects.push(() => {
        removeEntry(hazards, hazard);
        scene.remove(spike);
        spike.geometry.dispose();
        spike.material.dispose();
      });
    }
  }

  if (segmentIndex >= 0) {
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1, 3, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xffd166 })
    );
    sign.position.set(segmentX + 4, baseY + 3, -1.6);
    scene.add(sign);
    objects.push(() => {
      scene.remove(sign);
      sign.geometry.dispose();
      sign.material.dispose();
    });
  }

  return {
    dispose() {
      for (const cleanup of objects) cleanup();
    },
  };
}

function createMockGhosts() {
  const names = ['Milo', 'Nina', 'Koko', 'Bibi', 'Poff', 'Lumi', 'Tata', 'Gigi'];
  names.forEach((name, index) => {
    const ghost = createGhostCharacter(name, index);
    ghostStates.push(ghost);
  });
}

function syncLiveGhosts(liveGhosts) {
  if (!Array.isArray(liveGhosts) || liveGhosts.length === 0) return;

  for (const ghost of ghostStates) {
    ghost.seen = false;
  }

  for (const row of liveGhosts.slice(0, 16)) {
    let ghost = ghostStates.find((entry) => entry.id === row.id);
    if (!ghost) {
      ghost = createGhostCharacter(row.displayName ?? 'Ghost', ghostStates.length, row.id);
      ghostStates.push(ghost);
    }
    ghost.targetX = row.x ?? 0;
    ghost.targetY = row.y ?? 0;
    ghost.seen = true;
  }
}

function updateGhosts(dt, time) {
  const ghostBudget = playerState.x < 20 ? GHOST_LIMIT_NEAR_START : GHOST_LIMIT_DEFAULT;
  const currentSegment = Math.floor(playerState.x / SEGMENT_WIDTH);

  const visibleGhosts = ghostStates
    .map((ghost) => ({
      ghost,
      distance: Math.abs((ghost.targetX ?? ghost.x) - playerState.x),
      segmentDistance: Math.abs(Math.floor((ghost.targetX ?? ghost.x) / SEGMENT_WIDTH) - currentSegment),
    }))
    .sort((a, b) => a.segmentDistance - b.segmentDistance || a.distance - b.distance)
    .slice(0, ghostBudget);

  const active = new Set(visibleGhosts.map((entry) => entry.ghost));
  for (const ghost of ghostStates) {
    ghost.group.visible = active.has(ghost);
    if (!ghost.group.visible) continue;

    if (!ghost.seen) {
      ghost.targetX = Math.max(0, playerState.x - 10 + Math.sin(time * 0.8 + ghost.seed) * 7 + ghost.seed * 1.6);
      ghost.targetY = 2 + Math.abs(Math.sin(time * 2.2 + ghost.seed)) * 4;
    }

    ghost.x += ((ghost.targetX ?? ghost.x) - ghost.x) * Math.min(1, dt * 6);
    ghost.y += ((ghost.targetY ?? ghost.y) - ghost.y) * Math.min(1, dt * 6);
    ghost.group.position.set(ghost.x, ghost.y, -0.5);
    updateCharacterPose(ghost, dt, {
      vx: ghost.targetX > ghost.x ? 3 : -3,
      vy: Math.sin(time * 4 + ghost.seed) * 2,
      grounded: ghost.y <= 2.1,
    });
  }
}

function createGhostCharacter(name, seed, id = `mock-${seed}`) {
  const ghost = createCharacter(
    {
      bodyColor: 0x9ccfff,
      accentColor: 0xf6a7ff,
      faceColor: 0x221533,
      eyeColor: 0x111111,
      opacity: 0.45,
    },
    true
  );
  const label = createLabelSprite(name, {
    background: 'rgba(16, 18, 44, 0.7)',
    border: '#7de2ff',
  });
  label.position.set(0, 2.8, 0);
  ghost.group.add(label);
  scene.add(ghost.group);
  return {
    ...ghost,
    id,
    seed,
    displayName: name,
    x: 0,
    y: 2,
    targetX: 0,
    targetY: 2,
    seen: false,
  };
}

function createCharacter(colors, translucent = false) {
  const root = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({
    color: colors.bodyColor,
    flatShading: true,
    transparent: translucent,
    opacity: colors.opacity ?? 1,
  });
  const accentMaterial = new THREE.MeshStandardMaterial({
    color: colors.accentColor,
    flatShading: true,
    transparent: translucent,
    opacity: colors.opacity ?? 1,
  });
  const faceMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff7fb,
    flatShading: true,
    transparent: translucent,
    opacity: colors.opacity ?? 1,
  });
  const eyeMaterial = new THREE.MeshStandardMaterial({
    color: colors.eyeColor,
    flatShading: true,
    transparent: translucent,
    opacity: colors.opacity ?? 1,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 0.9), material);
  body.position.y = 1.05;
  root.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.58, 16, 12), faceMaterial);
  head.position.set(0, 2.02, 0);
  root.add(head);

  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), eyeMaterial);
  leftEye.position.set(-0.18, 2.08, 0.5);
  root.add(leftEye);

  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), eyeMaterial);
  rightEye.position.set(0.18, 2.08, 0.5);
  root.add(rightEye);

  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.8, 6), accentMaterial);
  hat.position.set(0, 2.78, 0);
  hat.rotation.z = -0.12;
  root.add(hat);

  const feet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.8), accentMaterial);
  feet.position.set(0, 0.18, 0);
  root.add(feet);

  const shadow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.72, 0.08, 18),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: translucent ? 0.18 : 0.22 })
  );
  shadow.rotation.x = Math.PI * 0.5;
  shadow.position.set(0, -0.02, -0.4);
  root.add(shadow);

  return {
    group: root,
    body,
    head,
    hat,
    feet,
    shadow,
    blinkTimer: Math.random() * 2,
  };
}

function updateCharacterPose(character, dt, motion) {
  character.blinkTimer -= dt;
  const blink = character.blinkTimer <= 0 && character.blinkTimer > -0.12;
  if (character.blinkTimer <= -1.4) {
    character.blinkTimer = 1.6 + Math.random() * 2.4;
  }

  const bob = Math.sin(performance.now() * 0.01 + character.group.position.x) * 0.04;
  character.head.scale.y = blink ? 0.14 : 1;
  character.head.position.y = 2.02 + bob;
  character.body.rotation.z = THREE.MathUtils.clamp(-motion.vx * 0.02, -0.18, 0.18);
  character.hat.rotation.z = -0.12 - motion.vx * 0.01;
  character.feet.scale.x = motion.grounded ? 1 + Math.min(Math.abs(motion.vx) * 0.01, 0.18) : 0.92;
  character.shadow.scale.setScalar(motion.grounded ? 1 : 0.8);
}

function getPlayerBounds() {
  return {
    minX: playerState.x - PLAYER_SIZE.width * 0.5,
    maxX: playerState.x + PLAYER_SIZE.width * 0.5,
    minY: playerState.y - PLAYER_SIZE.height * 0.5,
    maxY: playerState.y + PLAYER_SIZE.height * 0.5,
  };
}

function intersectsHazard() {
  const box = getPlayerBounds();
  return hazards.some((hazard) => intersects(box, hazard.bounds));
}

function intersects(a, b) {
  return a.maxX > b.minX && a.minX < b.maxX && a.maxY > b.minY && a.minY < b.maxY;
}

function endRun(message) {
  deaths += 1;
  localBest = Math.max(localBest, currentScore);
  localStorage.setItem(STORAGE_KEY_BEST, String(localBest));
  socialBridge?.submitRun({
    worldVersion: WORLD_VERSION,
    score: currentScore,
    distance: Math.floor(maxDistance),
    deaths,
  });
  restartRun(message);
}

function restartRun(message) {
  showMessage(message);
  playerState.x = 0;
  playerState.y = 2.5;
  playerState.vx = 0;
  playerState.vy = 0;
  playerState.grounded = false;
  maxDistance = 0;
  currentScore = 0;
}

function showMessage(text) {
  ui.message.textContent = text;
  messageTimer = 2.2;
}

function hash01(value) {
  const x = Math.sin(value * 127.1 + WORLD_VERSION * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function removeEntry(list, target) {
  const index = list.indexOf(target);
  if (index >= 0) list.splice(index, 1);
}
