// Tank Battle Game - 坦克大战

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game constants
const TILE_SIZE = 30;
const GRID_WIDTH = canvas.width / TILE_SIZE;
const GRID_HEIGHT = canvas.height / TILE_SIZE;

// Game state
let gameRunning = false;
let score = 0;
let lives = 3;
let level = 1;
let player = null;
let bullets = [];
let enemies = [];
let walls = [];
let base = null;
let keys = {};
let lastShotTime = 0;
let enemySpawnTimer = 0;
let maxEnemies = 4;

// Directions
const UP = { x: 0, y: -1 };
const DOWN = { x: 0, y: 1 };
const LEFT = { x: -1, y: 0 };
const RIGHT = { x: 1, y: 0 };

// Tank class
class Tank {
  constructor(x, y, color, isPlayer = false) {
    this.x = x;
    this.y = y;
    this.width = TILE_SIZE - 2;
    this.height = TILE_SIZE - 2;
    this.color = color;
    this.direction = UP;
    this.speed = isPlayer ? 3 : 2;
    this.isPlayer = isPlayer;
    this.alive = true;
    this.moveTimer = 0;
    this.shootCooldown = isPlayer ? 300 : 1500;
  }

  draw() {
    if (!this.alive) return;
    
    ctx.save();
    ctx.translate(this.x + this.width / 2, this.y + this.height / 2);
    
    // Rotate based on direction
    let angle = 0;
    if (this.direction === RIGHT) angle = Math.PI / 2;
    else if (this.direction === DOWN) angle = Math.PI;
    else if (this.direction === LEFT) angle = -Math.PI / 2;
    ctx.rotate(angle);
    
    // Tank body
    ctx.fillStyle = this.color;
    ctx.fillRect(-this.width / 2, -this.height / 2, this.width, this.height);
    
    // Tank turret
    ctx.fillStyle = this.isPlayer ? '#2ecc71' : '#e74c3c';
    ctx.fillRect(-4, -4, 8, 8);
    
    // Tank barrel
    ctx.fillStyle = this.isPlayer ? '#27ae60' : '#c0392b';
    ctx.fillRect(-3, -this.height / 2 - 5, 6, 10);
    
    // Tank tracks
    ctx.fillStyle = '#333';
    ctx.fillRect(-this.width / 2 - 2, -this.height / 2, 4, this.height);
    ctx.fillRect(this.width / 2 - 2, -this.height / 2, 4, this.height);
    
    ctx.restore();
  }

  move(dir) {
    this.direction = dir;
    const newX = this.x + dir.x * this.speed;
    const newY = this.y + dir.y * this.speed;
    
    // Check boundaries
    if (newX < 0 || newX + this.width > canvas.width ||
        newY < 0 || newY + this.height > canvas.height) {
      return false;
    }
    
    // Check wall collisions
    const newRect = { x: newX, y: newY, width: this.width, height: this.height };
    for (let wall of walls) {
      if (rectCollision(newRect, wall)) {
        return false;
      }
    }
    
    // Check base collision
    if (base && rectCollision(newRect, base)) {
      return false;
    }
    
    // Check other tanks
    if (this.isPlayer) {
      for (let enemy of enemies) {
        if (enemy.alive && rectCollision(newRect, enemy)) {
          return false;
        }
      }
    } else {
      if (player && player.alive && rectCollision(newRect, player)) {
        return false;
      }
      for (let enemy of enemies) {
        if (enemy !== this && enemy.alive && rectCollision(newRect, enemy)) {
          return false;
        }
      }
    }
    
    this.x = newX;
    this.y = newY;
    return true;
  }

  shoot() {
    const now = Date.now();
    if (now - lastShotTime < this.shootCooldown) return;
    
    lastShotTime = now;
    
    const bulletX = this.x + this.width / 2 - 3;
    const bulletY = this.y + this.height / 2 - 3;
    
    bullets.push({
      x: bulletX,
      y: bulletY,
      direction: this.direction,
      speed: 6,
      isPlayerBullet: this.isPlayer,
      alive: true
    });
  }

  update() {
    if (!this.isPlayer) {
      // AI movement
      this.moveTimer--;
      if (this.moveTimer <= 0) {
        this.moveTimer = Math.floor(Math.random() * 60) + 30;
        const dirs = [UP, DOWN, LEFT, RIGHT];
        this.direction = dirs[Math.floor(Math.random() * dirs.length)];
      }
      
      this.move(this.direction);
      
      // Random shooting
      if (Math.random() < 0.02) {
        this.shoot();
      }
    }
  }
}

// Wall class
class Wall {
  constructor(x, y, type = 'brick') {
    this.x = x;
    this.y = y;
    this.width = TILE_SIZE;
    this.height = TILE_SIZE;
    this.type = type;
    this.alive = true;
  }

