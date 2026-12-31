/* global Terminal, FitAddon */
// NOTE: Runs inside the Shell WebView. Inlined into the generated HTML by
// tools/scripts/build-shell-renderer-html.mjs, never bundled by Metro.
(function () {
  // NOTE: Keeps String.fromCharCode.apply under the argument limit of the engine on a large paste.
  var CHUNK_SIZE = 0x8000;
  // NOTE: A line break or a tab typed alone comes with a real Enter or Tab keydown, which xterm has already sent.
  var KEY_TEXT_PATTERN = /[\r\n\t]/;
  var DELETE = '\x7f';
  // NOTE: In CSS pixels; a finger that stays closer to where it landed is a tap.
  var SWIPE_DISTANCE = 10;
  var container = document.getElementById('terminal');
  var encoder = new TextEncoder();
  var terminal = new Terminal({
    fontFamily: '"JetBrains Mono", ui-monospace, Menlo, monospace',
    fontSize: 13,
    lineHeight: 1.5,
    scrollback: 5000,
    minimumContrastRatio: 4.5,
    // NOTE: The default handler of OSC 8 links calls confirm and window.open, which would lead the WebView off the page.
    linkHandler: { activate: function () {} },
  });
  var fitAddon = new FitAddon.FitAddon();

  // NOTE: xterm is black until the first theme comes, which flashes in the light theme; hidden, it is still measured.
  container.style.visibility = 'hidden';

  function post(message) {
    window.ReactNativeWebView.postMessage(JSON.stringify(message));
  }

  function toBase64(bytes) {
    var binary = '';

    for (var index = 0; index < bytes.length; index += CHUNK_SIZE) {
      binary += String.fromCharCode.apply(null, bytes.subarray(index, index + CHUNK_SIZE));
    }

    return btoa(binary);
  }

  function fromBase64(base64) {
    var binary = atob(base64);
    var bytes = new Uint8Array(binary.length);

    for (var index = 0; index < binary.length; index++) {
      bytes[index] = binary.charCodeAt(index);
    }

    return bytes;
  }

  function fit() {
    if (!container.clientWidth || !container.clientHeight) {
      return;
    }

    fitAddon.fit();

    var line = terminal.buffer.active.viewportY;

    // NOTE: After a resize xterm 6.0.0 keeps its old scroll position, and the next scroll jumps by the height of the
    // keyboard; going to the top and back puts the position on the line that is on the screen.
    terminal.scrollLines(-terminal.buffer.active.length);
    terminal.scrollToLine(line);
  }

  function sendTextareaEdit(before, after) {
    var keptLength = 0;

    while (keptLength < before.length && before[keptLength] === after[keptLength]) {
      keptLength++;
    }

    // NOTE: Keeps an emoji (a surrogate pair) whole: half of it can be neither deleted nor sent.
    if (keptLength && /[\uD800-\uDBFF]/.test(before[keptLength - 1])) {
      keptLength--;
    }

    var addedText = after.slice(keptLength);
    var hasKeyText = KEY_TEXT_PATTERN.test(addedText);
    var data = DELETE.repeat(Array.from(before.slice(keptLength)).length) + (hasKeyText ? '' : addedText);

    if (data) {
      terminal.input(data);
    }

    // NOTE: Text with a line break or a tab (the keyboard's clipboard) goes as a paste, so the shell does not run
    // it line by line; a swiped or suggested word does not: the shell would highlight it as pasted.
    if (hasKeyText && addedText.length > 1) {
      terminal.paste(addedText);
    }
  }

  // NOTE: Android keyboards send keydown 229 and insert the text later, which races the IME handling of
  // xterm 6.0.0 and loses or doubles characters (xtermjs/xterm.js#6259), so each textarea edit is sent here.
  function takeOverAndroidKeyboardInput() {
    var textarea = terminal.textarea;
    var sentValue = textarea.value;

    function stopPropagation(event) {
      event.stopPropagation();
    }

    // NOTE: Capture listeners on the container run before the listeners of xterm on its textarea.
    container.addEventListener(
      'keydown',
      function (event) {
        if (event.keyCode === 229) {
          stopPropagation(event);
        }
      },
      true,
    );
    // NOTE: xterm sends a capital letter or a space from keypress without cancelling it, so the browser also types
    // it into the textarea; the text of any key is sent from the textarea only.
    ['keypress', 'compositionstart', 'compositionupdate', 'compositionend'].forEach(function (type) {
      container.addEventListener(type, stopPropagation, true);
    });
    container.addEventListener(
      'beforeinput',
      function () {
        // NOTE: xterm writes the textarea itself (a double-tapped word, a clear on Enter), and the shell never got
        // that text, so the edit counts from an empty field.
        if (textarea.value !== sentValue) {
          sentValue = '';
        }
      },
      true,
    );
    container.addEventListener(
      'input',
      function (event) {
        stopPropagation(event);

        // NOTE: xterm sends a paste or a drop from the clipboard event itself.
        if (!/^insertFrom/.test(event.inputType)) {
          sendTextareaEdit(sentValue, textarea.value);
        }

        sentValue = textarea.value;
      },
      true,
    );
  }

  // NOTE: Dispatched on the root, past the viewport of xterm, whose step differs per engine. xterm cancels the event
  // when it sends an arrow key or a mouse report to a full-screen program; otherwise the history scrolls by a line.
  function scrollLine(direction, touch) {
    var event = new WheelEvent('wheel', {
      deltaY: direction,
      deltaMode: WheelEvent.DOM_DELTA_LINE,
      clientX: touch.clientX,
      clientY: touch.clientY,
      cancelable: true,
    });

    if (terminal.element.dispatchEvent(event)) {
      terminal.scrollLines(direction);
    }
  }

  // NOTE: xterm 6.0.0 has no touch handlers, only wheel ones.
  function scrollByTouch() {
    var screen = container.querySelector('.xterm-screen');
    // NOTE: Where the finger landed; null when the touch is not a scroll.
    var start = null;
    // NOTE: The finger position up to which the lines are scrolled.
    var scrolledY = 0;
    var isSwipe = false;

    document.addEventListener('touchstart', function (event) {
      var touch = event.touches[0];
      var canScroll = event.touches.length === 1 && !event.target.closest('.scrollbar');

      start = canScroll ? { x: touch.clientX, y: touch.clientY } : null;
      scrolledY = touch.clientY;
      isSwipe = false;
    });
    document.addEventListener('touchmove', function (event) {
      if (!start) {
        return;
      }

      var touch = event.touches[0];
      var lineHeight = screen.getBoundingClientRect().height / terminal.rows;
      var lines = Math.trunc((scrolledY - touch.clientY) / lineHeight);

      for (var index = 0; index < Math.abs(lines); index++) {
        scrollLine(Math.sign(lines), touch);
      }

      scrolledY -= lines * lineHeight;
      isSwipe = isSwipe || Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > SWIPE_DISTANCE;
    });
    document.addEventListener('touchend', function (event) {
      // NOTE: iOS counts a short swipe as a tap, which would focus the terminal and open the keyboard.
      if (isSwipe) {
        event.preventDefault();
      }
    });
  }

  terminal.loadAddon(fitAddon);
  terminal.open(container);
  scrollByTouch();

  if (/Android/.test(navigator.userAgent)) {
    takeOverAndroidKeyboardInput();
  }

  terminal.onData(function (data) {
    post({ type: 'input', data: toBase64(encoder.encode(data)) });
  });

  // NOTE: Binary input (mouse reports in some modes) is one byte per character, not UTF-8.
  terminal.onBinary(function (data) {
    var bytes = new Uint8Array(data.length);

    for (var index = 0; index < data.length; index++) {
      bytes[index] = data.charCodeAt(index) & 255;
    }

    post({ type: 'input', data: toBase64(bytes) });
  });

  terminal.onResize(function (size) {
    post({ type: 'resize', cols: size.cols, rows: size.rows });
  });

  // NOTE: The WebView shrinks when the keyboard opens or closes, which changes the rows of the terminal.
  new ResizeObserver(fit).observe(container);

  window.shell = {
    write: function (base64) {
      terminal.write(fromBase64(base64));
    },
    writeText: function (text) {
      terminal.write(text);
    },
    setTheme: function (theme) {
      document.body.style.background = theme.background;
      terminal.options.theme = theme;
      container.style.visibility = 'visible';
    },
    focus: function () {
      terminal.focus();
    },
    blur: function () {
      terminal.blur();
    },
  };

  fit();
  post({ type: 'ready', cols: terminal.cols, rows: terminal.rows });
})();
