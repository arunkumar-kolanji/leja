/**
 * LeJa vocabulary database.
 *
 * Shared by the server (question generation + answer checking) and the client (lessons).
 * Each entry line: "kana[;alt kana...]|kanji (optional)|meaning[;alt meaning...]|JLPT level"
 * Romaji is generated from the kana, so it never drifts out of sync.
 */
import { toRomaji } from 'wanakana';

export const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_INFO: Record<Level, { name: string; description: string }> = {
  N5: { name: 'Beginner', description: 'Kana, greetings and everyday basics' },
  N4: { name: 'Elementary', description: 'Daily life vocabulary and simple conversation' },
  N3: { name: 'Intermediate', description: 'Work, travel and more natural expressions' },
  N2: { name: 'Upper Intermediate', description: 'Business and abstract vocabulary' },
  N1: { name: 'Advanced', description: 'Formal, literary and nuanced vocabulary' },
};

export type CategoryId =
  | 'hiragana' | 'katakana' | 'kanji' | 'greetings' | 'numbers' | 'colors' | 'animals' | 'food'
  | 'family' | 'conversation' | 'verbs' | 'adjectives' | 'travel' | 'shopping' | 'business';

export interface Category {
  id: CategoryId;
  name: string;
  jp: string;
  description: string;
  icon: string; // lucide icon name, resolved on the client
  kind: 'kana' | 'word';
}

export interface Word {
  id: string;
  cat: CategoryId;
  kind: 'kana' | 'word';
  /** Primary reading (hiragana or katakana). */
  kana: string;
  /** Other accepted readings, e.g. し for 四. */
  altKana: string[];
  kanji?: string;
  romaji: string;
  /** First entry is the canonical English meaning. */
  meanings: string[];
  level: Level;
}

export const CATEGORIES: Category[] = [
  { id: 'hiragana', name: 'Hiragana', jp: 'ひらがな', description: 'The core Japanese syllabary', icon: 'Type', kind: 'kana' },
  { id: 'katakana', name: 'Katakana', jp: 'カタカナ', description: 'Syllabary for loanwords', icon: 'PenLine', kind: 'kana' },
  { id: 'kanji', name: 'Basic Kanji', jp: '漢字', description: 'Essential first characters', icon: 'Landmark', kind: 'word' },
  { id: 'greetings', name: 'Greetings', jp: 'あいさつ', description: 'Hello, thanks and goodbye', icon: 'Hand', kind: 'word' },
  { id: 'numbers', name: 'Numbers', jp: 'すうじ', description: 'Counting and quantities', icon: 'Hash', kind: 'word' },
  { id: 'colors', name: 'Colors', jp: 'いろ', description: 'Colors around you', icon: 'Palette', kind: 'word' },
  { id: 'animals', name: 'Animals', jp: 'どうぶつ', description: 'Pets and wildlife', icon: 'PawPrint', kind: 'word' },
  { id: 'food', name: 'Food and Drinks', jp: 'たべもの', description: 'Meals, drinks and ingredients', icon: 'Soup', kind: 'word' },
  { id: 'family', name: 'Family', jp: 'かぞく', description: 'Family members', icon: 'Users', kind: 'word' },
  { id: 'conversation', name: 'Daily Conversations', jp: 'かいわ', description: 'Phrases you use every day', icon: 'MessageCircle', kind: 'word' },
  { id: 'verbs', name: 'Common Verbs', jp: 'どうし', description: 'Action words', icon: 'Zap', kind: 'word' },
  { id: 'adjectives', name: 'Common Adjectives', jp: 'けいようし', description: 'Describing words', icon: 'Sparkles', kind: 'word' },
  { id: 'travel', name: 'Travel Japanese', jp: 'りょこう', description: 'Getting around Japan', icon: 'TrainFront', kind: 'word' },
  { id: 'shopping', name: 'Shopping Japanese', jp: 'かいもの', description: 'Stores, prices and payment', icon: 'ShoppingBag', kind: 'word' },
  { id: 'business', name: 'Business Japanese', jp: 'ビジネス', description: 'Office and formal language', icon: 'Briefcase', kind: 'word' },
];

const HIRAGANA =
  'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん';
