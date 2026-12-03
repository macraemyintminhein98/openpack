/* Shows a PDF inside the page, one page under another, using PDF.js (vendor/pdfjs).
   Written for cheap phones: pages are drawn only when they scroll into view, and pages far away
   are dropped again so memory use stays flat however long the document is.
   ES5 only. PDF.js brings its own Promise where the browser has none. */
(function () {
  'use strict';
  var KEEP = 4;                 // pages kept drawn at once
  var cur = null;               // the document being shown
  var loading = null;           // callbacks waiting for the library

  function lib() { return window['pdfjs-dist/build/pdf'] || window.pdfjsDistBuildPdf || null; }

  function loadLib(done) {
    if (lib()) { done(true); return; }
    if (loading) { loading.push(done); return; }
    loading = [done];
    var s = document.createElement('script');
    function finish(ok) { var l = loading || []; loading = null; for (var i = 0; i < l.length; i++) { l[i](ok); } }
    s.onload = function () {
      var L = lib();
      if (!L) { finish(false); return; }
      // No separate worker thread: it cannot start from every kind of address, and old browsers
      // handle it badly. The library then loads this file itself and works on the main thread.
      L.PDFJS.workerSrc = 'vendor/pdfjs/pdf.worker.min.js';
      L.PDFJS.disableWorker = true;
      L.PDFJS.disableRange = false;   // the server supports byte ranges, so big files open quickly
      L.PDFJS.disableStream = true;
      finish(true);
    };
    s.onerror = function () { finish(false); };
    s.src = 'vendor/pdfjs/pdf.min.js';
    document.getElementsByTagName('head')[0].appendChild(s);
  }

  function stop() {
    if (!cur) { return; }
    var c = cur;
    cur = null;
    window.removeEventListener('scroll', c.onScroll, false);
    window.removeEventListener('resize', c.onScroll, false);
    if (c.timer) { clearTimeout(c.timer); }
    try { if (c.doc) { c.doc.destroy(); } } catch (e) {}
  }

  /* opts: box (element to fill), url, onPages(count), onShow(pageNumber), onError() */
  function start(opts) {
    stop();
    var me = { box: opts.box, doc: null, pages: [], drawn: [], busy: false, timer: null, onScroll: null };
    cur = me;
    function fail() { if (cur === me) { stop(); opts.onError(); } }

    loadLib(function (ok) {
      if (cur !== me) { return; }
      if (!ok) { fail(); return; }
      var L = lib();
      L.getDocument(opts.url).then(function (doc) {
        if (cur !== me) { try { doc.destroy(); } catch (e) {} return; }
        me.doc = doc;
        return doc.getPage(1).then(function (first) {
          if (cur !== me) { return; }
          var vp = first.getViewport(1), ratio = vp.height / vp.width;
          var w = me.box.clientWidth || 300;
          me.box.innerHTML = '';
          for (var n = 1; n <= doc.numPages; n++) {
            var d = document.createElement('div');
            d.className = 'pdfpage';
            d.style.height = Math.round(w * ratio) + 'px';
            d.setAttribute('data-page', n);
            me.box.appendChild(d);
            me.pages.push(d);
          }
          opts.onPages(doc.numPages);
          me.onScroll = function () {
            if (me.timer) { return; }
            me.timer = setTimeout(function () { me.timer = null; look(); }, 120);
          };
          window.addEventListener('scroll', me.onScroll, false);
          window.addEventListener('resize', me.onScroll, false);
          look();
        });
      }, fail).then(null, fail);
    });

    // Which pages are on screen (plus half a screen either side)?
    function look() {
      if (cur !== me || me.busy) { return; }
      var h = window.innerHeight || document.documentElement.clientHeight, want = [], shown = 0, best = -1;
      for (var i = 0; i < me.pages.length; i++) {
        var r = me.pages[i].getBoundingClientRect();
        if (r.bottom > -h / 2 && r.top < h * 1.5) { want.push(i); }
        var vis = Math.min(r.bottom, h) - Math.max(r.top, 0);
        if (vis > best) { best = vis; shown = i; }
      }
      opts.onShow(shown + 1);
      for (var k = 0; k < want.length; k++) {
        if (!me.pages[want[k]].firstChild) { draw(want[k], want); return; }
      }
    }

    function draw(i, want) {
      me.busy = true;
      me.doc.getPage(i + 1).then(function (page) {
        if (cur !== me) { return; }
        var holder = me.pages[i], w = holder.clientWidth || me.box.clientWidth || 300;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var vp = page.getViewport(w * dpr / page.getViewport(1).width);
        var canvas = document.createElement('canvas');
        canvas.width = Math.floor(vp.width);
        canvas.height = Math.floor(vp.height);
        canvas.style.width = '100%';
        canvas.style.display = 'block';
        holder.style.height = Math.round(vp.height / dpr) + 'px';
        return page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).then(function () {
          if (cur !== me) { return; }
          holder.appendChild(canvas);
          me.drawn.push(i);
          // Drop the drawn pages furthest from this one, so a 300-page book costs no more than a 3-page leaflet.
          while (me.drawn.length > Math.max(KEEP, want.length)) {
            var far = 0;
            for (var d = 1; d < me.drawn.length; d++) {
              if (Math.abs(me.drawn[d] - i) > Math.abs(me.drawn[far] - i)) { far = d; }
            }
            var gone = me.pages[me.drawn[far]];
            while (gone.firstChild) { gone.removeChild(gone.firstChild); }
            me.drawn.splice(far, 1);
          }
          me.busy = false;
          look();
        });
      }).then(null, function () { me.busy = false; });
    }
  }

  window.OPENPACK_PDF = { start: start, stop: stop };
})();
