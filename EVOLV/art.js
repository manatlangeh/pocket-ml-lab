// The renderer has its own random stream. Resizing never touches simulation data.
const Reef = (() => {
  const { W, H, TAU, clamp, HZ } = Ocean;
  let s = 91234;
  const rand = () =>
    (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
  const mint = "#59f3d6",
    coral = "#ff8078",
    gold = "#ffd37a";
  function circle(c, x, y, r, fill) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = fill;
    c.fill();
  }
  function glow(c, x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    circle(c, x, y, r, g);
  }
  function buffer(w, h) {
    const can = document.createElement("canvas");
    can.width = w;
    can.height = h;
    return can.getContext("2d");
  }
  function noise(n) {
    const grid = Array.from({ length: (n + 1) ** 2 }, () => rand() - 0.5);
    const mix = (a, b, t) => a + (b - a) * (3 - 2 * t) * t * t;
    return (x, y) => {
      x *= n;
      y *= n;
      let i = Math.floor(x),
        j = Math.floor(y),
        k = i + (n + 1) * j;
      return mix(
        mix(grid[k], grid[k + 1], x - i),
        mix(grid[k + n + 1], grid[k + n + 2], x - i),
        y - j,
      );
    };
  }
  function floor() {
    const c = buffer(W, H);
    const img = c.createImageData(W, H);
    const oct = [3, 6, 14, 28, 60, 115, 215].map(noise);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const u = x / W,
          v = y / H,
          i = 4 * (x + y * W);
        let f = 0,
          amp = 1;
        for (let j = 0; j < oct.length; j++) {
          f += oct[j](u, v) * amp;
          amp *= 0.64;
        }
        const deep = 0.8 - Math.hypot(u - 0.47, v - 0.33);
        const beam =
          Math.pow(Math.max(0, Math.sin(u * 31 + v * 7 + f * 0.35)), 6) *
          0.18 *
          (1 - v) ** 3;
        const lit = clamp(deep * 0.78 + f * 0.42 + beam, 0, 1);
        const grain = rand() * 3;
        img.data[i] = 3 + grain + lit * 4;
        img.data[i + 1] = 11 + lit * 43 + grain;
        img.data[i + 2] = 22 + lit * 52 + grain + u * 4;
        img.data[i + 3] = 255;
      }
    c.putImageData(img, 0, 0);
    // Irregular fans and colonies around the edges of the pool.
    function fan(x, y, r, theta, shade) {
      c.save();
      c.translate(x, y);
      c.rotate(theta);
      function limb(l, depth) {
        c.beginPath();
        c.moveTo(0, 0);
        const d = (rand() - 0.5) * l * 0.64;
        c.quadraticCurveTo(l / 2, 0, l, d);
        c.strokeStyle = shade;
        c.lineWidth = depth * 0.55 + 0.4;
        c.stroke();
        c.translate(l, d);
        if (depth === 0) {
          circle(c, 0, 0, rand() * 1.65, shade);
          return;
        }
        for (let i of [-1, 1]) {
          c.save();
          c.rotate(i * (0.22 + rand() * 0.54));
          limb(l * (0.58 + rand() * 0.3), depth - 1);
          c.restore();
        }
      }
      limb(r, 5);
      c.restore();
    }
    for (let [x, y, r] of [
      [-4, 66, 106],
      [15, 167, 56],
      [294, -26, 70],
      [1146, 11, 88],
      [1158, 447, 68],
      [1034, 830, 118],
      [829, 844, 64],
      [20, 745, 96],
      [105, 822, 88],
      [-28, 515, 74],
    ]) {
      glow(c, x, y, r * 2, "#10557355");
      for (let i = 0; i < 46; i++) {
        const a = rand() * TAU,
          rad = Math.sqrt(rand()) * r;
        const X = x + Math.cos(a) * rad,
          Y = y + Math.sin(a) * rad;
        const t = rand() * r * 0.45 + 4;
        const g = c.createRadialGradient(X - t * 0.37, Y - t * 0.6, 0, X, Y, t);
        g.addColorStop(0, "#123548");
        g.addColorStop(1, "#06111f");
        circle(c, X, Y, t, g);
        if (i % 4 === 0)
          fan(X, Y, t * 0.52, rand() * TAU, i % 8 ? "#1e686c77" : "#2c4e8380");
      }
      for (let i = 0; i < 8; i++) {
        const a = rand() * TAU,
          X = x + Math.cos(a) * r * 0.84,
          Y = y + Math.sin(a) * r * 0.84;
        for (let j = 0; j < 15; j++) {
          const b = rand() * TAU,
            rad = rand() * 19,
            px = X + Math.cos(b) * rad,
            py = Y + Math.sin(b) * rad;
          const size = 1 + rand() * 3.6;
          circle(c, px, py, size, "#25637699");
          circle(c, px, py, size * 0.68, "#0a2137");
          circle(c, px - size * 0.55, py - size * 0.4, 0.65, "#62b4c5a0");
        }
      }
    }
    for (let i = 0; i < 2400; i++) {
      const x = rand() * W,
        y = rand() * H,
        r = 0.15 + rand() ** 3 * 1.2;
      circle(c, x, y, r, rand() > 0.6 ? "#9debe335" : "#aad6fb18");
    }
    return c.canvas;
  }
  const backdrop = floor();
  const motes = Array.from({ length: 180 }, () => [
    rand() * W,
    rand() * H,
    0.3 + rand(),
    rand() * TAU,
  ]);
  const shapes = new WeakMap();
  function hueOf(a) {
    return a.hunter ? 327 + a.dna.colour * 68 : 129 + a.dna.colour * 88;
  }
  function sprite(a) {
    const d = a.dna,
      hunter = a.hunter;
    if (shapes.has(d)) return shapes.get(d);
    const c = buffer(224, 224);
    c.translate(112, 112);
    c.scale(2.8 * (1.65 - d.build * 0.65), 2.8 * d.build);
    const hue = hueOf(a);
    const col = (l, a = 1) => `hsla(${hue},96%,${l}%,${a})`;
    const path = (d, fill, stroke, width = 0.6) => {
      const p = new Path2D(d);
      if (fill) {
        c.fillStyle = fill;
        c.fill(p);
      }
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = width;
        c.stroke(p);
      }
    };
    glow(c, 0, 0, 38, hunter ? "#fa31572e" : "#20efce28");
    const g = c.createLinearGradient(-12, 0, 10, 0);
    g.addColorStop(0, col(41, 0.12));
    g.addColorStop(0.68, col(61, 0.83));
    g.addColorStop(1, col(87));
    for (let side of [-1, 1]) {
      c.save();
      c.scale(1, side);
      for (let k = 1; k < Math.round(d.fins); k++) {
        const span = (hunter ? 15 : 10) + k * 2;
        path(
          `M -2 2 Q -7 ${span} ${-12 - k * 5} ${span - k} L -8 1 Z`,
          g,
          col(82, 0.8),
        );
        path(`M -5 3 L ${-12 - k * 5} ${span - k}`, null, col(90, 0.6), 0.5);
      }
      for (let k = 0; k < Math.round(d.spikes); k++) {
        const x = 6 - k * 3;
        path(`M${x} 3 l-2 ${5 + 2 * d.armour} l-1 -6Z`, col(86), col(90));
      }

      if (hunter) {
        path(
          "M 9 2 Q 3 9 -13 14 L -6 6 L -17 8 Q -8 3 -5 0 Z",
          g,
          col(69, 0.94),
        );
        path("M 6 3 Q -2 5 -12 13 L -3 5 Z", col(75, 0.66));
        path("M 6 2 L -13 7 M 4 3 L -9 11", null, col(89, 0.88), 0.36);
      } else {
        path("M 6 2 Q -1 12 -10 9 Q -6 5 -7 1 Z", g, col(72, 0.95));
        path("M 5 3 Q 0 8 -9 9 M 4 3 L -6 7", null, col(89, 0.68), 0.42);
      }
      c.restore();
    }
    path(
      hunter
        ? "M 15 0 Q 4 -9 -12 -3 L -9 0 L -12 3 Q 4 9 15 0"
        : "M 10 0 C 10 -8 0 -10 -9 -4 Q -6 0 -9 4 C 0 10 10 8 10 0",
      g,
      col(83),
    );
    path("M 7 0 Q 2 -3 -8 0 Q 2 3 7 0", col(93));
    for (const side of [-1, 1]) {
      const style = Math.round(d.pattern);
      for (let k = 0; k < 4; k++) {
        if (style === 0)
          circle(c, -2 * k, side * (2.8 + 0.5 * Math.sin(k)), 0.74, col(96));
        if (style === 1)
          path(`M${-2 * k} 0 l-1 ${side * 4}`, null, col(22, 0.75), 0.8);
      }
      if (style === 2)
        path(
          `M4 ${side * 2} Q0 ${side * 5} -9 ${side * 4}`,
          null,
          col(99, 0.9),
          1,
        );
      if (d.armour > 0.46)
        path(
          `M4 0 L-2 ${side * 4} L-7 0Z`,
          col(24, d.armour * 0.8),
          col(91),
          0.6,
        );
      for (let i = 0; i < Math.round(d.eyes); i++) {
        const x = 6.4 - i * 2.8;
        circle(c, x, side * 2.75, 1.16, "#092336");
        circle(c, x + 0.36, side * 2.56, 0.52, "#fff");
      }
    }
    glow(c, 1, 0, 6, hunter ? "#fff5dfac" : "#e0fffba0");
    shapes.set(d, c.canvas);
    return c.canvas;
  }
  function drawAnimal(c, a, t, id) {
    c.save();
    c.translate(a.x, a.y);
    c.rotate(a.dir);
    const size = a.traits[2] * (a.hunter ? 1.38 : 1);
    const phase = t * (a.hunter ? 5 : 6.4) * a.traits[0] + a.phase;
    const color = a.hunter ? coral : mint;
    c.globalAlpha *= 1 - 0.32 * a.dna.camouflage;
    if (a.pulse > 0) {
      c.beginPath();
      c.arc(0, 0, 12 + 1.2 * (16 - a.pulse), 0, TAU);
      c.strokeStyle =
        color +
        Math.round(a.pulse * 7)
          .toString(16)
          .padStart(2, "0");
      c.lineWidth = 1.25;
      c.stroke();
    }
    c.scale(size, size);
    for (let k = -1; k <= 1; k++) {
      c.beginPath();
      c.moveTo(-6, k * 3);
      const end = (a.hunter ? 33 : 31) * a.dna.tail - (k ? 6 : 0);
      const wave = Math.sin(phase + k * 0.45) * 5;
      c.bezierCurveTo(
        -17,
        k * 3 + wave,
        -end * 0.75,
        k * 5 - wave * 1.5,
        -end,
        k * 5 + Math.cos(phase) * 5,
      );
      c.lineWidth = k ? 0.75 : 1.64;
      c.strokeStyle = color + (k ? "83" : "bd");
      c.stroke();
      circle(c, -end, k * 5 + Math.cos(phase) * 5, k ? 0.75 : 1, color + "ab");
    }
    c.scale(1, 0.93 + 0.11 * Math.cos(phase));
    c.drawImage(sprite(a), -40, -40, 80, 80);
    c.restore();
    if (id === a.id) {
      c.save();
      c.translate(a.x, a.y);
      c.strokeStyle = color;
      c.lineWidth = 1.5;
      c.setLineDash([13, 5]);
      c.beginPath();
      c.arc(0, 0, 22 * size, 0, TAU);
      c.stroke();
      c.restore();
    }
  }
  function portrait(canvas, a) {
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save();
    c.translate(canvas.width * 0.65, canvas.height * 0.46);
    const scale = Math.min(canvas.width / 104, canvas.height / 65);
    c.scale(scale, scale);
    drawAnimal(c, { ...a, x: 0, y: 0, dir: -0.24, phase: 0.4 }, 0.24, null);
    c.restore();
  }
  function planet(c, w, t) {
    const sky = w.sky;
    const water = c.createLinearGradient(0, 0, 0, H);
    water.addColorStop(0, w.ice ? "#6accff85" : "#368ffe40");
    water.addColorStop(0.4, w.ice ? "#387bb962" : "#205a9904");
    water.addColorStop(1, w.ice ? "#32758954" : "#02c08034");
    c.fillStyle = water;
    c.fillRect(0, 0, W, H);
    c.fillStyle = "rgba(3,1,30," + 0.48 * (1 - sky.light) + ")";
    c.fillRect(0, 0, W, H);
    // The same velocity field drives streamlines and the simulation.
    if (w.flow) {
      c.lineWidth = 1.15;
      for (let i = 0; i < 86; i++) {
        const x = (i * 387.7) % W,
          y = 27 + ((i * 199.2) % (H - 50)),
          [dx, dy] = Ocean.current(w, x, y);
        const f = (i * 0.37 + t * 0.3) % 1;
        c.strokeStyle =
          "rgba(125,228,255," + 0.24 * Math.sin(f * Math.PI) + ")";
        c.beginPath();
        c.moveTo(x + dx * f * 6, y + dy * f * 6);
        c.lineTo(x + dx * (6 * f + 1.8), y + dy * (6 * f + 1.8));
        c.stroke();
      }
    }
    c.save();
    const ice = w.ice ? 125 : 14 + sky.cold * 45;
    for (let x = -10; x < W + 20; x += 32) {
      const length = ice * (0.54 + 0.45 * Math.sin(x * 37));
      c.fillStyle = "#81cafd3d";
      c.strokeStyle = "#9fdaff40";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x - 6, 0);
      c.lineTo(x + 11, length);
      c.lineTo(x + 30, length * 0.68);
      c.lineTo(x + 43, 0);
      c.fill();
      c.stroke();
    }
    if (w.divide) {
      for (let i = 0; i < 64; i++) {
        const x = W / 2 + Math.sin(i * 2) * 6,
          y = (H * i) / 63;
        circle(c, x, y, 16 + Math.sin(i) * 4, "#0a1524");
        circle(c, x - 3, y - 3, 9 + Math.cos(i) * 3, "#273a50");
        circle(c, x - 5, y - 7, 3, "#55788c");
      }
    }
    c.translate(Ocean.vent.x, Ocean.vent.y);
    const active = w.eruption > 0;
    glow(c, 0, 0, active ? 155 : 65, active ? "#ff4c17bf" : "#eb864333");
    for (let i = 0; i < 13; i++) {
      c.rotate(TAU / 13);
      circle(c, 22, 0, 10 + Math.sin(i * 5) * 5, "#172538");
      circle(c, 19, -3, 7, "#443039");
      circle(c, 15, -2, 3, "#b76346");
    }
    circle(c, 0, 0, 16, "#251c29");
    glow(c, 0, 0, 21, active ? "#ffe596ff" : "#ed653aaa");
    if (active) {
      c.beginPath();
      c.arc(0, 0, 105, 0, TAU);
      c.strokeStyle = "#ff825e99";
      c.stroke();
      for (let i = 0; i < 80; i++) {
        c.rotate(2.4);
        const f = (i * 0.127 + t * 0.54) % 1;
        circle(c, f * 104, 0, 1.9 * (1 - f) + 0.6, "#ffb360");
      }
    }
    c.restore();
  }
  const speck = buffer(64, 64);
  glow(speck, 32, 32, 32, "#ffba393e");
  glow(speck, 32, 32, 12, "#ffbe56ac");
  circle(speck, 32, 32, 5.8, "#ffce63");
  circle(speck, 31, 31, 3, "#fff9bc");
  const clampCam = (cam) => {
    for (const [k, len] of [
      ["x", W],
      ["y", H],
    ]) {
      const half = len / (2 * cam.z);
      cam[k] = clamp(cam[k], half, len - half);
    }
  };
  function position(canvas, cam, x, y) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: cam.x + (((x - rect.left) / rect.width - 0.5) * W) / cam.z,
      y: cam.y + (((y - rect.top) / rect.height - 0.5) * H) / cam.z,
    };
  }
  function paint(canvas, w, cam, id, hover, tool) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.round(canvas.clientWidth * ratio),
      ch = Math.round(canvas.clientHeight * ratio);
    if (!cw || !ch) return;
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const c = canvas.getContext("2d", { alpha: false });
    const t = w.tick / HZ;
    c.setTransform(
      (cw * cam.z) / W,
      0,
      0,
      (ch * cam.z) / H,
      cw * (0.5 - (cam.x * cam.z) / W),
      ch * (0.5 - (cam.y * cam.z) / H),
    );
    c.drawImage(backdrop, 0, 0);
    planet(c, w, t);
    c.fillStyle = w.drought ? "#6a422537" : "#00000000";
    if (w.drought) c.fillRect(0, 0, W, H);
    for (const [x, y, r, p] of motes) {
      circle(
        c,
        x + 5 * Math.sin(p + t * 0.4),
        (y + H - ((t * r * 2) % H)) % H,
        r,
        "#81c3da55",
      );
    }
    const selected = w.agents.find((a) => a.id === id);
    if (selected) {
      c.save();
      const color = selected.hunter ? coral : mint;
      const sight = Ocean.sight(selected, w.sky);
      circle(c, selected.x, selected.y, sight, color + "0a");
      c.strokeStyle = color + "6a";
      c.setLineDash([4, 6]);
      c.lineWidth = 1;
      c.stroke();
      if (selected.memory) {
        const { x, y } = selected.memory;
        circle(c, x, y, 36, "#ff70641c");
        c.strokeStyle = coral;
        c.stroke();
      }
      const peer = w.agents.find((p) => p.id === selected.neighbor);
      if (peer) {
        c.strokeStyle = "#cbafff";
        c.beginPath();
        c.moveTo(selected.x, selected.y);
        c.lineTo(peer.x, peer.y);
        c.stroke();
      }
      if (selected.target) {
        c.beginPath();
        c.moveTo(selected.x, selected.y);
        c.lineTo(selected.target.x, selected.target.y);
        c.strokeStyle = color;
        c.stroke();
      }
      c.restore();
    }
    for (const f of w.food) {
      const d = 12 + f.f * 6 + Math.sin(f.f * 50 + t * 2) * 2;
      c.drawImage(speck.canvas, f.x - d, f.y - d, 2 * d, 2 * d);
    }
    for (const e of w.effects) {
      const frac = (w.tick - e.tick) / HZ / 1.2;
      const big = ["meteor", "bloom"].includes(e.kind);
      const r = { eat: 10, hunt: 32, birth: 25, meteor: 140, bloom: 68 }[
        e.kind
      ];
      const color = ["hunt", "meteor"].includes(e.kind)
        ? coral
        : e.kind === "birth"
          ? mint
          : gold;
      c.globalAlpha = (1 - frac) ** (big ? 1 : 3);
      c.beginPath();
      c.arc(e.x, e.y, r * Math.sqrt(frac), 0, TAU);
      c.strokeStyle = color;
      c.lineWidth = big ? 3 : 1;
      c.stroke();
      if (big) glow(c, e.x, e.y, r, color + "55");
      c.globalAlpha = 1;
    }
    for (const a of w.agents) if (a !== selected) drawAnimal(c, a, t, id);
    if (selected) drawAnimal(c, selected, t, id);
    if (hover) {
      const { x, y } = hover;
      const near = tool ? null : pick(w, hover);
      if (near || tool) {
        const color =
          tool === "meteor" ? coral : tool === "bloom" ? gold : "#ffffff";
        circle(
          c,
          near?.x ?? x,
          near?.y ?? y,
          tool === "meteor" ? 140 : tool === "bloom" ? 60 : 23,
          color + "19",
        );
        c.strokeStyle = color + "aa";
        c.lineWidth = 1.3;
        c.stroke();
      }
    }
  }
  function pick(w, point) {
    let best = 32 ** 2,
      result = null;
    for (const a of w.agents) {
      const d = Ocean.distance(a, point);
      if (d < best) {
        best = d;
        result = a;
      }
    }
    return result;
  }
  return {
    paint,
    pick,
    position,
    clampCam,
    mint,
    coral,
    gold,
    sprite,
    portrait,
  };
})();
