// 游戏配置
const CONFIG = {
    TANK_SIZE: 30,
    BULLET_SIZE: 6,
    BULLET_SPEED: 8,
    PLAYER_SPEED: 4,
    ENEMY_SPEED: 2,
    MAX_ENEMIES: 5,
    TOTAL_ENEMIES: 10
};

// 游戏状态
let gameState = {
    running: false,
    paused: false,
    playerScore: 0,
    enemyScore: 0,
    remainingEnemies: CONFIG.TOTAL_ENEMIES
};

// 获取Canvas和Context
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// 游戏对象
let player = null;
let enemies = [];
let bullets = [];
let walls = [];

// 方向枚举
const Direction = {
    UP: 0,
    RIGHT: 1,
    DOWN: 2,
    LEFT: 3
};

// 坦克类
class Tank {
    constructor(x, y, isPlayer = false) {
        this.x = x;
        this.y = y;
        this.width = CONFIG.TANK_SIZE;
        this.height = CONFIG.TANK_SIZE;
        this.direction = Direction.UP;
        this.speed = isPlayer ? CONFIG.PLAYER_SPEED : CONFIG.ENEMY_SPEED;
        this.isPlayer = isPlayer;
        this.color = isPlayer ? '#00ff88' : '#ff4444';
        this.lastShot = 0;
        this.shootCooldown = isPlayer ? 300 : 1500;
        this.directionChangeTimer = 0;
    }

    draw() {
        ctx.save();
        ctx.translate(this.x + this.width / 2, this.y + this.height / 2);

        // 旋转画布
        const angles = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
        ctx.rotate(angles[this.direction]);

        // 绘制坦克身体
        ctx.fillStyle = this.color;
        ctx.fillRect(-this.width / 2 + 2, -this.height / 2 + 2,
                     this.width - 4, this.height - 4);

        // 绘制履带
        ctx.fillStyle = this.isPlayer ? '#00aa55' : '#aa2222';
        ctx.fillRect(-this.width / 2, -this.height / 2, 6, this.height);
        ctx.fillRect(this.width / 2 - 6, -this.height / 2, 6, this.height);

        // 绘制炮管
        ctx.fillStyle = this.isPlayer ? '#00cc77' : '#cc3333';
        ctx.fillRect(-3, -this.height / 2 - 10, 6, 12);

        // 绘制炮塔
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    move(direction) {
        this.direction = direction;

        const oldX = this.x;
        const oldY = this.y;

        switch (direction) {
            case Direction.UP:
                this.y -= this.speed;
                break;
            case Direction.RIGHT:
                this.x += this.speed;
                break;
            case Direction.DOWN:
                this.y += this.speed;
                break;
            case Direction.LEFT:
                this.x -= this.speed;
                break;
        }

        // 边界检查
        this.x = Math.max(0, Math.min(canvas.width - this.width, this.x));
        this.y = Math.max(0, Math.min(canvas.height - this.height, this.y));

        // 墙壁碰撞检测
        if (this.checkWallCollision()) {
            this.x = oldX;
            this.y = oldY;
        }
    }

    checkWallCollision() {
        for (let wall of walls) {
            if (this.x < wall.x + wall.width &&
                this.x + this.width > wall.x &&
                this.y < wall.y + wall.height &&
                this.y + this.height > wall.y) {
                return true;
            }
        }
        return false;
    }

    shoot() {
        const now = Date.now();
        if (now - this.lastShot < this.shootCooldown) return null;

        this.lastShot = now;

        let bulletX, bulletY, dx, dy;

        switch (this.direction) {
            case Direction.UP:
                bulletX = this.x + this.width / 2 - CONFIG.BULLET_SIZE / 2;
                bulletY = this.y - CONFIG.BULLET_SIZE;
                dx = 0;
                dy = -CONFIG.BULLET_SPEED;
                break;
            case Direction.RIGHT:
                bulletX = this.x + this.width;
                bulletY = this.y + this.height / 2 - CONFIG.BULLET_SIZE / 2;
                dx = CONFIG.BULLET_SPEED;
                dy = 0;
                break;
            case Direction.DOWN:
                bulletX = this.x + this.width / 2 - CONFIG.BULLET_SIZE / 2;
                bulletY = this.y + this.height;
                dx = 0;
                dy = CONFIG.BULLET_SPEED;
                break;
            case Direction.LEFT:
                bulletX = this.x - CONFIG.BULLET_SIZE;
                bulletY = this.y + this.height / 2 - CONFIG.BULLET_SIZE / 2;
                dx = -CONFIG.BULLET_SPEED;
                dy = 0;
                break;
        }

        return new Bullet(bulletX, bulletY, dx, dy, this.isPlayer);
    }

    // 敌人AI移动
    aiMove() {
        this.directionChangeTimer--;

        if (this.directionChangeTimer <= 0) {
            this.directionChangeTimer = Math.random() * 60 + 30;
            this.direction = Math.floor(Math.random() * 4);
        }

        // 10%概率向玩家方向移动
        if (Math.random() < 0.1 && player) {
            const dx = player.x - this.x;
            const dy = player.y - this.y;

            if (Math.abs(dx) > Math.abs(dy)) {
                this.direction = dx > 0 ? Direction.RIGHT : Direction.LEFT;
            } else {
                this.direction = dy > 0 ? Direction.DOWN : Direction.UP;
            }
        }

        this.move(this.direction);

        // 随机射击
        if (Math.random() < 0.02) {
            const bullet = this.shoot();
            if (bullet) bullets.push(bullet);
        }
    }
}

// 子弹类
class Bullet {
    constructor(x, y, dx, dy, fromPlayer) {
        this.x = x;
        this.y = y;
        this.width = CONFIG.BULLET_SIZE;
        this.height = CONFIG.BULLET_SIZE;
        this.dx = dx;
        this.dy = dy;
        this.fromPlayer = fromPlayer;
        this.color = fromPlayer ? '#ffff00' : '#ff8800';
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x + this.width / 2, this.y + this.height / 2,
                this.width / 2, 0, Math.PI * 2);
        ctx.fill();

