/**
 * 起泡胶小游戏 - 游戏逻辑
 * 使用质点-弹簧系统实现软体物理模拟
 */

// ==================== 配置常量 ====================
const CONFIG = {
    // 物理参数
    PARTICLE_COUNT: 40,        // 周边质点数量
    SPRING_STIFFNESS: 0.15,    // 弹簧刚度（降低，让起泡胶更柔软）
    DAMPING: 0.98,             // 阻尼系数
    GRAVITY: 0.5,              // 重力
    GROUND_Y: 0.85,            // 地面位置（canvas高度的百分比）
    
    // 渲染参数
    GLOW_INTENSITY: 30,        // 发光强度
    SHINE_SIZE: 0.3,           // 高光大小（相对于起泡胶）
    
    // 交互参数
    DRAG_INFLUENCE_RADIUS: 80, // 拖拽影响半径
    CLICK_STRENGTH: 15,        // 点击挤压强度
    DOUBLE_CLICK_THRESHOLD: 300 // 双击时间阈值(ms)
};

// ==================== 质点类 ====================
class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.px = x;  // 上一帧位置
        this.py = y;
    }

    update(viscosity, groundY, canvasWidth, canvasHeight) {
        // 应用重力
        this.vy += CONFIG.GRAVITY * (1 - viscosity * 0.5);
        
        // 限制最大速度（防止飞出）
        const maxSpeed = 30;
        const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (speed > maxSpeed) {
            this.vx = (this.vx / speed) * maxSpeed;
            this.vy = (this.vy / speed) * maxSpeed;
        }
        
        // 应用速度
        this.x += this.vx;
        this.y += this.vy;
        
        // 阻尼
        this.vx *= CONFIG.DAMPING;
        this.vy *= CONFIG.DAMPING;
        
        // 粘度影响（高粘度 = 低速度）
        const viscosityFactor = 1 - viscosity * 0.3;
        this.vx *= viscosityFactor;
        this.vy *= viscosityFactor;
        
        // 地面碰撞
        const ground = canvasHeight * CONFIG.GROUND_Y;
        if (this.y > ground) {
            this.y = ground;
            this.vy *= -0.5;  // 弹跳
            this.vx *= 0.8;   // 摩擦
        }
        
        // 边界反弹（四周）
        const margin = 30;
        if (this.x < margin) {
            this.x = margin;
            this.vx *= -0.5;
        }
        if (this.x > canvasWidth - margin) {
            this.x = canvasWidth - margin;
            this.vx *= -0.5;
        }
        if (this.y < margin) {
            this.y = margin;
            this.vy *= -0.5;
        }
    }
}

// ==================== 弹簧类 ====================
class Spring {
    constructor(p1, p2, stiffness) {
        this.p1 = p1;
        this.p2 = p2;
        this.restLength = this.getLength();
        this.stiffness = stiffness;
    }

    getLength() {
        const dx = this.p2.x - this.p1.x;
        const dy = this.p2.y - this.p1.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    update(viscosity) {
        const dx = this.p2.x - this.p1.x;
        const dy = this.p2.y - this.p1.y;
        const length = Math.sqrt(dx * dx + dy * dy) || 0.001;
        const diff = (length - this.restLength) / length;
        
        // 动态调整刚度
        const dynamicStiffness = this.stiffness * (1 + viscosity * 0.5);
        
        const offsetX = dx * diff * dynamicStiffness * 0.5;
        const offsetY = dy * diff * dynamicStiffness * 0.5;
        
        this.p1.vx += offsetX;
        this.p1.vy += offsetY;
        this.p2.vx -= offsetX;
        this.p2.vy -= offsetY;
    }
}

// ==================== 装饰物 - 闪粉 ====================
class Glitter {
    constructor(x, y, color) {
        this.x = x + (Math.random() - 0.5) * 60;
        this.y = y + (Math.random() - 0.5) * 60;
        this.size = 3 + Math.random() * 4;
        this.baseAlpha = 0.6 + Math.random() * 0.4;
        this.alpha = this.baseAlpha;
        this.twinkleSpeed = 0.05 + Math.random() * 0.1;
        this.twinkleOffset = Math.random() * Math.PI * 2;
        this.color = color;
    }

