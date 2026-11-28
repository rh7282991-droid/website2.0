/* ============================================================
   ShopNoz — Size + Color বাধ্যতামূলক (variant guard)
   ------------------------------------------------------------
   প্রোডাক্ট কার্ডে "Select Size" আর "Select Color" — দুটোই
   বেছে না নিলে Order Now / Add to Cart কাজ করবে না।

   এই ফাইলটা সব প্রোডাক্ট স্ক্রিপ্টের পরে লোড হয়, তাই আগের
   হ্যান্ডলারগুলো wrap করে দুটোই চেক করা হয়।
   ============================================================ */
(function () {
  var DEFAULT_COLORS = ["Black", "White", "Maroon", "Navy", "Green", "Beige", "Pink"];
  var WRAPPED_FLAG = "__snVariantWrapped";

  function txt(v) { return String(v == null ? "" : v).trim(); }

  function isPlaceholder(value, word) {
    var v = txt(value).toLowerCase();
    if (!v) return true;
    if (v === word) return true;
    return new RegExp("^select\\s*" + word + "$").test(v);
  }

  function cardOf(btn) {
    if (btn && btn.closest) return btn.closest(".product") || window.__snDetailCard || null;
    return window.__snDetailCard || null;
  }

  function toast(msg) {
    try {
      if (typeof window.snToast === "function") { window.snToast(msg, "err"); return; }
    } catch (e) { /* ignore */ }
    if (typeof window.showToast === "function") { window.showToast(msg, "err"); return; }
    /* sn-feedback.js থাকলে সেটার ভেতরের ফাংশন */
    if (typeof window.snFeedback === "function") { window.snFeedback(msg, "err"); return; }
  }

  function warnField(select, message) {
    if (!select) return;
    var cls = select.classList.contains("demo-color-select") || select.id === "quickDetailsColorSelect"
      ? "color-required" : "size-required";
    select.classList.add(cls);
    try {
      if (select.scrollIntoView) select.scrollIntoView({ behavior: "smooth", block: "center" });
      select.focus({ preventScroll: true });
    } catch (e) { /* ignore */ }
    setTimeout(function () { select.classList.remove(cls); }, 2200);

    var host = select.closest(".pc-variants") || select.parentElement;
    if (host) {
      var note = host.parentElement && host.parentElement.querySelector(".size-warning, .color-warning");
      if (!note) {
        note = document.createElement("div");
        note.className = cls === "color-required" ? "color-warning" : "size-warning";
        host.insertAdjacentElement("afterend", note);
      }
      note.textContent = message;
      clearTimeout(note.__snT);
      note.__snT = setTimeout(function () { if (note.parentNode) note.remove(); }, 3200);
    }
    toast(message);
  }

  /* মোডাল (Quick Details) খোলা থাকলে ওখানকার সিলেক্ট আগে দেখি */
  function activeModal() {
    return document.querySelector(".modal.active,.product-modal.active,.details-modal.active,.quick-modal.active,[class*='modal' i].active");
  }

  function requireVariants(btn) {
    var modal = activeModal();
    if (modal && modal.querySelector("#quickDetailsSizeSelect") && !modal.querySelector("#quickDetailsColorSelect")) {
      installModalColor();
    }
    var modalSize = modal ? modal.querySelector("#quickDetailsSizeSelect") : null;
    var modalColor = modal ? modal.querySelector("#quickDetailsColorSelect") : null;

    if (modalSize || modalColor) {
      if (modalSize && isPlaceholder(modalSize.value, "size")) {
        warnField(modalSize, "Please select a size first.");
        return false;
      }
      if (modalColor && isPlaceholder(modalColor.value, "color")) {
        warnField(modalColor, "Please select a color first.");
        return false;
      }
      return true;
    }

    var card = cardOf(btn);
    if (!card) return true;

    var sizeEl = card.querySelector(".demo-size-select");
    var colorEl = card.querySelector(".demo-color-select");

    if (sizeEl && isPlaceholder(sizeEl.value, "size")) {
      warnField(sizeEl, "Please select a size first.");
      return false;
    }
    if (colorEl && isPlaceholder(colorEl.value, "color")) {
      warnField(colorEl, "Please select a color first.");
      return false;
    }
    return true;
  }

  window.shopnozRequireVariants = requireVariants;

  function wrap(name) {
    var fn = window[name];
    if (typeof fn !== "function" || fn[WRAPPED_FLAG]) return false;
    var wrapped = function () {
      if (!requireVariants(arguments[0])) return;
      return fn.apply(this, arguments);
    };
    wrapped[WRAPPED_FLAG] = true;
    window[name] = wrapped;
    return true;
  }

  function wrapAll() {
    ["orderNowShopNoz", "orderNowFromModal", "addToCartFromCard", "orderSingleProductShopNoz", "placeQuickDetailsOrderShopNoz"]
      .forEach(wrap);
    installModalColor();
  }

  /* ---------------- Quick Details মোডালে Color সিলেক্ট ---------------- */
  function colorOptionsFrom(card) {
    var sel = card && card.querySelector(".demo-color-select");
    if (!sel) return DEFAULT_COLORS.slice();
    var list = Array.from(sel.options).map(function (o) { return txt(o.value || o.textContent); })
      .filter(function (c) { return c && !/^select\s*color$/i.test(c); });
    return list.length ? list : DEFAULT_COLORS.slice();
  }

  function installModalColor() {
    var modal = activeModal();
    if (!modal) return;
    var sizeBox = modal.querySelector(".quick-size-box");
    if (!sizeBox) return;
    if (modal.querySelector("#quickDetailsColorSelect")) return;

    var card = window.__snDetailCard || null;
    var colors = colorOptionsFrom(card);

    var box = document.createElement("div");
    box.className = "quick-size-box quick-color-box";
    box.innerHTML = '<label>Select Color</label><select class="quick-size-select" id="quickDetailsColorSelect">' +
      '<option>Select Color</option>' +
      colors.map(function (c) { return "<option>" + c.replace(/</g, "&lt;") + "</option>"; }).join("") +
      "</select>";
    sizeBox.insertAdjacentElement("afterend", box);

    var sel = box.querySelector("select");
    var cardSel = card && card.querySelector(".demo-color-select");
    if (cardSel && !isPlaceholder(cardSel.value, "color")) sel.value = cardSel.value;
  }

  /* ---------------- capture-phase gate ----------------
     অন্য স্ক্রিপ্ট (product-extras / direct-order) ক্লিক ধরে
     ফেলতে পারে, তাই capture ফেজেও আগেই চেক করা হয়।
     -------------------------------------------------- */
  window.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest
      ? e.target.closest(".product button.order, .product .cart-btn, [id*='modal' i] button, [class*='modal' i] button")
      : null;
    if (btn && /preferences|accept|cookie|close|share|next|prev|thumb/i.test(btn.className + " " + (btn.textContent || ""))) btn = null;
    if (!btn || btn.disabled) return;
    if (!requireVariants(btn)) {
      e.preventDefault();
      e.stopPropagation();
      if (e.stopImmediatePropagation) e.stopImmediatePropagation();
    }
  }, true);

  /* মোডালের কালার-স্বাচে ট্যাপ করলে ড্রপডাউনেও সেটাই বসে */
  document.addEventListener("click", function (e) {
    var sw = e.target && e.target.closest ? e.target.closest(".px-swatch[data-color]") : null;
    if (!sw) return;
    var name = sw.getAttribute("data-color") || "";
    var sel = document.getElementById("quickDetailsColorSelect");
    if (sel && name) sel.value = name;
    var card = window.__snDetailCard;
    var cardSel = card && card.querySelector(".demo-color-select");
    if (cardSel && name) cardSel.value = name;
  }, true);

  /* কার্ডে কালার বদলালে মোডালের কালারও মিলিয়ে দিই */
  document.addEventListener("change", function (e) {
    var el = e.target;
    if (!el || !el.classList) return;
    if (el.classList.contains("demo-color-select")) el.classList.remove("color-required");
    if (el.classList.contains("demo-size-select")) el.classList.remove("size-required");
    if (el.id === "quickDetailsColorSelect") {
      var card = window.__snDetailCard;
      var cardSel = card && card.querySelector(".demo-color-select");
      if (cardSel) cardSel.value = el.value;
    }
  }, true);

  /* মোডাল যেহেতু পরে তৈরি হয়, DOM 변화তে আবার wrap + color inject */
  function boot() {
    wrapAll();
    var mo = new MutationObserver(function () {
      if (!document.querySelector("#quickDetailsSizeSelect")) return;
      installModalColor();
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
  window.addEventListener("load", wrapAll);
  setTimeout(wrapAll, 1200);
  setTimeout(wrapAll, 2600);
})();
