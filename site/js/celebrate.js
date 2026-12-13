// The winner's celebrations: a balloon lifting off, shooting stars, the
// northern lights and a sunrise. Each one is a scene of HTML on the stage
// under a shared canvas particle system.

import { balloonColour, balloonSvg } from "./balloon.js";
import * as sound from "./sound.js";

const GOLDS = ["#ffd166", "#ffe58a", "#fff3c4", "#ffb703"];
const LIGHTS = ["#3dffb4", "#7c5cff", "#37d4ff", "#b6ffdf"];

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];

// How many particles to add this frame for an average of n: a fraction is the
// chance of one more.
const count = (n) => Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);

class Particles {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d");
    this.list = [];
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // p: x, y, vx, vy (px/s), life (s); optional kind, color, size, gravity
  // (px/s²), drag (per second), rot, wobble.
  add(p) {
    if (this.list.length > 2500) return;
    this.list.push({
      kind: "dot",
      size: 3,
      gravity: 300,
      drag: 0.5,
      rot: 0,
      wobble: 0,
      color: "#fff",
      age: 0,
      ...p,
    });
  }

  step(dt) {
    const next = [];
    for (const p of this.list) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const k = Math.max(0, 1 - p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k + p.gravity * dt;
      p.x += p.vx * dt + Math.sin((p.age + p.size) * 3) * p.wobble * dt;
      p.y += p.vy * dt;
      if (p.y > this.h + 80 || p.y < -200 || p.x < -150 || p.x > this.w + 150) continue;
      next.push(p);
    }
    this.list = next;
  }