    update(centerX, centerY, radius, time) {
        // 闪烁效果
        this.alpha = this.baseAlpha * (0.5 + 0.5 * Math.sin(time * this.twinkleSpeed + this.twinkleOffset));
        
        // 添加随机扰动，让闪粉在起泡胶内部移动
        this.x += (Math.random() - 0.5) * 2;
        this.y += (Math.random() - 0.5) * 2;
        
        // 计算与中心的距离
        const dx = this.x - centerX;
        const dy = this.y - centerY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        // 如果闪粉超出了起泡胶范围，重新随机放置在内部
        if (dist > radius * 0.8) {
            // 在起泡胶内部随机位置
            const angle = Math.random() * Math.PI * 2;
            const newDist = Math.random() * radius * 0.7;
            this.x = centerX + Math.cos(angle) * newDist;
            this.y = centerY + Math.sin(angle) * newDist;
        }
    }

    draw(ctx) {
        ctx.save();
        
        // 外发光
        const gradient = ctx.createRadialGradient(
            this.x, this.y, 0,
            this.x, this.y, this.size * 3
        );
        gradient.addColorStop(0, this.color.replace(')', `, ${this.alpha})`).replace('rgb', 'rgba'));
        gradient.addColorStop(1, 'transparent');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * 3, 0, Math.PI * 2);
        ctx.fill();
        
        // 核心亮点
        ctx.fillStyle = `rgba(255, 255, 255, ${this.alpha})`;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
}

// ==================== 装饰物 - 小珠子 ====================
class Bead {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 8;
        this.vy = (Math.random() - 0.5) * 8;
        this.radius = 6 + Math.random() * 4;
        this.color = this.getRandomColor();
    }

    getRandomColor() {
        const colors = [
            'rgb(255, 215, 0)',   // 金色
            'rgb(255, 105, 180)', // 粉红
            'rgb(135, 206, 250)', // 浅蓝
            'rgb(152, 251, 152)', // 浅绿
            'rgb(255, 165, 0)',   // 橙色
            'rgb(238, 130, 238)'  // 紫罗兰
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }

    update(centerX, centerY, radius, groundY, canvasHeight) {
        // 添加随机扰动，让珠子在起泡胶内部移动
        this.vx += (Math.random() - 0.5) * 0.5;
        this.vy += (Math.random() - 0.5) * 0.5;
        
        // 珠子被限制在起泡胶内部
        const dx = this.x - centerX;
        const dy = this.y - centerY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        
        // 如果超出范围，重新随机放置
        if (dist > radius * 0.75) {
            const angle = Math.random() * Math.PI * 2;
            const newDist = Math.random() * radius * 0.6;
            this.x = centerX + Math.cos(angle) * newDist;
            this.y = centerY + Math.sin(angle) * newDist;
            this.vx *= 0.5;
            this.vy *= 0.5;
        }
        
        // 轻微向中心靠近（模拟流体内部运动）
        this.vx -= dx * 0.005;
        this.vy -= dy * 0.005;
        
        // 添加重力（珠子会下沉）
        this.vy += CONFIG.GRAVITY * 0.2;
        
        // 应用速度
        this.x += this.vx;
        this.y += this.vy;
        
        // 阻尼
        this.vx *= 0.95;
        this.vy *= 0.95;
        
        // 边界限制
        const ground = canvasHeight * CONFIG.GROUND_Y;
        if (this.y > ground - this.radius) {
            this.y = ground - this.radius;
            this.vy *= -0.3;
        }
    }

    draw(ctx) {
        ctx.save();
        
        // 珠子阴影
        ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
        ctx.shadowBlur = 5;
        ctx.shadowOffsetY = 3;
        
        // 珠子主体
        const gradient = ctx.createRadialGradient(
            this.x - this.radius * 0.3, 
            this.y - this.radius * 0.3, 
            0,
            this.x, this.y, this.radius
        );
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
        gradient.addColorStop(0.3, this.color);
        gradient.addColorStop(1, this.color.replace('rgb', 'rgba(0, 0, 0, 0.3)'));
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        
        // 高光
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(
            this.x - this.radius * 0.3, 
            this.y - this.radius * 0.3, 
            this.radius * 0.25, 
            0, Math.PI * 2
        );
        ctx.fill();
        
        ctx.restore();
    }
}

// ==================== 气泡效果 ====================
class Bubble {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.radius = 5 + Math.random() * 15;
        this.vx = (Math.random() - 0.5) * 4;
        this.vy = -2 - Math.random() * 3;
        this.alpha = 0.8;
        this.life = 1;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy -= 0.05; // 向上浮力
        this.life -= 0.02;
        this.alpha = this.life * 0.8;
        
