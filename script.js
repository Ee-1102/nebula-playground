const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const fpsBadge = document.getElementById("fps-badge");
const soundBtn = document.getElementById("sound-btn");
const clearBtn = document.getElementById("clear-btn");
const modeButtons = document.querySelectorAll("[data-mode]");

let width = (canvas.width = window.innerWidth);
let height = (canvas.height = window.innerHeight);

let mode = "galaxy";
let repel = false;
let soundEnabled = false;
let audioCtx = null;

const mouse = {
  x: width / 2,
  y: height / 2,
  active: false,
};

const PALETTES = {
  galaxy: ["#38bdf8", "#818cf8", "#c084fc", "#f472b6", "#22d3ee"],
  fireworks: ["#fb7185", "#facc15", "#34d399", "#60a5fa", "#f472b6"],
  matrix: ["#22c55e", "#4ade80", "#10b981", "#a3e635", "#38bdf8"],
};

class Particle {
  constructor(x, y, burst = false) {
    this.reset(x, y, burst);
  }

  reset(x = Math.random() * width, y = Math.random() * height, burst = false) {
    this.x = x;
    this.y = y;
    const angle = Math.random() * Math.PI * 2;
    const speed = burst ? 2 + Math.random() * 7 : 0.4 + Math.random() * 1.4;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.size = burst ? 1.8 + Math.random() * 2.8 : 1.2 + Math.random() * 2.2;
    this.life = burst ? 70 + Math.random() * 50 : Infinity;
    this.maxLife = this.life;
    const colors = PALETTES[mode];
    this.color = colors[Math.floor(Math.random() * colors.length)];
    this.burst = burst;
  }

  update() {
    if (mode === "matrix" && !this.burst) {
      this.vy += 0.08;
      this.vx *= 0.96;
      if (this.y > height + 10) {
        this.y = -10;
        this.x = Math.random() * width;
        this.vy = 1 + Math.random() * 2;
      }
    } else if (mode === "fireworks" && this.burst) {
      this.vy += 0.06;
      this.vx *= 0.985;
      this.vy *= 0.985;
    }

    if (mouse.active) {
      const dx = mouse.x - this.x;
      const dy = mouse.y - this.y;
      const distSq = dx * dx + dy * dy;
      const radius = 220;

      if (distSq < radius * radius && distSq > 4) {
        const dist = Math.sqrt(distSq);
        const force = ((radius - dist) / radius) * (repel ? -0.9 : 0.65);
        this.vx += (dx / dist) * force;
        this.vy += (dy / dist) * force;
      }
    }

    // Gentle damping keeps motion fluid without exploding speeds.
    this.vx *= 0.975;
    this.vy *= 0.975;
    this.x += this.vx;
    this.y += this.vy;

    if (!this.burst && mode !== "matrix") {
      if (this.x < 0) this.x = width;
      if (this.x > width) this.x = 0;
      if (this.y < 0) this.y = height;
      if (this.y > height) this.y = 0;
    }

    if (this.burst) {
      this.life -= 1;
    }
  }

  draw() {
    const alpha = this.burst ? Math.max(0, this.life / this.maxLife) : 0.9;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

let particles = [];
const BASE_COUNT = 180;

function initParticles() {
  particles = [];
  for (let i = 0; i < BASE_COUNT; i++) {
    particles.push(new Particle());
  }
}

function spawnBurst(x, y, count = 42) {
  for (let i = 0; i < count; i++) {
    particles.push(new Particle(x, y, true));
  }
  playChime();
}

function playChime() {
  if (!soundEnabled) return;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
  const freq = notes[Math.floor(Math.random() * notes.length)];

  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.46);
}

function drawConnections() {
  if (mode === "fireworks") return;
  const maxDist = 95;
  ctx.lineWidth = 0.7;

  for (let i = 0; i < particles.length; i++) {
    const a = particles[i];
    if (a.burst) continue;
    for (let j = i + 1; j < particles.length; j++) {
      const b = particles[j];
      if (b.burst) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const distSq = dx * dx + dy * dy;
      if (distSq < maxDist * maxDist) {
        const opacity = (1 - Math.sqrt(distSq) / maxDist) * 0.22;
        ctx.globalAlpha = opacity;
        ctx.strokeStyle = a.color;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }
}

let frameCount = 0;
let lastFpsTime = performance.now();

function animate(now) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(5, 7, 14, 0.22)";
  ctx.fillRect(0, 0, width, height);

  drawConnections();

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.update();
    p.draw();
    if (p.burst && p.life <= 0) {
      particles.splice(i, 1);
    }
  }

  frameCount++;
  if (now - lastFpsTime >= 500) {
    const fps = Math.round((frameCount * 1000) / (now - lastFpsTime));
    fpsBadge.textContent = `${fps} FPS · ${particles.length} 粒子`;
    frameCount = 0;
    lastFpsTime = now;
  }

  requestAnimationFrame(animate);
}

window.addEventListener("resize", () => {
  width = canvas.width = window.innerWidth;
  height = canvas.height = window.innerHeight;
});

canvas.addEventListener("mousemove", (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.active = true;
});

canvas.addEventListener("mouseleave", () => {
  mouse.active = false;
});

canvas.addEventListener("click", (e) => {
  spawnBurst(e.clientX, e.clientY);
});

canvas.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  repel = !repel;
});

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;
    initParticles();
  });
});

soundBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundBtn.textContent = soundEnabled ? "🔊 音效：開" : "🔇 音效：關";
});

clearBtn.addEventListener("click", () => {
  ctx.fillStyle = "#05070e";
  ctx.fillRect(0, 0, width, height);
  initParticles();
});

initParticles();
requestAnimationFrame(animate);