  draw() {
    const g = this.g;
    g.clearRect(0, 0, this.w, this.h);
    for (const p of this.list) {
      const fade = Math.min(1, p.age / 0.3, (p.life - p.age) / Math.min(0.6, p.life));
      g.globalAlpha = fade;
      switch (p.kind) {
        case "spark": {
          g.strokeStyle = p.color;
          g.lineWidth = p.size;
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
          g.lineTo(p.x, p.y);
          g.stroke();
          break;
        }
        case "star": {
          const s = p.size * (0.6 + 0.4 * Math.sin(p.age * 9 + p.rot * 20));
          g.fillStyle = p.color;
          g.beginPath();
          for (let i = 0; i < 8; i++) {
            const r = i % 2 === 0 ? s * 2 : s * 0.45;
            const a = (i * Math.PI) / 4 + p.rot;
            g.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
          }
          g.closePath();
          g.fill();
          break;
        }
        // A party balloon on a string.
        case "balloon": {
          const s = p.size;
          g.strokeStyle = "#ffffff99";
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(p.x, p.y + s * 1.25);
          g.quadraticCurveTo(p.x + Math.sin(p.age * 3 + s) * 5, p.y + s * 2, p.x, p.y + s * 3);
          g.stroke();
          g.fillStyle = p.color;
          g.beginPath();
          g.ellipse(p.x, p.y, s, s * 1.2, 0, 0, Math.PI * 2);
          g.fill();
          g.beginPath();
          g.moveTo(p.x - s * 0.2, p.y + s * 1.4);
          g.lineTo(p.x, p.y + s * 1.1);
          g.lineTo(p.x + s * 0.2, p.y + s * 1.4);
          g.fill();
          g.fillStyle = "#ffffff66";
          g.beginPath();
          g.ellipse(p.x - s * 0.35, p.y - s * 0.45, s * 0.2, s * 0.35, 0.5, 0, Math.PI * 2);
          g.fill();
          break;
        }
        // A bird far off: two wings that flap.
        case "bird": {
          const s = p.size;
          const flap = Math.sin(p.age * 9 + s) * s * 0.5;
          g.strokeStyle = p.color;
          g.lineWidth = Math.max(1.2, s * 0.16);
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(p.x - s, p.y - flap);
          g.quadraticCurveTo(p.x - s * 0.5, p.y - s * 0.5 - flap * 0.3, p.x, p.y);
          g.quadraticCurveTo(p.x + s * 0.5, p.y - s * 0.5 - flap * 0.3, p.x + s, p.y - flap);
          g.stroke();
          break;
        }
        default: {
          g.fillStyle = p.color;
          g.beginPath();
          g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    g.globalAlpha = 1;
  }
}

const CLOUD_SVG = `
<svg viewBox="0 0 220 90" aria-hidden="true">
  <g fill="#fff">
    <ellipse cx="110" cy="66" rx="100" ry="22"/><circle cx="72" cy="48" r="30"/>
    <circle cx="122" cy="36" r="36"/><circle cx="166" cy="54" r="24"/>
  </g>
</svg>`;

// Stars that fade in and out where they are.
function twinkle(ctx, perSecond, dt, colors = ["#ffffff", "#cfe4ff", "#fff3c4"], bottom = 1) {
  for (let i = count(perSecond * dt); i > 0; i--) {
    ctx.fx.add({
      kind: "star",
      x: rand(0, ctx.fx.w),
      y: rand(0, ctx.fx.h * bottom),
      vx: 0,
      vy: 0,
      gravity: 0,
      life: rand(1, 2.5),
      size: rand(0.8, 2.2),
      rot: rand(0, 1),
      color: pick(colors),
    });
  }
}

// A scene sets up the stage and returns a function called every frame with
// the elapsed time in seconds.
const scenes = {
  liftoff(ctx) {
    ctx.stage.innerHTML =
      [
        [-10, 0],
        [45, -2.4],
        [5, -4.6],
      ]
        .map(
          ([left, delay]) =>
            `<div class="passing-cloud" style="left:${left}%;animation-delay:${delay}s">${CLOUD_SVG}</div>`,
        )
        .join("") + `<div class="winner-balloon">${balloonSvg("★", "#ffb703")}</div>`;
    if (ctx.sound) {
      sound.burner(0, 1.1);
      sound.burner(1.5, 0.7);
      sound.burner(2.8, 0.9);
      sound.fanfare(3.6);
    }
    let seat = 0;
    return (t, dt) => {
      const { w, h } = ctx.fx;
      // A crowd of balloons let go from the ground: a rush, then a few.
      const rate = t < 0.3 ? 0 : t < 3.5 ? 16 : 3;
      for (let i = count(rate * dt * ctx.amount); i > 0; i--) {
        seat += 1;
        ctx.fx.add({
          kind: "balloon",
          x: rand(0, w),
          y: h + 40,
          vx: rand(-15, 15),
          vy: -rand(110, 260),
          gravity: -12,
          drag: 0,
          wobble: rand(10, 40),
          life: 12,
          size: rand(9, 20),
          color: balloonColour(seat),
        });
      }
      twinkle(ctx, 4 * ctx.amount, dt, GOLDS);
    };
  },

  stars(ctx) {
    ctx.stage.innerHTML = "";
    let next = 0.4;
    let chimes = 0;
    const meteors = [];
    return (t, dt) => {
      const { w, h } = ctx.fx;
      twinkle(ctx, 30 * ctx.amount, dt);
      if (t >= next) {
        next = t + (t < 3 ? rand(0.15, 0.4) : rand(0.5, 1.2)) / Math.max(ctx.amount, 0.3);
        const speed = rand(500, 900);
        const angle = rand(0.55, 0.95); // below the horizontal, heading left
        meteors.push({
          x: rand(0.3, 1.25) * w,
          y: rand(-0.1, 0.3) * h,
          vx: -Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: rand(0.5, 1.1),
          color: pick(["#ffffff", "#bfe0ff", "#fff3c4"]),
        });
        if (ctx.sound && chimes < 14) {
          chimes += 1;
          sound.chime();
        }
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.life -= dt;
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        ctx.fx.add({ x: m.x, y: m.y, vx: 0, vy: 0, gravity: 0, life: 0.12, size: 3.5, color: "#ffffff" });
        // The tail: sparks left behind, drifting the same way.
        for (let k = 0; k < 3; k++) {
          ctx.fx.add({
            kind: "spark",
            x: m.x + rand(-2, 2),
            y: m.y + rand(-2, 2),
            vx: m.vx * 0.25,
            vy: m.vy * 0.25,
            gravity: 0,
            drag: 2,
            life: rand(0.4, 0.9),
            size: rand(1.5, 3.6),
            color: m.color,
          });
        }
        if (m.life > 0) continue;
        meteors.splice(i, 1);
        // It burns out in a puff of stardust.
        for (let k = 0; k < 18 * ctx.amount; k++) {
          const a = rand(0, Math.PI * 2);
          const sp = rand(30, 160);
          ctx.fx.add({
            kind: "star",
            x: m.x,
            y: m.y,
            vx: Math.cos(a) * sp + m.vx * 0.15,
            vy: Math.sin(a) * sp + m.vy * 0.15,
            gravity: 60,
            drag: 1.5,
            life: rand(0.7, 1.5),
            size: rand(1.2, 2.8),
            rot: rand(0, 1),
            color: pick(GOLDS),
          });
        }
      }
    };
  },

  aurora(ctx) {
    ctx.stage.innerHTML = `
      <div class="aurora a"></div><div class="aurora b"></div><div class="aurora c"></div>
      <div class="treeline"></div>`;
    if (ctx.sound) {
      sound.shimmer(0, 9);
      sound.shimmer(7, 9);
    }
    return (t, dt) => {
      const { w, h } = ctx.fx;
      twinkle(ctx, 14 * ctx.amount, dt, ["#ffffff", "#cfe4ff"], 0.75);
      // Motes of light drifting up out of the curtains.
      for (let i = count(16 * dt * ctx.amount); i > 0; i--) {
        ctx.fx.add({
          x: rand(0, w),
          y: rand(0.2, 0.75) * h,
          vx: rand(-10, 10),
          vy: -rand(10, 50),
          gravity: 0,
          drag: 0,
          wobble: rand(10, 30),
          life: rand(2, 5),
          size: rand(1, 2.6),
          color: pick(LIGHTS),
        });
      }
    };
  },

  sunrise(ctx) {
    ctx.stage.innerHTML = `
      <div class="dawn"></div><div class="rays"></div><div class="sun"></div>
      <div class="horizon"></div>`;
    if (ctx.sound) {
      sound.fanfare(2.2);
      for (const at of [3.2, 4.1, 4.6, 5.8, 6.5, 8]) sound.chirp(at);
    }
    const sun = ctx.stage.querySelector(".sun");
    return (t, dt) => {
      const { w, h } = ctx.fx;
      // Stars go out as the sky lightens.
      if (t < 2.5) twinkle(ctx, 20 * ctx.amount, dt, ["#ffffff"], 0.6);
      if (t > 2.5) {
        // Birds cross the sky in both directions.
        for (let i = count(1.2 * dt * Math.max(ctx.amount, 0.5)); i > 0; i--) {
          const right = Math.random() < 0.5;
          ctx.fx.add({
            kind: "bird",
            x: right ? -20 : w + 20,
            y: rand(0.3, 0.7) * h,
            vx: (right ? 1 : -1) * rand(50, 120),
            vy: -rand(2, 14),
            gravity: 0,
            drag: 0,
            wobble: rand(4, 12),
            life: 14,
            size: rand(6, 13),
            color: "#2a1a3a",
          });
        }
        // The sun throws off sparks of light.
        const r = sun.getBoundingClientRect();
        for (let i = count(14 * dt * ctx.amount); i > 0; i--) {
          const a = rand(Math.PI, Math.PI * 2);
          const sp = rand(40, 180);
          ctx.fx.add({
            kind: "star",
            x: r.left + r.width / 2 + Math.cos(a) * r.width * 0.45,
            y: r.top + r.height / 2 + Math.sin(a) * r.height * 0.45,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp,
            gravity: 20,
            drag: 0.8,
            life: rand(1, 2.2),
            size: rand(1.5, 3.5),
            rot: rand(0, 1),
            color: pick(GOLDS),
          });
        }
      }
    };
  },
};

let running = null;

// Shows the overlay. Returns a promise that resolves when it is closed.
export function celebrate(kind, { name, detail, withSound }) {
  stop();
  const overlay = document.getElementById("celebration");
  const canvas = document.getElementById("fx");
  const stage = document.getElementById("stage");
  document.getElementById("banner-name").textContent = name;
  document.getElementById("banner-score").textContent = detail;
  overlay.hidden = false;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fx = new Particles(canvas);
  const ctx = { fx, stage, sound: withSound, reduced, amount: reduced ? 0.15 : 1 };
  const frame = (scenes[kind] ?? scenes.liftoff)(ctx);
  const onResize = () => fx.resize();
  window.addEventListener("resize", onResize);

  let last = performance.now();
  const start = last;
  let raf = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame((now - start) / 1000, dt);
    fx.step(dt);
    fx.draw();
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return new Promise((resolve) => {
    const close = document.getElementById("close-celebration");
    const onKey = (e) => {
      if (e.key === "Escape") stop();
    };
    running = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("keydown", onKey);
      close.removeEventListener("click", stop);
      overlay.hidden = true;
      stage.innerHTML = "";
      fx.g.clearRect(0, 0, fx.w, fx.h);
      running = null;
      resolve();
    };
    close.addEventListener("click", stop);
    document.addEventListener("keydown", onKey);
    close.focus();
  });
}

export function stop() {
  if (running) running();
}