        // 膨胀
        this.radius += 0.3;
    }

    draw(ctx) {
        if (this.life <= 0) return;
        
        ctx.save();
        ctx.globalAlpha = this.alpha;
        
        // 气泡外圈
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.stroke();
        
        // 气泡填充
        const gradient = ctx.createRadialGradient(
            this.x, this.y, 0,
            this.x, this.y, this.radius
        );
        gradient.addColorStop(0, 'rgba(255, 255, 255, 0.3)');
        gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
        gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        
        ctx.fillStyle = gradient;
        ctx.fill();
        
        // 高光
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(
            this.x - this.radius * 0.3,
            this.y - this.radius * 0.3,
            this.radius * 0.2,
            0, Math.PI * 2
        );
        ctx.fill();
        
        ctx.restore();
    }
}

// ==================== 主游戏类 ====================
class SlimeGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // 状态
        this.particles = [];
        this.springs = [];
        this.glitters = [];
        this.beads = [];
        this.bubbles = [];
        
        // 颜色
        this.slimeColor = '#FF6B9D';
        this.glitterColor = 'rgb(255, 215, 0)';
        
        // 交互状态
        this.isDragging = false;
        this.dragPoint = null;
        this.lastClickTime = 0;
        this.viscosity = 0.5;
        
        // 初始化
        this.initCanvas();
        this.initSlime();
        this.bindEvents();
        
        // 启动动画循环
        this.animate();
    }

    // 初始化画布
    initCanvas() {
        const resize = () => {
            const container = this.canvas.parentElement;
            const size = Math.min(container.clientWidth, 600);
            this.canvas.width = size;
            this.canvas.height = size;
            
            // 重新初始化起泡胶位置
            if (this.particles.length > 0) {
                this.resetSlime();
            }
        };
        
        resize();
        window.addEventListener('resize', resize);
    }

    // 初始化起泡胶
    initSlime() {
        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;
        const radius = this.canvas.width * 0.2;
        
        this.particles = [];
        this.springs = [];
        
        // 创建中心质点
        const centerParticle = new Particle(centerX, centerY);
        this.particles.push(centerParticle);
        
        // 创建周边质点
        for (let i = 0; i < CONFIG.PARTICLE_COUNT; i++) {
            const angle = (i / CONFIG.PARTICLE_COUNT) * Math.PI * 2;
            const x = centerX + Math.cos(angle) * radius;
            const y = centerY + Math.sin(angle) * radius;
            this.particles.push(new Particle(x, y));
        }
        
        // 创建弹簧 - 相邻质点
        for (let i = 1; i <= CONFIG.PARTICLE_COUNT; i++) {
            const next = i === CONFIG.PARTICLE_COUNT ? 1 : i + 1;
            this.springs.push(new Spring(
                this.particles[i],
                this.particles[next],
                CONFIG.SPRING_STIFFNESS
            ));
        }
        
        // 创建弹簧 - 连接到中心
        for (let i = 1; i <= CONFIG.PARTICLE_COUNT; i++) {
            this.springs.push(new Spring(
                this.particles[0],
                this.particles[i],
                CONFIG.SPRING_STIFFNESS * 0.8
            ));
        }
        
        // 创建弹簧 - 跨连接（增加稳定性）
        for (let i = 1; i <= CONFIG.PARTICLE_COUNT; i++) {
            const skip2 = ((i - 1 + 2) % CONFIG.PARTICLE_COUNT) + 1;
            this.springs.push(new Spring(
                this.particles[i],
                this.particles[skip2],
                CONFIG.SPRING_STIFFNESS * 0.5
            ));
        }
        
        // 记录初始面积（用于体积守恒）
        this.targetArea = this.calculateArea();
    }
    
    // 计算起泡胶面积（使用鞋带公式）
    calculateArea() {
        // 只计算周边质点形成的多边形面积
        const edgeParticles = this.particles.slice(1); // 排除中心点
        let area = 0;
        const n = edgeParticles.length;
        
        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;
            area += edgeParticles[i].x * edgeParticles[j].y;
            area -= edgeParticles[j].x * edgeParticles[i].y;
        }
        
        return Math.abs(area) / 2;
    }

    // 重置起泡胶
    resetSlime() {
        this.initSlime();
    }

    // 绑定事件
    bindEvents() {
        // 鼠标事件
        this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
        this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
        this.canvas.addEventListener('mouseup', () => this.onMouseUp());
        this.canvas.addEventListener('mouseleave', () => this.onMouseUp());
        
        // 滚轮事件
        this.canvas.addEventListener('wheel', (e) => this.onWheel(e));
        
        // 触摸事件
        this.canvas.addEventListener('touchstart', (e) => this.onTouchStart(e));
        this.canvas.addEventListener('touchmove', (e) => this.onTouchMove(e));
        this.canvas.addEventListener('touchend', () => this.onMouseUp());
        
        // 控制面板事件
        this.bindControlEvents();
    }

    // 控制面板事件
    bindControlEvents() {
        // 颜色预设
        document.querySelectorAll('.color-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.slimeColor = btn.dataset.color;
            });
        });
        
        // 自定义颜色
        document.getElementById('customColor').addEventListener('input', (e) => {
            this.slimeColor = e.target.value;
            document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
        });
        
        // 添加闪粉
        document.getElementById('addGlitter').addEventListener('click', () => {
            this.addGlitters();
        });
        
        // 添加珠子
        document.getElementById('addBeads').addEventListener('click', () => {
            this.addBeads();
        });
        
        // 粘度
        document.getElementById('viscosity').addEventListener('input', (e) => {
            this.viscosity = parseFloat(e.target.value);
            document.getElementById('viscosityValue').textContent = this.viscosity.toFixed(1);
        });
        
        // 重置
        document.getElementById('resetBtn').addEventListener('click', () => {
            this.resetSlime();
            this.glitters = [];
            this.beads = [];
            this.updateStats();
        });
    }

    // 鼠标按下
    onMouseDown(e) {
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        // 检查双击
        const now = Date.now();
        if (now - this.lastClickTime < CONFIG.DOUBLE_CLICK_THRESHOLD) {
            this.onDoubleClick(x, y);
            this.lastClickTime = 0;
            return;
        }
        this.lastClickTime = now;
        
        // 查找最近的质点
        this.dragPoint = this.findNearestParticle(x, y);
        
        if (this.dragPoint) {
            this.isDragging = true;
        }
    }

    // 鼠标移动
    onMouseMove(e) {
        if (!this.isDragging || !this.dragPoint) return;
        
        const rect = this.canvas.getBoundingClientRect();
        let x = e.clientX - rect.left;
        let y = e.clientY - rect.top;
        
        // 限制在画布范围内
        const margin = 30;
        x = Math.max(margin, Math.min(this.canvas.width - margin, x));
        y = Math.max(margin, Math.min(this.canvas.height - margin, y));
        
        // 拖拽质点
        this.dragPoint.x = x;
        this.dragPoint.y = y;
        this.dragPoint.vx = 0;
        this.dragPoint.vy = 0;
        
        // 影响周围质点
        this.particles.forEach(p => {
            if (p === this.dragPoint) return;
            
            const dx = p.x - x;
            const dy = p.y - y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist < CONFIG.DRAG_INFLUENCE_RADIUS) {
                const force = (CONFIG.DRAG_INFLUENCE_RADIUS - dist) / CONFIG.DRAG_INFLUENCE_RADIUS;
                p.vx += (dx / dist) * force * 2;
                p.vy += (dy / dist) * force * 2;
            }
        });
    }

    // 鼠标释放
    onMouseUp() {
        this.isDragging = false;
        this.dragPoint = null;
    }

    // 双击（戳破效果）
    onDoubleClick(x, y) {
        // 查找点击位置最近的质点
        let nearest = null;
        let minDist = Infinity;
        
        this.particles.forEach(p => {
            const dx = p.x - x;
            const dy = p.y - y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < minDist) {
                minDist = dist;
                nearest = p;
            }
        });
        
        if (nearest && minDist < 100) {
            // 产生气泡
            for (let i = 0; i < 8; i++) {
                this.bubbles.push(new Bubble(nearest.x, nearest.y));
            }
            
            // 给周围质点一个向外的力
            this.particles.forEach(p => {
                const dx = p.x - nearest.x;
                const dy = p.y - nearest.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 80 && dist > 0) {
                    const force = (80 - dist) / 80 * 15;
                    p.vx += (dx / dist) * force;
                    p.vy += (dy / dist) * force;
                }
            });
        }
    }

    // 滚轮（调整粘度）
    onWheel(e) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? -0.1 : 0.1;
        this.viscosity = Math.max(0.1, Math.min(0.9, this.viscosity + delta));
        
        document.getElementById('viscosity').value = this.viscosity;
        document.getElementById('viscosityValue').textContent = this.viscosity.toFixed(1);
    }

    // 触摸事件
    onTouchStart(e) {
        e.preventDefault();
        const touch = e.touches[0];
        this.onMouseDown({ clientX: touch.clientX, clientY: touch.clientY });
    }

    onTouchMove(e) {
        e.preventDefault();
        const touch = e.touches[0];
        this.onMouseMove({ clientX: touch.clientX, clientY: touch.clientY });
    }

    // 查找最近质点
    findNearestParticle(x, y) {
        let nearest = null;
        let minDist = Infinity;
        
        this.particles.forEach(p => {
            const dx = p.x - x;
            const dy = p.y - y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < minDist) {
                minDist = dist;
                nearest = p;
            }
        });
        
        return minDist < 100 ? nearest : null;
    }

    // 添加闪粉
    addGlitters() {
        const center = this.getCenter();
        for (let i = 0; i < 15; i++) {
            this.glitters.push(new Glitter(center.x, center.y, this.glitterColor));
        }
        this.updateStats();
    }

    // 添加珠子
    addBeads() {
        const center = this.getCenter();
        for (let i = 0; i < 5; i++) {
            this.beads.push(new Bead(center.x, center.y));
        }
        this.updateStats();
    }

    // 获取中心点
    getCenter() {
        let x = 0, y = 0;
        this.particles.forEach(p => {
            x += p.x;
            y += p.y;
        });
        return {
            x: x / this.particles.length,
            y: y / this.particles.length
        };
    }

    // 更新统计
    updateStats() {
        document.getElementById('glitterCount').textContent = this.glitters.length;
        document.getElementById('beadCount').textContent = this.beads.length;
    }

    // 更新物理
    updatePhysics() {
        const groundY = this.canvas.height * CONFIG.GROUND_Y;
        
        // 更新弹簧
        this.springs.forEach(spring => {
            spring.update(this.viscosity);
        });
        
        // 更新质点
        this.particles.forEach(particle => {
            particle.update(this.viscosity, groundY, this.canvas.width, this.canvas.height);
        });
        
        // 体积守恒：智能保持面积恒定
        if (this.targetArea) {
            const currentArea = this.calculateArea();
            const areaRatio = currentArea / this.targetArea;
            const center = this.getCenter();
            
            // 检查是否接近边界
            const margin = 50;
            const isNearBoundary = this.particles.some(p => 
                p.x < margin || p.x > this.canvas.width - margin ||
                p.y < margin || p.y > this.canvas.height - margin
            );
            
            // 如果面积偏差超过 1%，进行调整
            if (Math.abs(areaRatio - 1) > 0.01) {
                // 计算缩放因子
                const scaleFactor = 1 / Math.sqrt(areaRatio);
                
                // 如果不在边界附近，使用强制缩放
                if (!isNearBoundary) {
                    for (let i = 0; i < this.particles.length; i++) {
                        const p = this.particles[i];
                        const dx = p.x - center.x;
                        const dy = p.y - center.y;
                        
                        p.x = center.x + dx * scaleFactor;
                        p.y = center.y + dy * scaleFactor;
                        
                        p.vx *= 0.9;
                        p.vy *= 0.9;
                    }
                }
            }
            
            // 压力调整（始终应用）
            const pressureForce = (1 - areaRatio) * 2.5;
            for (let i = 1; i < this.particles.length; i++) {
                const p = this.particles[i];
                const dx = p.x - center.x;
                const dy = p.y - center.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                
                if (dist > 0) {
                    p.vx += (dx / dist) * pressureForce;
                    p.vy += (dy / dist) * pressureForce;
                }
            }
        }
        
        // 更新珠子位置
        const center = this.getCenter();
        const radius = this.getRadius();
        this.beads.forEach(bead => {
            bead.update(center.x, center.y, radius, groundY, this.canvas.height);
        });
        
        // 更新气泡
        this.bubbles = this.bubbles.filter(bubble => {
            bubble.update();
            return bubble.life > 0;
        });
        
        // 安全检查：确保所有质点都在画布范围内
        const margin = 30;
        this.particles.forEach(p => {
            if (p.x < margin) { p.x = margin; p.vx = Math.abs(p.vx); }
            if (p.x > this.canvas.width - margin) { p.x = this.canvas.width - margin; p.vx = -Math.abs(p.vx); }
            if (p.y < margin) { p.y = margin; p.vy = Math.abs(p.vy); }
            if (p.y > this.canvas.height - margin) { p.y = this.canvas.height - margin; p.vy = -Math.abs(p.vy); }
        });
    }

    // 获取起泡胶半径
    getRadius() {
        const center = this.getCenter();
        let maxDist = 0;
        this.particles.forEach(p => {
            const dx = p.x - center.x;
            const dy = p.y - center.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist > maxDist) maxDist = dist;
        });
        return maxDist;
    }

    // 渲染
    render(time) {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;
        
        // 清空画布
        ctx.clearRect(0, 0, width, height);
        
        // 绘制地面
        this.drawGround(ctx, width, height);
        
        // 绘制装饰物（珠子在起泡胶下面）
        this.beads.forEach(bead => bead.draw(ctx));
        
        // 绘制起泡胶主体
        this.drawSlime(ctx, time);
        
        // 更新和绘制装饰物（闪粉在起泡胶上面）
        const center = this.getCenter();
        const radius = this.getRadius();
        this.glitters.forEach(glitter => {
            glitter.update(center.x, center.y, radius, time);
            glitter.draw(ctx);
        });
        
        // 绘制气泡
        this.bubbles.forEach(bubble => bubble.draw(ctx));
    }

    // 绘制地面
    drawGround(ctx, width, height) {
        const groundY = height * CONFIG.GROUND_Y;
        
        // 地面渐变
        const gradient = ctx.createLinearGradient(0, groundY, 0, height);
        gradient.addColorStop(0, 'rgba(100, 100, 150, 0.3)');
        gradient.addColorStop(1, 'rgba(60, 60, 100, 0.5)');
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, groundY, width, height - groundY);
        
        // 地面线条
        ctx.strokeStyle = 'rgba(150, 150, 200, 0.3)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(width, groundY);
        ctx.stroke();
    }

    // 绘制起泡胶
    drawSlime(ctx, time) {
        const ctx2 = ctx;
        
        // 获取中心点
        const center = this.getCenter();
        
        // 创建起泡胶路径
        ctx2.beginPath();
        
        // 使用贝塞尔曲线平滑连接各质点
        const points = this.particles.slice(1); // 排除中心点
        const first = points[0];
        const last = points[points.length - 1];
        
        // 移动到第一个点和最后一个点的中点
        ctx2.moveTo((first.x + last.x) / 2, (first.y + last.y) / 2);
        
        // 连接各点
        for (let i = 0; i < points.length; i++) {
            const p1 = points[i];
            const p2 = points[(i + 1) % points.length];
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            ctx2.quadraticCurveTo(p1.x, p1.y, midX, midY);
        }
        
        ctx2.closePath();
        
        // 解析颜色
        const color = this.slimeColor;
        const r = parseInt(color.slice(1, 3), 16);
        const g = parseInt(color.slice(3, 5), 16);
        const b = parseInt(color.slice(5, 7), 16);
        
        // 1. 外部发光
        ctx2.shadowColor = `rgba(${r}, ${g}, ${b}, 0.6)`;
        ctx2.shadowBlur = CONFIG.GLOW_INTENSITY;
        ctx2.shadowOffsetX = 0;
        ctx2.shadowOffsetY = 0;
        
        // 2. 主填充 - 径向渐变模拟半透明和光泽
        const gradient = ctx2.createRadialGradient(
            center.x - 30, center.y - 30, 0,
            center.x, center.y, this.getRadius() * 1.2
        );
        gradient.addColorStop(0, `rgba(255, 255, 255, 0.5)`);
        gradient.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, 0.85)`);
        gradient.addColorStop(0.7, `rgba(${r}, ${g}, ${b}, 0.75)`);
        gradient.addColorStop(1, `rgba(${Math.floor(r*0.7)}, ${Math.floor(g*0.7)}, ${Math.floor(b*0.7)}, 0.8)`);
        
        ctx2.fillStyle = gradient;
        ctx2.fill();
        
        // 3. 内部高光（增强光泽感）
        ctx2.shadowBlur = 0;
        
        const highlightGradient = ctx2.createRadialGradient(
            center.x - this.getRadius() * 0.3,
            center.y - this.getRadius() * 0.3,
            0,
            center.x - this.getRadius() * 0.2,
            center.y - this.getRadius() * 0.2,
            this.getRadius() * CONFIG.SHINE_SIZE
        );
        highlightGradient.addColorStop(0, 'rgba(255, 255, 255, 0.6)');
        highlightGradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.2)');
        highlightGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
        
        ctx2.fillStyle = highlightGradient;
        ctx2.fill();
        
        // 4. 边缘光泽
        ctx2.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.3)`;
        ctx2.lineWidth = 3;
        ctx2.stroke();
        
        // 5. 内部反射线（增加质感）
        ctx2.strokeStyle = 'rgba(255, 255, 255, 0.15)';
        ctx2.lineWidth = 2;
        
        for (let i = 0; i < 3; i++) {
            const angle = (i / 3) * Math.PI * 2 + time * 0.001;
            const startR = this.getRadius() * 0.3;
            const endR = this.getRadius() * 0.7;
            
            ctx2.beginPath();
            ctx2.moveTo(
                center.x + Math.cos(angle) * startR,
                center.y + Math.sin(angle) * startR
            );
            ctx2.quadraticCurveTo(
                center.x + Math.cos(angle) * endR * 0.8 - 20,
                center.y + Math.sin(angle) * endR * 0.8 - 20,
                center.x + Math.cos(angle) * endR,
                center.y + Math.sin(angle) * endR
            );
            ctx2.stroke();
        }
    }

    // 动画循环
    animate() {
        const time = performance.now();
        
        this.updatePhysics();
        this.render(time);
        
        requestAnimationFrame(() => this.animate());
    }
}

// ==================== 启动游戏 ====================
window.addEventListener('DOMContentLoaded', () => {
    new SlimeGame();
});