        // 添加发光效果
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fill();
        ctx.shadowBlur = 0;
    }

    update() {
        this.x += this.dx;
        this.y += this.dy;
    }

    isOutOfBounds() {
        return this.x < 0 || this.x > canvas.width ||
               this.y < 0 || this.y > canvas.height;
    }

    checkWallCollision() {
        for (let i = walls.length - 1; i >= 0; i--) {
            const wall = walls[i];
            if (this.x < wall.x + wall.width &&
                this.x + this.width > wall.x &&
                this.y < wall.y + wall.height &&
                this.y + this.height > wall.y) {
                // 摧毁砖墙
                if (wall.destroyable) {
                    walls.splice(i, 1);
                }
                return true;
            }
        }
        return false;
    }
}

// 创建地图墙壁
function createWalls() {
    walls = [];

    // 底部基地墙
    walls.push({ x: 280, y: 580, width: 80, height: 20, destroyable: false });
    walls.push({ x: 280, y: 560, width: 20, height: 20, destroyable: false });
    walls.push({ x: 340, y: 560, width: 20, height: 20, destroyable: false });

    // 随机砖墙
    const brickPositions = [
        [80, 80], [200, 80], [400, 80], [520, 80],
        [80, 200], [160, 200], [320, 200], [480, 200], [560, 200],
        [120, 320], [280, 320], [440, 320], [520, 320],
        [80, 440], [240, 440], [400, 440], [560, 440],
        [160, 480], [320, 480], [480, 480]
    ];

    brickPositions.forEach(([x, y]) => {
        walls.push({ x, y, width: 40, height: 40, destroyable: true });
    });
}

// 初始化游戏
function initGame() {
    player = new Tank(300, 550, true);
    enemies = [];
    bullets = [];
    createWalls();

    gameState.playerScore = 0;
    gameState.enemyScore = 0;
    gameState.remainingEnemies = CONFIG.TOTAL_ENEMIES;

    updateScoreBoard();
}

