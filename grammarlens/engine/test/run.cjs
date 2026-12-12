// Unit tests for the GrammarLens engine.   node engine/test/run.cjs
const E = require('./load.cjs');

let fail = 0;
let pass = 0;
const show = (r, text) => r.matches.map((m) => `${text.substr(m.offset, m.length)}→${(m.replacements[0] || {}).value || '∅'}`).join(', ');

/* Each case: text, then the problems that must be found: [wrong text, first suggestion]. */
const FIND = [
  // ---------- English: spelling ----------
  ['This is a test sentense.', [['sentense', 'sentence']]],
  ['Please recieve it untill tomorow.', [['recieve', 'receive'], ['untill', 'until'], ['tomorow', 'tomorrow']]],
  ['teh report is ready.', [['teh', 'The']]],
  ['I saw alot of people.', [['alot', 'a lot']]],
  ['We meet on monday in vietnam.', [['monday', 'Monday'], ['vietnam', 'Vietnam']]],
  ['The goverment made a desicion.', [['goverment', 'government'], ['desicion', 'decision']]],
  ['My freind Jonh is here.', [['freind', 'friend'], ['Jonh', 'John']]],
  // ---------- English: grammar ----------
  ['This are a test.', [['This are', 'This is']]],
  ['I has two cat.', [['has', 'have'], ['cat', 'cats']]],
  ['She go to school every days.', [['go', 'goes'], ['days', 'day']]],
  ['He don\'t like it.', [["don't", "doesn't"]]],
  ['They was happy and we was too.', [['was', 'were'], ['was', 'were']]],
  ['I have a apple and an banana.', [['a', 'an'], ['an', 'a']]],
  ['It is an university.', [['an', 'a']]],
  ['I waited a hour.', [['a', 'an']]],
  ['I have went there before.', [['went', 'gone']]],
  ['The book was wrote by him.', [['wrote', 'written']]],
  ['He could of done it.', [['of', 'have']]],
  ['Did you went to school?', [['went', 'go']]],
  ['She can goes home.', [['goes', 'go']]],
  ['I want to went home.', [['went', 'go']]],
  ['This is more better.', [['more better', 'better']]],
  ['She is the most best student.', [['most best', 'best']]],
  ['I need some informations.', [['informations', 'information']]],
  ['He gave me an advice.', [['an advice', 'advice']]],
  ['There are much people here.', [['much', 'many']]],
  ['There have many parks in my city.', [['There have', 'There are']]],
  ['I am agree with you.', [['am agree', 'agree']]],
  ['I very like it.', [['very', 'really']]],
  ['Thank you for you help yesterday.', [['you', 'your']]],
  ['One of the best student in my class is Lan.', [['student', 'students']]],
  ['Although it rained, but we went out.', [[', but', ',']]],
  ['Because it rained, so we stayed home.', [[', so', ',']]],
  ['We discuss about the plan.', [['discuss about', 'discuss']]],
  ['I have lived here since 3 years.', [['since', 'for']]],
  ['My mother made me to clean the room.', [['to clean', 'clean']]],
  ['Its a nice day.', [['Its', "It's"]]],
  ['Your welcome.', [['Your', "You're"]]],
  ['Their is a problem.', [['Their', 'There']]],
  ['He is taller then me.', [['then', 'than']]],
  ['Don\'t loose your keys.', [['loose', 'lose']]],
  ['I think i can do it.', [['i', 'I']]],
  ['We went to the the market.', [['the the', 'the']]],
  ['I listen music every day.', [['listen', 'listen to']]],
  ['These kind of problems are hard.', [['These kind', 'This kind']]],
  ['In the other hand, it is cheap.', [['In the other hand', 'On the other hand']]],
  // ---------- punctuation & spacing ----------
  ['Hello world.This is it.', [['.', '. ']]],
  ['Wait ,please.', [[' ,', ', ']]],
  ['It is ( maybe ) fine.', [['( ', '('], [' )', ')']]],
  ['the end. another sentence starts here.', [['the', 'The'], ['another', 'Another']]],
  ['Two  spaces here.', [['  ', ' ']]],
  // ---------- Vietnamese ----------
  ['Chúng tôi cần sử lý dữ liệu này.', [['sử lý', 'xử lý']]],
  ['Nguời dân rất vui.', [['Nguời', 'Người']]],
  ['Có chổ ở mới.', [['chổ', 'chỗ']]],
  ['Tôi củng muốn đi.', [['củng', 'cũng']]],
  ['Đây là sách cuả tôi.', [['cuả', 'của']]],
  ['Hôm nay tooi ddi hocj.', [['tooi', 'tôi'], ['ddi', 'đi'], ['hocj', 'học']]],
  ['Tôi đi học nhưng khong có tiền.', [['khong', 'không']]],
  ['Kái bàn này đẹp.', [['Kái', 'Cái']]],
  ['Con ghà mái đẻ trứng.', [['ghà', 'gà']]],
  ['Cây ngiêng về một bên.', [['ngiêng', 'nghiêng']]],
  ['Chúng ta cần chia sẽ kinh nghiệm.', [['chia sẽ', 'chia sẻ']]],
  ['Năng xuất lao động tăng.', [['Năng xuất', 'Năng suất']]],
  ['Anh ấy rất nổi tiếng và luôn nổ lực.', [['nổ lực', 'nỗ lực']]],
  ['Bạn có thời gian rãnh rỗi không?', [['rãnh rỗi', 'rảnh rỗi']]],
  ['Tôi suy nghỉ rất nhiều.', [['suy nghỉ', 'suy nghĩ']]],
  ['Anh ấy là người chân thành và trung thủy.', [['trung thủy', 'chung thủy']]],
  ['Họ học rất chăm chỉ và và giỏi.', [['và và', 'và']]],
  ['Tôi đã đọc nó rồi .', [[' .', '.']]],
  ['hôm nay trời đẹp.', [['hôm', 'Hôm']]],
  ['Bài này viết về kinh tế vỉ mô.', [['vỉ mô', 'vĩ mô']]],
  ['Chúng ta phải giử lời hứa.', [['giử', 'giữ']]],
  // ---------- English: fluency & style (v2.1) ----------
  ['In order to make a decision, we met.', [['In order to', 'To'], ['make a decision', 'decide']]],
  ['She made a decision yesterday.', [['made a decision', 'decided']]],
  ['They have made a decision.', [['made a decision', 'decided']]],
  ['Due to the fact that it rained, we stayed home.', [['Due to the fact that', 'Because']]],
  ['A large number of students passed.', [['A large number of', 'Many']]],
  ['We collected a large number of data.', [['a large number of', 'much']]],
  ['She did a mistake.', [['did a mistake', 'made a mistake']]],
  ['I always make my homework.', [['make my homework', 'do my homework']]],
  ['He said a lie.', [['said a lie', 'told a lie']]],
  ['Please open the light.', [['open the light', 'turn on the light']]],
  ['We learn knowledge at school.', [['learn knowledge', 'gain knowledge']]],
  ['There was strong rain.', [['strong rain', 'heavy rain']]],
  ['We went to home early.', [['went to home', 'went home']]],
  ['I look forward to meet you.', [['meet', 'meeting']]],
  ['He explained about the plan.', [['explained about', 'explained']]],
  ['How does it look like?', [['How does it look like', 'What does it look like']]],
  ['She made me to cry.', [['to cry', 'cry']]],
  ['He let us to leave early.', [['to leave', 'leave']]],
  ['I was very tired.', [['very tired', 'exhausted']]],
  ['The film was really interesting.', [['really interesting', 'fascinating']]],
  ['This is an important step. Another important factor is cost.', [['important', 'significant']]],
  // ---------- Vietnamese: natural writing (v2.1) ----------
  ['Mình ko biết.', [['ko', 'không']]],
  ['Bạn có đi dc không?', [['dc', 'được']]],
  ['Chào mn nhé.', [['mn', 'mọi người']]],
  ['Qua bài thơ đã cho thấy tình yêu quê hương.', [['Qua bài', 'Bài']]],
  ['Thông qua câu chuyện đã giúp em hiểu hơn.', [['Thông qua câu', 'Câu']]],
  ['Cuốn sách được viết bởi Nam Cao.', [['được viết bởi Nam Cao', 'do Nam Cao viết']]],
  ['Hội thảo được diễn ra tại Hà Nội.', [['được diễn ra', 'diễn ra']]],
  ['Chúng ta cần tái sử dụng lại rác thải.', [['dụng lại', 'dụng']]],
  ['Kinh tế ngày càng phát triển hơn.', [['triển hơn', 'triển']]],
  ['Đây là việc rất là quan trọng.', [['rất là', 'rất']]],
  ['Cô ấy rất đẹp lắm.', [['đẹp lắm', 'đẹp']]],
  ['Hầu hết tất cả sinh viên đều đồng ý.', [['Hầu hết tất cả', 'Hầu hết']]],
  ['Chúng tôi đi thăm quan bảo tàng.', [['thăm quan', 'tham quan']]],
  ['Đội tuyển đã dành chiến thắng.', [['dành chiến thắng', 'giành chiến thắng']]],
  ['Tôi sẽ cập nhập thông tin.', [['cập nhập', 'cập nhật']]],
];