const HIRAGANA_DAKUTEN = 'がぎぐげござじずぜぞだでどばびぶべぼぱぴぷぺぽ';
const KATAKANA =
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';
const KATAKANA_DAKUTEN = 'ガギグゲゴザジズゼゾダデドバビブベボパピプペポ';

const RAW: Record<Exclude<CategoryId, 'hiragana' | 'katakana'>, string> = {
  kanji: `
ひ|日|sun;day|N5
つき|月|moon;month|N5
ひ|火|fire|N5
みず|水|water|N5
き|木|tree;wood|N5
かね|金|gold;money|N5
つち|土|soil;earth;ground|N5
やま|山|mountain|N5
かわ|川|river|N5
ひと|人|person;people|N5
くち|口|mouth|N5
め|目|eye|N5
て|手|hand|N5
みみ|耳|ear|N5
あし|足|foot;leg|N5
うえ|上|up;above;top|N5
した|下|down;below;under|N5
なか|中|inside;middle;center|N5
ほん|本|book|N5
いえ|家|house;home|N5
あめ|雨|rain|N5
そら|空|sky|N5
はな|花|flower|N5
おとこ|男|man;male|N5
おんな|女|woman;female|N5
いま|今|now|N5
ねん|年|year|N5
がっこう|学校|school|N5
せんせい|先生|teacher|N5
ともだち|友達|friend|N5
こころ|心|heart;mind|N4
うみ|海|sea;ocean|N4
`,
  greetings: `
おはよう||good morning|N5
おはようございます||good morning (polite);good morning|N5
こんにちは||hello;good afternoon;hi|N5
こんばんは||good evening|N5
おやすみなさい||good night|N5
ありがとう||thank you;thanks|N5
ありがとうございます||thank you very much;thank you|N5
すみません||excuse me;sorry|N5
ごめんなさい||I'm sorry;sorry|N5
さようなら||goodbye;bye|N5
はじめまして||nice to meet you;how do you do|N5
よろしくおねがいします|よろしくお願いします|nice to meet you;please treat me well;best regards|N5
いただきます||let's eat;thank you for the food|N5
ごちそうさまでした||thank you for the meal|N5
いってきます|行ってきます|I'm leaving;I'll be back|N5
いってらっしゃい|行ってらっしゃい|see you later;take care|N5
ただいま||I'm home;I'm back|N5
おかえりなさい|お帰りなさい|welcome home;welcome back|N5
どういたしまして||you're welcome|N5
おめでとう||congratulations|N5
またね||see you;see you later|N5
もしもし||hello (on the phone);hello|N5
`,
  numbers: `
れい;ゼロ|零|zero;0|N5
いち|一|one;1|N5
に|二|two;2|N5
さん|三|three;3|N5
よん;し|四|four;4|N5
ご|五|five;5|N5
ろく|六|six;6|N5
なな;しち|七|seven;7|N5
はち|八|eight;8|N5
きゅう;く|九|nine;9|N5
じゅう|十|ten;10|N5
ひゃく|百|hundred;one hundred;100|N5
せん|千|thousand;one thousand;1000|N5
まん|万|ten thousand;10000|N5
ひとつ|一つ|one thing;one (item)|N5
ふたつ|二つ|two things;two (items)|N5
みっつ|三つ|three things;three (items)|N5
はんぶん|半分|half|N4
ばい|倍|double;times (multiplier)|N3
`,
  colors: `
いろ|色|color;colour|N5
あか|赤|red|N5
あお|青|blue|N5
きいろ|黄色|yellow|N5
みどり|緑|green|N5
しろ|白|white|N5
くろ|黒|black|N5
ちゃいろ|茶色|brown|N5
ピンク||pink|N5
むらさき|紫|purple|N4
オレンジ||orange (color)|N5
はいいろ|灰色|gray;grey|N4
きんいろ|金色|gold (color);golden|N4
ぎんいろ|銀色|silver (color);silver|N4
こん|紺|navy blue;dark blue|N3
`,
  animals: `
どうぶつ|動物|animal;animals|N5
いぬ|犬|dog|N5
ねこ|猫|cat|N5
とり|鳥|bird|N5
さかな|魚|fish|N5
うま|馬|horse|N5
うし|牛|cow;cattle|N5
ぶた|豚|pig|N5
ねずみ||mouse;rat|N5
うさぎ||rabbit;bunny|N5
くま|熊|bear|N5
さる|猿|monkey|N5
ぞう|象|elephant|N5
ライオン||lion|N5
へび|蛇|snake|N4
かめ|亀|turtle;tortoise|N4
ひつじ|羊|sheep|N4
かえる||frog|N4
むし|虫|insect;bug|N4
きつね||fox|N3
たぬき||raccoon dog;tanuki|N3
`,
  food: `
みず|水|water|N5
おちゃ|お茶|tea;green tea|N5
ごはん|ご飯|rice;meal|N5
パン||bread|N5
にく|肉|meat|N5
たまご|卵|egg|N5
やさい|野菜|vegetable;vegetables|N5
くだもの|果物|fruit|N5
りんご||apple|N5
みかん||mandarin orange;tangerine|N5
ぎゅうにゅう|牛乳|milk|N5
コーヒー||coffee|N5
ジュース||juice|N5
おさけ|お酒|alcohol;sake|N5
すし|寿司|sushi|N5
ラーメン||ramen|N5
あさごはん|朝ご飯|breakfast|N5
ひるごはん|昼ご飯|lunch|N5
ばんごはん|晩ご飯|dinner;evening meal|N5
しお|塩|salt|N4
さとう|砂糖|sugar|N4
やきとり|焼き鳥|grilled chicken skewers;yakitori|N4
`,
  family: `
かぞく|家族|family|N5
ちち|父|father (my);father|N5
はは|母|mother (my);mother|N5
おとうさん|お父さん|father;dad|N5
おかあさん|お母さん|mother;mom|N5
あに|兄|older brother (my);older brother|N5
あね|姉|older sister (my);older sister|N5
おとうと|弟|younger brother|N5
いもうと|妹|younger sister|N5
おにいさん|お兄さん|older brother (polite);older brother|N5
おねえさん|お姉さん|older sister (polite);older sister|N5
おじいさん||grandfather;old man|N5
おばあさん||grandmother;old woman|N5
こども|子供|child;children;kid|N5
そふ|祖父|grandfather (my);grandfather|N4
そぼ|祖母|grandmother (my);grandmother|N4
おっと|夫|husband|N4
つま|妻|wife|N4
りょうしん|両親|parents|N4
きょうだい|兄弟|siblings;brothers|N4
むすこ|息子|son|N4
むすめ|娘|daughter|N4
いとこ||cousin|N3
`,
  conversation: `
はい||yes|N5
いいえ||no|N5
おげんきですか|お元気ですか|how are you|N5
げんきです|元気です|I'm fine;I am well|N5
おなまえは|お名前は|what is your name;your name is|N5
わかりました|分かりました|I understand;understood;got it|N5
わかりません|分かりません|I don't understand;I do not understand|N5
もういちどおねがいします|もう一度お願いします|once more please;please say it again|N5
ちょっとまってください|ちょっと待ってください|please wait a moment;wait a moment please|N5
だいじょうぶです|大丈夫です|I'm okay;it's okay;it's fine|N5
そうですね||that's right;I see;let me see|N5
ほんとうですか|本当ですか|really;is that true|N5
なんですか|何ですか|what is it;what is that|N5
どうぞ||please (go ahead);here you are;go ahead|N5
ゆっくりはなしてください|ゆっくり話してください|please speak slowly|N4
きをつけて|気を付けて|take care;be careful|N4
がんばって|頑張って|good luck;do your best|N4
おつかれさまです|お疲れ様です|thank you for your hard work;good work|N4
おさきにしつれいします|お先に失礼します|excuse me for leaving first|N3
`,
  verbs: `
たべる|食べる|to eat;eat|N5
のむ|飲む|to drink;drink|N5
いく|行く|to go;go|N5
くる|来る|to come;come|N5
かえる|帰る|to return;to go home;return|N5
みる|見る|to see;to watch;to look|N5
きく|聞く|to listen;to hear;to ask|N5
はなす|話す|to speak;to talk|N5
よむ|読む|to read;read|N5
かく|書く|to write;write|N5
かう|買う|to buy;buy|N5
ねる|寝る|to sleep;to go to bed|N5
おきる|起きる|to wake up;to get up|N5
する||to do;do|N5
わかる|分かる|to understand;understand|N5
あう|会う|to meet;meet|N5
まつ|待つ|to wait;wait|N5
あるく|歩く|to walk;walk|N5
はしる|走る|to run;run|N5
およぐ|泳ぐ|to swim;swim|N5
おしえる|教える|to teach;to tell|N5
ならう|習う|to learn;to take lessons|N5
つくる|作る|to make;to create|N4
つかう|使う|to use;use|N4
わすれる|忘れる|to forget;forget|N4
おぼえる|覚える|to remember;to memorize|N4
しらべる|調べる|to investigate;to look up;to check|N4
せつめいする|説明する|to explain;explain|N4
くらべる|比べる|to compare;compare|N3
ふえる|増える|to increase|N3
へる|減る|to decrease|N3
まもる|守る|to protect;to keep (a promise)|N3
ためす|試す|to try;to test|N3
あきらめる|諦める|to give up|N3
みとめる|認める|to recognize;to admit;to approve|N2
ことわる|断る|to refuse;to decline|N2
おぎなう|補う|to supplement;to compensate|N2
ほどこす|施す|to give (charity);to perform;to apply|N1
くつがえす|覆す|to overturn;to overthrow|N1
つちかう|培う|to cultivate;to foster|N1
いたわる||to care for;to be kind to|N1
`,
  adjectives: `
おおきい|大きい|big;large|N5
ちいさい|小さい|small;little|N5
あたらしい|新しい|new|N5
ふるい|古い|old (things);old|N5
たかい|高い|expensive;tall;high|N5
やすい|安い|cheap;inexpensive|N5
おいしい||delicious;tasty|N5
あつい|暑い|hot (weather);hot|N5
さむい|寒い|cold (weather);cold|N5
いい||good|N5
わるい|悪い|bad|N5
たのしい|楽しい|fun;enjoyable|N5
むずかしい|難しい|difficult;hard|N5
やさしい|優しい|kind;gentle|N5
はやい|早い|early|N5
おそい|遅い|slow;late|N5
きれい||pretty;beautiful;clean|N5
しずか|静か|quiet|N5
げんき|元気|healthy;energetic;lively|N5
かわいい||cute|N5
いそがしい|忙しい|busy|N5
うれしい|嬉しい|happy;glad|N4
さびしい|寂しい|lonely|N4
ふくざつ|複雑|complicated;complex|N3
ていねい|丁寧|polite;careful|N3
あいまい|曖昧|vague;ambiguous|N2
すなお|素直|honest;straightforward;obedient|N2
けんきょ|謙虚|humble;modest|N1
いさぎよい|潔い|gracious;brave;pure|N1
もどかしい||frustrating;irritating|N1
`,
  travel: `
えき|駅|station;train station|N5
でんしゃ|電車|train|N5
バス||bus|N5
タクシー||taxi|N5
ホテル||hotel|N5
きっぷ|切符|ticket|N5
ちず|地図|map|N5
みち|道|road;street;way|N5
みぎ|右|right|N5
ひだり|左|left|N5
まっすぐ||straight ahead;straight|N5
トイレ||toilet;restroom;bathroom|N5
パスポート||passport|N5
りょこう|旅行|trip;travel|N5
くうこう|空港|airport|N4
よやく|予約|reservation;booking|N4
にもつ|荷物|luggage;baggage|N4
しゅっぱつ|出発|departure|N4
かんこう|観光|sightseeing|N4
のりかえ|乗り換え|transfer (trains);change trains|N3
とうちゃく|到着|arrival|N3
おうふく|往復|round trip|N3
かたみち|片道|one way|N3
`,
  shopping: `
いくらですか||how much is it;how much|N5
これをください||I'll take this;this one please|N5
みせ|店|shop;store|N5
おかね|お金|money|N5
えん|円|yen|N5
かいもの|買い物|shopping|N5
ふく|服|clothes|N5
くつ|靴|shoes|N5
かばん||bag;handbag|N5
クレジットカード||credit card|N5
レジ||cash register;checkout|N4
ふくろ|袋|bag (plastic or paper);sack|N4
ねだん|値段|price|N4
おつり|お釣り|change (money);change|N4
セール||sale|N4
サイズ||size|N4
しちゃく|試着|trying on clothes;try on|N3
わりびき|割引|discount|N3
げんきん|現金|cash|N3
うりば|売り場|sales floor;department (in a store)|N3
りょうしゅうしょ|領収書|receipt|N2
`,
  business: `
かいしゃ|会社|company|N5
しごと|仕事|work;job|N5
かいしゃいん|会社員|company employee;office worker|N5
かいぎ|会議|meeting;conference|N4
しゃちょう|社長|company president;CEO|N4
れんらく|連絡|contact;communication|N4
めいし|名刺|business card|N3
じょうし|上司|boss;superior|N3
どうりょう|同僚|colleague;coworker|N3
しりょう|資料|documents;materials|N3
ほうこく|報告|report|N3
しめきり|締め切り|deadline|N3
りょうかいしました|了解しました|understood;roger|N3
さっそく|早速|at once;immediately|N3
けいやく|契約|contract|N2
とりひき|取引|business deal;transaction|N2
きかく|企画|plan;project|N2
こうしょう|交渉|negotiation|N2
しょうちしました|承知しました|certainly;understood (formal)|N2
おせわになっております|お世話になっております|thank you for your continued support|N2
しょうにん|承認|approval|N1
かぶしき|株式|stock;shares|N1
ねまわし|根回し|groundwork;behind-the-scenes consensus building|N1
いたく|委託|consignment;entrusting|N1
`,
};