// 生成敌人
function spawnEnemy() {
    if (enemies.length < CONFIG.MAX_ENEMIES && gameState.remainingEnemies > enemies.length) {
        const spawnPoints = [
            { x: 20, y: 20 },
            { x: 300, y: 20 },
            { x: 580, y: 20 }
        ];
        const spawn = spawnPoints[Math.floor(Math.random() * spawnPoints.length)];
        enemies.push(new Tank(spawn.x, spawn.y, false));
    }
}

// 更新分数板
function updateScoreBoard() {
    document.getElementById('playerScore').textContent = gameState.playerScore;
    document.getElementById('enemyScore').textContent = gameState.enemyScore;
    document.getElementById('remainingEnemies').textContent = gameState.remainingEnemies;
}

// 检测坦克碰撞
function checkTankCollision(tank1, tank2) {
    return tank1.x < tank2.x + tank2.width &&
           tank1.x + tank1.width > tank2.x &&
           tank1.y < tank2.y + tank2.height &&
           tank1.y + tank1.height > tank2.y;
}

// 游戏主循环
function gameLoop() {
    if (!gameState.running || gameState.paused) {
        requestAnimationFrame(gameLoop);
        return;
    }

    // 清空画布
    ctx.fillStyle = '#0d0d0d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 绘制网格
    ctx.strokeStyle = 'rgba(0, 255, 136, 0.1)';
    ctx.lineWidth = 1;
    for (let i = 0; i < canvas.width; i += 40) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, canvas.height);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(canvas.width, i);
        ctx.stroke();
    }

    // 绘制墙壁
    walls.forEach(wall => {
        ctx.fillStyle = wall.destroyable ? '#8B4513' : '#666';
        ctx.fillRect(wall.x, wall.y, wall.width, wall.height);

        // 砖墙纹理
        if (wall.destroyable) {
            ctx.strokeStyle = '#5D2E0C';
            ctx.lineWidth = 2;
            ctx.strokeRect(wall.x, wall.y, wall.width, wall.height);
            ctx.beginPath();
            ctx.moveTo(wall.x, wall.y + wall.height / 2);
            ctx.lineTo(wall.x + wall.width, wall.y + wall.height / 2);
            ctx.moveTo(wall.x + wall.width / 2, wall.y);
            ctx.lineTo(wall.x + wall.width / 2, wall.y + wall.height / 2);
            ctx.moveTo(wall.x + wall.width / 4, wall.y + wall.height / 2);
            ctx.lineTo(wall.x + wall.width / 4, wall.y + wall.height);
            ctx.stroke();
        } else {
            // 钢墙效果
            ctx.fillStyle = '#888';
            ctx.fillRect(wall.x + 2, wall.y + 2, wall.width - 4, wall.height - 4);
        }
    });

    // 绘制基地
    ctx.fillStyle = '#ffcc00';
    ctx.beginPath();
    ctx.moveTo(300, 600);
    ctx.lineTo(340, 600);
    ctx.lineTo(340, 580);
    ctx.lineTo(300, 580);
    ctx.closePath();
    ctx.fill();

    // 更新和绘制敌人
    enemies.forEach(enemy => enemy.aiMove());
    enemies = enemies.filter(enemy => {
        enemy.draw();

        // 敌人碰撞检测
        for (let i = enemies.indexOf(enemy) + 1; i < enemies.length; i++) {
            if (checkTankCollision(enemy, enemies[i])) {
                enemy.x = Math.max(0, Math.min(canvas.width - enemy.width, enemy.x + (Math.random() - 0.5) * 20));
                enemy.y = Math.max(0, Math.min(canvas.height - enemy.height, enemy.y + (Math.random() - 0.5) * 20));
            }
        }

        return true;
    });

    // 绘制玩家
    if (player) {
        player.draw();
    }

    // 更新和绘制子弹
    bullets = bullets.filter(bullet => {
        bullet.update();
        bullet.draw();

        // 检查边界
        if (bullet.isOutOfBounds()) return false;

        // 检查墙壁碰撞
        if (bullet.checkWallCollision()) return false;

        // 检查子弹击中坦克
        if (bullet.fromPlayer) {
            for (let i = enemies.length - 1; i >= 0; i--) {
                if (bullet.x < enemies[i].x + enemies[i].width &&
                    bullet.x + bullet.width > enemies[i].x &&
                    bullet.y < enemies[i].y + enemies[i].height &&
                    bullet.y + bullet.height > enemies[i].y) {
                    enemies.splice(i, 1);
                    gameState.playerScore += 100;
                    updateScoreBoard();
                    return false;
                }
            }
        } else {
            if (player && bullet.x < player.x + player.width &&
                bullet.x + bullet.width > player.x &&
                bullet.y < player.y + player.height &&
                bullet.y + bullet.height > player.y) {
                gameState.enemyScore += 100;
                updateScoreBoard();
                return false;
            }
        }

        return true;
    });

    // 检查胜利/失败条件
    if (gameState.remainingEnemies <= 0 && enemies.length === 0) {
        endGame(true);
        return;
    }

    if (gameState.enemyScore >= 300) {
        endGame(false);
        return;
    }

    // 随机生成敌人
    if (Math.random() < 0.01) {
        spawnEnemy();
    }

    requestAnimationFrame(gameLoop);
}

