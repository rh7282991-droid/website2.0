/* ============================================================
   ShopNoz — নির্ভরযোগ্য Product Edit ফিল
   পুরনো enterEditMode ব্লক-স্কোপে থাকায় ফর্ম খালি থেকে যেত।
   এই মডিউল নিজেই Supabase থেকে প্রোডাক্ট এনে সব ফিল্ড ভরে,
   ছবি/কালারও বসায় — কোনো ভেতরের ফাংশনের উপর নির্ভর করে না।
   ============================================================ */
(function () {
  "use strict";

  var FIELDS = {
    name: "pname",
    sku: "psku",
    price: "pprice",
    old_price: "pold",
    stock: "pstock",
    badge: "pbadge",
    image: "pimg",
    description: "pdesc",
    sort_order: "psort",
    video_url: "pvideo",
    fabric: "pfabric",
    size_guide: "psizeguide",
    fit_note: "pfitnote",
    stretch: "pstretch",
    measurements: "pmeasure"
  };

  function el(id) { return document.getElementById(id); }

  function setVal(id, value) {
    var node = el(id);
    if (!node) return;
    node.value = value == null ? "" : String(value);
  }

  function toList(v) {
    if (Array.isArray(v)) return v.filter(Boolean);
    if (typeof v === "string") return v.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    return [];
  }

  function specMap(specs) {
    var map = {};
    if (specs && typeof specs === "object" && !Array.isArray(specs)) {
      Object.keys(specs).forEach(function (k) { map[String(k).toLowerCase()] = specs[k]; });
    }
    return map;
  }

  function pick(map, keys) {
    for (var i = 0; i < keys.length; i++) {
      if (map[keys[i]] != null && map[keys[i]] !== "") return map[keys[i]];
    }
    return "";
  }

  function waitDb(timeout) {
    return new Promise(function (resolve) {
      var started = Date.now();
      (function poll() {
        var db = window.shopnozSupabase;
        if (db && typeof db.from === "function") return resolve(db);
        if (Date.now() - started > (timeout || 6000)) return resolve(null);
        setTimeout(poll, 120);
      })();
    });
  }


  /* ------------------------------------------------------------
     কালার চিপস — নিজস্ব রেন্ডারার (admin.js-এর ফাংশন ব্লক-স্কোপে
     থাকায় বাইরে থেকে কল করা যাচ্ছিল না)
     ------------------------------------------------------------ */
  var selectedColors = [];

  var PRESET_HEX = {
    "black": "#141414", "ivory": "#f4efe4", "beige": "#d8c6ab", "maroon": "#7b1f2b",
    "burgundy": "#5c1a2e", "red": "#c62828", "pink": "#e88ea6", "rose": "#c8748a",
    "peach": "#f0b58c", "gold": "#c9a227", "mustard": "#c9a227", "emerald": "#0f7a44",
    "green": "#2e7d32", "sea foam": "#96c7b4", "teal": "#0f6f74", "navy": "#1b2a4a",
    "blue": "#2b6cb0", "sky blue": "#8fc9e8", "purple": "#5b3b8c", "lavender": "#b9a7d6",
    "grey": "#8a8f98", "white": "#ffffff", "brown": "#6b4a2f", "silver": "#c8ccd4"
  };

  function hexFor(name) {
    var k = String(name || "").toLowerCase().trim();
    if (PRESET_HEX[k]) return PRESET_HEX[k];
    var hit = Object.keys(PRESET_HEX).filter(function (p) { return k.indexOf(p) !== -1; })
      .sort(function (a, b) { return b.length - a.length; })[0];
    return hit ? PRESET_HEX[hit] : "hsl(" + (Math.abs(k.split("").reduce(function (h, c) { return h * 31 + c.charCodeAt(0); }, 0)) % 360) + " 48% 52%)";
  }

  function paintColors() {
    var box = document.getElementById("colorSelected");
    var hidden = document.getElementById("pcolors");
    if (hidden) hidden.value = selectedColors.join(", ");

    if (box) {
      if (!selectedColors.length) {
        box.innerHTML = '<span class="color-empty">এখনো কোনো রঙ যোগ করা হয়নি</span>';
      } else {
        box.innerHTML = selectedColors.map(function (c, i) {
          return '<span class="color-chip"><i style="background:' + hexFor(c) + '"></i>' +
            c.replace(/</g, "&lt;") +
            '<button type="button" data-color-rm="' + i + '" aria-label="Remove">&times;</button></span>';
        }).join("");
        Array.prototype.forEach.call(box.querySelectorAll("[data-color-rm]"), function (btn) {
          btn.addEventListener("click", function () {
            selectedColors.splice(Number(btn.getAttribute("data-color-rm")), 1);
            paintColors();
          });
        });
      }
    }

    var presets = document.getElementById("colorPresets");
    if (presets) {
      Array.prototype.forEach.call(presets.querySelectorAll("[data-color-preset]"), function (b) {
        var name = String(b.getAttribute("data-color-preset") || "").toLowerCase();
        var on = selectedColors.some(function (c) { return c.toLowerCase() === name; });
        b.classList.toggle("is-on", on);
      });
    }
  }

  function setColors(list) {
    var seen = {};
    selectedColors = (Array.isArray(list) ? list : String(list || "").split(","))
      .map(function (c) { return String(c || "").trim(); })
      .filter(function (c) {
        if (!c) return false;
        var k = c.toLowerCase();
        if (seen[k]) return false;
        seen[k] = true;
        return true;
      });
    paintColors();
  }

  /* প্রিসেট / কাস্টম অ্যাড — capture phase-এ আমরাই সামলাই */
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var preset = t.closest("#colorPresets [data-color-preset]");
    if (preset) {
      e.preventDefault();
      e.stopPropagation();
      var name = preset.getAttribute("data-color-preset");
      var at = selectedColors.findIndex(function (c) { return c.toLowerCase() === String(name).toLowerCase(); });
      if (at === -1) selectedColors.push(name);
      else selectedColors.splice(at, 1);
      paintColors();
      return;
    }

    if (t.closest("#colorAddBtn")) {
      e.preventDefault();
      e.stopPropagation();
      var inp = document.getElementById("colorCustomInput");
      var val = inp ? inp.value.trim() : "";
      if (val) {
        selectedColors.push(val);
        if (inp) inp.value = "";
        paintColors();
      }
    }
  }, true);

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Enter") return;
    if (!e.target || e.target.id !== "colorCustomInput") return;
    e.preventDefault();
    var val = e.target.value.trim();
    if (val) { selectedColors.push(val); e.target.value = ""; paintColors(); }
  }, true);

  function fillForm(p) {
    if (!p) return;

    setVal(FIELDS.name, p.name);
    setVal(FIELDS.sku, p.sku);
    setVal(FIELDS.price, p.price != null ? p.price : "");
    setVal(FIELDS.old_price, p.old_price != null ? p.old_price : "");
    setVal(FIELDS.stock, p.stock != null ? p.stock : "");
    setVal(FIELDS.badge, p.badge);
    setVal(FIELDS.image, p.image_url || p.image || "");
    setVal(FIELDS.description, p.description);
    setVal(FIELDS.sort_order, p.sort_order != null ? p.sort_order : "");
    setVal(FIELDS.video_url, p.video_url);
    setVal(FIELDS.fabric, p.fabric);
    setVal(FIELDS.size_guide, p.size_guide);

    /* sizes */
    setVal("psizes", toList(p.sizes).join(", "));

    /* category */
    var cat = el("pcat");
    if (cat && p.category_id) {
      for (var i = 0; i < cat.options.length; i++) {
        if (cat.options[i].value === p.category_id) { cat.selectedIndex = i; break; }
      }
    }

    /* specs → delivery / COD / fit / stretch / measurements */
    var map = specMap(p.specs);
    setVal("pdelivery", pick(map, ["delivery time", "delivery", "delivery within"]));
    var cod = String(pick(map, ["cod", "cash on delivery"]) || "").toLowerCase();
    var codSel = el("pcod");
    if (codSel) codSel.value = /^(no|false|0|not available|unavailable)$/.test(cod) ? "no" : "yes";
    setVal("pfitnote", pick(map, ["fit note", "fit"]) || p.fit_note || "");
    setVal("pstretch", pick(map, ["stretch"]) || p.stretch || "");
    setVal("pmeasure", pick(map, ["measurements", "measurement"]) || "");

    /* colors */
    var colors = toList(p.colors);
    setColors(colors);

    /* ছবি: মেইন + গ্যালারি */
    var images = [];
    var main = p.image_url || p.image;
    if (main) images.push(main);
    toList(p.gallery).forEach(function (u) { if (u && images.indexOf(u) === -1) images.push(u); });

    if (window.ShopNozSetImages) {
      try { window.ShopNozSetImages(images); } catch (e) { /* ignore */ }
    }
    if (window.ShopNozForceGallery) {
      try { window.ShopNozForceGallery(); } catch (e) { /* ignore */ }
    }

    console.info("[ShopNoz edit-fill]", { id: p.id, sizes: toList(p.sizes).length, colors: colors.length, images: images.length });
    return true;
  }

  function openModal(mode) {
    var modal = el("productModal");
    if (!modal) return;
    var title = el("snPmTitle");
    if (title) title.textContent = mode === "edit" ? "Edit product" : "Add product";
    var ft = el("productFormTitle");
    if (ft) ft.textContent = mode === "edit" ? "Edit product" : "Add product";
    var save = el("addProduct");
    if (save) save.textContent = mode === "edit" ? "Save changes" : "Add product";
    modal.hidden = false;
    modal.classList.add("is-open");
    document.body.classList.add("sn-pm-open");
  }

  function closeModal() {
    var modal = el("productModal");
    if (!modal) return;
    modal.classList.remove("is-open");
    modal.hidden = true;
    document.body.classList.remove("sn-pm-open");
  }

  function clearFormForAdd() {
    Object.keys(FIELDS).forEach(function (k) { setVal(FIELDS[k], ""); });
    setVal("psizes", "");
    setVal("pdelivery", "");
    setVal("pfitnote", "");
    setVal("pstretch", "");
    setVal("pmeasure", "");
    setColors([]);
    if (window.ShopNozSetImages) { try { window.ShopNozSetImages([]); } catch (e) {} }
  }

  async function editById(id) {
    openModal("edit");
    var db = await waitDb();
    if (!db) { console.warn("[ShopNoz] supabase client পাওয়া যায়নি"); return; }

    try {
      var res = await db.from("products").select("*").eq("id", id).limit(1);
      var row = res && res.data && res.data[0];
      if (row) fillForm(row);
      else console.warn("[ShopNoz] product row পাওয়া যায়নি:", id, res && res.error);
    } catch (err) {
      console.warn("[ShopNoz] edit fetch failed:", err && err.message);
    }
  }

  /* ক্লিক ধরা: ✎ এডিট + ＋ Add product */
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t || !t.closest) return;

    var editBtn = t.closest("[data-row-edit]");
    if (editBtn) {
      e.preventDefault();
      e.stopPropagation();
      editById(editBtn.getAttribute("data-row-edit"));
      return;
    }

    if (t.closest("#snAddProductBtn")) {
      e.preventDefault();
      clearFormForAdd();
      openModal("add");
      return;
    }

    if (t.closest("[data-pm-close]")) {
      e.preventDefault();
      closeModal();
    }
  }, true); /* capture — অন্য হ্যান্ডলারের আগেই ধরি */

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var modal = el("productModal");
    if (modal && !modal.hidden) closeModal();
  });

  window.ShopNozEditProduct = { open: editById, close: closeModal, fill: fillForm };
})();