function kanaWords(cat: 'hiragana' | 'katakana', basic: string, dakuten: string): Word[] {
  const make = (ch: string, level: Level): Word => {
    const romaji = ch === 'を' || ch === 'ヲ' ? 'wo' : toRomaji(ch);
    return { id: `${cat}:${ch}`, cat, kind: 'kana', kana: ch, altKana: [], romaji, meanings: [romaji], level };
  };
  return [...[...basic].map((c) => make(c, 'N5')), ...[...dakuten].map((c) => make(c, 'N5'))];
}

function parseCategory(cat: Exclude<CategoryId, 'hiragana' | 'katakana'>, raw: string): Word[] {
  const seen = new Set<string>();
  return raw
    .trim()
    .split('\n')
    .map((line) => {
      const [kanaPart, kanji, meaningPart, level] = line.split('|').map((s) => s.trim());
      const [kana, ...altKana] = kanaPart.split(';');
      let id = `${cat}:${kana}`;
      if (seen.has(id)) id = `${cat}:${kana}:${kanji}`;
      seen.add(id);
      return {
        id,
        cat,
        kind: 'word' as const,
        kana,
        altKana,
        kanji: kanji || undefined,
        // A final は in phrases like こんにちは is the particle "wa".
        romaji: kana.length > 3 && kana.endsWith('は') ? toRomaji(kana).replace(/ha$/, 'wa') : toRomaji(kana),
        meanings: meaningPart.split(';').map((m) => m.trim()),
        level: level as Level,
      };
    });
}