  draw() {
    if (!this.alive) return;
    
    if (this.type === 'brick') {
      ctx.fillStyle = '#cd6133';
      ctx.fillRect(this.x + 2, this.y + 2, this.width - 4, this.height - 4);
      
      // Brick pattern
      ctx.fillStyle = '#a04000';
      ctx.fillRect(this.x + 4, this.y + 8, this.width - 8, 4);
      ctx.fillRect(this.x + 4, this.y + 18, this.width - 8, 4);
    } else if (this.type === 'steel') {
      ctx.fillStyle = '#bdc3c7';
      ctx.fillRect(this.x + 2, this.y + 2, this.width - 4, this.height - 4);
      
      // Steel pattern
      ctx.fillStyle = '#95a5a6';
      ctx.fillRect(this.x + 8, this.y + 8, this.width - 16, this.height - 16);
    }
  }
}

// Base class
class Base {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.width = TILE_SIZE * 2;
    this.height = TILE_SIZE * 2;
    this.alive = true;
  }

  draw() {
    if (this.alive) {
      ctx.fillStyle = '#3498db';
      ctx.fillRect(this.x, this.y, this.width, this.height);
      
      // Eagle/base symbol
      ctx.fillStyle = '#f1c40f';
      ctx.beginPath();
      ctx.arc(this.x + this.width / 2, this.y + this.height / 2, 15, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Destroyed base
      ctx.fillStyle = '#555';
      ctx.fillRect(this.x, this.y, this.width, this.height);
    }
  }
}

// Collision detection
function rectCollision(rect1, rect2) {
  return rect1.x < rect2.x + rect2.width &&
         rect1.x + rect1.width > rect2.x &&
         rect1.y < rect2.y + rect2.height &&
         rect1.y + rect1.height > rect2.y;
}

// Initialize game
function initGame() {
  score = 0;
  lives = 3;
  level = 1;
  initLevel();
  updateUI();
}

function initLevel() {
  player = new Tank(9 * TILE_SIZE, 18 * TILE_SIZE, '#2ecc71', true);
  bullets = [];
  enemies = [];
  walls = [];
  
  // Create base
  base = new Base(9 * TILE_SIZE, 18 * TILE_SIZE);
  
  // Create walls around base
  const baseWalls = [
    [8, 17], [9, 17], [10, 17], [11, 17],
    [8, 18],           [11, 18],
    [8, 19],           [11, 19],
    [8, 20], [9, 20], [10, 20], [11, 20]
  ];
  
  baseWalls.forEach(([x, y]) => {
    walls.push(new Wall(x * TILE_SIZE, y * TILE_SIZE, 'brick'));
  });
  
  // Create random walls
  for (let i = 0; i < 30; i++) {
    const x = Math.floor(Math.random() * GRID_WIDTH);
    const y = Math.floor(Math.random() * (GRID_HEIGHT - 4));
    
    // Don't place walls too close to player start or base
    if (Math.abs(x - 9) > 3 || Math.abs(y - 18) > 3) {
      const type = Math.random() < 0.2 ? 'steel' : 'brick';
      walls.push(new Wall(x * TILE_SIZE, y * TILE_SIZE, type));
    }
  }
  
  // Spawn initial enemies
  spawnEnemies();
}

function spawnEnemies() {
  const spawnPoints = [
    { x: 0, y: 0 },
    { x: 10 * TILE_SIZE, y: 0 },
    { x: 19 * TILE_SIZE, y: 0 }
  ];
  
  while (enemies.filter(e => e.alive).length < maxEnemies && enemies.length < 20) {
    const spawn = spawnPoints[Math.floor(Math.random() * spawnPoints.length)];
    const enemy = new Tank(spawn.x, spawn.y, '#e74c3c', false);
    
    // Check if spawn point is clear
    let canSpawn = true;
    for (let e of enemies) {
      if (rectCollision(enemy, e)) {
        canSpawn = false;
        break;
      }
    }
    
    if (canSpawn) {
      enemies.push(enemy);
    }
  }
}

