/* eblockwatch TV screen, www.eblockwatch.co.za/tv, 27 Nov 2026 (Andre: "75-80% of my screen showing the maps, tabs on the
   right-hand side showing my features, and a search bar... I don't want to change anything else. One separate screen.")
   This is the same Control Room (same sign-in, same data, same search). Only the places of things move. /control is untouched. */
(function () {
  var css = [
    ":root{--tvW:clamp(300px,21vw,460px);--tvTop:66px}",
    "html body.tv{overflow:hidden}",
    "html body.tv #app{width:calc(100vw - var(--tvW))!important;height:100vh!important}",
    "html body.tv #app>header,html body.tv #app>#ebwTabs,html body.tv #app>#ebwPyStrip,html body.tv #app>#quick,html body.tv #app>#understood,html body.tv #crDelBtn{display:none!important}",
    "html body.tv #app>main#main{position:relative!important;flex:1 1 auto!important;height:100vh!important;display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:minmax(0,1fr)!important;grid-template-areas:'map'!important}",
    "html body.tv #mapWrap{grid-area:map!important;height:100vh!important}",
    "html body.tv #mapWrap .leaflet-top{top:8px!important}",
    "html body.tv #crLegend{top:8px!important}",
    "#tvRail{position:fixed;top:0;right:0;bottom:0;width:var(--tvW);box-sizing:border-box;background:#0f1b2b;border-left:3px solid #d4af37;padding:0 10px 14px;overflow-y:auto;z-index:1500;display:flex;flex-direction:column;gap:10px}",
    "html body.tv #tvRail #ask{position:sticky;top:0;z-index:3;display:flex!important;gap:6px;margin:0;padding:10px 0;background:#0f1b2b;flex:none!important;order:0}",
    "html body.tv #tvRail #ask input{flex:1;min-width:0;height:46px!important;font-size:17px!important;padding:6px 12px!important;border-radius:10px;border:2px solid #d4af37;box-sizing:border-box}",
    "html body.tv #tvRail #ask button{height:46px!important;padding:0 14px!important;font-weight:700}",
    "html body.tv #tvRail #ebwTiles{position:static!important;display:grid!important;grid-template-columns:1fr 1fr;gap:6px;width:auto!important;height:auto!important;margin:0!important;padding:0!important;background:transparent!important;border:0!important;overflow:visible!important;flex:none}",
    "html body.tv #tvRail #ebwTiles>*{width:auto!important;min-width:0!important;margin:0!important;border-radius:10px!important}",
    "html body.tv #tvRail #ebwSide{position:static!important;display:grid!important;grid-template-columns:1fr 1fr 1fr;gap:5px;width:auto!important;height:auto!important;left:auto!important;right:auto!important;top:auto!important;bottom:auto!important;margin:0!important;padding:0!important;background:transparent!important;border:0!important;box-shadow:none!important;overflow:visible!important;flex:none}",
    "html body.tv #tvRail #ebwSide>*{display:flex;align-items:center;justify-content:center;width:100%!important;min-width:0!important;height:auto!important;min-height:36px;margin:0!important;padding:4px!important;font:700 12px system-ui!important;white-space:normal!important;line-height:1.15;position:static!important}",
    "html body.tv #tvRail #ebwSide>#crCmd{grid-column:1/-1;display:flex!important;flex-wrap:wrap;justify-content:flex-start;gap:5px}",
    "html body.tv #tvRail #ebwSide>#crCmd>*{position:static!important;margin:0!important}",
    "#tvFoot{display:flex;flex-wrap:wrap;gap:6px;align-items:center;color:#c9d6e6;flex:none}",
    "html body.tv #tvRail #tvFoot>*{position:static!important;margin:0!important;min-height:32px;font-size:12.5px!important;transform:none!important;width:auto!important;height:auto!important}",
    "html body.tv #tvRail #tvFoot small#stamp{color:#c9d6e6;flex-basis:100%;min-height:0}",
    "html body.tv #side,html body.tv #file.open,html body.tv #filters[data-tvopen]{position:fixed!important;top:var(--tvTop)!important;right:0!important;left:auto!important;bottom:0!important;width:var(--tvW)!important;max-width:var(--tvW)!important;height:auto!important;max-height:none!important;box-sizing:border-box;border-left:3px solid #d4af37!important}",
    "html body.tv #side{z-index:1600!important;transform:translateX(110%)!important;visibility:hidden}",
    "html body.tv.ebwSideOn #side{transform:none!important;visibility:visible}",
    "html body.tv #file.open{z-index:1700!important;overflow:auto!important}",
    "html body.tv #filters{top:var(--tvTop)!important;right:0!important;width:var(--tvW)!important;max-height:calc(100% - var(--tvTop))!important;z-index:1650!important}",
    "#tvClose{display:none;position:fixed;right:10px;bottom:10px;z-index:1750;border:0;border-radius:20px;background:#14202e;color:#fff;font:800 14px system-ui;padding:10px 16px;box-shadow:0 2px 8px rgba(0,0,0,.35)}",
    "body.tv.ebwSideOn #tvClose,body.tv:has(#file.open) #tvClose{display:block}",
    "html body.tv #file .fileTop{position:sticky!important;top:0;height:auto!important;padding:6px 0!important;background:#fff!important}",
    "html body.tv #file .fileTop + .sec{padding-right:0!important}",
    "html body.tv #file.open,html body.tv #side{padding-bottom:70px!important;background:#fff!important}",
    "html body.tv #file:not(.open){display:none!important}",
    "html body.tv #side #list{overflow:auto;flex:1;min-height:0}",
    "html body.tv #crTabs{display:flex!important;flex-wrap:wrap;gap:5px;height:auto!important}",
    "html body.tv #crTabs>button{flex:1 1 45%;min-width:0;white-space:nowrap}",
    "html body.tv #tvRail #ebwSide,html body.tv #tvRail #ebwSide *,html body.tv #tvRail #ebwTiles *{z-index:auto!important}",
    "html body.tv #tvRail #ask{z-index:20!important}",
    "html body.tv #tvRail #ask button#tvFull{flex:none;width:46px;padding:0!important;font-size:22px}"
  ].join("\n");

  function build() {
    var $ = function (id) { return document.getElementById(id); };
    var app = $("app"), ask = $("ask"), tiles = $("ebwTiles"), tools = $("ebwSide");
    /* wait for the sign-in and for the Control Room to finish drawing its own buttons */
    if (!app || app.style.display !== "flex" || !ask || !tiles || !tools) { setTimeout(build, 700); return; }
    if ($("tvRail")) return;
    var st = document.createElement("style"); st.id = "tvCss"; st.textContent = css; document.head.appendChild(st);
    document.title = "eblockwatch TV";
    var rail = document.createElement("div"); rail.id = "tvRail";
    var foot = document.createElement("div"); foot.id = "tvFoot";
    rail.appendChild(ask); rail.appendChild(tiles); rail.appendChild(tools); rail.appendChild(foot);
    document.body.appendChild(rail); document.body.classList.add("tv");
    /* the results list, the member file and the filters sit on the right, over the tabs */
    ["side", "file", "filters"].forEach(function (id) { if ($(id)) document.body.appendChild($(id)); });
    $("say").addEventListener("focus", function () { this.select(); });
    $("say").placeholder = "Name or number";

    var full = document.createElement("button"); full.type = "button"; full.id = "tvFull"; full.className = "btn"; full.textContent = "⛶"; full.title = "TV full screen";
    full.onclick = function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else { document.documentElement.requestFullscreen(); try { navigator.wakeLock.request("screen"); } catch (e) {} }
    };
    ask.appendChild(full);

    var close = document.createElement("button"); close.id = "tvClose"; close.type = "button"; close.textContent = "✕ Back to the tabs";
    close.onclick = function () {
      var f = $("file");
      if (f && f.classList.contains("open")) {
        var own = Array.prototype.filter.call(f.querySelectorAll("button"), function (b) { return /Close/.test(b.textContent); })[0];
        if (own) own.click();
        f.classList.remove("open");
      }
      document.body.classList.remove("ebwSideOn"); var b = $("ebwBigBtn"); if (b) b.textContent = "Lists";
    };
    document.body.appendChild(close);

    /* a search shows its answers on the right */
    ask.addEventListener("submit", function () {
      var f = $("file"); if (f) f.classList.remove("open"); document.body.classList.add("ebwSideOn");
      /* if Arrivals or Departures is showing, switch back to Members so the answer is not hidden behind it */
      setTimeout(function () {
        var m = Array.prototype.filter.call(document.querySelectorAll("#crTabs button"), function (x) { return /Members/.test(x.textContent); })[0];
        if (m) m.click();
      }, 0);
    });

    /* a tab that answers with a list opens that list on the right */
    rail.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button"); if (!b) return;
      var k = b.getAttribute("data-k");
      if (k === "red" || k === "live" || /Paying|Arrivals|Departures|Members|Filters/.test(b.textContent)) document.body.classList.add("ebwSideOn");
    }, true);

    /* the floating buttons that sit on the map come into the rail; the page draws some of them late, so look a few times */
    var sweeps = 0;
    (function sweep() {
      ["msgBtn", "intelBtn", "myHome", "ebwBigBtn", "crFunnelBtn", "signout", "stamp"].forEach(function (id) { var e = $(id); if (e && e.parentElement !== foot) foot.appendChild(e); });
      Array.prototype.slice.call(document.body.children).forEach(function (e) {
        if (e.tagName === "BUTTON" && e.id !== "tvClose" && /Situation Rooms/.test(e.textContent)) foot.appendChild(e);
      });
      window.dispatchEvent(new Event("resize"));
      if (sweeps++ < 12) setTimeout(sweep, 1000);
    })();
  }
  build();
})();
