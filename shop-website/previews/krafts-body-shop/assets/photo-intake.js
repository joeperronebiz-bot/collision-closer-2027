(function(){
  var f = document.getElementById('photo-form'); if (!f) return;
  var MAX = 1400, Q = 0.78, CAP = 9.5 * 1024 * 1024;
  var btn = f.querySelector('button[type=submit]');
  var err = document.getElementById('pi-err');
  var totalEl = f.querySelector('[data-total]');
  var tiles = Array.prototype.slice.call(f.querySelectorAll('[data-tile]'));
  var pending = 0, waiters = [];
  function kb(n){ return n >= 1048576 ? (n / 1048576).toFixed(2) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function digits(s){ return (s || '').replace(/\D/g, ''); }
  function showErr(msg){ err.textContent = msg; err.className = 'pi-err show'; }
  function clearErr(){ err.className = 'pi-err'; err.textContent = ''; }
  function files(){ var out = []; tiles.forEach(function(t){ var i = t.querySelector('input[type=file]'); if (i.files && i.files[0]) out.push(i.files[0]); }); return out; }
  function total(){ return files().reduce(function(a, x){ return a + x.size; }, 0); }
  function steps(){
    var n = files().length;
    if (totalEl) totalEl.textContent = n ? (n + ' of 4 photos ready, ' + kb(total())) : '';
  }
  function done(){ pending--; if (pending <= 0) { pending = 0; var w = waiters; waiters = []; w.forEach(function(fn){ fn(); }); } }
  function load(file){
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function(){ return createImageBitmap(file); }).catch(function(){ return viaImg(file); });
    }
    return viaImg(file);
  }
  function viaImg(file){
    return new Promise(function(res, rej){ var u = URL.createObjectURL(file), im = new Image(); im.onload = function(){ res(im); }; im.onerror = function(){ URL.revokeObjectURL(u); rej(new Error('decode')); }; im.src = u; });
  }
  function shrink(file){
    if (!/^image\//.test(file.type || 'image/')) return Promise.resolve(file);
    return load(file).then(function(img){
      var w = img.width || img.naturalWidth, h = img.height || img.naturalHeight;
      var s = Math.min(1, MAX / Math.max(w, h)), cw = Math.round(w * s), ch = Math.round(h * s);
      var c = document.createElement('canvas'); c.width = cw; c.height = ch;
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, cw, ch); x.drawImage(img, 0, 0, cw, ch);
      if (img.close) img.close();
      return new Promise(function(res){ c.toBlob(function(b){
        if (!b || (b.size >= file.size && /jpe?g$/i.test(file.type))) return res(file);
        var base = (file.name || 'photo').replace(/\.[^.]+$/, '');
        try { res(new File([b], base + '.jpg', { type: 'image/jpeg', lastModified: Date.now() })); } catch (e) { res(file); }
      }, 'image/jpeg', Q); });
    }).catch(function(){ return file; });
  }
  function put(input, file){
    try { var dt = new DataTransfer(); dt.items.add(file); input.files = dt.files; return true; } catch (e) { return false; }
  }
  tiles.forEach(function(t){
    var input = t.querySelector('input[type=file]'), img = t.querySelector('[data-thumb]'), meta = t.querySelector('[data-meta]');
    function reset(){ input.value = ''; t.className = 'pi-tile'; if (img && img.src) { URL.revokeObjectURL(img.src); img.removeAttribute('src'); } if (meta) meta.textContent = ''; steps(); }
    input.addEventListener('change', function(){
      var file = input.files && input.files[0]; if (!file) { reset(); return; }
      clearErr(); pending++; t.className = 'pi-tile busy';
      var before = file.size;
      shrink(file).then(function(small){
        if (small !== file) put(input, small);
        var cur = (input.files && input.files[0]) || small;
        if (img) {
          if (img.src) URL.revokeObjectURL(img.src);
          img.src = URL.createObjectURL(cur);
        }
        if (meta) meta.textContent = (cur.size < before ? kb(before) + ' to ' : '') + kb(cur.size);
        t.className = 'pi-tile has'; steps(); done();
      });
    });
    var retake = t.querySelector('[data-retake]');
    var remove = t.querySelector('[data-remove]');
    if (retake) retake.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); input.click(); });
    if (remove) remove.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); reset(); });
  });
  if (f.elements.phone) f.elements.phone.addEventListener('input', steps);
  f.addEventListener('submit', function(e){
    clearErr();
    if (f.elements._honey && f.elements._honey.value) { e.preventDefault(); return; }
    if (digits(f.elements.phone.value).length < 10) { e.preventDefault(); showErr(f.getAttribute('data-err-phone')); f.elements.phone.focus(); return; }
    if (pending > 0) { e.preventDefault(); btn.disabled = true; btn.textContent = f.getAttribute('data-sending'); waiters.push(function(){ btn.disabled = false; if (f.requestSubmit) f.requestSubmit(); else f.submit(); }); return; }
    if (!files().length) { e.preventDefault(); showErr(f.getAttribute('data-err-photo')); return; }
    if (total() > CAP) { e.preventDefault(); showErr(f.getAttribute('data-err-size')); return; }
    btn.disabled = true; btn.textContent = f.getAttribute('data-sending');
  });
})();
