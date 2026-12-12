/*
 * GrammarLens engine – Vietnamese checker.
 * - syllable structure (âm đầu + vần + thanh): catches typos like “nguời”, “khôg”
 * - spelling rules c/k, g/gh, ng/ngh; stop endings p/t/c/ch only with sắc/nặng
 * - tone-mark placement (“cuả” → “của”); both “hòa” and “hoà” styles are accepted
 * - Telex / VNI leftovers (“vieetj” → “việt”), missing diacritics (“khong” → “không”)
 * - a curated list of common confusions (s/x, ch/tr, d/gi/r, l/n, hỏi/ngã)
 */
(function (root) {
  'use strict';
  const E = (root.GLEngine = root.GLEngine || {});
  const V = (E.vi = {});
  const t = (vi, en) => E.t(vi, en);

  /* ---------------- letters & tones ---------------- */
  const TONED = {
    a: 'aáàảãạ', ă: 'ăắằẳẵặ', â: 'âấầẩẫậ', e: 'eéèẻẽẹ', ê: 'êếềểễệ', i: 'iíìỉĩị',
    o: 'oóòỏõọ', ô: 'ôốồổỗộ', ơ: 'ơớờởỡợ', u: 'uúùủũụ', ư: 'ưứừửữự', y: 'yýỳỷỹỵ',
  };
  const CH = {}; // char -> [base vowel, tone]
  for (const b in TONED) [...TONED[b]].forEach((c, i) => (CH[c] = [b, i]));
  const PLAIN_OF = { ă: 'a', â: 'a', ê: 'e', ô: 'o', ơ: 'o', ư: 'u', đ: 'd' };
  const MODIFIED = new Set(['ă', 'â', 'ê', 'ô', 'ơ', 'ư']);
  const VOWEL = new Set(Object.keys(TONED));
  const VI_MARK_RE = /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;
  V.hasMark = (w) => VI_MARK_RE.test(w);
  const TONE_NAMES = ['', 'sắc', 'huyền', 'hỏi', 'ngã', 'nặng'];

  /** Remove every diacritic: “Được” -> “duoc”. */
  V.strip = function (w) {
    let s = '';
    for (const c of w.toLowerCase()) {
      const x = CH[c];
      const b = x ? x[0] : c;
      s += PLAIN_OF[b] || b;
    }
    return s;
  };
  function setTone(ch, tone) {
    return TONED[ch] ? TONED[ch][tone] : ch;
  }

  /* ---------------- syllable structure ---------------- */
  const ONSETS = ['ngh', 'ng', 'nh', 'ch', 'gh', 'gi', 'kh', 'ph', 'qu', 'th', 'tr', 'b', 'c', 'd', 'đ', 'g', 'h', 'k', 'l', 'm', 'n', 'p', 'r', 's', 't', 'v', 'x'];
  const RHYMES = new Set(
    (
      'a ai ao au ay ac ach am an ang anh ap at ăc ăm ăn ăng ăp ăt âc âm ân âng âp ât âu ây ' +
      'e ec em en eng eo ep et ê êch êm ên ênh êp êt êu i ia ich im in inh ip it iu ' +
      'iêc iêm iên iêng iêp iêt iêu yêm yên yêt yêu ' +
      'o oc oi om on ong op ot oong ooc ô ôc ôi ôm ôn ông ôp ôt ơ ơi ơm ơn ơp ơt ' +
      'u ua uc ui um un ung up ut uôc uôi uôm uôn uông uôt ư ưa ưc ưi ưm ưn ưng ưt ưu ' +
      'ươc ươi ươm ươn ương ươp ươt ươu y ' +
      'oa oac oach oai oam oan oang oanh oao oap oat oay oăc oăm oăn oăng oăt oe oen oeo oet ' +
      'uân uâng uât uây uê uêch uênh uơ uy uya uych uyên uyêt uynh uyp uyt uyu uyn'
    ).split(' ')
  );
  const QU_RHYMES = new Set(
    (
      'a ac ach ai am an ang anh ao ap at au ay ăc ăm ăn ăng ăp ăt âc âm ân âng âp ât âu ây ' +
      'e ec em en eo ep et ê êch ên ênh êt i ich in inh it y yt ynh yêt yên yêu ơ ơi ơn ôc ông ôi'
    ).split(' ')
  );
  const FRONT = /^(i|e|ê|y)/;

  /**
   * Analyse one syllable (any case).
   * Returns { ok, error, plain, tone, onset, rest, fix } where error is one of
   * 'foreign' | 'tones' | 'onset' | 'rhyme' | 'ck' | 'stop' | 'place'.
   */
  V.analyze = function (word) {
    const w = word.toLowerCase().normalize('NFC');
    let plain = '';
    let tone = 0;
    let tonePos = -1;
    let tones = 0;
    for (const c of w) {
      const x = CH[c];
      if (x) {
        if (x[1]) {
          tones++;
          tone = x[1];
          tonePos = plain.length;
        }
        plain += x[0];
      } else plain += c;
    }
    const r = { ok: false, error: null, plain, tone, tonePos, onset: '', rest: '', fix: null };
    if (!/^[a-zăâđêôơư]+$/.test(plain) || /[fjwz]/.test(plain)) return Object.assign(r, { error: 'foreign' });
    if (tones > 1) return Object.assign(r, { error: 'tones' });
    let onset = '';
    let gi = false;
    if (/^gi[aăâeêoôơuưy]/.test(plain) && plain.length > 2) {
      onset = 'gi';
      gi = true;
    } else if (/^qu[aăâeêioôơuưy]/.test(plain)) onset = 'qu';
    else if (plain[0] === 'q') return Object.assign(r, { error: 'onset' });
    else
      for (const o of ONSETS)
        if (plain.startsWith(o) && o !== 'gi') {
          onset = o;
          break;
        }
    let rest = plain.slice(onset.length);
    if (!rest) return Object.assign(r, { error: 'rhyme', onset });
    r.onset = onset;
    r.rest = rest;
    let check = rest;
    if (gi && (rest[0] === 'ê')) check = 'i' + rest; // giêng, giết
    const okRhyme = onset === 'qu' ? QU_RHYMES.has(check) : RHYMES.has(check);
    if (!okRhyme) return Object.assign(r, { error: 'rhyme' });
    // c/k, g/gh, ng/ngh
    if ((onset === 'k' || onset === 'gh' || onset === 'ngh') && !FRONT.test(rest)) {
      const o2 = { k: 'c', gh: 'g', ngh: 'ng' }[onset];
      return Object.assign(r, { error: 'ck', fix: rebuild(o2, rest, tone, gi) });
    }
    if ((onset === 'c' || onset === 'ng' || (onset === 'g' && !gi)) && /^(e|ê)/.test(rest)) {
      const o2 = { c: 'k', g: 'gh', ng: 'ngh' }[onset];
      return Object.assign(r, { error: 'ck', fix: rebuild(o2, rest, tone, gi) });
    }
    if ((onset === 'c' || onset === 'ng') && /^i/.test(rest)) {
      const o2 = { c: 'k', ng: 'ngh' }[onset];
      return Object.assign(r, { error: 'ck', fix: rebuild(o2, rest, tone, gi) });
    }
    // p, t, c, ch endings only take sắc / nặng
    if (/(p|t|c|ch)$/.test(rest) && tone !== 1 && tone !== 5) return Object.assign(r, { error: 'stop' });
    if (tone) {
      const allowed = tonePositions(onset, rest);
      const pos = tonePos - onset.length;
      if (!allowed.includes(pos)) return Object.assign(r, { error: 'place', fix: rebuild(onset, rest, tone, gi) });
    }
    r.ok = true;
    return r;
  };

  /** Where may the tone mark go inside `rest` (indexes)? */
  function tonePositions(onset, rest) {
    const idx = [];
    for (let i = 0; i < rest.length; i++) if (VOWEL.has(rest[i])) idx.push(i);
    else if (idx.length) break;
    if (!idx.length) return [];
    const cluster = idx.map((i) => rest[i]).join('');
    const coda = rest.length > idx[idx.length - 1] + 1;
    const mod = idx.filter((i) => MODIFIED.has(rest[i]));
    if (mod.length) return [mod[mod.length - 1]];
    if (coda) return [idx[idx.length - 1]];
    if (idx.length === 1) return [idx[0]];
    if (idx.length === 2) return cluster === 'oa' || cluster === 'oe' || cluster === 'uy' ? [idx[0], idx[1]] : [idx[0]];
    return [idx[1]];
  }
  /** Put the tone back in the right place; for oa/oe/uy return both styles. */
  function rebuild(onset, rest, tone, gi) {
    const pos = tone ? tonePositions(onset, rest) : [];
    if (!tone || !pos.length) return [onset + rest];
    return pos.map((p) => onset + rest.slice(0, p) + setTone(rest[p], tone) + rest.slice(p + 1));
  }
  V.rebuild = (onset, rest, tone) => rebuild(onset, rest, tone);

  /* ---------------- frequency data ---------------- */
  let FREQ = null; // syllable -> zipf
  let BY_KEY = null; // stripped -> [syllables sorted by zipf]
  let LIST = null; // [{s, onset, rest, z}]
  function load() {
    if (FREQ) return;
    FREQ = new Map();
    BY_KEY = new Map();
    LIST = [];
    for (const item of E.data.vi.syllables.split(' ')) {
      const k = item.lastIndexOf(':');
      const s = item.slice(0, k);
      const z = Number(item.slice(k + 1)) / 10;
      const a = V.analyze(s);
      if (!a.ok) continue;
      if (!FREQ.has(s)) FREQ.set(s, z);
      const key = V.strip(s);
      if (!BY_KEY.has(key)) BY_KEY.set(key, []);
      BY_KEY.get(key).push(s);
      LIST.push({ s, onset: a.onset, rest: s.slice(onsetLen(s, a.onset)), z });
    }
    for (const arr of BY_KEY.values()) arr.sort((x, y) => FREQ.get(y) - FREQ.get(x));
  }
  function onsetLen(s, onset) {
    // the toned string has the same length as plain (NFC, one char per letter)
    return onset.length;
  }
  V.zipf = (s) => {
    load();
    return FREQ.get(s.toLowerCase()) || 0;
  };
  /** Is this a real, reasonably common Vietnamese syllable? */
  V.isKnown = (s) => {
    load();
    return FREQ.has(s.toLowerCase());
  };

  /* ---------------- suggestions ---------------- */
  const ONSET_PAIRS = new Set(['s|x', 'x|s', 'ch|tr', 'tr|ch', 'd|gi', 'gi|d', 'd|r', 'r|d', 'gi|r', 'r|gi', 'l|n', 'n|l', 'c|k', 'k|c', 'g|gh', 'gh|g', 'ng|ngh', 'ngh|ng', 'd|đ', 'đ|d', 'v|d', 'd|v', 'qu|c']);
  function onsetCost(a, b) {
    if (a === b) return 0;
    if (ONSET_PAIRS.has(a + '|' + b)) return 0.5;
    return 1;
  }
  function charCost(a, b) {
    if (a === b) return 0;
    const xa = CH[a];
    const xb = CH[b];
    const ba = xa ? xa[0] : a;
    const bb = xb ? xb[0] : b;
    const pa = PLAIN_OF[ba] || ba;
    const pb = PLAIN_OF[bb] || bb;
    if (pa === pb || (pa === 'i' && pb === 'y') || (pa === 'y' && pb === 'i')) {
      const toneDiff = (xa ? xa[1] : 0) !== (xb ? xb[1] : 0);
      const modDiff = ba !== bb;
      return toneDiff && modDiff ? 0.55 : modDiff ? 0.4 : 0.3;
    }
    return 1;
  }
  function dist(a, b, max) {
    const A = [...a];
    const B = [...b];
    if (Math.abs(A.length - B.length) > max) return max + 1;
    let prev = Array.from({ length: B.length + 1 }, (_, j) => j);
    for (let i = 1; i <= A.length; i++) {
      const cur = [i];
      let rowMin = i;
      for (let j = 1; j <= B.length; j++) {
        const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + charCost(A[i - 1], B[j - 1]));
        cur.push(v);
        if (v < rowMin) rowMin = v;
      }
      if (rowMin > max) return max + 1;
      prev = cur;
    }
    return prev[B.length];
  }
  function splitOnset(s) {
    const p = V.strip(s);
    if (/^gi[aeiouy]/.test(p) && p.length > 2) return 2;
    if (/^qu[aeiouy]/.test(p)) return 2;
    for (const o of ONSETS) if (V.strip(o) === p.slice(0, o.length) && s.slice(0, o.length).toLowerCase() === o) return o.length;
    return 0;
  }
  const sugCache = new Map();
  /** Nearest real syllables (lower-case), best first. */
  V.suggest = function (word, max) {
    load();
    max = max || 5;
    const w = word.toLowerCase().normalize('NFC');
    if (sugCache.has(w)) return sugCache.get(w).slice(0, max);
    const ol = splitOnset(w);
    const on = w.slice(0, ol);
    const rest = w.slice(ol);
    const scored = [];
    for (const e of LIST) {
      const oc = onsetCost(on, e.onset);
      if (oc > 1) continue;
      const d = oc + dist(rest, e.rest, 2);
      if (d > 1.6) continue;
      scored.push([e.s, d * 3 - e.z * 0.6]);
    }
    scored.sort((a, b) => a[1] - b[1]);
    const out = scored.map((x) => x[0]).filter((s) => s !== w);
    sugCache.set(w, out);
    if (sugCache.size > 2000) sugCache.delete(sugCache.keys().next().value);
    return out.slice(0, max);
  };

  /** Variants of an unaccented syllable, most common first (“duoc” -> được, dược…). */
  V.accentVariants = function (plain) {
    load();
    return (BY_KEY.get(plain.toLowerCase()) || []).slice();
  };

  /* ---------------- Telex / VNI leftovers ---------------- */
  const TELEX_TONE = { s: 1, f: 2, r: 3, x: 4, j: 5 };
  function telexVowels(s) {
    return s
      .replace(/uow/g, 'ươ')
      .replace(/dd/g, 'đ')
      .replace(/aa/g, 'â')
      .replace(/ee/g, 'ê')
      .replace(/oo(?!ng|c)/g, 'ô')
      .replace(/aw/g, 'ă')
      .replace(/ow/g, 'ơ')
      .replace(/uw/g, 'ư')
      .replace(/w/g, 'ư');
  }
  /** Decode a word typed in Telex/VNI without the input method: “vieetj” -> “việt”. */
  V.decodeTyping = function (word) {
    const w = word.toLowerCase();
    const out = [];
    if (/^[a-z]+$/.test(w)) {
      const cands = [[w, 0]];
      // tone key: last letter, or any s/f/r/x/j after the first vowel
      const fv = w.search(/[aeiouy]/);
      for (let i = Math.max(fv + 1, 1); i < w.length; i++) {
        const c = w[i];
        if (TELEX_TONE[c] && !(c === 'r' && w[i - 1] === 't') && !(c === 's' && i === 0)) cands.push([w.slice(0, i) + w.slice(i + 1), TELEX_TONE[c]]);
      }
      for (const [s, tone] of cands) {
        const base = telexVowels(s);
        if (base === w && !tone) continue;
        const a = V.analyze(base);
        if (!a.ok && a.error !== 'stop' && a.error !== 'place') continue;
        const built = rebuild(a.onset, a.rest, tone);
        for (const b of built) if (V.analyze(b).ok) out.push(b);
      }
    } else if (/^[a-z0-9]+$/.test(w) && /[a-z]/.test(w) && /[1-9]/.test(w)) {
      let tone = 0;
      let s = w.replace(/[1-5]/g, (d) => {
        tone = Number(d);
        return '';
      });
      s = s.replace(/a6/g, 'â').replace(/e6/g, 'ê').replace(/o6/g, 'ô').replace(/a8/g, 'ă').replace(/o7/g, 'ơ').replace(/u7/g, 'ư').replace(/d9/g, 'đ');
      if (/^[a-zăâđêôơư]+$/.test(s)) {
        const a = V.analyze(s);
        if (a.ok || a.error === 'stop' || a.error === 'place') for (const b of rebuild(a.onset, a.rest, [0, 1, 2, 3, 4, 5][tone])) if (V.analyze(b).ok) out.push(b);
      }
    }
    load();
    return [...new Set(out)].filter((s) => FREQ.has(s)).sort((a, b) => FREQ.get(b) - FREQ.get(a));
  };

  /* ---------------- curated confusions ---------------- */
  const PAIRS = `
sử lý>xử lý|sử lí>xử lí|xử dụng>sử dụng|cư sử>cư xử|sử sự>xử sự|giả xử>giả sử|lịch xử>lịch sử|sử phạt>xử phạt|xét sử>xét xử|phán sử>phán xử|sử trí>xử trí
năng xuất>năng suất|lãi xuất>lãi suất|đề suất>đề xuất|sơ xuất>sơ suất|xác xuất>xác suất|công xuất>công suất|hiệu xuất>hiệu suất|tần xuất>tần suất|áp xuất>áp suất
suất sắc>xuất sắc|suất hiện>xuất hiện|suất phát>xuất phát|suất khẩu>xuất khẩu|sản suất>sản xuất|suất bản>xuất bản|suất xứ>xuất xứ|xuất xắc>xuất sắc
xáng tạo>sáng tạo|sắp sếp>sắp xếp|xắp xếp>sắp xếp|xắp sếp>sắp xếp|bổ xung>bổ sung|chính sác>chính xác|sinh đẹp>xinh đẹp|xinh viên>sinh viên|sung quanh>xung quanh|sung đột>xung đột
xuy nghĩ>suy nghĩ|xức khỏe>sức khỏe|xức khoẻ>sức khoẻ|xa sút>sa sút|sa sỉ>xa xỉ|xa sỉ>xa xỉ|xâu sắc>sâu sắc|sơ xài>sơ sài|sứ sở>xứ sở|xuôn sẻ>suôn sẻ|suôn xẻ>suôn sẻ
sạch xẽ>sạch sẽ|sạch xẻ>sạch sẽ|sạch sẻ>sạch sẽ|chia sẽ>chia sẻ|sẵn xàng>sẵn sàng|sắc xảo>sắc sảo|xắc sảo>sắc sảo|cọ sát>cọ xát|sát nhập>sáp nhập
chân trọng>trân trọng|trân thành>chân thành|chung thành>trung thành|trung thủy>chung thủy|trung thuỷ>chung thuỷ|chầm trọng>trầm trọng|chỉnh chu>chỉn chu|chiển lãm>triển lãm
trăm chỉ>chăm chỉ|chải nghiệm>trải nghiệm|chuẩn đoán>chẩn đoán|chách nhiệm>trách nhiệm|trú ý>chú ý|chường học>trường học|trương trình>chương trình|chung tâm>trung tâm
trủ đề>chủ đề|chuyền thống>truyền thống|truyển đổi>chuyển đổi|trinh phục>chinh phục|chở thành>trở thành|chở nên>trở nên|chả lời>trả lời|chậm chễ>chậm trễ|chau chuốt>trau chuốt
vô hình chung>vô hình trung|trau giồi>trau dồi
dải quyết>giải quyết|dấu diếm>giấu giếm|giấu diếm>giấu giếm|dữ gìn>giữ gìn|gìn dữ>gìn giữ|giữ dội>dữ dội|dản dị>giản dị|dả dối>giả dối|dành dật>giành giật|dành giật>giành giật|giành dụm>dành dụm
dáo dục>giáo dục|rộn dàng>rộn ràng|dộn ràng>rộn ràng|rõ dàng>rõ ràng|dõ ràng>rõ ràng|giõ ràng>rõ ràng|gianh giới>ranh giới|danh giới>ranh giới|dàng buộc>ràng buộc|giàng buộc>ràng buộc
dung động>rung động|dèn luyện>rèn luyện|giễn ra>diễn ra|giễn đàn>diễn đàn|dai điệu>giai điệu
lăng lực>năng lực|nàm việc>làm việc|nỗ nực>nỗ lực|lỗ lực>nỗ lực|no lắng>lo lắng|nắng nghe>lắng nghe|nãnh đạo>lãnh đạo
nổ lực>nỗ lực|nỗi tiếng>nổi tiếng|nổi buồn>nỗi buồn|nổi nhớ>nỗi nhớ|nổi đau>nỗi đau|nổi lòng>nỗi lòng|nổi niềm>nỗi niềm|cũng cố>củng cố|sữa chữa>sửa chữa|sửa chửa>sửa chữa|sữa chửa>sửa chữa
suy nghỉ>suy nghĩ|nghĩ ngơi>nghỉ ngơi|nghĩ hè>nghỉ hè|nghĩ học>nghỉ học|nghỉ rằng>nghĩ rằng|dể dàng>dễ dàng|dể thương>dễ thương|dể chịu>dễ chịu|dể hiểu>dễ hiểu|sẳn sàng>sẵn sàng
rãnh rỗi>rảnh rỗi|rảnh rổi>rảnh rỗi|rãnh rổi>rảnh rỗi|hổ trợ>hỗ trợ|hướng dẩn>hướng dẫn|lẩn lộn>lẫn lộn|cẫn thận>cẩn thận|ảnh hưỡng>ảnh hưởng|lỉnh vực>lĩnh vực|lảnh đạo>lãnh đạo
bổng nhiên>bỗng nhiên|dỉ nhiên>dĩ nhiên|dử liệu>dữ liệu|giãi thích>giải thích|giãi quyết>giải quyết|lảng phí>lãng phí|mải mãi>mãi mãi|mãi mê>mải mê|bải biển>bãi biển|đẹp để>đẹp đẽ
kỹ niệm>kỷ niệm|kĩ niệm>kỉ niệm|vẩn còn>vẫn còn|vẩn là>vẫn là|sỡ hữu>sở hữu|sỡ thích>sở thích|bỡi vì>bởi vì|chẵng hạn>chẳng hạn|chẵng những>chẳng những|mổi ngày>mỗi ngày|tỗ chức>tổ chức
dỡ dang>dở dang|bản lỉnh>bản lĩnh|triễn vọng>triển vọng|phát triễn>phát triển|kiễm tra>kiểm tra|giãng viên>giảng viên|giãng dạy>giảng dạy|lẻ ra>lẽ ra|lẻ phải>lẽ phải|vủ trụ>vũ trụ
kỹ lưởng>kỹ lưỡng|kĩ lưởng>kĩ lưỡng|sữ dụng>sử dụng|hửu ích>hữu ích|tưởng tượn>tưởng tượng|trưỡng thành>trưởng thành|hưỡng thụ>hưởng thụ|phần thưỡng>phần thưởng|giải thưỡng>giải thưởng
cỗ vũ>cổ vũ|cỗ động>cổ động|bỗ ích>bổ ích|xin lổi>xin lỗi|chặt chẻ>chặt chẽ|mạnh mẻ>mạnh mẽ|vui vẽ>vui vẻ|mới mẽ>mới mẻ|lỏng lẽo>lỏng lẻo|vẽ vang>vẻ vang|vẻ tranh>vẽ tranh
thăm quan>tham quan|tham quang>tham quan|dành chiến thắng>giành chiến thắng|dành giải>giành giải|dành độc lập>giành độc lập|dành quyền>giành quyền|giành cho>dành cho|giành thời gian>dành thời gian|giành tặng>dành tặng|giành riêng>dành riêng
chín mùi>chín muồi|bàng quang với>bàng quan với|thái độ bàng quang>thái độ bàng quan|cập nhập>cập nhật|đọc giả>độc giả|khẩn chương>khẩn trương|chàn lan>tràn lan|trao dồi>trau dồi|trao chuốt>trau chuốt
đột suất>đột xuất|suất chúng>xuất chúng|dành mạch>rành mạch|chắc lọc>chắt lọc|sán lạn>xán lạn|xán lạng>xán lạn|khinh xuất>khinh suất|xem sét>xem xét|sét xử>xét xử|sét nghiệm>xét nghiệm|xét đánh>sét đánh
xuyên xuốt>xuyên suốt|sinh xôi>sinh sôi|xuống xắc>xuống sắc
vỉ mô>vĩ mô|vỉ đại>vĩ đại|vĩnh viển>vĩnh viễn|vỉnh viễn>vĩnh viễn|kỉ lục>kỷ lục|giử gìn>giữ gìn|mảnh liệt>mãnh liệt|mãnh mai>mảnh mai|cỗ điển>cổ điển|tiễu thuyết>tiểu thuyết|tỉ mĩ>tỉ mỉ|sáng lạng>xán lạn|sáng lạn>xán lạn|lãng mạng>lãng mạn|khuyết khích>khuyến khích
`;
  const SINGLE = { chổ: 'chỗ', nhửng: 'những', giửa: 'giữa', sẳn: 'sẵn', hảy: 'hãy', lổi: 'lỗi', nghỉa: 'nghĩa', mổi: 'mỗi', đuợc: 'được', nguời: 'người', cuả: 'của' };
  const PHRASES = new Map(); // first syllable -> [{words, rep}]
  for (const line of PAIRS.trim().split('\n'))
    for (const pair of line.split('|')) {
      const [a, b] = pair.split('>');
      if (!a || !b) continue;
      const words = a.trim().split(' ');
      if (!PHRASES.has(words[0])) PHRASES.set(words[0], []);
      PHRASES.get(words[0]).push({ words, rep: b.trim().split(' ') });
    }

  /* ---------------- checking ---------------- */
  const REPEAT_BAD = new Set('và của là thì các những được để trong cho với đã sẽ đang một mà nhưng hoặc vì nên'.split(' '));

  /** Part of a reduplicated pair (từ láy) such as “bỡ ngỡ”, “lấp lánh”: same rhyme as a neighbour. */
  function reduplicated(T, i) {
    const rest = (k) => {
      const tk = T[k];
      if (!tk || tk.type !== 'word') return null;
      const a = V.analyze(tk.lower);
      return a.ok || a.error === 'place' ? a.rest + a.tone : null;
    };
    const r = rest(i);
    return r !== null && (r === rest(i - 1) || r === rest(i + 1));
  }

  function caseLike(orig, s) {
    return E.matchCase(orig, s);
  }

  /**
   * Check one Vietnamese sentence. `para` = { accented: share of syllables with marks }.
   * Returns LanguageTool-style matches.
   */
  V.check = function (sent, para, opts) {
    load();
    const out = [];
    const T = sent.tokens;
    const n = T.length;
    const dict = (opts && opts.dict) || new Set();
    const isW = (i) => i >= 0 && i < n && T[i].type === 'word';
    const push = (a, b, o) => {
      out.push(E.match(Object.assign({ start: T[a].start, end: T[b].end }, o)));
      for (let k = a; k <= b; k++) T[k].done = true;
    };

    const ctx = { T, n, isW, push, opts: opts || {}, sent, para };
    for (const r of V.preRules) r(ctx);

    // 1. curated phrases
    for (let i = 0; i < n; i++) {
      if (!isW(i)) continue;
      const list = PHRASES.get(T[i].lower.normalize('NFC'));
      if (!list) continue;
      for (const p of list) {
        let ok = true;
        for (let k = 1; k < p.words.length; k++) {
          const tk = T[i + k];
          if (!tk || tk.type !== 'word' || tk.lower.normalize('NFC') !== p.words[k] || !tk.spaceBefore) ok = false;
        }
        if (!ok) continue;
        const end = i + p.words.length - 1;
        const rep = p.rep.map((w, k) => caseLike(T[i + k] ? T[i + k].text : w, w)).join(' ');
        push(i, end, {
          id: 'VI_CONFUSION',
          type: 'misspelling',
          short: t('Sai chính tả', 'Spelling'),
          message: t(`Viết đúng là “${p.rep.join(' ')}”.`, `The correct spelling is “${p.rep.join(' ')}”.`),
          replacements: [rep],
        });
        break;
      }
    }

    // 2. syllables
    for (let i = 0; i < n; i++) {
      const tk = T[i];
      if (tk.type !== 'word' || tk.done) continue;
      const raw = tk.text.normalize('NFC');
      const w = raw.toLowerCase();
      if (/\d/.test(w) && !/^[a-z]+\d[a-z0-9]*$/.test(w)) continue;
      if (dict.has(w)) continue;
      const marked = V.hasMark(w);
      const upper = raw.length > 1 && E.isUpper(raw);
      if (upper && raw.length <= 6) continue; // THPT, UBND
      if (/\p{Lu}/u.test(raw.slice(1)) && !upper) continue; // iPhone, YouTube
      const capMid = !tk.sentenceStart && raw[0] !== raw[0].toLowerCase();

      // single-word fixes (“chổ” -> “chỗ”, “củng” not before “cố”)
      let single = SINGLE[w];
      if (w === 'củng' && !(T[i + 1] && T[i + 1].lower === 'cố')) single = 'cũng';
      if (w === 'dể' && !(T[i - 1] && T[i - 1].lower === 'khinh')) single = 'dễ';
      if (w === 'vẩn' && !(T[i + 1] && /^(vơ|đục)$/.test(T[i + 1].lower))) single = 'vẫn';
      if (single) {
        push(i, i, {
          id: 'VI_COMMON_MISSPELLING',
          type: 'misspelling',
          short: t('Sai chính tả', 'Spelling'),
          message: t(`Viết đúng là “${single}”.`, `The correct spelling is “${single}”.`),
          replacements: [caseLike(raw, single)],
        });
        continue;
      }

      const a = V.analyze(w);
      if (a.ok) {
        if (!marked) {
          // missing diacritics in an otherwise accented text
          if (para.accented >= 0.5 && !capMid && !tk.sentenceStart) {
            const z = FREQ.get(w) || 0;
            const vars = V.accentVariants(w).filter((v) => v !== w);
            if (vars.length && z < 4 && FREQ.get(vars[0]) >= z + 2 && !(E.enSpell && E.enSpell.zipf(w) >= 3.5)) {
              push(i, i, {
                id: 'VI_MISSING_DIACRITICS',
                type: 'misspelling',
                short: t('Thiếu dấu', 'Missing diacritics'),
                message: t(`Có thể bạn quên gõ dấu: “${vars[0]}”?`, `Missing diacritics? Did you mean “${vars[0]}”?`),
                replacements: vars.slice(0, 4).map((v) => caseLike(raw, v)),
              });
            }
          }
          continue;
        }
        // valid shape, but not a word we know: maybe a wrong tone (“nhửng”)
        if (!FREQ.has(w) && !capMid && !reduplicated(T, i)) {
          const tw = a.tone;
          const sug = V.suggest(w, 6).filter((s) => {
            if (V.strip(s) !== V.strip(w) || !(FREQ.get(s) >= 4)) return false;
            const ts = V.analyze(s).tone;
            return ts === tw || (ts === 3 && tw === 4) || (ts === 4 && tw === 3);
          });
          if (sug.length)
            push(i, i, {
              id: 'VI_UNKNOWN_SYLLABLE',
              type: 'misspelling',
              short: t('Sai chính tả', 'Spelling'),
              message: t(`“${raw}” không phải từ thông dụng. Có phải bạn muốn viết “${sug[0]}”?`, `“${raw}” is not a common word. Did you mean “${sug[0]}”?`),
              replacements: sug.map((s) => caseLike(raw, s)),
            });
        }
        continue;
      }

      // invalid syllable
      if (!marked) {
        // Telex/VNI leftovers: vieetj, ddi, nguowif
        const dec = V.decodeTyping(w);
        const isEn = E.enSpell && E.enSpell.check(raw) === true && E.enSpell.zipf(w) >= 2.5;
        if (dec.length && !isEn) {
          push(i, i, {
            id: 'VI_TELEX',
            type: 'misspelling',
            short: t('Lỗi bộ gõ', 'Typing leftover'),
            message: t(`Có vẻ bộ gõ tiếng Việt chưa bật (Telex/VNI). Có phải “${dec[0]}”?`, `Looks like Telex/VNI typed without the input method. Did you mean “${dec[0]}”?`),
            replacements: dec.slice(0, 4).map((s) => caseLike(raw, s)),
          });
          continue;
        }
        if (isEn || capMid || a.error === 'foreign') continue;
        const vars = V.accentVariants(w);
        if (vars.length && para.accented >= 0.3) {
          push(i, i, {
            id: 'VI_MISSING_DIACRITICS',
            type: 'misspelling',
            short: t('Thiếu dấu', 'Missing diacritics'),
            message: t(`Thiếu dấu thanh/dấu chữ. Có phải “${vars[0]}”?`, `Missing diacritics. Did you mean “${vars[0]}”?`),
            replacements: vars.slice(0, 4).map((s) => caseLike(raw, s)),
          });
        }
        continue;
      }
      if (a.error === 'foreign') continue;
      let msg;
      let reps;
      let id = 'VI_SPELLING';
      if (a.error === 'place') {
        reps = a.fix.slice().sort((x, y) => (FREQ.get(y) || 0) - (FREQ.get(x) || 0));
        id = 'VI_TONE_PLACEMENT';
        msg = t(`Dấu ${TONE_NAMES[a.tone]} đặt sai vị trí. Viết đúng: “${reps[0]}”.`, `The tone mark is on the wrong vowel: “${reps[0]}”.`);
      } else if (a.error === 'ck') {
        reps = a.fix;
        id = 'VI_C_K_G_GH';
        msg = t(
          'Quy tắc chính tả: viết k, gh, ngh trước i, e, ê; viết c, g, ng trước các nguyên âm khác.',
          'Spelling rule: k, gh, ngh before i, e, ê; c, g, ng before other vowels.'
        );
      } else if (a.error === 'stop') {
        reps = V.suggest(w, 5);
        id = 'VI_STOP_TONE';
        msg = t('Tiếng kết thúc bằng p, t, c, ch chỉ mang dấu sắc hoặc nặng.', 'Syllables ending in p, t, c, ch only take the sắc or nặng tone.');
      } else if (a.error === 'tones') {
        reps = V.suggest(w, 5);
        msg = t('Một tiếng chỉ có một dấu thanh.', 'A syllable has only one tone mark.');
      } else {
        reps = V.suggest(w, 5);
        msg = reps.length
          ? t(`“${raw}” không phải là một tiếng hợp lệ trong tiếng Việt.`, `“${raw}” is not a valid Vietnamese syllable.`)
          : t(`“${raw}” không phải là một tiếng hợp lệ trong tiếng Việt.`, `“${raw}” is not a valid Vietnamese syllable.`);
      }
      push(i, i, {
        id,
        type: 'misspelling',
        short: t('Sai chính tả', 'Spelling'),
        message: msg,
        replacements: (reps || []).map((s) => caseLike(raw, s)),
      });
    }

    // 3. repeated function words: “và và”
    for (let i = 1; i < n; i++) {
      if (!isW(i) || !isW(i - 1) || T[i].done || T[i - 1].done) continue;
      const w = T[i].lower.normalize('NFC');
      if (w !== T[i - 1].lower.normalize('NFC') || !REPEAT_BAD.has(w)) continue;
      push(i - 1, i, {
        id: 'VI_WORD_REPEAT',
        type: 'grammar',
        short: t('Lặp từ', 'Repeated word'),
        message: t(`Từ “${T[i].text}” bị lặp lại.`, `The word “${T[i].text}” is repeated.`),
        replacements: [T[i - 1].text],
      });
    }
    for (const r of V.postRules) r(ctx);
    return out;
  };
  /** Extra rules (vi-style.js): run before / after the spelling checks with { T, n, isW, push, opts }. */
  V.preRules = [];
  V.postRules = [];

  /* ---------------- language detection helpers ---------------- */
  const PLAIN_COMMON = new Set(
    'toi ban la va cua khong duoc nguoi mot cac nhung trong cho voi co nay di den khi lam se tu ra ve vao thi rat nhieu minh anh em chi oi nha nhe roi lai nua dang da cung nhu nao gi sao dau day kia biet muon phai hoc viet ngay thang chung bao luon hon nhat qua cai con ma neu vi nen moi tai sau truoc tren duoi giua ngoai cung chua bang theo hay'.split(
      ' '
    )
  );
  V.isPlainCommon = (w) => PLAIN_COMMON.has(w);
  V.load = load;
})(typeof globalThis !== 'undefined' ? globalThis : this);
