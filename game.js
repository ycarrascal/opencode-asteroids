'use strict';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const W = 800;
const H = 600;
const NORMAL_MAX_SPEED = 260;
const BOOSTED_MAX_SPEED = NORMAL_MAX_SPEED * 2;
const SHIP_SKINS = [
  { id: 'classic', name: 'Clásica', hull: '#fff', thrust: 'rgba(255, 130, 0, 0.85)', boost: 'rgba(85, 223, 255, 0.85)' },
  { id: 'solar', name: 'Solar', hull: '#ffd166', thrust: 'rgba(255, 88, 48, 0.9)', boost: 'rgba(255, 209, 102, 0.9)' },
  { id: 'emerald', name: 'Esmeralda', hull: '#72efb2', thrust: 'rgba(72, 239, 178, 0.9)', boost: 'rgba(114, 239, 178, 0.85)' },
  { id: 'violet', name: 'Violeta', hull: '#c7a0ff', thrust: 'rgba(196, 128, 255, 0.9)', boost: 'rgba(199, 160, 255, 0.85)' },
];
const savedShipSkin = localStorage.getItem('asteroids.shipSkin');
let selectedShipSkinIndex = Math.max(0, SHIP_SKINS.findIndex(skin => skin.id === savedShipSkin));
let shipSkinNoticeTimer = 0;

// ── Input ─────────────────────────────────────────────────────────────────────
const keys = {};
const justPressed = {};

