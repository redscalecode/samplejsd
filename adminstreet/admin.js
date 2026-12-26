(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var DATA = [], timer = null;
  var STATUS = { "new": "New", confirmed: "Confirmed", done: "Done", cancelled: "Cancelled" };

  function api(path, opts) {
    opts = opts || {};
    opts.credentials = "same-origin";
    opts.headers = Object.assign({ "Content-Type": "application/json", "X-JSD-Admin": "1" }, opts.headers || {});
    return fetch(path, opts).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; }); });
  }
  function show(loggedIn) { $("login").hidden = loggedIn; $("app").hidden = !loggedIn; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function digits(p) { var d = String(p || "").replace(/\D/g, ""); return d.length === 10 ? "91" + d : d; }
  function when(r) {
    var d = new Date(r.date + "T" + r.time + ":00Z");
    if (isNaN(d)) return r.date + " " + r.time;
    var h = d.getUTCHours(), m = ("0" + d.getUTCMinutes()).slice(-2);
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) + ", " + (h % 12 || 12) + ":" + m + " " + (h < 12 ? "AM" : "PM");
  }
  function made(r) { try { return new Date(r.created).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } }

  function load() {
    $("msg").textContent = "Loading...";
    return api("/api/admin/bookings").then(function (r) {
      if (r.status === 401) { show(false); return; }
      if (r.status !== 200 || !r.body.ok) { $("msg").textContent = "Could not load bookings. Check the storage setup."; return; }
      DATA = r.body.bookings || []; $("stamp").textContent = "Updated " + new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
      render();
    }).catch(function () { $("msg").textContent = "No connection."; });
  }

  function render() {
    var q = $("q").value.trim().toLowerCase(), st = $("st").value;
    var counts = { "new": 0, confirmed: 0, done: 0, cancelled: 0 };
    DATA.forEach(function (b) { if (counts[b.status] != null) counts[b.status]++; });
    var stats = $("stats"); stats.textContent = "";
    [["Total", DATA.length], ["New", counts["new"]], ["Confirmed", counts.confirmed], ["Done", counts.done], ["Cancelled", counts.cancelled]].forEach(function (s) {
      var d = el("div", "stat"); d.appendChild(el("b", null, s[1])); d.appendChild(el("span", null, s[0])); stats.appendChild(d);
    });
    var rows = DATA.filter(function (b) {
      if (st && b.status !== st) return false;
      if (!q) return true;
      return [b.name, b.phone, b.pickup, b.drop, b.ref, String(b.id)].join(" ").toLowerCase().indexOf(q) >= 0;
    });
    $("msg").textContent = rows.length ? "" : (DATA.length ? "No booking matches." : "No bookings yet.");
    var list = $("list"); list.textContent = "";
    rows.forEach(function (b) {
      var c = el("article", "bk s-" + b.status);
      var h = el("div", "h"); h.appendChild(el("b", null, b.name)); h.appendChild(el("span", "ref", (b.ref || "#" + b.id) + " · " + made(b))); c.appendChild(h);
      c.appendChild(el("div", "route", b.pickup + "  to  " + b.drop));
      c.appendChild(el("div", "row", when(b) + " (IST)"));
      c.appendChild(el("div", "row", b.trip + " · " + b.vehicle + " · " + b.ac));
      var ph = el("div", "row"); ph.appendChild(el("span", null, "Phone: ")); ph.appendChild(document.createTextNode(b.phone)); c.appendChild(ph);
      if (b.notes) c.appendChild(el("div", "notes", b.notes));
      var a = el("div", "acts");
      var call = el("a", null, "Call"); call.href = "tel:+" + digits(b.phone); a.appendChild(call);
      var wa = el("a", "wa", "WhatsApp"); wa.href = "https://wa.me/" + digits(b.phone) + "?text=" + encodeURIComponent("Hello " + b.name + ", this is JSD 24x7 Travels about your booking " + (b.ref || "") + "."); wa.target = "_blank"; wa.rel = "noopener noreferrer"; a.appendChild(wa);
      var sel = el("select"); sel.setAttribute("aria-label", "Status");
      Object.keys(STATUS).forEach(function (k) { var o = el("option", null, STATUS[k]); o.value = k; if (k === b.status) o.selected = true; sel.appendChild(o); });
      sel.addEventListener("change", function () { api("/api/admin/bookings", { method: "PATCH", body: JSON.stringify({ id: b.id, status: sel.value }) }).then(load); });
      a.appendChild(sel);
      var del = el("button", "del", "Delete"); del.type = "button";
      del.addEventListener("click", function () {
        if (!window.confirm("Delete this booking for good?")) return;
        api("/api/admin/bookings", { method: "DELETE", body: JSON.stringify({ id: b.id }) }).then(load);
      });
      a.appendChild(del); c.appendChild(a); list.appendChild(c);
    });
  }

  function csvCell(v) { v = String(v == null ? "" : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
  function csv() {
    var cols = ["id", "ref", "created", "status", "name", "phone", "pickup", "drop", "date", "time", "trip", "vehicle", "ac", "notes"];
    var out = [cols.join(",")].concat(DATA.map(function (b) { return cols.map(function (c) { return csvCell(b[c]); }).join(","); })).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + out], { type: "text/csv" })); a.download = "jsd-bookings.csv"; document.body.appendChild(a); a.click(); a.remove();
  }

  $("loginForm").addEventListener("submit", function (e) {
    e.preventDefault(); var err = $("loginErr"); err.hidden = true;
    api("/api/admin/login", { method: "POST", body: JSON.stringify({ password: $("pw").value }) }).then(function (r) {
      if (r.status === 200) { $("pw").value = ""; show(true); load(); return; }
      err.textContent = r.status === 429 ? "Too many tries. Wait 15 minutes." : r.status === 503 ? "Admin is not set up yet. See ADMIN-SETUP." : "Wrong password.";
      err.hidden = false;
    });
  });
  $("refresh").addEventListener("click", load);
  $("csv").addEventListener("click", csv);
  $("logout").addEventListener("click", function () { api("/api/admin/logout", { method: "POST" }).then(function () { DATA = []; show(false); }); });
  $("q").addEventListener("input", render); $("st").addEventListener("change", render);
  timer = setInterval(function () { if (!$("app").hidden && !document.hidden) load(); }, 30000);

  api("/api/admin/bookings").then(function (r) { if (r.status === 200) { show(true); DATA = r.body.bookings || []; $("stamp").textContent = ""; render(); } else show(false); }).catch(function () { show(false); });
})();