/* Options: text, check options, problems that must be found. */
const FIND_OPTS = [
  ["I don't think it's gonna work.", { tone: 'formal' }, [["don't", 'do not'], ["it's", 'it is'], ['gonna', 'going to']]],
  ['But we can find out more.', { tone: 'formal' }, [['But', 'However,'], ['find out', 'discover']]],
  ['There are a lot of kids here.', { tone: 'formal' }, [['a lot of', 'many'], ['kids', 'children']]],
  ['The report was written by John.', { picky: true }, [['The report was written by John', 'John wrote the report']]],
  ['The letters are signed by the manager.', { picky: true }, [['The letters are signed by the manager', 'The manager signs the letters']]],
];
/* Must stay silent with these options. */
const CLEAN_OPTS = [
  ["I don't think it's gonna work.", {}],
  ['The report was written by John.', {}],
  ['Với sự giúp đỡ của thầy cô, em đã tiến bộ rõ rệt.', {}],
  ['Anh ấy đã tái đắc cử và lại tiếp tục làm việc.', {}],
  ['Qua đó cho thấy chính sách cần thay đổi.', {}],
  ['Trong bài thơ, tác giả đã thể hiện tình yêu quê hương.', {}],
  ['The economy is very different now. It was the very first time.', {}],
  ['We will make a plan and do our best.', { tone: 'formal' }],
];

