// The winner's celebrations: a balloon lifting off, shooting stars, the
// northern lights and a sunrise. Each one is a scene for the celebration
// overlay in celebration.js, which benbirt/flip7-scorecard provides along with
// particles.js.

import { balloonColour, balloonSvg } from "./balloon.js";
import { showCelebration } from "./celebration.js";
import { count, pick, rand } from "./particles.js";
import * as sound from "./sound.js";

const GOLDS = ["#ffd166", "#ffe58a", "#fff3c4", "#ffb703"];
const LIGHTS = ["#3dffb4", "#7c5cff", "#37d4ff", "#b6ffdf"];

// The particle kinds these scenes add to the ones Particles draws.
const DRAWERS = {
  // A party balloon on a string.
  balloon(g, p) {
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
  },
  // A bird far off: two wings that flap.
  bird(g, p) {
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
  },
};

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
      fadeIn: 0.3,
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
          fadeIn: 0.3,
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

// Shows the overlay with one of the celebrations. Returns a promise that
// resolves when it is closed.
export function celebrate(kind, { name, detail, withSound }) {
  return showCelebration(scenes[kind] ?? scenes.liftoff, { name, detail, withSound, drawers: DRAWERS });
}