export const WORDS: Word[] = [
  ...kanaWords('hiragana', HIRAGANA, HIRAGANA_DAKUTEN),
  ...kanaWords('katakana', KATAKANA, KATAKANA_DAKUTEN),
  ...(Object.keys(RAW) as (keyof typeof RAW)[]).flatMap((cat) => parseCategory(cat, RAW[cat])),
];

export const WORD_BY_ID = new Map(WORDS.map((w) => [w.id, w]));

export function getWord(id: string): Word | undefined {
  return WORD_BY_ID.get(id);
}

export function levelIndex(level: Level): number {
  return LEVELS.indexOf(level);
}

/** Words whose level is at or below the given level (i.e. unlocked content). */
export function wordsUpTo(level: Level, cats?: CategoryId[]): Word[] {
  const max = levelIndex(level);
  return WORDS.filter((w) => levelIndex(w.level) <= max && (!cats || cats.includes(w.cat)));
}

export function wordsAt(level: Level, cat?: CategoryId): Word[] {
  return WORDS.filter((w) => w.level === level && (!cat || w.cat === cat));
}

/** The written form shown to learners: kanji when available, otherwise kana. */
export function displayForm(w: Word): string {
  return w.kanji ?? w.kana;
}

export function categoryOf(id: CategoryId): Category {
  return CATEGORIES.find((c) => c.id === id)!;
}