// 游戏结束
function endGame(won) {
    gameState.running = false;
    const overlay = document.getElementById('gameOverlay');
    const title = document.getElementById('messageTitle');
    const text = document.getElementById('messageText');
    const btn = document.getElementById('startBtn');

    overlay.classList.remove('hidden');

    if (won) {
        title.textContent = '🎉 胜利！';
        title.style.color = '#00ff88';
        text.textContent = `最终得分: ${gameState.playerScore}`;
    } else {
        title.textContent = '💥 游戏结束';
        title.style.color = '#ff4444';
        text.textContent = '你的坦克被摧毁了！';
    }

    btn.textContent = '再来一局';
}

// 开始游戏
function startGame() {
    initGame();
    gameState.running = true;
    gameState.paused = false;
    document.getElementById('gameOverlay').classList.add('hidden');
}

// 暂停/继续游戏
function togglePause() {
    if (!gameState.running) return;
    gameState.paused = !gameState.paused;
    document.getElementById('pauseBtn').textContent = gameState.paused ? '继续' : '暂停';
}

// 键盘控制
const keys = {};
document.addEventListener('keydown', (e) => {
    keys[e.code] = true;

    if (e.code === 'Space' && gameState.running && !gameState.paused && player) {
        const bullet = player.shoot();
        if (bullet) bullets.push(bullet);
    }

    if (e.code === 'KeyP') {
        togglePause();
    }

    e.preventDefault();
});

document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

// 持续移动处理
function handleMovement() {
    if (!player || !gameState.running || gameState.paused) {
        requestAnimationFrame(handleMovement);
        return;
    }

    if (keys['KeyW'] || keys['ArrowUp']) {
        player.move(Direction.UP);
    }
    if (keys['KeyS'] || keys['ArrowDown']) {
        player.move(Direction.DOWN);
    }
    if (keys['KeyA'] || keys['ArrowLeft']) {
        player.move(Direction.LEFT);
    }
    if (keys['KeyD'] || keys['ArrowRight']) {
        player.move(Direction.RIGHT);
    }

    requestAnimationFrame(handleMovement);
}

// 按钮事件
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('pauseBtn').addEventListener('click', togglePause);
document.getElementById('restartBtn').addEventListener('click', () => {
    document.getElementById('gameOverlay').classList.remove('hidden');
    document.getElementById('messageTitle').textContent = '坦克大战';
    document.getElementById('messageTitle').style.color = '#00ff88';
    document.getElementById('messageText').textContent = '使用 WASD 或 方向键 移动';
    document.getElementById('startBtn').textContent = '开始游戏';
});

// 初始化并开始游戏循环
createWalls();
gameLoop();
handleMovement();