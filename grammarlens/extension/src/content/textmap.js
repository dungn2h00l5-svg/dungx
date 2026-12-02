/*
 * GrammarLens – reading text out of editable elements and finding where a
 * character range is drawn on screen.
 *   textarea         -> value + an invisible "mirror" div with identical styling
 *   contenteditable  -> walk text nodes, build offset map, use DOM Ranges
 */
(function (root) {
  'use strict';
  const GL = (root.GL = root.GL || {});
  if (GL.textmap) return;

  const BLOCK_TAGS = new Set(
    'ADDRESS ARTICLE ASIDE BLOCKQUOTE DD DETAILS DIALOG DIV DL DT FIELDSET FIGCAPTION FIGURE FOOTER FORM H1 H2 H3 H4 H5 H6 HEADER HGROUP HR LI MAIN NAV OL P PRE SECTION SUMMARY TABLE TBODY THEAD TFOOT TR TD TH UL'.split(' ')
  );
  const SKIP_TAGS = new Set('SCRIPT STYLE NOSCRIPT TEMPLATE SVG IMG VIDEO AUDIO CANVAS IFRAME OBJECT BUTTON SELECT INPUT TEXTAREA MATH'.split(' '));

  /* ======================= contenteditable ======================= */

  function extractCE(rootEl) {
    let text = '';
    const segs = []; // { node, start, end, map: null | number[], len }
    const wsCache = new Map();
    const preserves = (el) => {
      let v = wsCache.get(el);
      if (v === undefined) {
        const ws = getComputedStyle(el).whiteSpace;
        v = ws.startsWith('pre') || ws === 'break-spaces';
        wsCache.set(el, v);
      }
      return v;
    };
    const newline = () => {
      if (text.length && !text.endsWith('\n')) text += '\n';
    };

    function addText(node) {
      const data = node.data;
      if (!data) return;
      const parent = node.parentElement;
      if (parent && preserves(parent)) {
        segs.push({ node, start: text.length, end: text.length + data.length, map: null, len: data.length });
        text += data;
        return;
      }
      // Collapse white space the way the browser renders it.
      let out = '';
      const map = [];
      let prevSpace = text.length === 0 || /[ \n]$/.test(text);
      for (let i = 0; i < data.length; i++) {
        const ch = data[i];
        if (ch === ' ' || ch === '\n' || ch === '\t' || ch === '\r' || ch === '\f') {
          if (prevSpace) continue;
          out += ' ';
          map.push(i);
          prevSpace = true;
        } else {
          out += ch;
          map.push(i);
          prevSpace = false;
        }
      }
      if (!out) return;
      const identity = out.length === data.length;
      segs.push({ node, start: text.length, end: text.length + out.length, map: identity ? null : map, len: data.length });
      text += out;
    }

    function walk(node) {
      for (let child = node.firstChild; child; child = child.nextSibling) {
        if (child.nodeType === 3) {
          addText(child);
        } else if (child.nodeType === 1) {
          const tag = child.tagName.toUpperCase();
          if (tag === 'BR') {
            text += '\n';
            continue;
          }
          if (SKIP_TAGS.has(tag) || child.hidden || child.getAttribute('aria-hidden') === 'true') continue;
          const block = BLOCK_TAGS.has(tag);
          if (block) newline();
          walk(child);
          if (block) newline();
        }
      }
    }
    walk(rootEl);
    return { text, segs };
  }

  /** Map a text offset to a DOM point. preferEnd: for the end of a range. */
  function locate(tm, pos, preferEnd) {
    const segs = tm.segs;
    if (!segs.length) return null;
    let lo = 0;
    let hi = segs.length - 1;
    let idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (segs[mid].start <= pos) {
        idx = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    if (preferEnd && idx > 0 && segs[idx].start === pos && segs[idx - 1].end === pos) idx--;
    if (idx < 0) return { node: segs[0].node, offset: 0 };
    const s = segs[idx];
    const nodeLen = () => Math.min(s.len, s.node.data.length);
    if (pos > s.end) {
      if (preferEnd) return { node: s.node, offset: nodeLen() };
      const n = segs[idx + 1];
      return n ? { node: n.node, offset: n.map ? n.map[0] : 0 } : { node: s.node, offset: nodeLen() };
    }
    const local = pos - s.start;
    let off;
    if (!s.map) off = local;
    else if (preferEnd && local > 0) off = s.map[local - 1] + 1;
    else off = local < s.map.length ? s.map[local] : s.len;
    return { node: s.node, offset: Math.min(off, s.node.data.length) };
  }

  function rangeFor(tm, start, end) {
    const a = locate(tm, start, false);
    const b = locate(tm, end, true);
    if (!a || !b) return null;
    try {
      const r = document.createRange();
      r.setStart(a.node, a.offset);
      r.setEnd(b.node, b.offset);
      return r;
    } catch (e) {
      return null;
    }
  }

  /** Line boxes of a range, without the duplicated / huge element boxes some ranges report. */
  function rectsOfRange(range) {
    const out = [];
    for (const r of range.getClientRects()) {
      if (r.width < 0.5 || r.height < 1) continue;
      if (out.some((o) => Math.abs(o.left - r.left) < 1 && Math.abs(o.top - r.top) < 1 && Math.abs(o.width - r.width) < 1)) continue;
      out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height });
    }
    if (out.length > 1) {
      // Drop rects that fully contain other rects (block boxes of crossed elements).
      return out.filter((r) => !out.some((o) => o !== r && o.height < r.height - 2 && o.top >= r.top && o.bottom <= r.bottom && o.left >= r.left && o.right <= r.right));
    }
    return out;
  }

  /* ======================= textarea ======================= */

  const MIRROR_PROPS = [
    'direction', 'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariant', 'fontStretch', 'fontKerning',
    'fontFeatureSettings', 'fontVariationSettings', 'fontSizeAdjust', 'lineHeight', 'letterSpacing', 'wordSpacing',
    'textTransform', 'textIndent', 'textAlign', 'tabSize', 'textRendering', 'paddingTop', 'paddingRight',
    'paddingBottom', 'paddingLeft', 'whiteSpace', 'wordBreak', 'overflowWrap', 'hyphens', 'writingMode',
  ];

  let mirror = null;

  function getMirror(container) {
    if (!mirror || !mirror.isConnected) {
      mirror = document.createElement('div');
      mirror.className = 'gl-mirror';
      container.appendChild(mirror);
    }
    return mirror;
  }

  /**
   * Returns, for each match, the list of rects (viewport coordinates) where its
   * text is drawn inside the textarea.
   */
  function measureTextarea(el, text, matches, container) {
    const m = getMirror(container);
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    const st = m.style;
    for (const p of MIRROR_PROPS) st[p] = cs[p];
    if (cs.whiteSpace === 'normal') st.whiteSpace = 'pre-wrap';
    st.position = 'fixed';
    st.boxSizing = 'border-box';
    st.margin = '0';
    st.border = '0';
    st.overflow = 'hidden';
    st.visibility = 'hidden';
    st.pointerEvents = 'none';
    st.left = r.left + parseFloat(cs.borderLeftWidth) + 'px';
    st.top = r.top + parseFloat(cs.borderTopWidth) + 'px';
    st.width = el.clientWidth + 'px';
    st.height = el.clientHeight + 'px';

    const frag = document.createDocumentFragment();
    const spans = [];
    let pos = 0;
    for (const mt of matches) {
      if (mt.offset < pos) {
        spans.push(null);
        continue;
      }
      if (mt.offset > pos) frag.appendChild(document.createTextNode(text.slice(pos, mt.offset)));
      const span = document.createElement('span');
      span.textContent = text.substr(mt.offset, mt.length);
      frag.appendChild(span);
      spans.push(span);
      pos = mt.offset + mt.length;
    }
    frag.appendChild(document.createTextNode(text.slice(pos) + '​'));
    m.replaceChildren(frag);
    m.scrollTop = el.scrollTop;
    m.scrollLeft = el.scrollLeft;
    const result = spans.map((s) => (s ? rectsOfRangeEl(s) : []));
    return result;
  }

  function rectsOfRangeEl(span) {
    const out = [];
    for (const r of span.getClientRects()) {
      if (r.width < 0.5) continue;
      out.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height });
    }
    return out;
  }

  /* ======================= helpers ======================= */

  /** Visible area of the element (padding box) intersected with scrolling ancestors + viewport. */
  function clipRect(el, isTextarea) {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    let left = r.left;
    let top = r.top;
    let right = r.right;
    let bottom = r.bottom;
    const clipsSelf = isTextarea || cs.overflowX !== 'visible' || cs.overflowY !== 'visible';
    if (clipsSelf && el.clientWidth > 0) {
      left = r.left + parseFloat(cs.borderLeftWidth);
      top = r.top + parseFloat(cs.borderTopWidth);
      right = left + el.clientWidth;
      bottom = top + el.clientHeight;
    } else {
      // Text in a non-clipping editor may overflow a little (descenders etc.).
      left -= 4;
      right += 4;
      bottom += 4;
    }
    for (let p = el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
      const pcs = getComputedStyle(p);
      if (pcs.overflowX !== 'visible' || pcs.overflowY !== 'visible') {
        const pr = p.getBoundingClientRect();
        left = Math.max(left, pr.left);
        top = Math.max(top, pr.top);
        right = Math.min(right, pr.right);
        bottom = Math.min(bottom, pr.bottom);
      }
      if (pcs.position === 'fixed') break;
    }
    left = Math.max(left, 0);
    top = Math.max(top, 0);
    right = Math.min(right, window.innerWidth);
    bottom = Math.min(bottom, window.innerHeight);
    return { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  }

  /** Text offset of a DOM point inside a contenteditable (for caret checks). */
  function offsetOfPoint(tm, node, offset) {
    for (const s of tm.segs) {
      if (s.node === node) {
        if (!s.map) return s.start + Math.min(offset, s.end - s.start);
        let i = 0;
        while (i < s.map.length && s.map[i] < offset) i++;
        return s.start + i;
      }
    }
    return -1;
  }

  GL.textmap = { extractCE, rangeFor, rectsOfRange, measureTextarea, clipRect, offsetOfPoint };
})(globalThis);
