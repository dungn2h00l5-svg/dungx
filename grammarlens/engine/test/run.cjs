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