/* Correct texts: nothing may be reported. */
const CLEAN = [
  'I made this for you guys, and I will go with you tomorrow.',
  'The quick brown fox jumps over the lazy dog.',
  "It's a beautiful day, isn't it? We've been waiting for hours.",
  'In my opinion, the government should invest more in public transport. It would reduce traffic jams and air pollution, which are serious problems in big cities like Hanoi and Ho Chi Minh City.',
  'Globalization has reshaped international business. Firms now source components from several countries, which lowers costs but increases exposure to supply-chain risks.',
  'Dear Professor Smith, I am writing to ask whether I could submit my assignment one day late. I have been ill since Monday. Best regards, Dung',
  'My name is Nguyễn Bá Hoàng Dũng and I study International Business at NEU. I live with Linh and Tuan.',
  'It is important that he go now. Let it go. Make it work. Did it work?',
  'He reads books. She likes cats. It works well. Does she like it? The news is good.',
  'I have a university degree, an hour of free time, an MBA, a European passport and a one-way ticket.',
  'The colour of the centre was grey, so we organised a programme.',
  'He had had enough. I know that that is true.',
  'She was given a book. They have taken the bus. The data were collected in 2023.',
  'Visit https://example.com or write to info@example.com, e.g. on Mon. at 10:30 a.m.',
  'Kinh tế Việt Nam năm 2024 tăng trưởng khoảng 7,09%, cao hơn mục tiêu đề ra. Theo Tổng cục Thống kê, xuất khẩu hàng hóa đạt hơn 405 tỷ USD.',
  'Sinh viên năm nhất thường bỡ ngỡ khi bước vào giảng đường đại học. Họ phải tự lập kế hoạch học tập, tìm tài liệu ở thư viện và làm việc nhóm.',
  'Ngày xưa, ở một làng nọ có hai anh em. Người anh tham lam, lười biếng; người em hiền lành, chăm chỉ.',
  'Hòa bình, hoà nhập, thủy điện, thuỷ sản, khuya, khuỷu tay, giếng nước, quốc gia, quyết định, gìn giữ, nghiêng, kiên nhẫn, kỹ năng, kĩ thuật, lý do, lí lẽ.',
  'Sinh viên trường Đại học Kinh tế Quốc dân dùng email và Facebook để nộp bài trước deadline.',
  '- first item\n- second item\n1) another one',
  'This line is wrapped\nin the middle of a sentence and continues\nhere.',
  'Run `npm install` and then `node index.js` to start.',
];

function has(r, text, wrong, rep) {
  return r.matches.some((m) => text.substr(m.offset, m.length) === wrong && (rep === null || (m.replacements[0] && m.replacements[0].value === rep)));
}