function updateBullets() {
  for (let bullet of bullets) {
    if (!bullet.alive) continue;
    
    bullet.x += bullet.direction.x * bullet.speed;
    bullet.y += bullet.direction.y * bullet.speed;
    
    // Check boundaries
    if (bullet.x < 0 || bullet.x > canvas.width ||
        bullet.y < 0 || bullet.y > canvas.height) {
      bullet.alive = false;
      continue;
    }
    
    // Check wall collisions
    for (let wall of walls) {
      if (wall.alive && rectCollision(bullet, wall)) {
        bullet.alive = false;
        if (wall.type === 'brick') {
          wall.alive = false;
        }
        break;
      }
    }
    
    // Check base collision
    if (base.alive && rectCollision(bullet, base)) {
      bullet.alive = false;
      base.alive = false;
      gameOver();
      return;
    }
    
    // Check tank collisions
    if (bullet.isPlayerBullet) {
      for (let enemy of enemies) {
        if (enemy.alive && rectCollision(bullet, enemy)) {
          bullet.alive = false;
          enemy.alive = false;
          score += 100;
          updateUI();
          
          // Check if all enemies defeated
          if (enemies.filter(e => e.alive).length === 0) {
            setTimeout(nextLevel, 1000);
          }
          break;
        }
      }
    } else {
      if (player && player.alive && rectCollision(bullet, player)) {
        bullet.alive = false;
        playerHit();
      }
    }
    
    // Bullet vs bullet collision
    for (let otherBullet of bullets) {
      if (otherBullet !== bullet && otherBullet.alive &&
          otherBullet.isPlayerBullet !== bullet.isPlayerBullet &&
          rectCollision(bullet, otherBullet)) {
        bullet.alive = false;
        otherBullet.alive = false;
        break;
      }
    }
  }
  
  bullets = bullets.filter(b => b.alive);
}

function playerHit() {
  lives--;
  updateUI();
  
  if (lives <= 0) {
    player.alive = false;
    gameOver();
  } else {
    // Reset player position
    player.x = 9 * TILE_SIZE;
    player.y = 18 * TILE_SIZE;
    player.direction = UP;
  }
}

function nextLevel() {
  level++;
  maxEnemies = Math.min(maxEnemies + 1, 8);
  initLevel();
  updateUI();
}

function gameOver() {
  gameRunning = false;
  document.getElementById('finalScore').textContent = score;
  document.getElementById('gameOverScreen').style.display = 'block';
}

function updateUI() {
  document.getElementById('scoreValue').textContent = score;
  document.getElementById('livesValue').textContent = lives;
  document.getElementById('levelValue').textContent = level;
}

function draw() {
  // Clear canvas
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  // Draw grid (subtle)
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 1;
  for (let i = 0; i <= GRID_WIDTH; i++) {
    ctx.beginPath();
    ctx.moveTo(i * TILE_SIZE, 0);
    ctx.lineTo(i * TILE_SIZE, canvas.height);
    ctx.stroke();
  }
  for (let i = 0; i <= GRID_HEIGHT; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * TILE_SIZE);
    ctx.lineTo(canvas.width, i * TILE_SIZE);
    ctx.stroke();
  }
  
  // Draw base
  if (base) base.draw();
  
  // Draw walls
  for (let wall of walls) {
    wall.draw();
  }
  
  // Draw player
  if (player && player.alive) {
    player.draw();
  }
  
  // Draw enemies
  for (let enemy of enemies) {
    if (enemy.alive) {
      enemy.draw();
    }
  }
  
  // Draw bullets
  for (let bullet of bullets) {
    if (bullet.alive) {
      ctx.fillStyle = bullet.isPlayerBullet ? '#f1c40f' : '#e74c3c';
      ctx.beginPath();
      ctx.arc(bullet.x + 3, bullet.y + 3, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function update() {
  if (!gameRunning) return;
  
  // Player movement
  if (keys['ArrowUp'] || keys['w'] || keys['W']) {
    player.move(UP);
  } else if (keys['ArrowDown'] || keys['s'] || keys['S']) {
    player.move(DOWN);
  } else if (keys['ArrowLeft'] || keys['a'] || keys['A']) {
    player.move(LEFT);
  } else if (keys['ArrowRight'] || keys['d'] || keys['D']) {
    player.move(RIGHT);
  }
  
  // Player shooting
  if (keys[' ']) {
    player.shoot();
  }
  
  // Update entities
  player.update();
  for (let enemy of enemies) {
    enemy.update();
  }
  
  updateBullets();
  
  // Spawn more enemies periodically
  enemySpawnTimer++;
  if (enemySpawnTimer > 180 && enemies.filter(e => e.alive).length < maxEnemies) {
    spawnEnemies();
    enemySpawnTimer = 0;
  }
}

function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

// Event listeners
document.addEventListener('keydown', (e) => {
  keys[e.key] = true;
  if (e.key === ' ') {
    e.preventDefault();
  }
});

document.addEventListener('keyup', (e) => {
  keys[e.key] = false;
});

// Start/Restart buttons
document.getElementById('startBtn').addEventListener('click', () => {
  document.getElementById('startScreen').style.display = 'none';
  gameRunning = true;
  initGame();
});

document.getElementById('restartBtn').addEventListener('click', () => {
  document.getElementById('gameOverScreen').style.display = 'none';
  gameRunning = true;
  initGame();
});

// Initial draw
draw();
gameLoop();