window.addEventListener('keydown', e => {
  justPressed[e.code] = !keys[e.code];
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyC'].includes(e.code))
    e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function pressed(code) {
  const val = justPressed[code];
  justPressed[code] = false;
  return val;
}

// ── Utils ─────────────────────────────────────────────────────────────────────
const wrap  = (v, max) => ((v % max) + max) % max;
const dist  = (a, b)   => Math.hypot(a.x - b.x, a.y - b.y);
const rand  = (min, max) => min + Math.random() * (max - min);
const randInt = (min, max) => Math.floor(rand(min, max + 1));

// ── Bullet ────────────────────────────────────────────────────────────────────
class Bullet {
  constructor(x, y, angle, owner = 'enemy') {
    this.x = x;
    this.y = y;
    this.owner = owner;
    const SPEED = 520;
    this.vx = Math.cos(angle) * SPEED;
    this.vy = Math.sin(angle) * SPEED;
    this.ttl  = 1.1;
    this.radius = 2;
    this.dead = false;
  }

  update(dt) {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
const RADII  = [0, 16, 30, 50];   // por tamaño 1, 2, 3
const SPEEDS = [0, 85, 55, 32];   // velocidad base por tamaño
const POINTS = [0, 100, 50, 20];  // puntos por tamaño

class Asteroid {
  constructor(x, y, size = 3) {
    this.x    = x;
    this.y    = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Polígono irregular
    const n = randInt(8, 13);
    this.verts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt) {
    this.x   = wrap(this.x + this.vx * dt, W);
    this.y   = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split() {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, this.size - 1),
      new Asteroid(this.x, this.y, this.size - 1),
    ];
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(this.verts[0][0], this.verts[0][1]);
    for (let i = 1; i < this.verts.length; i++)
      ctx.lineTo(this.verts[i][0], this.verts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
class Ship {
  constructor() { this.reset(); }

  reset() {
    this.x      = W / 2;
    this.y      = H / 2;
    this.angle  = -Math.PI / 2;
    this.vx     = 0;
    this.vy     = 0;
    this.radius = 12;
    this.speedTimer = 0;
    this.tripleShotTimer = 0;
    this.thrusting     = false;
    this.invincible    = 3;
    this.shootCooldown = 0;
    this.shieldTimer   = 0;
    this.shieldCooldown = 0;
    this.shieldHitCooldown = 0;
    this.dead          = false;
  }

  update(dt) {
    if (this.dead) return;
    if (this.invincible    > 0) this.invincible    -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;
    if (this.speedTimer    > 0) this.speedTimer    -= dt;
    if (this.shieldTimer   > 0) this.shieldTimer   -= dt;
    if (this.shieldCooldown > 0) this.shieldCooldown -= dt;
    if (this.shieldHitCooldown > 0) this.shieldHitCooldown -= dt;
    if (this.tripleShotTimer > 0) this.tripleShotTimer -= dt;
    if (this.speedTimer    < 0) this.speedTimer    = 0;
    if (this.shieldTimer   < 0) this.shieldTimer    = 0;
    if (this.shieldCooldown < 0) this.shieldCooldown = 0;
    if (this.shieldHitCooldown < 0) this.shieldHitCooldown = 0;
    if (this.tripleShotTimer < 0) this.tripleShotTimer = 0;

    const ROT   = 3.5;   // rad/s
    const THRUST = 260 * (this.speedTimer > 0 ? 2 : 1);  // px/s²
    const DRAG   = 0.987;

    if (keys['ArrowLeft'])  this.angle -= ROT * dt;
    if (keys['ArrowRight']) this.angle += ROT * dt;

    this.thrusting = !!keys['ArrowUp'];
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    const speed = Math.hypot(this.vx, this.vy);
    const maxSpeed = this.speedTimer > 0 ? BOOSTED_MAX_SPEED : NORMAL_MAX_SPEED;
    if (speed > maxSpeed) {
      this.vx = (this.vx / speed) * maxSpeed;
      this.vy = (this.vy / speed) * maxSpeed;
    }
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot() {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = 0.2;
    const NOSE = 21;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    if (this.tripleShotTimer > 0) {
      const bullets = [];
      for (const offset of [-8, 0, 8]) {
        const x = ox - Math.sin(this.angle) * offset;
        const y = oy + Math.cos(this.angle) * offset;
        bullets.push(new Bullet(x, y, this.angle, 'player'));
      }
      return bullets;
    }
    return [new Bullet(ox, oy, this.angle, 'player')];
  }

  tryShield() {
    if (this.dead || this.shieldTimer > 0 || this.shieldCooldown > 0) return false;
    this.shieldTimer = 5;
    this.shieldCooldown = 15;
    return true;
  }

  isShieldActive() {
    return this.shieldTimer > 0;
  }

  shieldRadius() {
    return this.radius + 16;
  }

  draw() {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0) return;

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);
    const skin = SHIP_SKINS[selectedShipSkinIndex];
    ctx.strokeStyle = skin.hull;
    ctx.lineWidth   = 1.5;
    ctx.lineJoin    = 'round';

    // Silueta clásica: triángulo con muesca trasera
    ctx.beginPath();
    ctx.moveTo( 20,  0);   // nariz
    ctx.lineTo(-12, -9);   // ala izquierda
    ctx.lineTo( -7,  0);   // muesca trasera
    ctx.lineTo(-12,  9);   // ala derecha
    ctx.closePath();
    ctx.stroke();

    if (this.speedTimer > 0) {
      ctx.beginPath();
      ctx.arc(0, 0, 20 + Math.sin(performance.now() / 80) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = skin.boost;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    if (this.isShieldActive()) {
      ctx.beginPath();
      ctx.arc(0, 0, this.shieldRadius(), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(85, 223, 255, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(85, 223, 255, 0.95)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      ctx.beginPath();
      ctx.moveTo(-8, -4);
      ctx.lineTo(-8 - rand(this.speedTimer > 0 ? 12 : 6, this.speedTimer > 0 ? 26 : 14), 0);
      ctx.lineTo(-8,  4);
      ctx.strokeStyle = this.speedTimer > 0 ? skin.boost : skin.thrust;
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
class Particle {
  constructor(x, y) {
    this.x  = x;
    this.y  = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(30, 130);
    this.vx   = Math.cos(angle) * speed;
    this.vy   = Math.sin(angle) * speed;
    this.life = rand(0.4, 1.1);
    this.ttl  = this.life;
    this.dead = false;
  }

  update(dt) {
    this.x  += this.vx * dt;
    this.y  += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw() {
    const alpha = this.ttl / this.life;
    ctx.strokeStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
  }
}

// ── Power-up Velocidad ────────────────────────────────────────────────────────
class SpeedPowerUp {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 14;
    this.dead = false;
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = '#55dfff';
    ctx.fillStyle = 'rgba(85, 223, 255, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-7, -6);
    ctx.lineTo(1, -6);
    ctx.lineTo(-3, 0);
    ctx.lineTo(6, 0);
    ctx.lineTo(-2, 8);
    ctx.lineTo(1, 0);
    ctx.lineTo(-7, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }
}

class TripleShotPowerUp {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = 14;
    this.dead = false;
  }

  draw() {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = '#ff66cc';
    ctx.fillStyle = 'rgba(255, 102, 204, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    for (const x of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.arc(x, 0, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ff66cc';
      ctx.fill();
    }
    ctx.restore();
  }
}

// ── Estado del juego ──────────────────────────────────────────────────────────
let ship, bullets, asteroids, particles, speedPowerUps, tripleShotPowerUps;
let score, lives, level;
let state;      // 'playing' | 'dead' | 'gameover'
let deadTimer;
let speedPowerUpTimer, tripleShotPowerUpTimer;

function spawnAsteroids(count) {
  const SAFE_DIST = 130;
  for (let i = 0; i < count; i++) {
    let x, y;
    do {
      x = rand(0, W);
      y = rand(0, H);
    } while (Math.hypot(x - W / 2, y - H / 2) < SAFE_DIST);
    asteroids.push(new Asteroid(x, y, 3));
  }
}

function spawnSpeedPowerUp() {
  const SAFE_DIST = 100;
  let x, y;
  do {
    x = rand(40, W - 40);
    y = rand(40, H - 40);
  } while (Math.hypot(x - ship.x, y - ship.y) < SAFE_DIST);
  speedPowerUps.push(new SpeedPowerUp(x, y));
}

function spawnTripleShotPowerUp() {
  const SAFE_DIST = 100;
  let x, y;
  do {
    x = rand(40, W - 40);
    y = rand(40, H - 40);
  } while (Math.hypot(x - ship.x, y - ship.y) < SAFE_DIST);
  tripleShotPowerUps.push(new TripleShotPowerUp(x, y));
}

function initGame() {
  ship          = new Ship();
  bullets   = [];
  asteroids = [];
  particles = [];
  speedPowerUps = [];
  tripleShotPowerUps = [];
  speedPowerUpTimer = rand(10, 15);
  tripleShotPowerUpTimer = rand(15, 20);
  score  = 0;
  lives  = 3;
  level  = 1;
  state  = 'playing';
  spawnAsteroids(4);
}

function nextLevel() {
  level++;
  bullets   = [];
  particles = [];
  speedPowerUps = [];
  tripleShotPowerUps = [];
  speedPowerUpTimer = rand(10, 15);
  tripleShotPowerUpTimer = rand(15, 20);
  ship.reset();
  spawnAsteroids(3 + level);
}

function explode(x, y, count = 8) {
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y));
}

function killShip() {
  explode(ship.x, ship.y, 14);
  ship.dead = true;
  lives--;
  if (lives <= 0) {
    state = 'gameover';
  } else {
    state     = 'dead';
    deadTimer = 2;
  }
}

// ── Update ────────────────────────────────────────────────────────────────────
function update(dt) {
  if (shipSkinNoticeTimer > 0) shipSkinNoticeTimer = Math.max(0, shipSkinNoticeTimer - dt);
  if (pressed('KeyC')) {
    const nextSkinIndex = (selectedShipSkinIndex + 1) % SHIP_SKINS.length;
    localStorage.setItem('asteroids.shipSkin', SHIP_SKINS[nextSkinIndex].id);
    selectedShipSkinIndex = nextSkinIndex;
    shipSkinNoticeTimer = 2.5;
  }

  if (state === 'gameover') {
    if (pressed('Space')) initGame();
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    return;
  }

  if (state === 'dead') {
    deadTimer -= dt;
    if (ship.speedTimer > 0) {
      ship.speedTimer = Math.max(0, ship.speedTimer - dt);
    }
    if (ship.tripleShotTimer > 0) {
      ship.tripleShotTimer = Math.max(0, ship.tripleShotTimer - dt);
    }
    particles.forEach(p => p.update(dt));
    particles = particles.filter(p => !p.dead);
    asteroids.forEach(a => a.update(dt));
    if (deadTimer <= 0) { state = 'playing'; ship.reset(); }
    return;
  }

  // Disparar
  if (pressed('Space')) {
    bullets.push(...ship.tryShoot());
  }
  if (pressed('KeyE')) {
    ship.tryShield();
  }

  ship.update(dt);
  bullets.forEach(b => b.update(dt));
  asteroids.forEach(a => a.update(dt));
  particles.forEach(p => p.update(dt));

  bullets   = bullets.filter(b => !b.dead);
  particles = particles.filter(p => !p.dead);

  // Aparición y recogida del power-up Velocidad
  if (speedPowerUps.length === 0) {
    speedPowerUpTimer -= dt;
    if (speedPowerUpTimer <= 0) {
      spawnSpeedPowerUp();
      speedPowerUpTimer = rand(12, 18);
    }
  }

  if (tripleShotPowerUps.length === 0) {
    tripleShotPowerUpTimer -= dt;
    if (tripleShotPowerUpTimer <= 0) {
      spawnTripleShotPowerUp();
      tripleShotPowerUpTimer = rand(18, 24);
    }
  }

  for (const powerUp of speedPowerUps) {
    if (!powerUp.dead && dist(ship, powerUp) < ship.radius + powerUp.radius) {
      powerUp.dead = true;
      ship.speedTimer = 5;
      explode(powerUp.x, powerUp.y, 10);
    }
  }
  speedPowerUps = speedPowerUps.filter(powerUp => !powerUp.dead);

  for (const powerUp of tripleShotPowerUps) {
    if (!powerUp.dead && dist(ship, powerUp) < ship.radius + powerUp.radius) {
      powerUp.dead = true;
      ship.tripleShotTimer = 5;
      explode(powerUp.x, powerUp.y, 10);
    }
  }
  tripleShotPowerUps = tripleShotPowerUps.filter(powerUp => !powerUp.dead);

  // Bala vs asteroide
  const newAsteroids = [];
  for (const b of bullets) {
    for (const a of asteroids) {
      if (!a.dead && !b.dead && dist(b, a) < a.radius) {
        b.dead = true;
        a.dead = true;
        score += POINTS[a.size];
        explode(a.x, a.y, a.size * 5);
        newAsteroids.push(...a.split());
      }
    }
  }
  asteroids = asteroids.filter(a => !a.dead).concat(newAsteroids);
  bullets   = bullets.filter(b => !b.dead);

  // Escudo vs proyectil enemigo
  if (ship.isShieldActive()) {
    for (const b of bullets) {
      if (b.owner === 'enemy' && dist(ship, b) < ship.shieldRadius() + b.radius) {
        b.dead = true;
        if (ship.shieldHitCooldown <= 0) {
          explode(b.x, b.y, 5);
          ship.shieldHitCooldown = 0.3;
        }
      }
    }
    bullets = bullets.filter(b => !b.dead);
  }

  // Nave vs asteroide
  if (ship.invincible <= 0) {
    for (const a of asteroids) {
      if (ship.isShieldActive() && dist(ship, a) < ship.shieldRadius() + a.radius * 0.82) {
        if (ship.shieldHitCooldown <= 0) {
          explode(ship.x, ship.y, 6);
          ship.shieldHitCooldown = 0.3;
        }
      } else if (!ship.isShieldActive() && dist(ship, a) < ship.radius + a.radius * 0.82) {
        killShip();
        break;
      }
    }
  }

  // Nivel completado
  if (asteroids.length === 0) nextLevel();
}

// ── Draw ──────────────────────────────────────────────────────────────────────
function drawLifeIcon(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth   = 1.2;
  ctx.lineJoin    = 'round';
  ctx.beginPath();
  ctx.moveTo( 9,  0);
  ctx.lineTo(-6, -5);
  ctx.lineTo(-3,  0);
  ctx.lineTo(-6,  5);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function drawHUD() {
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';

  ctx.textAlign = 'left';
  ctx.fillText(`SCORE  ${score}`, 14, 26);

  ctx.textAlign = 'center';
  ctx.fillText(`NIVEL ${level}`, W / 2, 26);
  let statusY = 46;
  if (ship.speedTimer > 0) {
    ctx.fillStyle = '#55dfff';
    ctx.fillText(`VELOCIDAD  ${ship.speedTimer.toFixed(1)} s`, W / 2, statusY);
    statusY += 20;
  }
  if (ship.shieldTimer > 0) {
    ctx.fillStyle = '#55dfff';
    ctx.fillText(`ESCUDO  ${ship.shieldTimer.toFixed(1)} s`, W / 2, statusY);
    statusY += 20;
  } else if (ship.shieldCooldown > 0) {
    ctx.fillStyle = 'rgba(85, 223, 255, 0.65)';
    ctx.fillText(`ESCUDO RECARGA  ${ship.shieldCooldown.toFixed(1)} s`, W / 2, statusY);
    statusY += 20;
  }

  if (ship.tripleShotTimer > 0) {
    ctx.fillStyle = '#ff66cc';
    ctx.fillText(`TRIPLE DISPARO  ${ship.tripleShotTimer.toFixed(1)} s`, W / 2, statusY);
  }

  if (shipSkinNoticeTimer > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = SHIP_SKINS[selectedShipSkinIndex].hull;
    ctx.fillText(`NAVE: ${SHIP_SKINS[selectedShipSkinIndex].name}`, 14, 46);
  }

  for (let i = 0; i < lives; i++)
    drawLifeIcon(W - 16 - i * 22, 18);

}

function drawOverlay(title, sub) {
  ctx.textAlign   = 'center';
  ctx.fillStyle   = '#fff';
  ctx.font        = 'bold 46px monospace';
  ctx.fillText(title, W / 2, H / 2 - 18);
  ctx.font        = '18px monospace';
  ctx.fillStyle   = 'rgba(255,255,255,0.65)';
  ctx.fillText(sub, W / 2, H / 2 + 22);
}

function draw() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  particles.forEach(p => p.draw());
  asteroids.forEach(a => a.draw());
  bullets.forEach(b => b.draw());
  speedPowerUps.forEach(powerUp => powerUp.draw());
  tripleShotPowerUps.forEach(powerUp => powerUp.draw());
  ship.draw();

  drawHUD();

  if (state === 'gameover')
    drawOverlay('GAME OVER', `PUNTAJE: ${score}   —   ESPACIO PARA REINICIAR`);
}

// ── Loop principal ────────────────────────────────────────────────────────────
let lastTime = null;

function loop(ts) {
  const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

initGame();
requestAnimationFrame(loop);