E.warmUp();
const t0 = Date.now();
for (const [text, want] of FIND) {
  const r = E.check(text, {});
  const missing = want.filter(([w, rep]) => !has(r, text, w, rep));
  if (missing.length) {
    fail++;
    console.log('✘', JSON.stringify(text), '\n    missing:', JSON.stringify(missing), '\n    got:', show(r, text));
  } else pass++;
}
for (const [text, opts, want] of FIND_OPTS) {
  const r = E.check(text, opts);
  const missing = want.filter(([w, rep]) => !has(r, text, w, rep));
  if (missing.length) {
    fail++;
    console.log('✘', JSON.stringify(text), JSON.stringify(opts), '\n    missing:', JSON.stringify(missing), '\n    got:', show(r, text));
  } else pass++;
}
for (const [text, opts] of CLEAN_OPTS) {
  const r = E.check(text, opts);
  if (r.matches.length) {
    fail++;
    console.log('✘ false alarm in', JSON.stringify(text), JSON.stringify(opts), '\n    got:', show(r, text));
  } else pass++;
}
// sentence rewrite
{
  const text = 'In order to make a decision, we need a large number of people.';
  const r = E.check(text, {});
  const rw = r.rewrites[0];
  if (!rw || rw.value !== 'To decide, we need many people.' || !r.matches[0].rewrite) {
    fail++;
    console.log('✘ sentence rewrite:', JSON.stringify(r.rewrites));
  } else pass++;
}
// synonyms
const SYN = [
  ['This is an important point.', 'important', 'en', 'significant'],
  ['Prices increased last year.', 'increased', 'en', 'raised'],
  ['There was a sharp increase in sales.', 'increase', 'en', 'rise'],
  ['These problems are serious.', 'problems', 'en', 'issues'],
  ['Important results were found.', 'Important', 'en', 'Significant'],
  ['He improved the method.', 'improved', 'en', 'enhanced'],
  ['Việc này rất quan trọng.', 'trọng', 'vi', 'thiết yếu'],
  ['Kinh tế phát triển nhanh.', 'phát', 'vi', 'tăng trưởng'],
];
for (const [text, word, lang, first] of SYN) {
  const i = text.indexOf(word);
  const r = E.synonyms(text, i, i + word.length);
  if (!r || r.lang !== lang || r.groups[0].items[0] !== first) {
    fail++;
    console.log('✘ synonyms of', word, 'in', JSON.stringify(text), '→', JSON.stringify(r && r.groups[0]));
  } else pass++;
}
// readability
{
  const st = E.stats('The cat sat on the mat. It was happy.');
  const long = E.stats(('This is a very long sentence that goes on ' + 'and on '.repeat(20) + 'forever.').trim());
  if (st.words !== 9 || st.sentences !== 2 || !(st.score > 70) || long.long.length !== 1) {
    fail++;
    console.log('✘ stats', JSON.stringify(st), JSON.stringify(long));
  } else pass++;
}
for (const text of CLEAN) {
  const r = E.check(text, {});
  if (r.matches.length) {
    fail++;
    console.log('✘ false alarm in', JSON.stringify(text), '\n    got:', show(r, text));
  } else pass++;
}
// language detection & UI language
const lang = (s) => E.check(s, {}).language.code;
const langs = [
  ['Tôi là sinh viên.', 'vi'],
  ['I am a student.', 'en'],
  ['toi la sinh vien kinh te', 'vi'],
];
for (const [s, code] of langs) {
  if (lang(s) !== code) {
    fail++;
    console.log('✘ language of', s, '=', lang(s), 'expected', code);
  } else pass++;
}
const en = E.check('I has a car.', { uiLang: 'en' }).matches[0];
if (!en || !/agree/.test(en.message)) {
  fail++;
  console.log('✘ English UI message:', en && en.message);
} else pass++;
const dict = E.check('Grammarlenz is great.', { dictionary: ['grammarlenz'] });
if (dict.matches.length) {
  fail++;
  console.log('✘ personal dictionary ignored');
} else pass++;
const forced = E.check('Tôi củng đi.', { language: 'en' });
if (forced.language.code !== 'en') {
  fail++;
  console.log('✘ forced language');
} else pass++;

console.log(`\n${pass} passed, ${fail} failed (${Date.now() - t0} ms)`);
process.exit(fail ? 1 : 0);
