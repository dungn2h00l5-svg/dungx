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
  // ---------- English: fixes for false alarms and weak suggestions (v2.3) ----------
  ["Although the price is high but customers still buy it.", [["high but","high,"]]],
  ["Because it rained so we stayed home.", [["rained so","rained,"]]],
  ["He works for an US company.", [["an","a"]]],
  ["Click an URL to open it.", [["an","a"]]],
  // ---------- English: common mistakes of Vietnamese learners (v2.3) ----------
  ["The number of foreign investors in Vietnam have increased.", [["have","has"]]],
  ["Many people uses smartphones.", [["uses","use"]]],
  ["Vietnam is a country which have many beaches.", [["have","has"]]],
  ["Customer satisfaction are important.", [["are","is"]]],
  ["I go to school yesterday.", [["go","went"]]],
  ["She go to school yesterday.", [["go","went"]]],
  ["Last year, the company increase its revenue.", [["increase","increased"]]],
  ["I am study English.", [["am study","am studying"]]],
  ["The meeting will be happened tomorrow.", [["be happened","happen"]]],
  ["The revenue was increased by 10%.", [["was increased","increased"]]],
  ["Because of the inflation rate rose, prices went up.", [["Because of","Because"]]],
  ["Despite the company increased prices, sales grew.", [["Despite","Although"]]],
  ["Thanks to the bad weather, the flight was cancelled.", [["Thanks to","Due to"]]],
  ["There are many factors affect the price.", [["factors affect","factors that affect"]]],
  ["The job involves recruiting, training, and to evaluate staff.", [["to evaluate","evaluating"]]],
  ["This helps employees working better.", [["working","work"]]],
  ["Exercise helps reducing stress.", [["reducing","reduce"]]],
  ["This tool helps saving time.", [["saving","save"]]],
  ["It helps me saving time.", [["saving","save"]]],
  ["We want to help improving the quality.", [["improving","improve"]]],
  ["He enjoys to play football.", [["to play","playing"]]],
  ["I am used to get up early.", [["get","getting"]]],
  ["She suggested me to go home.", [["suggested me to go","suggested that I go"]]],
  ["He explained me the procedure.", [["explained me the procedure","explained the procedure to me"]]],
  ["We are facing with many problems.", [["facing with","facing"]]],
  ["They invested on real estate.", [["on","in"]]],
  ["I have 21 years old.", [["have","am"]]],
  ["I very appreciate your help.", [["very","really"]]],
  ["See you on next Monday.", [["on next","next"]]],
  ["Please submit until 5 p.m.", [["until","by"]]],
  ["There is a big potential for growth.", [["a big potential","significant potential"]]],
  ["Its important to study.", [["Its","It's"]]],
  ["Its very important to study.", [["Its","It's"]]],
  ["Who's book is this?", [["Who's","Whose"]]],
  ["The tax will effect the price.", [["effect","affect"]]],
  ["I was born on 2004.", [["on","in"]]],
  ["Mostly of students agree.", [["Mostly of","Most of"]]],
  ["Peoples are friendly.", [["Peoples","People"]]],
  ["The economic of Vietnam is growing.", [["economic","economy"]]],
  ["I am interesting in economics.", [["interesting","interested"]]],
  ["In my opinion, I think it is good.", [["In my opinion, I think","In my opinion,"]]],
  ["I bought laptop yesterday.", [["laptop","a laptop"]]],
  ["The price went up, we bought less.", [[", we","; we"]]],
  ["The datas show a trend.", [["datas","data"]]],
  ["I feel very boring.", [["boring","bored"]]],
  ["She is very beautiful girl.", [["very beautiful girl","a very beautiful girl"]]],
  ["The price of houses in big cities are very high.", [["are","is"]]],
  ["The quality of products and services are improving.", [["are","is"]]],
  ["Everyone in my family love football.", [["love","loves"]]],
  ["One of my friends live in Hanoi.", [["live","lives"]]],
  ["The students in my class is very friendly.", [["is","are"]]],
  ["In 2023, the number of tourists have increased.", [["have","has"]]],
  ["The cost of living in Hanoi have risen.", [["have","has"]]],
  ["He is a man who like music.", [["like","likes"]]],
  ["I am a student who study economics.", [["study","studies"]]],
  ["They are companies which produces cars.", [["produces","produce"]]],
  ["She goes to Da Nang last week.", [["goes","went"]]],
  ["We visit our grandparents two years ago.", [["visit","visited"]]],
  ["In 2019, my family move to Hanoi.", [["move","moved"]]],
  ["He is very tired yesterday.", [["is","was"]]],
  ["They are at home last night.", [["are","were"]]],
  ["She is work at a bank.", [["is work","is working"]]],
  ["They are go to school.", [["are go","are going"]]],
  ["The accident was happened at night.", [["was happened","happened"]]],
  ["The problem has been existed for years.", [["been existed","existed"]]],
  ["Sales were decreased sharply in 2020.", [["were decreased","decreased"]]],
  ["Due to the price is high, few people buy it.", [["Due to","Because"]]],
  ["In spite of the weather was bad, we went out.", [["In spite of","Although"]]],
  ["Thanks to the pandemic, many shops closed.", [["Thanks to","Due to"]]],
  ["There is a man wants to see you.", [["man wants","man who wants"]]],
  ["There are many students study abroad.", [["students study","students who study"]]],
  ["She likes swimming, dancing, and to read.", [["to read","reading"]]],
  ["I avoid to eat fast food.", [["to eat","eating"]]],
  ["We are considering to open a new branch.", [["to open","opening"]]],
  ["She got used to live alone.", [["live","living"]]],
  ["He suggested us to leave early.", [["suggested us to leave","suggested that we leave"]]],
  ["She explained him the rules.", [["explained him the rules","explained the rules to him"]]],
  ["Investment on education is important.", [["on","in"]]],
  ["I feel exciting about the trip.", [["exciting","excited"]]],
  ["We are disappointing with the result.", [["disappointing","disappointed"]]],
  ["I want car.", [["car","a car"]]],
  ["He is doctor.", [["doctor","a doctor"]]],
  ["It is good idea.", [["good idea","a good idea"]]],
  ["This is very important decision.", [["very important decision","a very important decision"]]],
  ["It was rainy, we stayed at home.", [[", we","; we"]]],
  ["The company grew fast, it doubled its revenue.", [[", it","; it"]]],
  ["Its very hard to learn English.", [["Its","It's"]]],
  ["because its cheap, many people buy it.", [["its","it's"]]],
  ["This policy effects the poor.", [["effects","affects"]]],
  ["She was born at 1998.", [["at","in"]]],
  ["I will call you on next Friday.", [["on next","next"]]],
  ["Please complete the form until Monday.", [["until","by"]]],
  ["I have 20 years old.", [["have","am"]]],
  ["She has 18 years old.", [["has","is"]]],
  ["I very agree with you.", [["very","really"]]],
  ["Almost of the students passed.", [["Almost of","Most of"]]],
  ["The economic of the country is weak.", [["economic","economy"]]],
];

