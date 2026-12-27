/* 迷你音乐播放器逻辑（每个页面一个实例，数据与音频各自独立） */
(function () {
  var root = document.getElementById('miniPlayer');
  if (!root || root.dataset.ready) return;
  root.dataset.ready = '1';

  var title = root.getAttribute('data-title') || '未命名';
  var artist = root.getAttribute('data-artist') || '';
  var src = root.getAttribute('data-src') || '';
  var cover = root.getAttribute('data-cover') || '';
  var prevUrl = root.getAttribute('data-prev') || '';
  var nextUrl = root.getAttribute('data-next') || '';
  var hoverOnly = root.getAttribute('data-hover') === '1';

  var icons = {
    prev: '<svg viewBox="0 0 24 24"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>'
  };

  root.innerHTML =
    '<div class="mp-info">' +
      '<div class="mp-title"></div>' +
      '<div class="mp-artist"></div>' +
      '<div class="mp-progress-row">' +
        '<span class="mp-time current">00:00</span>' +
        '<div class="mp-track" title="点击调整进度"><div class="mp-track-bg"><div class="mp-track-fill"></div></div></div>' +
        '<span class="mp-time total">00:00</span>' +
      '</div>' +
      '<div class="mp-error"></div>' +
    '</div>' +
    '<div class="mp-bar">' +
      '<button type="button" class="mp-btn mp-btn-prev" title="上一首" aria-label="上一首">' + icons.prev + '</button>' +
      '<button type="button" class="mp-btn mp-btn-play" title="播放 / 暂停" aria-label="播放或暂停">' +
        '<span class="icon-play">' + icons.play + '</span><span class="icon-pause">' + icons.pause + '</span>' +
      '</button>' +
      '<button type="button" class="mp-btn mp-btn-next" title="下一首" aria-label="下一首">' + icons.next + '</button>' +
    '</div>' +
    '<div class="mp-disc" title="展开 / 收起">' +
      '<div class="mp-disc-art"></div><div class="mp-disc-grooves"></div><div class="mp-disc-hole"></div>' +
    '</div>';

  root.querySelector('.mp-title').textContent = title;
  root.querySelector('.mp-artist').textContent = artist;
  var discArt = root.querySelector('.mp-disc-art');
  function setCover(url) { discArt.style.backgroundImage = url ? 'url("' + url + '")' : ''; }
  setCover(cover);
  /* 兼容单文件预览环境：../ 上级路径不可用时，回退到工作区根相对路径 */
  if (cover.indexOf('../') === 0) {
    var probe = new Image();
    probe.onerror = function () { setCover(cover.slice(3)); };
    probe.src = cover;
  }

  var audio = new Audio(src);
  audio.preload = 'none';
  var audioFallbackTried = false;
  function fallbackAudio() {
    if (!audioFallbackTried && src.indexOf('../') === 0) {
      audioFallbackTried = true;
      audio.src = src.slice(3);
      audio.load();
      errorBox.classList.remove('show');
      return true;
    }
    return false;
  }

  var btnPlay = root.querySelector('.mp-btn-play');
  var btnPrev = root.querySelector('.mp-btn-prev');
  var btnNext = root.querySelector('.mp-btn-next');
  var disc = root.querySelector('.mp-disc');
  var fill = root.querySelector('.mp-track-fill');
  var track = root.querySelector('.mp-track');
  var timeCurrent = root.querySelector('.mp-time.current');
  var timeTotal = root.querySelector('.mp-time.total');
  var errorBox = root.querySelector('.mp-error');

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function setPlaying(on) {
    root.classList.toggle('playing', on);
    btnPlay.setAttribute('title', on ? '暂停' : '播放');
  }

  btnPlay.addEventListener('click', function (e) {
    e.stopPropagation();
    if (audio.paused) {
      audio.play().then(function () { setPlaying(true); }).catch(function () {
        if (fallbackAudio()) {
          audio.play().then(function () { setPlaying(true); }).catch(function () { showAudioError(); });
        } else {
          showAudioError();
        }
      });
    } else {
      audio.pause();
      setPlaying(false);
    }
  });

  audio.addEventListener('play', function () { setPlaying(true); if (!hoverOnly) root.classList.add('open'); });
  audio.addEventListener('pause', function () { setPlaying(false); if (!hoverOnly) root.classList.remove('open'); });
  audio.addEventListener('ended', function () {
    audio.currentTime = 0;
    setPlaying(false);
    if (!hoverOnly) root.classList.remove('open');
  });
  audio.addEventListener('timeupdate', function () {
    var d = audio.duration || 0;
    timeCurrent.textContent = fmt(audio.currentTime);
    if (d > 0) fill.style.width = (audio.currentTime / d * 100) + '%';
  });
  audio.addEventListener('loadedmetadata', function () {
    timeTotal.textContent = fmt(audio.duration);
  });
  function showAudioError() {
    setPlaying(false);
    if (!hoverOnly) root.classList.remove('open');
    timeTotal.textContent = '--:--';
    errorBox.textContent = /\.mflac$/i.test(src)
      ? '此为加密音频，需转换为 mp3/ogg/flac 后播放'
      : '当前音频格式浏览器暂不支持播放';
    errorBox.classList.add('show');
  }
  audio.addEventListener('error', function () {
    if (!fallbackAudio()) showAudioError();
  });

  function seek(clientX) {
    if (!audio.duration) return;
    var rect = track.getBoundingClientRect();
    var ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
  }
  var dragging = false;
  track.addEventListener('pointerdown', function (e) {
    dragging = true;
    seek(e.clientX);
    track.setPointerCapture(e.pointerId);
  });
  track.addEventListener('pointermove', function (e) { if (dragging) seek(e.clientX); });
  track.addEventListener('pointerup', function () { dragging = false; });

  function go(url) {
    if (!url) return;
    var sep = url.indexOf('?') === -1 ? '?' : '&';
    window.location.href = url + sep + 'autoplay=1';
  }
  btnPrev.addEventListener('click', function () { go(prevUrl); });
  btnNext.addEventListener('click', function () { go(nextUrl); });

  /* 榜单页：仅鼠标移入播放器时升起卡片，移开即收回；其余页面点播放升起、暂停收回 */
  if (hoverOnly) {
    root.addEventListener('mouseenter', function () { root.classList.add('open'); });
    root.addEventListener('mouseleave', function () { root.classList.remove('open'); });
  } else {
    disc.addEventListener('click', function (e) {
      e.stopPropagation();
      root.classList.toggle('open');
    });
  }

  if (/[?&]autoplay=1/.test(window.location.search)) {
    audio.play().then(function () { setPlaying(true); }).catch(function () {});
  }
})();
