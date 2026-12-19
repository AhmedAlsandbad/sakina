/* Sakina share card — canvas-generated 1080x1080 PNG (WhatsApp-friendly
   square) for quiz results and the weekly wird. Original implementation;
   branding drawn from the site tokens (night/gold) and the arch motif of
   sakina-logo.svg, simplified. No account, nothing leaves the device
   except through the user's own share sheet.
   window.SakinaShareCard.share({title, big, sub, lines, pct, url, text,
                                 filename, rtl}) -> Promise<"shared"|"downloaded"|"cancelled">
   window.SakinaShareCard.render(opts) -> Promise<Blob> (PNG) */
(function () {
  "use strict";
  var W = 1080, H = 1080;
  var NIGHT = "#071512", PANEL = "#0f2823", RULE = "#244a40",
      INK = "#f2ead8", DIM = "#a3b4aa", GOLD = "#e0b45e", GOLD2 = "#f6d896";

  function fontsReady() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load('700 92px Amiri'),
      document.fonts.load('700 54px "Readex Pro"'),
      document.fonts.load('400 44px "Readex Pro"')
    ]).catch(function () {});
  }

  function arch(ctx, cx, top, w, h) {
    // Simplified mihrab arch from the Sakina logo.
    var x0 = cx - w / 2, x1 = cx + w / 2, y1 = top + h;
    ctx.beginPath();
    ctx.moveTo(x0, y1);
    ctx.lineTo(x0, top + h * 0.42);
    ctx.quadraticCurveTo(x0, top + h * 0.14, cx, top);
    ctx.quadraticCurveTo(x1, top + h * 0.14, x1, top + h * 0.42);
    ctx.lineTo(x1, y1);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x0 - 34, y1 + 26);
    ctx.lineTo(x1 + 34, y1 + 26);
    ctx.stroke();
    // eight-point star sparkle at the arch crown
    var sx = cx, sy = top + h * 0.30, r = 30;
    ctx.beginPath();
    for (var i = 0; i < 16; i++) {
      var ang = (Math.PI / 8) * i - Math.PI / 2;
      var rad = i % 2 === 0 ? r : r * 0.42;
      var px = sx + Math.cos(ang) * rad, py = sy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = GOLD2;
    ctx.fill();
  }

  function fitFont(ctx, text, weight, size, family, maxWidth) {
    var s = size;
    ctx.font = weight + " " + s + "px " + family;
    while (ctx.measureText(text).width > maxWidth && s > 26) {
      s -= 4;
      ctx.font = weight + " " + s + "px " + family;
    }
    return s;
  }

  function render(opts) {
    return fontsReady().then(function () {
      var canvas = document.createElement("canvas");
      canvas.width = W; canvas.height = H;
      var ctx = canvas.getContext("2d");
      var rtl = !!opts.rtl;

      // Flat night background (a full-canvas gradient triples the PNG size;
      // WhatsApp-friendly means a light file too).
      ctx.fillStyle = "#0a201b";
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = PANEL;
      ctx.beginPath();
      ctx.arc(W / 2, 230, 300, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = RULE;
      ctx.lineWidth = 3;
      ctx.strokeRect(36, 36, W - 72, H - 72);
      ctx.strokeStyle = "rgba(224,180,94,.35)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(52, 52, W - 104, H - 104);

      arch(ctx, W / 2, 96, 300, 250);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.direction = rtl ? "rtl" : "ltr";

      // Brand
      ctx.fillStyle = GOLD2;
      fitFont(ctx, opts.brand || "سكينة قرآن", "700", 64, 'Amiri, "Traditional Arabic", serif', 860);
      ctx.fillText(opts.brand || "سكينة قرآن", W / 2, 430);

      // Title (e.g. اختبار حفظ القرآن / الورد الأسبوعي)
      ctx.fillStyle = DIM;
      fitFont(ctx, opts.title || "", "400", 46, '"Readex Pro", Tahoma, sans-serif', 880);
      ctx.fillText(opts.title || "", W / 2, 500);

      // Big number (score or percent) — always LTR digits
      ctx.direction = "ltr";
      ctx.fillStyle = GOLD;
      fitFont(ctx, opts.big || "", "700", 190, 'Amiri, "Traditional Arabic", serif', 880);
      ctx.fillText(opts.big || "", W / 2, 645);
      ctx.direction = rtl ? "rtl" : "ltr";

      if (opts.sub) {
        ctx.fillStyle = INK;
        fitFont(ctx, opts.sub, "700", 50, '"Readex Pro", Tahoma, sans-serif', 880);
        ctx.fillText(opts.sub, W / 2, 758);
      }

      var lines = (opts.lines || []).filter(Boolean).slice(0, 3);
      ctx.fillStyle = DIM;
      lines.forEach(function (line, i) {
        fitFont(ctx, line, "400", 42, '"Readex Pro", Tahoma, sans-serif', 880);
        ctx.fillText(line, W / 2, 828 + i * 56);
      });

      // Progress bar
      if (typeof opts.pct === "number") {
        var bw = 640, bx = (W - bw) / 2, by = 828 + lines.length * 56 + 6;
        if (by < 952) {
          ctx.fillStyle = RULE;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(bx, by, bw, 16, 8); else ctx.rect(bx, by, bw, 16);
          ctx.fill();
          ctx.fillStyle = GOLD;
          ctx.beginPath();
          var fw = Math.max(16, bw * Math.min(100, Math.max(0, opts.pct)) / 100);
          if (ctx.roundRect) ctx.roundRect(bx, by, fw, 16, 8); else ctx.rect(bx, by, fw, 16);
          ctx.fill();
        }
      }

      // URL footer — always LTR
      ctx.direction = "ltr";
      ctx.fillStyle = GOLD2;
      fitFont(ctx, opts.url || "sakinaquran.net", "700", 40, '"Readex Pro", Tahoma, sans-serif', 880);
      ctx.fillText(opts.url || "sakinaquran.net", W / 2, 1006);

      return new Promise(function (resolve, reject) {
        if (canvas.toBlob) {
          canvas.toBlob(function (blob) {
            if (blob) resolve(blob); else reject(new Error("toBlob failed"));
          }, "image/png");
        } else {
          reject(new Error("canvas.toBlob unsupported"));
        }
      });
    });
  }

  function download(blob, filename) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename || "sakina-card.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  }

  function share(opts) {
    return render(opts).then(function (blob) {
      var filename = opts.filename || "sakina-card.png";
      var file = null;
      try { file = new File([blob], filename, { type: "image/png" }); } catch (e) {}
      var payload = { title: opts.title || "Sakina Quran", text: opts.text || "" };
      if (file && navigator.canShare && navigator.canShare({ files: [file] }) && navigator.share) {
        payload.files = [file];
        return navigator.share(payload).then(function () { return "shared"; });
      }
      if (navigator.share && !file) {
        return navigator.share(payload).then(function () { return "shared"; });
      }
      download(blob, filename);
      return "downloaded";
    }).catch(function (err) {
      if (err && err.name === "AbortError") return "cancelled";
      // Last resort: regenerate and download.
      return render(opts).then(function (blob) {
        download(blob, opts.filename || "sakina-card.png");
        return "downloaded";
      }).catch(function () { return "cancelled"; });
    });
  }

  window.SakinaShareCard = { render: render, share: share, download: download };
})();