/* Options: text, check options, problems that must be found. */
const FIND_OPTS = [
  ["I don't think it's gonna work.", { tone: 'formal' }, [["don't", 'do not'], ["it's", 'it is'], ['gonna', 'going to']]],
  ['But we can find out more.', { tone: 'formal' }, [['But', 'However,'], ['find out', 'discover']]],
  ['There are a lot of kids here.', { tone: 'formal' }, [['a lot of', 'many'], ['kids', 'children']]],
  ['The report was written by John.', { picky: true }, [['The report was written by John', 'John wrote the report']]],
  ['The letters are signed by the manager.', { picky: true }, [['The letters are signed by the manager', 'The manager signs the letters']]],
  // academic upgrades (formal tone, v2.3)
  ['We got information from 200 firms.', { tone: 'formal' }, [['got information', 'obtained information']]],
  ['The results show that demand is falling.', { tone: 'formal' }, [['show that', 'demonstrate that']]],
  ['We looked at the data carefully.', { tone: 'formal' }, [['looked at', 'examined']]],
  ['This is a big problem for exporters.', { tone: 'formal' }, [['big', 'significant']]],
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
  // “by hand / by email / by accident” is not the doer: no active-voice rewrite (v2.3)
  ['The report was written by hand.', { picky: true }],
  ['The documents were sent by email.', { picky: true }],
  ['The window was broken by accident.', { picky: true }],
  ['The house was built by the end of the year.', { picky: true }],
  ['Big data is changing marketing.', { tone: 'formal' }],
];

/* Correct texts: nothing may be reported. */
const CLEAN = [
  "I couldn't help laughing at the joke.",
  "She could not help noticing the mistake.",
  "We need help funding the project.",
  "Technology helps learning.",
  "Data helps marketing teams decide faster.",
  "The program helps students living in rural areas.",
  "I helped her using a ladder.",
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
  // v2.3: correct sentences that must stay clean
  'Although it rained, we went out, but we got wet.',
  'We work with a US company and share a URL with an MBA student and an HR team.',
  'We made a decision that changed everything.',
  'Tata Starbucks opened its first store in Mumbai.',
  'The board recommended that the CEO resign.',
  'Had the supplier delivered on time, we would have met the deadline.',
  'Rarely do we see such rapid growth in a single quarter.',
  'Each student must submit their report by Friday.',
  'The data show a clear upward trend.',
  'Ten thousand dollars is a lot of money for a student.',
];
// v2.3: a larger set of correct English (academic, business and everyday sentences), one per line
const CLEAN_CORPUS = require('fs')
  .readFileSync(require('path').join(__dirname, 'clean-en.txt'), 'utf8')
  .split('\n')
  .filter((x) => x.trim());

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
  ['Prices increased last year.', 'increased', 'en', 'rose'],
  ['We increased prices last year.', 'increased', 'en', 'raised'],
  ['Revenue increased sharply.', 'increased', 'en', 'rose'],
  ['Costs decreased by 5%.', 'decreased', 'en', 'fell'],
  ['Please book a room.', 'book', 'en', 'reserve'],
  ['I want to book a table.', 'book', 'en', 'reserve'],
  ['I read a good book.', 'book', 'en', 'publication'],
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
{
  const bad = [];
  for (const text of CLEAN_CORPUS) {
    const r = E.check(text, {});
    if (r.matches.length) bad.push(JSON.stringify(text) + '  →  ' + show(r, text));
  }
  if (bad.length) {
    fail++;
    console.log(`✘ false alarms in ${bad.length} of ${CLEAN_CORPUS.length} correct sentences (clean-en.txt):\n    ` + bad.join('\n    '));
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
