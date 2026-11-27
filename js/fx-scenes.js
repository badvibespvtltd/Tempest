/* Background scenes for #fx-field. Each scene: init(env), update(dt, env), draw(ctx, env), optional tap(x, y, env).
   env = { W, H, dark, pointer: { x, y, influence, speed } } */
(function () {
  var TAU = Math.PI * 2;

  function rnd(a, b) {
    return a + Math.random() * (b - a);
  }

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function count(env, div, lo, hi) {
    return clamp(Math.round((env.W * env.H) / div), lo, hi);
  }

  function rgba(c, a) {
    return "rgba(" + c + "," + clamp(a, 0, 1).toFixed(3) + ")";
  }

  function dot(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  function lerp3(a, b, k) {
    return Math.round(a[0] + (b[0] - a[0]) * k) + "," + Math.round(a[1] + (b[1] - a[1]) * k) + "," + Math.round(a[2] + (b[2] - a[2]) * k);
  }

  // Push a particle (with vx/vy impulse velocity) away from the pointer.
  function push(p, env, R, force, dt) {
    var pt = env.pointer;
    if (pt.influence < 0.02) return;
    var dx = p.x - pt.x;
    var dy = p.y - pt.y;
    var d2 = dx * dx + dy * dy;
    if (d2 > R * R || d2 < 0.01) return;
    var d = Math.sqrt(d2);
    var k = 1 - d / R;
    var f = k * k * force * pt.influence * dt;
    p.vx += (dx / d) * f;
    p.vy += (dy / d) * f;
  }

  function blast(list, x, y, R, force) {
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var dx = p.x - x;
      var dy = p.y - y;
      var d = Math.hypot(dx, dy);
      if (d < R && d > 0.1) {
        var f = (1 - d / R) * force;
        p.vx += (dx / d) * f;
        p.vy += (dy / d) * f;
      }
    }
  }

  function damp(p, dt, rate) {
    var k = Math.exp(-dt * rate);
    p.vx *= k;
    p.vy *= k;
  }

  /* ---------- Snow ---------- */
  var snow = {
    init: function (env) {
      this.t = 0;
      this.f = [];
      var n = count(env, 6500, 50, 340);
      for (var i = 0; i < n; i++) this.f.push(this.make(env, true));
    },
    make: function (env, anywhere) {
      var r = 0.6 + Math.pow(Math.random(), 2.2) * 3;
      return { x: rnd(0, env.W), y: anywhere ? rnd(-10, env.H) : rnd(-30, -6), r: r, fall: 10 + r * 15 + rnd(0, 8), ph: rnd(0, TAU), sw: rnd(0.5, 1.5), a: rnd(0.35, 0.85), vx: 0, vy: 0 };
    },
    update: function (dt, env) {
      this.t += dt;
      var wind = Math.sin(this.t * 0.11) * 16 + Math.sin(this.t * 0.41 + 1) * 6;
      for (var i = 0; i < this.f.length; i++) {
        var p = this.f[i];
        push(p, env, 120, 1400, dt);
        damp(p, dt, 2.2);
        p.x += (wind * (0.4 + p.r / 3) + Math.sin(this.t * p.sw + p.ph) * 9 * p.sw + p.vx) * dt;
        p.y += (p.fall + p.vy) * dt;
        if (p.y > env.H + 8) {
          this.f[i] = this.make(env, false);
          continue;
        }
        if (p.x < -10) p.x += env.W + 20;
        else if (p.x > env.W + 10) p.x -= env.W + 20;
      }
    },
    tap: function (x, y) {
      blast(this.f, x, y, 200, 260);
    },
    draw: function (ctx, env) {
      var c = env.dark ? "232,242,255" : "96,128,176";
      for (var i = 0; i < this.f.length; i++) {
        var p = this.f[i];
        ctx.fillStyle = rgba(c, p.a);
        dot(ctx, p.x, p.y, p.r);
        if (p.r > 2) {
          ctx.fillStyle = rgba(c, p.a * 0.12);
          dot(ctx, p.x, p.y, p.r * 2.6);
        }
      }
    }
  };

  /* ---------- Fire (rising embers) ---------- */
  var EMBER = [[255, 226, 140], [255, 140, 40], [200, 40, 20]];
  var fire = {
    init: function (env) {
      this.t = 0;
      this.e = [];
      this.acc = 0;
      this.rate = count(env, 9000, 40, 220);
    },
    spawn: function (x, y, burst) {
      if (this.e.length > 700) return;
      this.e.push({
        x: x,
        y: y,
        vx: burst ? rnd(-140, 140) : rnd(-10, 10),
        vy: burst ? rnd(-240, -30) : -rnd(30, 110),
        r: rnd(0.7, 2.4),
        age: 0,
        life: burst ? rnd(0.6, 1.4) : rnd(2.5, 6),
        seed: rnd(0, TAU),
        fl: rnd(6, 14)
      });
    },
    update: function (dt, env) {
      this.t += dt;
      this.acc += dt * this.rate;
      while (this.acc >= 1) {
        this.acc -= 1;
        this.spawn(rnd(-20, env.W + 20), env.H + rnd(2, 20), false);
      }
      var pt = env.pointer;
      if (pt.influence > 0.3 && pt.speed > 200) {
        var n = pt.speed * dt * 0.012;
        while (n > 0) {
          if (Math.random() < n) this.spawn(pt.x + rnd(-6, 6), pt.y + rnd(-6, 6), true);
          n -= 1;
        }
      }
      var e = this.e;
      for (var i = e.length - 1; i >= 0; i--) {
        var p = e[i];
        p.age += dt;
        if (p.age >= p.life || p.y < -20) {
          e[i] = e[e.length - 1];
          e.pop();
          continue;
        }
        push(p, env, 110, 900, dt);
        p.vx += Math.sin(this.t * 2.2 + p.seed) * 30 * dt;
        p.vx *= Math.exp(-dt * 0.8);
        p.vy -= 18 * dt;
        p.vy *= Math.exp(-dt * 0.3);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
    },
    tap: function (x, y) {
      for (var i = 0; i < 36; i++) this.spawn(x, y, true);
    },
    draw: function (ctx, env) {
      var H = env.H;
      var glow = 0.85 + 0.15 * Math.sin(this.t * 1.7) * Math.sin(this.t * 0.63 + 2);
      var g = ctx.createLinearGradient(0, H, 0, H * 0.55);
      g.addColorStop(0, env.dark ? rgba("255,80,20", 0.2 * glow) : rgba("255,120,40", 0.16 * glow));
      g.addColorStop(1, "rgba(255,80,20,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, H * 0.55, env.W, H * 0.45);
      ctx.globalCompositeOperation = env.dark ? "lighter" : "source-over";
      for (var i = 0; i < this.e.length; i++) {
        var p = this.e[i];
        var k = p.age / p.life;
        var fl = 0.75 + 0.25 * Math.sin(this.t * p.fl + p.seed);
        var a = Math.pow(1 - k, 1.3) * fl * (p.age < 0.3 ? p.age / 0.3 : 1);
        var c = k < 0.35 ? lerp3(EMBER[0], EMBER[1], k / 0.35) : lerp3(EMBER[1], EMBER[2], (k - 0.35) / 0.65);
        if (!env.dark) a *= 0.9;
        ctx.fillStyle = rgba(c, a * 0.18);
        dot(ctx, p.x, p.y, p.r * 3.2);
        ctx.fillStyle = rgba(c, a);
        dot(ctx, p.x, p.y, p.r);
      }
      ctx.globalCompositeOperation = "source-over";
    }
  };

  /* ---------- Water (bubbles, ripples, light rays) ---------- */
  var water = {
    init: function (env) {
      this.t = 0;
      this.b = [];
      this.rp = [];
      this.acc = 0;
      this.rate = count(env, 30000, 10, 60);
      this.trail = 0;
      this.lx = null;
      this.ly = 0;
      this.rays = [];
      for (var i = 0; i < 5; i++) this.rays.push({ x: rnd(0, 1), w: rnd(60, 160), ph: rnd(0, TAU), sp: rnd(0.1, 0.25) });
    },
    spawn: function (env, x, y) {
      if (this.b.length > 220) return;
      var r = 1.2 + Math.pow(Math.random(), 2) * 6;
      this.b.push({ x: x, y: y, r: r, vx: 0, vy: 0, rise: 14 + r * 7, ph: rnd(0, TAU), top: rnd(-20, env.H * 0.5) });
    },
    ripple: function (x, y, big, delay) {
      if (this.rp.length > 40) this.rp.shift();
      this.rp.push({ x: x, y: y, r: delay ? -delay : 0, max: big ? rnd(150, 230) : rnd(50, 90), sp: big ? 120 : 70 });
    },
    update: function (dt, env) {
      this.t += dt;
      this.acc += dt * this.rate;
      while (this.acc >= 1) {
        this.acc -= 1;
        this.spawn(env, rnd(0, env.W), env.H + 10);
      }
      var pt = env.pointer;
      if (pt.influence > 0.3) {
        if (this.lx !== null) this.trail += Math.hypot(pt.x - this.lx, pt.y - this.ly);
        this.lx = pt.x;
        this.ly = pt.y;
        if (this.trail > 70) {
          this.trail = 0;
          this.ripple(pt.x, pt.y, false);
        }
      } else this.lx = null;
      if (Math.random() < dt * 0.4) this.ripple(rnd(0, env.W), rnd(0, env.H), false);
      var b = this.b;
      for (var i = b.length - 1; i >= 0; i--) {
        var p = b[i];
        push(p, env, 100, 700, dt);
        damp(p, dt, 2);
        p.x += (Math.sin(this.t * 2 + p.ph) * 8 + p.vx) * dt;
        p.y += (-p.rise + p.vy) * dt;
        if (p.y < p.top) {
          if (p.r > 4) this.ripple(p.x, p.y, false);
          b[i] = b[b.length - 1];
          b.pop();
        }
      }
      for (var j = this.rp.length - 1; j >= 0; j--) {
        var r = this.rp[j];
        r.r += r.sp * dt;
        if (r.r > r.max) this.rp.splice(j, 1);
      }
    },
    tap: function (x, y) {
      this.ripple(x, y, true, 0);
      this.ripple(x, y, true, 30);
      blast(this.b, x, y, 160, 220);
    },
    draw: function (ctx, env) {
      var W = env.W;
      var H = env.H;
      var c = env.dark ? "110,195,255" : "30,110,190";
      ctx.globalCompositeOperation = env.dark ? "lighter" : "source-over";
      for (var i = 0; i < this.rays.length; i++) {
        var ry = this.rays[i];
        var cx = (ry.x + Math.sin(this.t * ry.sp + ry.ph) * 0.08) * W;
        var g = ctx.createLinearGradient(0, 0, 0, H * 0.85);
        g.addColorStop(0, rgba(c, env.dark ? 0.07 : 0.06));
        g.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(cx - ry.w / 2, 0);
        ctx.lineTo(cx + ry.w / 2, 0);
        ctx.lineTo(cx + ry.w * 1.4 + H * 0.15, H);
        ctx.lineTo(cx - ry.w * 0.2 + H * 0.15, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";

      ctx.lineWidth = 1;
      ctx.strokeStyle = rgba(c, 0.07);
      for (var w = 0; w < 4; w++) {
        var y0 = H * (0.18 + 0.22 * w);
        ctx.beginPath();
        for (var x = 0; x <= W + 18; x += 18) {
          var y = y0 + Math.sin(x * 0.008 + this.t * 0.6 + w) * 14 + Math.sin(x * 0.021 - this.t * 0.9 + w * 2) * 6;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      for (var j = 0; j < this.rp.length; j++) {
        var r = this.rp[j];
        if (r.r <= 0) continue;
        var a = Math.pow(1 - r.r / r.max, 1.5) * 0.45;
        ctx.strokeStyle = rgba(c, a);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, TAU);
        ctx.stroke();
        ctx.strokeStyle = rgba(c, a * 0.5);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r * 0.6, 0, TAU);
        ctx.stroke();
      }

      for (var k = 0; k < this.b.length; k++) {
        var p = this.b[k];
        ctx.fillStyle = rgba(c, 0.06);
        dot(ctx, p.x, p.y, p.r);
        ctx.strokeStyle = rgba(c, 0.42);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        ctx.stroke();
        ctx.fillStyle = rgba(env.dark ? "230,245,255" : "255,255,255", 0.65);
        dot(ctx, p.x - p.r * 0.35, p.y - p.r * 0.35, Math.max(0.6, p.r * 0.25));
      }
    }
  };

  /* ---------- Storm (rain, umbrella cursor, lightning) ---------- */
  var storm = {
    init: function (env) {
      this.t = 0;
      this.d = [];
      this.sp = [];
      this.flash = 0;
      this.bolt = null;
      this.next = rnd(4, 9);
      this.cool = 0;
      var n = count(env, 5000, 60, 380);
      for (var i = 0; i < n; i++) this.d.push(this.make(env, true));
    },
    make: function (env, any) {
      var z = rnd(0.4, 1);
      return { x: rnd(-env.H * 0.3, env.W), y: any ? rnd(-env.H, env.H) : rnd(-60, -10), z: z, len: 10 + z * 16, v: 500 + z * 500 };
    },
    splash: function (x, y) {
      if (this.sp.length < 120) this.sp.push({ x: x, y: y, t: 0 });
    },
    strike: function (env, x) {
      var pts = [];
      var y = 0;
      var end = rnd(0.45, 0.85) * env.H;
      var branches = [];
      pts.push([x, 0]);
      while (y < end) {
        y += rnd(14, 30);
        x += rnd(-20, 20);
        pts.push([x, y]);
        if (Math.random() < 0.12 && branches.length < 3) {
          var bx = x;
          var by = y;
          var br = [[bx, by]];
          var dir = Math.random() < 0.5 ? -1 : 1;
          for (var i = 0, n = Math.floor(rnd(3, 7)); i < n; i++) {
            by += rnd(10, 24);
            bx += dir * rnd(4, 22);
            br.push([bx, by]);
          }
          branches.push(br);
        }
      }
      this.bolt = { pts: pts, br: branches, life: 0.5 };
      this.flash = 1;
    },
    update: function (dt, env) {
      this.t += dt;
      this.cool = Math.max(0, this.cool - dt);
      var slope = 0.22 + Math.sin(this.t * 0.2) * 0.08;
      var pt = env.pointer;
      var umb = pt.influence > 0.3;
      var R = 60;
      for (var i = 0; i < this.d.length; i++) {
        var d = this.d[i];
        d.y += d.v * dt;
        d.x += d.v * dt * slope;
        if (umb) {
          var dx = d.x - pt.x;
          var dy = d.y - pt.y;
          if (dy < 0 && dx * dx + dy * dy < R * R) {
            this.splash(d.x, d.y);
            this.d[i] = this.make(env, false);
            continue;
          }
        }
        if (d.y > env.H) {
          if (d.z > 0.7) this.splash(d.x, env.H - rnd(0, 6));
          this.d[i] = this.make(env, false);
        }
      }
      for (var j = this.sp.length - 1; j >= 0; j--) {
        this.sp[j].t += dt;
        if (this.sp[j].t > 0.35) this.sp.splice(j, 1);
      }
      this.next -= dt;
      if (this.next <= 0) {
        this.strike(env, rnd(env.W * 0.1, env.W * 0.9));
        this.next = rnd(7, 16);
      }
      this.flash = Math.max(0, this.flash - dt * 2.2);
      if (this.bolt) {
        this.bolt.life -= dt;
        if (this.bolt.life <= 0) this.bolt = null;
      }
    },
    tap: function (x, y, env) {
      if (this.cool > 0) return;
      this.cool = 1.5;
      this.strike(env, x);
    },
    path: function (ctx, pts) {
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    },
    draw: function (ctx, env) {
      var dark = env.dark;
      if (this.flash > 0) {
        var fl = this.flash * (this.flash > 0.6 && this.flash < 0.75 ? 0.3 : 1);
        ctx.fillStyle = rgba(dark ? "190,205,255" : "255,255,255", fl * (dark ? 0.13 : 0.35));
        ctx.fillRect(0, 0, env.W, env.H);
      }
      var c = dark ? "170,195,235" : "70,95,140";
      var slope = 0.22 + Math.sin(this.t * 0.2) * 0.08;
      var buckets = [[], [], []];
      for (var i = 0; i < this.d.length; i++) {
        var d = this.d[i];
        buckets[d.z < 0.6 ? 0 : d.z < 0.8 ? 1 : 2].push(d);
      }
      ctx.lineCap = "round";
      for (var b = 0; b < 3; b++) {
        ctx.strokeStyle = rgba(c, 0.18 + b * 0.13);
        ctx.lineWidth = b === 2 ? 1.3 : 1;
        ctx.beginPath();
        for (var k = 0; k < buckets[b].length; k++) {
          var q = buckets[b][k];
          ctx.moveTo(q.x, q.y);
          ctx.lineTo(q.x - q.len * slope, q.y - q.len);
        }
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      for (var s = 0; s < this.sp.length; s++) {
        var sp = this.sp[s];
        var rr = 2 + sp.t * 30;
        ctx.strokeStyle = rgba(c, (1 - sp.t / 0.35) * 0.5);
        ctx.beginPath();
        ctx.ellipse(sp.x, sp.y, rr, rr * 0.35, 0, Math.PI, TAU);
        ctx.stroke();
      }
      if (this.bolt) {
        var a = this.bolt.life / 0.5;
        if (this.bolt.life > 0.3 && this.bolt.life < 0.36) a *= 0.25;
        var bc = dark ? "220,230,255" : "90,110,200";
        ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
        ctx.lineJoin = "round";
        var passes = [[7, 0.12], [3, 0.3], [1.4, 0.95]];
        for (var p = 0; p < passes.length; p++) {
          ctx.lineWidth = passes[p][0];
          ctx.strokeStyle = rgba(bc, passes[p][1] * a);
          ctx.beginPath();
          this.path(ctx, this.bolt.pts);
          ctx.stroke();
          ctx.lineWidth = passes[p][0] * 0.6;
          ctx.beginPath();
          for (var br = 0; br < this.bolt.br.length; br++) this.path(ctx, this.bolt.br[br]);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = "source-over";
      }
    }
  };

  /* ---------- Stars (parallax, twinkle, shooting stars) ---------- */
  var STAR_TINTS = ["255,255,255", "200,220,255", "255,232,200"];
  var stars = {
    init: function (env) {
      this.t = 0;
      this.s = [];
      this.sh = [];
      this.next = rnd(2, 5);
      this.ox = 0;
      this.oy = 0;
      var n = count(env, 3500, 120, 600);
      for (var i = 0; i < n; i++) {
        var z = Math.pow(Math.random(), 1.8);
        this.s.push({ x: rnd(0, env.W), y: rnd(0, env.H), z: z, r: 0.4 + z * 1.5, ph: rnd(0, TAU), tw: rnd(0.6, 2.5), a: rnd(0.35, 1), c: STAR_TINTS[Math.floor(Math.random() * 3)] });
      }
      this.neb = [
        { x: rnd(0.1, 0.4), y: rnd(0.1, 0.5), r: rnd(0.35, 0.5), c: "120,80,220" },
        { x: rnd(0.6, 0.9), y: rnd(0.4, 0.8), r: rnd(0.3, 0.45), c: "40,120,220" }
      ];
    },
    shoot: function (x, y) {
      this.sh.push({ x: x, y: y, vx: -rnd(500, 800), vy: rnd(150, 300), life: 0, max: rnd(0.6, 1.1) });
    },
    update: function (dt, env) {
      this.t += dt;
      var pt = env.pointer;
      var tx = pt.influence > 0.02 ? (env.W / 2 - pt.x) * 0.04 * pt.influence : 0;
      var ty = pt.influence > 0.02 ? (env.H / 2 - pt.y) * 0.04 * pt.influence : 0;
      var k = 1 - Math.exp(-dt * 3);
      this.ox += (tx - this.ox) * k;
      this.oy += (ty - this.oy) * k;
      for (var i = 0; i < this.s.length; i++) {
        var s = this.s[i];
        s.x -= (2 + s.z * 10) * dt;
        if (s.x < -10) s.x += env.W + 20;
      }
      this.next -= dt;
      if (this.next <= 0) {
        this.shoot(rnd(env.W * 0.2, env.W), rnd(0, env.H * 0.4));
        this.next = rnd(3, 8);
      }
      for (var j = this.sh.length - 1; j >= 0; j--) {
        var h = this.sh[j];
        h.life += dt;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        if (h.life > h.max) this.sh.splice(j, 1);
      }
    },
    tap: function (x, y) {
      this.shoot(x + 120, y - 40);
    },
    draw: function (ctx, env) {
      var W = env.W;
      var H = env.H;
      var dark = env.dark;
      for (var n = 0; n < this.neb.length; n++) {
        var nb = this.neb[n];
        var R = nb.r * Math.max(W, H);
        var g = ctx.createRadialGradient(nb.x * W, nb.y * H, 0, nb.x * W, nb.y * H, R);
        g.addColorStop(0, rgba(nb.c, dark ? 0.08 : 0.05));
        g.addColorStop(1, rgba(nb.c, 0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      var pt = env.pointer;
      var near = pt.influence > 0.02;
      for (var i = 0; i < this.s.length; i++) {
        var s = this.s[i];
        var x = s.x + this.ox * s.z;
        var y = s.y + this.oy * s.z;
        var a = s.a * (0.55 + 0.45 * Math.sin(this.t * s.tw + s.ph));
        if (near) {
          var d = Math.hypot(x - pt.x, y - pt.y);
          if (d < 140) a *= 1 + (1 - d / 140) * 1.2 * pt.influence;
        }
        var c = dark ? s.c : "40,50,95";
        if (!dark) a *= 0.7;
        ctx.fillStyle = rgba(c, a);
        dot(ctx, x, y, s.r);
        if (s.r > 1.4) {
          ctx.fillStyle = rgba(c, a * 0.12);
          dot(ctx, x, y, s.r * 3.2);
        }
      }
      ctx.lineCap = "round";
      for (var j = 0; j < this.sh.length; j++) {
        var h = this.sh[j];
        var k = h.life / h.max;
        var fa = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
        var len = 0.16;
        var tx = h.x - h.vx * len;
        var ty = h.y - h.vy * len;
        var gr = ctx.createLinearGradient(h.x, h.y, tx, ty);
        var sc = dark ? "255,255,255" : "50,60,120";
        gr.addColorStop(0, rgba(sc, 0.9 * fa));
        gr.addColorStop(1, rgba(sc, 0));
        ctx.strokeStyle = gr;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(h.x, h.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
    }
  };

  /* ---------- Sakura (falling petals) ---------- */
  var sakura = {
    init: function (env) {
      this.t = 0;
      this.p = [];
      var n = count(env, 16000, 24, 110);
      for (var i = 0; i < n; i++) this.p.push(this.make(env, true));
    },
    make: function (env, any) {
      return {
        x: any ? rnd(0, env.W) : rnd(-env.W * 0.3, env.W),
        y: any ? rnd(-20, env.H) : rnd(-40, -10),
        s: rnd(4, 8.5),
        rot: rnd(0, TAU),
        vr: rnd(-1.5, 1.5),
        fp: rnd(0, TAU),
        fs: rnd(1, 3),
        fall: rnd(22, 48),
        sway: rnd(10, 30),
        ph: rnd(0, TAU),
        shade: Math.random() < 0.5 ? 0 : 1,
        vx: 0,
        vy: 0
      };
    },
    update: function (dt, env) {
      this.t += dt;
      var gust = Math.pow(Math.max(0, Math.sin(this.t * 0.17)), 3) * 60 + 15;
      for (var i = 0; i < this.p.length; i++) {
        var p = this.p[i];
        push(p, env, 110, 1200, dt);
        damp(p, dt, 1.6);
        p.x += (gust + Math.sin(this.t * 0.8 + p.ph) * p.sway + p.vx) * dt;
        p.y += (p.fall + p.vy) * dt;
        p.rot += (p.vr + p.vx * 0.01) * dt;
        p.fp += p.fs * dt;
        if (p.x > env.W + 20) p.x -= env.W + 40;
        else if (p.x < -20) p.x += env.W + 40;
        if (p.y > env.H + 20) this.p[i] = this.make(env, false);
      }
    },
    tap: function (x, y) {
      blast(this.p, x, y, 220, 240);
    },
    draw: function (ctx, env) {
      var cols = env.dark ? ["255,183,203", "255,214,226"] : ["236,120,155", "222,98,136"];
      var alpha = env.dark ? 0.75 : 0.7;
      for (var i = 0; i < this.p.length; i++) {
        var p = this.p[i];
        var s = p.s;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(0.25 + 0.75 * Math.abs(Math.cos(p.fp)), 1);
        ctx.fillStyle = rgba(cols[p.shade], alpha);
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.72);
        ctx.lineTo(s * 0.2, -s);
        ctx.bezierCurveTo(s, -s * 0.6, s * 0.7, s * 0.6, 0, s);
        ctx.bezierCurveTo(-s * 0.7, s * 0.6, -s, -s * 0.6, -s * 0.2, -s);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  };

  /* ---------- Aurora (flowing curtains) ---------- */
  var aurora = {
    init: function (env) {
      this.t = 0;
      this.boost = 0;
      this.bands = [
        { y: 0.22, amp: 40, h: 120, c: "60,255,170", lc: "0,150,110", sp: 0.18, ph: 0 },
        { y: 0.32, amp: 55, h: 150, c: "90,170,255", lc: "40,100,200", sp: 0.13, ph: 2 },
        { y: 0.16, amp: 30, h: 90, c: "190,110,255", lc: "130,60,200", sp: 0.22, ph: 4 }
      ];
      this.s = [];
      for (var i = 0; i < count(env, 9000, 40, 200); i++) this.s.push({ x: rnd(0, env.W), y: rnd(0, env.H), r: rnd(0.4, 1.3), ph: rnd(0, TAU), tw: rnd(0.5, 2) });
    },
    update: function (dt) {
      this.t += dt;
      this.boost = Math.max(0, this.boost - dt * 0.8);
    },
    tap: function () {
      this.boost = 1;
    },
    draw: function (ctx, env) {
      var W = env.W;
      var H = env.H;
      var dark = env.dark;
      var pt = env.pointer;
      var t = this.t;
      if (dark) {
        for (var i = 0; i < this.s.length; i++) {
          var s = this.s[i];
          ctx.fillStyle = rgba("255,255,255", 0.25 + 0.25 * Math.sin(t * s.tw + s.ph));
          dot(ctx, s.x, s.y, s.r);
        }
      }
      var scale = Math.max(1, H / 700);
      var mult = 1 + this.boost * 0.8;
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      var step = 24;
      for (var b = 0; b < this.bands.length; b++) {
        var bd = this.bands[b];
        var amp = bd.amp * scale;
        var bh = bd.h * scale;
        var base = bd.y * H;
        var c = dark ? bd.c : bd.lc;
        var g = ctx.createLinearGradient(0, base - amp, 0, base + amp + bh);
        g.addColorStop(0, rgba(c, 0));
        g.addColorStop(0.5, rgba(c, (dark ? 0.06 : 0.05) * mult));
        g.addColorStop(0.82, rgba(c, (dark ? 0.12 : 0.08) * mult));
        g.addColorStop(1, rgba(c, 0));
        ctx.fillStyle = g;
        for (var L = 0; L < 3; L++) {
          var top = [];
          for (var x = -step; x <= W + step; x += step) {
            var y = base + Math.sin(x * 0.004 + t * bd.sp * 3 + bd.ph + L * 0.6) * amp + Math.sin(x * 0.011 - t * bd.sp * 5 + L) * amp * 0.35;
            if (pt.influence > 0.02) {
              var dx = (x - pt.x) / 220;
              y -= Math.exp(-dx * dx) * 40 * pt.influence;
            }
            top.push(x, y, bh * (0.6 + 0.4 * Math.sin(x * 0.006 + t * 0.4 + bd.ph + L)));
          }
          ctx.beginPath();
          ctx.moveTo(top[0], top[1]);
          for (var j = 3; j < top.length; j += 3) ctx.lineTo(top[j], top[j + 1]);
          for (var k = top.length - 3; k >= 0; k -= 3) ctx.lineTo(top[k], top[k + 1] + top[k + 2]);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = "source-over";
    }
  };

  window.FXScenes = { snow: snow, fire: fire, water: water, storm: storm, stars: stars, sakura: sakura, aurora: aurora };
})();
