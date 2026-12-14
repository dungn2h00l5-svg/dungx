/* GrammarLens – hand-picked synonyms (original work of the GrammarLens project, same licence).
 *
 * English: one line per headword and part of speech: word|pos|synonym, synonym, …
 *   pos: n noun, v verb, a adjective, r adverb, c conjunction. Synonyms are listed best first and
 *   are chosen for everyday, academic and business writing. Verbs are given in the base form;
 *   GrammarLens inflects them to match the word in the text (improved -> enhanced, boosted…).
 * Vietnamese: one line per group of words that can usually replace each other.
 *
 * These lists come first; WordNet (thes-en.js) is only used for English words that are not here.
 */
(function (root) {
  var E = (root.GLEngine = root.GLEngine || {});
  E.data = E.data || {};
  E.data.thesCore = {
    en: `
important|a|significant, crucial, essential, vital, key, major
good|a|great, excellent, fine, positive, effective
bad|a|poor, negative, harmful, unpleasant, terrible
big|a|large, huge, major, significant, substantial
large|a|big, sizeable, substantial, extensive, vast
small|a|little, minor, slight, tiny, modest
little|a|small, slight, minor, tiny
great|a|excellent, outstanding, remarkable, impressive, wonderful
nice|a|pleasant, lovely, kind, friendly, delightful
beautiful|a|lovely, attractive, stunning, gorgeous, charming
pretty|a|attractive, lovely, charming, beautiful
happy|a|glad, pleased, delighted, cheerful, content
sad|a|unhappy, upset, sorrowful, depressed, miserable
angry|a|annoyed, furious, irritated, upset
interesting|a|fascinating, engaging, intriguing, compelling, absorbing
boring|a|dull, tedious, monotonous, uninteresting
difficult|a|hard, challenging, tough, demanding, complicated
hard|a|difficult, challenging, tough, demanding
easy|a|simple, straightforward, effortless, manageable
simple|a|easy, straightforward, basic, plain
clear|a|obvious, evident, plain, apparent, explicit
obvious|a|clear, evident, apparent, plain
different|a|distinct, diverse, various, dissimilar, alternative
similar|a|alike, comparable, related, equivalent
new|a|recent, modern, fresh, novel, latest
old|a|aged, former, ancient, outdated, elderly
modern|a|contemporary, current, up-to-date, recent, advanced
fast|a|quick, rapid, swift, speedy
quick|a|fast, rapid, swift, prompt, brief
slow|a|gradual, sluggish, unhurried, leisurely
strong|a|powerful, robust, solid, sturdy, firm
weak|a|feeble, fragile, frail, poor, limited
rich|a|wealthy, affluent, prosperous, well-off
poor|a|needy, impoverished, low-income, disadvantaged
expensive|a|costly, pricey, high-priced, dear
cheap|a|inexpensive, affordable, low-cost, economical
smart|a|intelligent, clever, bright, brilliant, wise
clever|a|smart, intelligent, bright, ingenious
intelligent|a|smart, clever, bright, brilliant
necessary|a|essential, required, needed, vital, indispensable
essential|a|vital, crucial, necessary, fundamental, key
main|a|primary, principal, chief, major, key
major|a|main, significant, key, principal, considerable
serious|a|severe, grave, critical, significant
huge|a|enormous, massive, vast, immense, tremendous
many|a|numerous, various, countless, several, a number of
several|a|some, a few, various, a number of
enough|a|sufficient, adequate, ample
useful|a|helpful, valuable, beneficial, practical, worthwhile
helpful|a|useful, beneficial, supportive, valuable
successful|a|thriving, prosperous, effective, fruitful, profitable
effective|a|efficient, successful, productive, powerful, useful
efficient|a|effective, productive, economical, streamlined
popular|a|well-known, widespread, common, fashionable, sought-after
famous|a|well-known, renowned, celebrated, prominent, noted
common|a|widespread, frequent, usual, typical, prevalent
usual|a|normal, typical, regular, customary, standard
normal|a|usual, typical, standard, ordinary, regular
special|a|unique, particular, distinctive, exceptional, specific
real|a|genuine, actual, authentic, true
true|a|correct, accurate, real, genuine, valid
wrong|a|incorrect, mistaken, inaccurate, false
right|a|correct, accurate, appropriate, suitable, proper
correct|a|right, accurate, precise, exact
exact|a|precise, accurate, correct, specific
suitable|a|appropriate, fitting, proper, right
appropriate|a|suitable, fitting, proper, relevant
possible|a|feasible, achievable, likely, potential, viable
impossible|a|unachievable, unfeasible, unthinkable, hopeless
likely|a|probable, possible, expected, plausible
certain|a|sure, confident, definite, positive
sure|a|certain, confident, positive, convinced
safe|a|secure, protected, harmless, reliable
dangerous|a|risky, hazardous, unsafe, harmful, perilous
healthy|a|fit, well, strong, wholesome, nutritious
dirty|a|filthy, unclean, grimy, polluted
clean|a|spotless, tidy, neat, pure, fresh
quiet|a|silent, calm, peaceful, still
loud|a|noisy, deafening, booming
busy|a|occupied, hectic, engaged, active
tired|a|exhausted, weary, worn out, fatigued
afraid|a|scared, frightened, fearful, terrified
worried|a|anxious, concerned, nervous, uneasy
excited|a|thrilled, eager, enthusiastic
surprised|a|amazed, astonished, shocked, startled
strange|a|odd, unusual, peculiar, weird, bizarre
unusual|a|uncommon, rare, unique, extraordinary, remarkable
rare|a|uncommon, scarce, unusual, infrequent
amazing|a|incredible, remarkable, astonishing, wonderful, impressive
wonderful|a|marvellous, excellent, superb, delightful, splendid
excellent|a|outstanding, superb, exceptional, first-class
terrible|a|awful, dreadful, horrible, appalling
awful|a|terrible, dreadful, horrible, appalling
funny|a|amusing, humorous, hilarious, entertaining
kind|a|caring, generous, considerate, thoughtful, gentle
friendly|a|kind, warm, welcoming, sociable, approachable
honest|a|truthful, sincere, frank, trustworthy
polite|a|courteous, respectful, well-mannered, civil
rude|a|impolite, disrespectful, offensive, discourteous
lazy|a|idle, inactive, sluggish
hardworking|a|diligent, industrious, dedicated, conscientious
careful|a|cautious, thorough, meticulous, attentive
whole|a|entire, complete, full, total
complete|a|whole, entire, full, finished, thorough
full|a|complete, entire, packed, crowded
empty|a|vacant, bare, blank, unoccupied
free|a|complimentary, available, independent, unrestricted
available|a|accessible, obtainable, free, on hand
current|a|present, existing, ongoing, contemporary, up-to-date
recent|a|latest, new, fresh, current
previous|a|former, earlier, prior, preceding
final|a|last, ultimate, concluding, closing
basic|a|fundamental, essential, elementary, simple, core
general|a|broad, overall, common, widespread
specific|a|particular, precise, exact, detailed, distinct
various|a|different, diverse, varied, numerous, assorted
significant|a|important, considerable, major, substantial, notable
considerable|a|significant, substantial, large, sizeable
rapid|a|fast, quick, swift, speedy, sudden
sudden|a|unexpected, abrupt, rapid, quick
global|a|worldwide, international, universal
local|a|regional, nearby, neighbourhood, community
economic|a|financial, commercial, fiscal, monetary
financial|a|economic, monetary, fiscal
social|a|community, public, societal
cultural|a|artistic, traditional, ethnic
traditional|a|conventional, customary, classic, established
international|a|global, worldwide, cross-border, multinational
competitive|a|aggressive, keen, cutthroat, ambitious
profitable|a|lucrative, rewarding, gainful, money-making
key|a|crucial, main, central, essential, major
positive|a|good, favourable, beneficial, constructive, optimistic
negative|a|bad, adverse, harmful, unfavourable, pessimistic
high|a|elevated, considerable, great, substantial
low|a|limited, reduced, minimal, modest
wide|a|broad, extensive, vast, wide-ranging
deep|a|profound, thorough, intense
crucial|a|vital, critical, essential, key, decisive
vital|a|essential, crucial, critical, key, indispensable
critical|a|crucial, vital, key, decisive, serious
fair|a|just, reasonable, equal, balanced, impartial
reasonable|a|fair, sensible, rational, logical, moderate
logical|a|rational, reasonable, sensible, coherent
reliable|a|dependable, trustworthy, consistent, steady
flexible|a|adaptable, versatile, adjustable, accommodating
creative|a|innovative, inventive, imaginative, original
innovative|a|creative, inventive, original, ground-breaking, pioneering
responsible|a|accountable, reliable, liable, in charge
active|a|energetic, lively, dynamic, busy
attractive|a|appealing, beautiful, charming, tempting
convenient|a|handy, suitable, accessible, practical
comfortable|a|cosy, pleasant, relaxed, at ease
proper|a|appropriate, suitable, correct, right
limited|a|restricted, finite, small, narrow
excessive|a|extreme, undue, unreasonable, disproportionate
sufficient|a|enough, adequate, ample
adequate|a|sufficient, enough, acceptable, satisfactory
typical|a|usual, normal, standard, characteristic, representative
particular|a|specific, certain, distinct, special
entire|a|whole, complete, full, total
primary|a|main, chief, principal, key, fundamental
fundamental|a|basic, essential, core, underlying, key
advanced|a|sophisticated, modern, cutting-edge, developed
sustainable|a|lasting, viable, eco-friendly, renewable
stable|a|steady, secure, constant, balanced
steady|a|stable, constant, consistent, regular
constant|a|continuous, steady, ongoing, persistent
continuous|a|ongoing, constant, uninterrupted, non-stop
very|r|extremely, highly, really, particularly, exceptionally
really|r|truly, genuinely, very, extremely
also|r|too, as well, additionally, likewise, furthermore
however|r|nevertheless, nonetheless, yet, still, even so
therefore|r|thus, hence, consequently, as a result
thus|r|therefore, hence, consequently, as a result
hence|r|therefore, thus, consequently
because|c|since, as, given that
but|c|however, yet, although, though
although|c|though, even though, while, whereas
while|c|whereas, although, whilst
quickly|r|rapidly, fast, swiftly, promptly, speedily
slowly|r|gradually, steadily, leisurely
usually|r|normally, generally, typically, often, commonly
often|r|frequently, regularly, commonly, repeatedly
sometimes|r|occasionally, at times, now and then, from time to time
always|r|constantly, consistently, invariably, forever
now|r|currently, at present, nowadays, presently, today
nowadays|r|today, these days, currently, at present
recently|r|lately, newly, of late, not long ago
finally|r|eventually, lastly, ultimately, in the end, at last
especially|r|particularly, notably, specifically, above all
mainly|r|mostly, primarily, chiefly, largely, principally
mostly|r|mainly, largely, generally, primarily
clearly|r|obviously, evidently, plainly, definitely
easily|r|effortlessly, readily, simply, smoothly
almost|r|nearly, practically, virtually, roughly
approximately|r|about, around, roughly, nearly
actually|r|in fact, really, truly, indeed
completely|r|entirely, fully, totally, wholly, absolutely
totally|r|completely, entirely, fully, absolutely
probably|r|likely, presumably, perhaps, possibly
maybe|r|perhaps, possibly, conceivably
quite|r|fairly, rather, reasonably, somewhat
extremely|r|exceptionally, highly, remarkably, incredibly
highly|r|very, extremely, greatly, exceptionally
greatly|r|considerably, significantly, substantially, enormously
significantly|r|considerably, substantially, markedly, notably
immediately|r|instantly, at once, right away, promptly
suddenly|r|abruptly, unexpectedly, all of a sudden
carefully|r|cautiously, thoroughly, attentively, meticulously
firstly|r|first, to begin with, first of all
furthermore|r|moreover, in addition, additionally, besides, also
moreover|r|furthermore, in addition, additionally, besides
besides|r|moreover, furthermore, in addition, also
overall|r|generally, on the whole, in general, altogether
generally|r|usually, typically, normally, mostly, broadly
increasingly|r|more and more, progressively, steadily
use|v|utilize, employ, apply, adopt
show|v|demonstrate, reveal, indicate, illustrate, display
help|v|assist, support, aid, enable, facilitate
make|v|create, produce, build, form, generate
get|v|obtain, receive, gain, acquire, earn
give|v|provide, offer, present, grant, supply
start|v|begin, launch, initiate, commence, set up
begin|v|start, commence, initiate, launch
end|v|finish, conclude, complete, stop, terminate
finish|v|complete, end, conclude, finalize
stop|v|halt, cease, end, quit, discontinue
continue|v|carry on, proceed, keep going, persist, go on
keep|v|maintain, retain, preserve, hold
improve|v|enhance, boost, strengthen, upgrade, refine
increase|v|raise, boost, grow, expand, rise
decrease|v|reduce, decline, drop, fall, lower
reduce|v|cut, lower, decrease, lessen, minimize
grow|v|increase, expand, develop, rise
develop|v|build, expand, create, evolve, advance
change|v|alter, modify, adjust, transform, shift
create|v|make, build, produce, establish, develop, generate
build|v|construct, create, develop, establish
think|v|believe, consider, feel, suppose, reckon
believe|v|think, consider, feel, trust, assume
know|v|understand, realize, recognize, be aware of
understand|v|grasp, comprehend, realize, see, follow
say|v|state, mention, claim, declare, remark
tell|v|inform, notify, explain, advise
talk|v|speak, chat, discuss, converse
ask|v|enquire, request, question, query
answer|v|reply, respond
explain|v|clarify, describe, illustrate, account for
describe|v|explain, outline, portray, depict, characterize
discuss|v|talk about, debate, examine, explore, consider
need|v|require, want, call for, depend on
want|v|wish, desire, would like, hope
try|v|attempt, endeavour, strive, aim, seek
find|v|discover, locate, identify, detect, uncover
look|v|see, watch, view, observe, glance
see|v|notice, observe, view, witness, spot
watch|v|observe, view, monitor, follow
choose|v|select, pick, opt for, decide on
decide|v|determine, choose, resolve, settle on
buy|v|purchase, acquire, obtain, pay for
sell|v|market, trade, retail
pay|v|spend, settle, cover, compensate
spend|v|use, invest, pay, devote
earn|v|make, gain, receive, obtain
lose|v|misplace, forfeit, give up
win|v|gain, achieve, secure, earn
achieve|v|accomplish, attain, reach, realize, gain
reach|v|achieve, attain, arrive at, hit, get to
provide|v|offer, supply, give, deliver, furnish
offer|v|provide, give, present, propose, extend
support|v|help, back, assist, encourage, sustain
allow|v|permit, enable, let, authorize
prevent|v|stop, avoid, block, hinder, avert
avoid|v|prevent, escape, evade, steer clear of
solve|v|resolve, fix, settle, work out, address
fix|v|repair, solve, correct, mend, resolve
check|v|examine, verify, inspect, review, test
test|v|check, examine, assess, evaluate, try out
study|v|learn, research, examine, analyse, review
learn|v|study, discover, master, pick up, acquire
teach|v|instruct, educate, train, coach, tutor
work|v|operate, function, labour, toil
manage|v|run, handle, control, direct, cope with
lead|v|guide, direct, head, run, manage
control|v|manage, regulate, direct, govern, handle
plan|v|organize, arrange, design, prepare, intend
prepare|v|get ready, arrange, organize, plan, set up
organize|v|arrange, plan, coordinate, set up, structure
include|v|contain, involve, cover, comprise, incorporate
contain|v|include, hold, comprise, carry
consider|v|think about, examine, weigh, study, take into account
suggest|v|propose, recommend, advise, imply, indicate
recommend|v|suggest, advise, propose, endorse
agree|v|accept, approve, consent, concur
refuse|v|decline, reject, deny, turn down
accept|v|agree to, approve, receive, welcome, take on
reject|v|refuse, decline, dismiss, turn down
like|v|enjoy, love, appreciate, be fond of
love|v|adore, cherish, enjoy, treasure
hate|v|dislike, detest, loathe, despise
hope|v|wish, expect, aspire, trust
expect|v|anticipate, predict, foresee, await
seem|v|appear, look, sound
become|v|turn into, grow, get, develop into
happen|v|occur, take place, arise, come about
cause|v|lead to, result in, create, produce, trigger
affect|v|influence, impact, change, shape
influence|v|affect, shape, impact, sway
focus|v|concentrate, centre, emphasize
emphasize|v|stress, highlight, underline, underscore
highlight|v|emphasize, stress, underline, spotlight
analyze|v|examine, study, evaluate, assess, investigate
analyse|v|examine, study, evaluate, assess, investigate
examine|v|inspect, study, analyse, investigate, review
investigate|v|examine, explore, research, look into, study
evaluate|v|assess, judge, review, rate, appraise
assess|v|evaluate, judge, measure, review, gauge
measure|v|assess, gauge, calculate, quantify
compare|v|contrast, weigh, match, liken
identify|v|recognize, determine, find, pinpoint, spot
indicate|v|show, suggest, signal, point to, reveal
prove|v|show, demonstrate, confirm, establish, verify
confirm|v|verify, prove, validate, approve
claim|v|state, argue, assert, maintain, allege
argue|v|claim, contend, maintain, debate, reason
state|v|declare, say, announce, assert, express
mention|v|refer to, note, cite, bring up, point out
note|v|notice, observe, mention, remark
report|v|announce, state, describe, document
express|v|convey, state, communicate, show, voice
communicate|v|convey, express, share, exchange, contact
share|v|exchange, distribute, communicate, divide
meet|v|encounter, see, satisfy, fulfil, gather
visit|v|tour, see, call on, stop by
travel|v|journey, tour, go, commute
move|v|shift, transfer, relocate, go
bring|v|carry, take, deliver, cause
send|v|deliver, dispatch, mail, forward, transmit
receive|v|get, obtain, accept, gain, collect
produce|v|make, create, manufacture, generate, yield
apply|v|use, employ, implement, utilize
implement|v|carry out, apply, execute, put into practice, adopt
adopt|v|take up, embrace, choose, accept, implement
establish|v|set up, found, create, build, form
invest|v|fund, spend, devote, finance
expand|v|grow, extend, enlarge, increase, broaden
encourage|v|motivate, inspire, support, promote, urge
promote|v|encourage, boost, advertise, advance, foster
protect|v|defend, guard, safeguard, preserve, shield
ensure|v|guarantee, make sure, secure, confirm
require|v|need, demand, call for, necessitate
involve|v|include, entail, engage, require
benefit|v|help, profit, gain, serve
enjoy|v|like, love, appreciate, relish
feel|v|sense, experience, believe, think
remember|v|recall, recollect, recognize
forget|v|overlook, neglect, omit, miss
worry|v|fret, be concerned, be anxious
fail|v|be unsuccessful, fall short, miss
succeed|v|achieve, prosper, thrive, triumph, accomplish
face|v|confront, encounter, deal with, meet
handle|v|manage, deal with, cope with, control, tackle
address|v|tackle, deal with, handle, confront
tackle|v|address, deal with, handle, confront
rise|v|increase, grow, climb, go up
fall|v|drop, decline, decrease, sink
drop|v|fall, decline, decrease, plunge
raise|v|increase, lift, boost, elevate
attract|v|draw, appeal to, pull in, lure
hire|v|employ, recruit, engage, take on
afford|v|manage, pay for, bear
waste|v|squander, misuse, throw away
save|v|keep, store, preserve, rescue, conserve
remain|v|stay, continue, persist, last
stay|v|remain, wait, linger
leave|v|depart, exit, go, abandon, quit
arrive|v|come, reach, get to, turn up
return|v|come back, go back, give back, restore
replace|v|substitute, swap, change, succeed
remove|v|eliminate, delete, take away, get rid of
add|v|include, insert, attach, append
combine|v|merge, unite, join, integrate, mix
connect|v|link, join, attach, associate
separate|v|divide, split, isolate, part
divide|v|split, separate, share, distribute
compete|v|contend, rival, vie
cooperate|v|collaborate, work together, team up
collaborate|v|cooperate, work together, team up, partner
negotiate|v|bargain, discuss, arrange, deal
predict|v|forecast, foresee, anticipate, expect
run|v|manage, operate, direct, lead
write|v|compose, draft, record, author
read|v|study, review, scan, look through
speak|v|talk, say, address, communicate
wait|v|stay, hold on, await
hurry|v|rush, hasten, speed up
gather|v|collect, assemble, accumulate, compile
collect|v|gather, accumulate, assemble, compile
form|v|create, shape, develop, constitute
define|v|explain, specify, describe, determine
represent|v|stand for, symbolize, embody, depict
reflect|v|mirror, show, indicate, demonstrate, reveal
resolve|v|solve, settle, fix, sort out
obtain|v|get, acquire, gain, secure, attain
gain|v|get, obtain, acquire, earn, achieve
boost|v|increase, raise, improve, enhance, strengthen
enhance|v|improve, boost, strengthen, increase
strengthen|v|reinforce, boost, enhance, consolidate
maintain|v|keep, preserve, sustain, retain, uphold
determine|v|decide, establish, find out, identify, settle
problem|n|issue, challenge, difficulty, obstacle, trouble
issue|n|problem, matter, concern, question, topic
challenge|n|difficulty, problem, obstacle, test, hurdle
way|n|method, approach, means, manner, technique
method|n|approach, technique, way, procedure, process
idea|n|thought, concept, notion, suggestion, plan
thing|n|item, object, matter, aspect, factor
result|n|outcome, effect, consequence, finding, product
effect|n|impact, influence, result, consequence, outcome
impact|n|effect, influence, consequence, impression
benefit|n|advantage, gain, profit, value, merit
advantage|n|benefit, strength, merit, edge, plus
disadvantage|n|drawback, downside, weakness, limitation, shortcoming
reason|n|cause, motive, explanation, basis, grounds
goal|n|aim, objective, target, purpose, ambition
aim|n|goal, objective, purpose, target, intention
purpose|n|aim, goal, objective, intention, function
plan|n|strategy, scheme, proposal, programme, schedule
strategy|n|plan, approach, policy, tactic, scheme
opportunity|n|chance, possibility, opening, prospect
chance|n|opportunity, possibility, likelihood, prospect
increase|n|rise, growth, gain, surge, boost
decrease|n|decline, drop, fall, reduction
growth|n|expansion, increase, development, rise, progress
development|n|growth, progress, advance, evolution, expansion
change|n|shift, alteration, transformation, adjustment, modification
improvement|n|enhancement, progress, advance, upgrade, gain
progress|n|advance, development, improvement, headway
success|n|achievement, accomplishment, victory, triumph
failure|n|breakdown, collapse, defeat, setback
mistake|n|error, fault, slip, blunder, inaccuracy
error|n|mistake, fault, inaccuracy, flaw
help|n|assistance, support, aid, guidance
support|n|help, assistance, backing, aid, encouragement
example|n|instance, case, illustration, sample
part|n|section, portion, component, element, piece
aspect|n|feature, element, side, dimension, facet
feature|n|characteristic, aspect, quality, attribute, trait
factor|n|element, aspect, component, cause, consideration
role|n|function, part, position, responsibility, job
job|n|work, position, occupation, post, role
work|n|job, task, labour, employment, effort
task|n|job, duty, assignment, chore, mission
company|n|firm, business, corporation, enterprise, organization
business|n|company, firm, enterprise, trade, commerce
customer|n|client, buyer, consumer, shopper, patron
employee|n|worker, staff member, team member
worker|n|employee, labourer, staff member
boss|n|manager, supervisor, head, director, employer
market|n|marketplace, industry, sector, demand
price|n|cost, charge, fee, rate, value
cost|n|price, expense, charge, expenditure
profit|n|earnings, income, return, gain, revenue
money|n|funds, cash, capital, finance, income
income|n|earnings, revenue, salary, wages, pay
salary|n|pay, wages, income, earnings
product|n|goods, item, merchandise, commodity, offering
service|n|assistance, support, help, provision
quality|n|standard, grade, value, excellence
skill|n|ability, talent, expertise, competence, capability
ability|n|capacity, skill, capability, talent, competence
knowledge|n|understanding, expertise, awareness, information, know-how
information|n|data, details, facts, knowledge, figures
data|n|information, figures, statistics, facts
research|n|study, investigation, analysis, exploration, inquiry
study|n|research, analysis, investigation, examination, survey
experience|n|practice, knowledge, background, expertise, involvement
situation|n|circumstance, condition, case, position, state of affairs
condition|n|state, situation, circumstance, requirement, term
environment|n|surroundings, setting, context, atmosphere, habitat
society|n|community, the public, people, civilization
community|n|society, group, neighbourhood, population, public
people|n|individuals, persons, citizens, the public, population
person|n|individual, human being, someone
child|n|kid, youngster, youth, minor
government|n|state, administration, authorities, regime
country|n|nation, state, land
city|n|town, metropolis, municipality, urban area
area|n|region, zone, district, field, sector
field|n|area, domain, sector, discipline, sphere
industry|n|sector, business, trade, field
economy|n|market, economic system, financial system, commerce
trade|n|commerce, business, exchange, dealings
competition|n|rivalry, contest, competitiveness, race
demand|n|need, requirement, call, market, desire
supply|n|stock, provision, source, reserve
process|n|procedure, method, system, operation, course
system|n|structure, network, method, process, framework
structure|n|framework, organization, system, arrangement, construction
policy|n|strategy, rule, guideline, approach, plan
rule|n|regulation, law, guideline, principle, policy
law|n|legislation, rule, regulation, act, statute
risk|n|danger, threat, hazard, uncertainty
danger|n|risk, threat, hazard, peril
trend|n|tendency, pattern, movement, direction, development
view|n|opinion, perspective, viewpoint, belief, outlook
opinion|n|view, belief, viewpoint, perspective, judgement
attitude|n|outlook, approach, mindset, stance, view
behaviour|n|conduct, actions, manners, attitude
behavior|n|conduct, actions, manners, attitude
decision|n|choice, conclusion, judgement, resolution, ruling
choice|n|option, selection, alternative, decision, preference
option|n|choice, alternative, possibility, selection
solution|n|answer, remedy, fix, resolution, way out
answer|n|reply, response, solution, explanation
question|n|query, inquiry, issue, problem, matter
topic|n|subject, theme, issue, matter, area
subject|n|topic, theme, matter, issue, discipline
point|n|argument, idea, issue, detail, aspect
argument|n|point, case, reasoning, claim, dispute
evidence|n|proof, data, support, confirmation, grounds
fact|n|reality, truth, detail, point, information
detail|n|particular, element, aspect, feature, point
level|n|degree, extent, standard, amount, rate
amount|n|quantity, sum, volume, level, total
number|n|figure, amount, quantity, total
rate|n|level, speed, pace, ratio, percentage
size|n|scale, dimensions, magnitude, extent, volume
type|n|kind, sort, category, variety, form
kind|n|type, sort, category, variety, class
group|n|team, set, category, cluster, community
team|n|group, crew, squad, unit
member|n|participant, associate, representative, partner
friend|n|companion, acquaintance, ally, partner, buddy
relationship|n|connection, link, bond, association, partnership
connection|n|link, relationship, association, bond, tie
link|n|connection, relationship, tie, association
event|n|occasion, occurrence, incident, function, happening
activity|n|action, task, pursuit, exercise, operation
action|n|step, measure, act, move, activity
step|n|measure, action, stage, phase, move
stage|n|phase, step, period, level, point
period|n|time, phase, stage, era, span
time|n|period, moment, occasion, duration
future|n|outlook, prospects, years ahead, tomorrow
past|n|history, background, former times
history|n|past, background, record, chronicle
place|n|location, site, spot, area, venue
home|n|house, residence, household, family
house|n|home, residence, dwelling, property
school|n|institution, academy, college, institute
student|n|learner, pupil, undergraduate, scholar
teacher|n|instructor, educator, lecturer, tutor
education|n|learning, schooling, training, teaching, instruction
health|n|well-being, fitness, condition, wellness
life|n|existence, lifestyle, living, lifetime
world|n|globe, earth, society, planet
power|n|strength, force, authority, influence, energy
energy|n|power, strength, vigour, drive, fuel
pressure|n|stress, strain, tension, burden, force
stress|n|pressure, strain, tension, anxiety
care|n|attention, caution, concern, protection, support
interest|n|curiosity, attention, concern, enthusiasm, involvement
attention|n|focus, notice, concentration, awareness, interest
focus|n|emphasis, attention, centre, priority, concentration
priority|n|focus, concern, preference, first concern
need|n|requirement, demand, necessity, want
requirement|n|need, condition, demand, necessity, prerequisite
limit|n|limitation, restriction, boundary, cap, maximum
limitation|n|restriction, constraint, drawback, weakness, limit
weakness|n|flaw, shortcoming, drawback, limitation, fault
strength|n|advantage, asset, power, force, merit
characteristic|n|feature, trait, quality, attribute, property
value|n|worth, importance, benefit, merit, price
importance|n|significance, value, relevance, weight, priority
responsibility|n|duty, obligation, task, accountability, role
duty|n|responsibility, obligation, task, job
freedom|n|liberty, independence, autonomy, right
report|n|account, statement, review, study, summary
article|n|piece, paper, essay, report, story
paper|n|article, essay, study, report, document
essay|n|paper, composition, article, piece, assignment
book|n|publication, volume, text, work, title
book|v|reserve, arrange, schedule, order
story|n|tale, account, narrative, report, plot
picture|n|image, photo, photograph, illustration, drawing
meeting|n|conference, session, gathering, assembly
conference|n|meeting, convention, summit, forum, symposium
project|n|plan, scheme, undertaking, venture, initiative
initiative|n|project, programme, plan, scheme, effort
effort|n|attempt, work, endeavour, exertion, struggle
attempt|n|try, effort, bid, endeavour
technology|n|technique, innovation, equipment, engineering
tool|n|instrument, device, utensil, means, resource
device|n|tool, gadget, instrument, appliance, machine
resource|n|asset, supply, source, material, means
source|n|origin, cause, root, supplier, reference
cause|n|reason, source, origin, root, basis
consequence|n|result, effect, outcome, implication, repercussion
outcome|n|result, consequence, effect, conclusion
conclusion|n|end, ending, result, decision, finding
beginning|n|start, outset, onset, origin, opening
end|n|ending, finish, conclusion, close, completion
start|n|beginning, outset, launch, onset, opening
`,
    vi: `
quan trọng, thiết yếu, trọng yếu, hệ trọng, cốt yếu, then chốt
cần thiết, thiết yếu, không thể thiếu, cần
nhiều, đông đảo, vô số, hàng loạt, rất nhiều
ít, ít ỏi, không nhiều, hiếm
lớn, to lớn, rộng lớn, khổng lồ, to
nhỏ, bé, nhỏ bé, nhỏ nhắn, tí hon
đẹp, xinh đẹp, đẹp đẽ, xinh, duyên dáng, mỹ lệ
tốt, tốt đẹp, hay, tuyệt, xuất sắc
xấu, tồi, kém, tệ, dở
nhanh, nhanh chóng, mau, mau lẹ, cấp tốc
chậm, chậm chạp, từ từ, thong thả
khó, khó khăn, gian nan, vất vả, gian khổ
dễ, dễ dàng, đơn giản, thuận lợi
vui, vui vẻ, vui mừng, hân hoan, phấn khởi, hào hứng
buồn, buồn bã, u sầu, rầu rĩ, sầu muộn
giận, tức giận, nổi giận, phẫn nộ, bực tức
sợ, sợ hãi, hoảng sợ, khiếp sợ, e ngại
lo lắng, lo âu, băn khoăn, trăn trở, lo
mệt, mệt mỏi, mỏi mệt, kiệt sức, uể oải
chăm chỉ, siêng năng, cần cù, chịu khó, cần mẫn
lười, lười biếng, biếng nhác, lười nhác
thông minh, sáng dạ, lanh lợi, nhanh trí, thông thái
giỏi, tài giỏi, tài năng, xuất sắc, cừ khôi
nổi tiếng, nổi danh, lừng danh, có tiếng, danh tiếng
giàu, giàu có, sung túc, khá giả, giàu sang
nghèo, nghèo khó, nghèo khổ, túng thiếu
đắt, đắt đỏ, mắc
rẻ, giá rẻ, rẻ tiền, phải chăng
mới, mới mẻ, hiện đại, tân tiến
cũ, cũ kỹ, lạc hậu, lỗi thời
hiện đại, tân tiến, tiên tiến
đông, đông đúc, nhộn nhịp, tấp nập
yên tĩnh, yên lặng, tĩnh lặng, êm ả, thanh bình
sạch, sạch sẽ, tinh tươm, gọn gàng
bẩn, dơ, dơ bẩn, nhếch nhác
mạnh, mạnh mẽ, vững mạnh, hùng mạnh
yếu, yếu ớt, yếu đuối, mong manh
an toàn, yên ổn, bảo đảm
nguy hiểm, hiểm nguy, rủi ro, nguy hại
rõ, rõ ràng, minh bạch, rành mạch, sáng tỏ
chính xác, đúng, chuẩn xác, xác thực
sai, sai lầm, không đúng, nhầm lẫn
khác, khác biệt, khác nhau, riêng biệt
giống, giống nhau, tương tự, tương đồng
đặc biệt, đặc thù, khác thường, độc đáo
phổ biến, thông dụng, rộng rãi, thịnh hành
thường, thường xuyên, hay
luôn, luôn luôn, lúc nào cũng, bao giờ cũng
đôi khi, thỉnh thoảng, đôi lúc, có lúc
hiện nay, ngày nay, hiện tại, bây giờ, thời nay
trước đây, trước kia, ngày trước, xưa kia
sau này, tương lai, mai sau, về sau
cuối cùng, sau cùng, rốt cuộc
đầu tiên, trước tiên, trước hết, thứ nhất
ngoài ra, bên cạnh đó, thêm vào đó, hơn nữa, không những thế
tuy nhiên, song, thế nhưng, mặc dù vậy, nhưng
vì vậy, do đó, vì thế, bởi vậy, cho nên, chính vì vậy
vì, bởi vì, do, bởi
nếu, nếu như, giả sử, trong trường hợp
mặc dù, dù, tuy, cho dù, dẫu
ví dụ, chẳng hạn, ví như, thí dụ
nhất là, đặc biệt là, trước hết là
chủ yếu, phần lớn, đa số, chính
hầu hết, phần lớn, đa số, đại đa số
tất cả, toàn bộ, hết thảy, toàn thể
rất, hết sức, vô cùng, cực kỳ, cực kì
khá, tương đối, kha khá
thực sự, thật sự, quả thật, quả thực
có lẽ, có thể, chắc là, hình như
dần dần, từ từ, từng bước
ngay lập tức, lập tức, tức thì, ngay
cùng nhau, chung tay, cùng
làm, thực hiện, tiến hành, triển khai
giúp, giúp đỡ, hỗ trợ, trợ giúp
nói, phát biểu, trình bày, bày tỏ, cho biết
cho biết, chia sẻ, thông báo, tiết lộ
nghĩ, suy nghĩ, cho rằng, nghĩ rằng, tin rằng
hiểu, nắm được, thấu hiểu, lĩnh hội, nắm bắt
học, học tập, nghiên cứu, tiếp thu
dạy, giảng dạy, truyền đạt, hướng dẫn, chỉ bảo
xem, coi, quan sát, theo dõi
nhìn, trông, ngắm, nhìn ngắm
thấy, nhận thấy, phát hiện, nhận ra
cho thấy, thể hiện, chứng tỏ, phản ánh, minh chứng
thể hiện, biểu hiện, bộc lộ, phản ánh
tăng, gia tăng, tăng lên, tăng trưởng
giảm, giảm bớt, giảm thiểu, cắt giảm, sụt giảm
nâng cao, cải thiện, nâng cấp, cải tiến, phát huy
cải thiện, cải tiến, nâng cao, hoàn thiện
phát triển, tăng trưởng, mở rộng, lớn mạnh
bắt đầu, khởi đầu, khởi động, mở đầu
kết thúc, chấm dứt, khép lại, ngừng
hoàn thành, hoàn tất, làm xong
tiếp tục, duy trì, tiếp diễn, kéo dài
dừng, ngừng, dừng lại, ngưng
thay đổi, biến đổi, đổi mới, chuyển đổi, điều chỉnh
tạo ra, tạo nên, hình thành, sáng tạo
xây dựng, kiến tạo, thiết lập, gây dựng
sử dụng, dùng, áp dụng, vận dụng, tận dụng
cung cấp, cung ứng, đem lại, mang lại
mang lại, đem lại, đem đến, mang đến
đạt được, giành được, gặt hái, thu được
giải quyết, xử lý, xử lí, khắc phục, tháo gỡ
gặp, gặp gỡ, gặp mặt
gặp phải, đối mặt, đương đầu, vấp phải
mua, mua sắm, sắm
bán, kinh doanh, buôn bán
trả lời, đáp lại, phản hồi, hồi đáp
hỏi, hỏi han, đặt câu hỏi
yêu cầu, đề nghị, đòi hỏi
đề xuất, đề nghị, kiến nghị, gợi ý
chọn, lựa chọn, chọn lựa, tuyển chọn
quyết định, định, quyết
cố gắng, nỗ lực, gắng sức, phấn đấu, ra sức
muốn, mong muốn, mong, ước, ao ước
thích, ưa, ưa thích, yêu thích
yêu, thương, yêu thương, yêu mến, quý mến
ghét, căm ghét, chán ghét
chuẩn bị, sửa soạn, trù bị
sắp xếp, bố trí, thu xếp
tổ chức, tiến hành, triển khai
tham gia, tham dự, góp mặt, gia nhập
ảnh hưởng, tác động, chi phối
gây ra, dẫn đến, dẫn tới, khiến
khiến, làm cho, khiến cho
bảo vệ, che chở, gìn giữ, bảo tồn
giữ gìn, duy trì, bảo quản, gìn giữ
cho phép, chấp thuận, để
đồng ý, tán thành, chấp nhận, nhất trí
từ chối, khước từ, chối từ, bác bỏ
chấp nhận, đón nhận, tiếp nhận, chấp thuận
nhận, nhận được, tiếp nhận, thu được
đi, di chuyển, đi lại
đến, tới, đến nơi
trở về, quay về, quay lại, trở lại
rời, rời khỏi, rời đi
tìm, tìm kiếm, kiếm
tìm hiểu, nghiên cứu, khám phá, tìm tòi
kiểm tra, xem xét, rà soát, kiểm định
đánh giá, nhận định, nhận xét, thẩm định
phân tích, mổ xẻ, xem xét
so sánh, đối chiếu
giải thích, lý giải, lí giải, diễn giải, cắt nghĩa
mô tả, miêu tả, diễn tả, khắc họa, khắc hoạ
trình bày, nêu, diễn đạt, nêu ra
nhấn mạnh, khẳng định, làm nổi bật, đề cao
khẳng định, quả quyết, xác nhận
tin, tin tưởng, tin cậy, tín nhiệm
nhớ, ghi nhớ, nhớ lại, hồi tưởng
quên, lãng quên, bỏ quên
chờ, đợi, chờ đợi
nghỉ, nghỉ ngơi, thư giãn
làm việc, lao động, công tác
đầu tư, bỏ vốn, rót vốn
quản lý, quản lí, điều hành, quản trị
lãnh đạo, dẫn dắt, chỉ đạo, điều hành
kiểm soát, điều khiển, chi phối
khuyến khích, động viên, cổ vũ, khích lệ
thúc đẩy, đẩy mạnh, xúc tiến
ngăn chặn, ngăn ngừa, phòng ngừa, phòng tránh, ngăn cản
tránh, né tránh, lẩn tránh
đảm bảo, bảo đảm, cam kết
bao gồm, gồm, gồm có, bao hàm
xảy ra, diễn ra, phát sinh
trở thành, trở nên, thành
dường như, có vẻ, hình như
vấn đề, thách thức, khó khăn, trở ngại
khó khăn, trở ngại, thách thức, vướng mắc, trắc trở
cách, cách thức, phương pháp, phương thức, cách làm
phương pháp, cách thức, phương thức, biện pháp
giải pháp, biện pháp, phương án, cách giải quyết
kết quả, thành quả, kết cục, thành tựu
hậu quả, hệ lụy, hệ quả, tác hại
lợi ích, ích lợi, lợi thế, cái lợi
ưu điểm, điểm mạnh, thế mạnh, ưu thế, mặt mạnh
nhược điểm, điểm yếu, khuyết điểm, hạn chế, mặt yếu
hạn chế, nhược điểm, thiếu sót, bất cập
nguyên nhân, căn nguyên, nguồn gốc, lý do, lí do
lý do, lí do, nguyên do, nguyên nhân
mục tiêu, mục đích, đích đến, chỉ tiêu
mục đích, mục tiêu, ý định, dụng ý
kế hoạch, dự định, phương án, kế sách
chiến lược, sách lược, kế hoạch, đường lối
cơ hội, dịp, thời cơ, cơ may
ý kiến, quan điểm, nhận định, chính kiến, góc nhìn
quan điểm, lập trường, góc nhìn, cách nhìn
ý tưởng, sáng kiến, ý
thành công, thành tựu, thắng lợi, thành quả
thất bại, thua, thất thế
lỗi, sai sót, sai lầm, lỗi lầm
công việc, việc làm, nghề nghiệp, nhiệm vụ
nhiệm vụ, trách nhiệm, bổn phận, phận sự
trách nhiệm, bổn phận, nghĩa vụ
công ty, doanh nghiệp, hãng, tập đoàn
khách hàng, người mua, người tiêu dùng, khách
nhân viên, người lao động, cán bộ
sếp, cấp trên, quản lý, thủ trưởng
thị trường, thương trường
giá, giá cả, giá thành
chi phí, phí tổn, kinh phí, phí
lợi nhuận, lãi, tiền lãi, lời
thu nhập, tiền lương, lương, lợi tức
tiền, tiền bạc, tiền của, tài chính
sản phẩm, hàng hóa, hàng hoá, mặt hàng
chất lượng, phẩm chất, giá trị
kỹ năng, kĩ năng, năng lực, kỹ xảo
khả năng, năng lực, tiềm năng, sức
kiến thức, tri thức, hiểu biết, học vấn
thông tin, tin tức, dữ liệu, tư liệu
kinh nghiệm, trải nghiệm, vốn sống
hoàn cảnh, tình huống, trường hợp, bối cảnh
tình hình, tình trạng, thực trạng, hiện trạng
môi trường, khung cảnh, bối cảnh, không gian
cộng đồng, tập thể, quần chúng, xã hội
người dân, nhân dân, công dân, dân chúng
đất nước, quốc gia, tổ quốc, nước nhà
thành phố, đô thị, thành thị
lĩnh vực, ngành, phạm vi, mảng
xu hướng, chiều hướng, khuynh hướng, trào lưu, xu thế
rủi ro, nguy cơ, mối nguy, hiểm họa
tác động, ảnh hưởng, tác dụng, hiệu ứng
vai trò, vị trí, chức năng
tầm quan trọng, ý nghĩa, giá trị, vai trò
đặc điểm, đặc trưng, tính chất, đặc tính
yếu tố, nhân tố, thành tố
điều kiện, tiêu chuẩn, yêu cầu
bằng chứng, chứng cứ, minh chứng, dẫn chứng
thực tế, thực tiễn, hiện thực
sự thật, sự thực, chân lý, chân lí
nhu cầu, yêu cầu, đòi hỏi
mối quan hệ, quan hệ, mối liên hệ, liên hệ
bạn, bạn bè, bằng hữu, bạn hữu
gia đình, gia quyến, tổ ấm
trẻ em, trẻ con, con trẻ, thiếu nhi, trẻ nhỏ
học sinh, học trò
sinh viên, người học, học viên
giáo viên, thầy cô, nhà giáo, giảng viên
giáo dục, đào tạo, dạy dỗ
sức khỏe, sức khoẻ, thể lực, thể chất
cuộc sống, đời sống, cuộc đời
thế giới, toàn cầu, năm châu
thời gian, thời giờ, khoảng thời gian
giai đoạn, thời kỳ, thời kì, chặng
quá khứ, dĩ vãng, ngày xưa
nơi, chỗ, địa điểm, vị trí, nơi chốn
ngôi nhà, căn nhà, nhà ở, nơi ở, nhà
trường học, nhà trường, học đường, trường
sự kiện, sự việc, biến cố
hoạt động, công việc, việc làm
hành động, việc làm, hành vi, động thái
thái độ, cách cư xử, cách ứng xử
câu hỏi, thắc mắc, nghi vấn
câu trả lời, lời đáp, đáp án, giải đáp
chủ đề, đề tài, chủ điểm, nội dung
dự án, công trình, đề án
công nghệ, kỹ thuật, kĩ thuật
công cụ, phương tiện, dụng cụ
thiết bị, máy móc, trang thiết bị
nguồn lực, tài nguyên, tiềm lực
áp lực, sức ép, căng thẳng, gánh nặng
quan tâm, chú ý, để ý, lưu tâm, chú trọng
chú ý, để ý, lưu ý, chú tâm
tập trung, chú trọng, chuyên tâm
thói quen, tập quán, nếp, lề thói
văn hóa, văn hoá, bản sắc
truyền thống, phong tục, tập quán
quyền, quyền lợi, quyền hạn
luật, pháp luật, luật pháp, điều luật
quy định, quy tắc, quy chế, điều lệ, nội quy
chính sách, đường lối, chủ trương
chính phủ, nhà nước, chính quyền
nền tảng, cơ sở, nền móng, căn bản, tiền đề
mức độ, cấp độ, trình độ, mức
số lượng, lượng, khối lượng
tỷ lệ, tỉ lệ, phần trăm
quy mô, phạm vi, tầm cỡ
loại, kiểu, dạng, thể loại, chủng loại
nhóm, đội, tổ, đội ngũ
thành viên, hội viên, người tham gia
cuộc họp, buổi họp, hội nghị
hội nghị, hội thảo, diễn đàn
bài viết, bài báo, tác phẩm
bài luận, tiểu luận, bài viết
câu chuyện, mẩu chuyện, chuyện kể
hình ảnh, bức ảnh, tấm ảnh, ảnh
hiệu quả, hữu hiệu, đắc lực, có hiệu quả
hữu ích, có ích, bổ ích, hữu dụng
cụ thể, chi tiết, tỉ mỉ
chung, tổng quát, khái quát
cơ bản, căn bản, cốt lõi, nền tảng
phức tạp, rắc rối, rối rắm, nhiêu khê
đơn giản, giản đơn, dễ hiểu, giản dị
thuận lợi, thuận tiện, suôn sẻ
tiện lợi, thuận tiện, tiện dụng
hợp lý, hợp lí, có lý
phù hợp, thích hợp, tương thích, thích đáng
đầy đủ, trọn vẹn, hoàn chỉnh, toàn diện
toàn diện, toàn vẹn, tổng thể
liên tục, không ngừng, liên tiếp
bền vững, lâu dài, vững chắc
ổn định, vững vàng, vững chắc
tích cực, lạc quan, chủ động
tiêu cực, bi quan, có hại
chủ động, tự giác, tích cực
năng động, linh hoạt, nhanh nhẹn, hoạt bát
linh hoạt, mềm dẻo, uyển chuyển, linh động
sáng tạo, độc đáo, đổi mới
trung thực, thật thà, chân thật, ngay thẳng
tử tế, tốt bụng, nhân hậu, hiền lành
lịch sự, lễ phép, nhã nhặn, lịch thiệp
thân thiện, cởi mở, hòa đồng, hoà đồng, dễ gần
cẩn thận, kỹ lưỡng, kĩ lưỡng, chu đáo, thận trọng
nghiêm trọng, trầm trọng, nặng nề
đáng kể, đáng chú ý, không nhỏ
nổi bật, ấn tượng, nổi trội, vượt trội
tuyệt vời, tuyệt diệu, tuyệt hảo, xuất sắc
thú vị, hấp dẫn, lý thú, lí thú
nhàm chán, tẻ nhạt, buồn tẻ, đơn điệu
kỳ lạ, kì lạ, lạ lùng, kỳ quặc, khác thường
bất ngờ, đột ngột, thình lình, bất chợt
nhẹ nhàng, êm dịu, dịu dàng
ngắn gọn, súc tích, cô đọng
dài dòng, rườm rà, lan man, dông dài
chủ chốt, then chốt, mấu chốt, cốt lõi
mơ hồ, không rõ ràng, mập mờ, lờ mờ
đúng đắn, chính xác, sáng suốt
rộng rãi, rộng lớn, bao la, mênh mông
chật, chật hẹp, eo hẹp
vắng, vắng vẻ, vắng lặng, hiu quạnh
gần gũi, thân thiết, thân cận
xa xôi, xa xăm, cách xa
công bằng, công minh, bình đẳng
tự tin, vững vàng, bản lĩnh
kiên trì, bền bỉ, nhẫn nại, kiên nhẫn
dũng cảm, can đảm, gan dạ, quả cảm
hạnh phúc, sung sướng, vui sướng, mãn nguyện
đau khổ, khổ sở, đau buồn
ngon, ngon lành, thơm ngon
nóng bức, oi bức, oi ả
lạnh, rét, giá lạnh, lạnh giá
nhằm, để, nhằm mục đích
dựa vào, căn cứ vào, dựa trên
liên quan đến, về việc, về
đối với, với, về phía
sau đó, tiếp đó, kế đến, tiếp theo
nói chung, nhìn chung, tóm lại
thật ra, thực ra, kỳ thực, kì thực, thực chất
`,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
