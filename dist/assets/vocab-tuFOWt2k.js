function h(e){return e===null?"null":e!==Object(e)?typeof e:{}.toString.call(e).slice(8,-1).toLowerCase()}function d(e){return h(e)!=="string"?!0:!e.length}function g(e="",t,o){if(d(e))return!1;const n=e.charCodeAt(0);return t<=n&&n<=o}const T={HIRAGANA:"toHiragana",KATAKANA:"toKatakana"},U={HEPBURN:"hepburn"},Q={useObsoleteKana:!1,passRomaji:!1,convertLongVowelMark:!0,upcaseKatakana:!1,IMEMode:!1,romanization:U.HEPBURN},ee=65,te=90,O=12353,ne=12438,j=12449,oe=12540,re=19968,ae=40879,ie=12293,se=12540,ce=12539,Ne=[0,127],ue=[[256,257],[274,275],[298,299],[332,333],[362,363]],le=[[8216,8217],[8220,8221]],de=[Ne,...ue],fe=[[32,47],[58,63],[91,96],[123,126],...le];var I=Number.isNaN||function(t){return typeof t=="number"&&t!==t};function he(e,t){return!!(e===t||I(e)&&I(t))}function ge(e,t){if(e.length!==t.length)return!1;for(var o=0;o<e.length;o++)if(!he(e[o],t[o]))return!1;return!0}function P(e,t){t===void 0&&(t=ge);var o=null;function n(){for(var r=[],a=0;a<arguments.length;a++)r[a]=arguments[a];if(o&&o.lastThis===this&&t(r,o.lastArgs))return o.lastResult;var i=e.apply(this,r);return o={lastResult:i,lastArgs:r,lastThis:this},i}return n.clear=function(){o=null},n}var K=Object.prototype.hasOwnProperty;function x(e,t,o){for(o of e.keys())if(f(o,t))return o}function f(e,t){var o,n,r;if(e===t)return!0;if(e&&t&&(o=e.constructor)===t.constructor){if(o===Date)return e.getTime()===t.getTime();if(o===RegExp)return e.toString()===t.toString();if(o===Array){if((n=e.length)===t.length)for(;n--&&f(e[n],t[n]););return n===-1}if(o===Set){if(e.size!==t.size)return!1;for(n of e)if(r=n,r&&typeof r=="object"&&(r=x(t,r),!r)||!t.has(r))return!1;return!0}if(o===Map){if(e.size!==t.size)return!1;for(n of e)if(r=n[0],r&&typeof r=="object"&&(r=x(t,r),!r)||!f(n[1],t.get(r)))return!1;return!0}if(o===ArrayBuffer)e=new Uint8Array(e),t=new Uint8Array(t);else if(o===DataView){if((n=e.byteLength)===t.byteLength)for(;n--&&e.getInt8(n)===t.getInt8(n););return n===-1}if(ArrayBuffer.isView(e)){if((n=e.byteLength)===t.byteLength)for(;n--&&e[n]===t[n];);return n===-1}if(!o||typeof e=="object"){n=0;for(o in e)if(K.call(e,o)&&++n&&!K.call(t,o)||!(o in t)||!f(e[o],t[o]))return!1;return Object.keys(t).length===n}}return e!==e&&t!==t}const E=(e={})=>Object.assign({},Q,e);function z(e,t,o){const n=t;function r(s,c){if(s[c]!==void 0)return Object.assign({"":s[""]+c},s[c])}function a(s,c){const N=s.charAt(0);return i(Object.assign({"":N},n[N]),s.slice(1),c,c+1)}function i(s,c,N,u){if(!c)return o||Object.keys(s).length===1?s[""]?[[N,u,s[""]]]:[]:[[N,u,null]];if(Object.keys(s).length===1)return[[N,u,s[""]]].concat(a(c,u));const l=r(s,c.charAt(0));return l===void 0?[[N,u,s[""]]].concat(a(c,u)):i(l,c.slice(1),N,u+1)}return a(e,0)}function S(e){return Object.entries(e).reduce((t,[o,n])=>{const r=h(n)==="string";return t[o]=r?{"":n}:S(n),t},{})}function D(e,t){return t.split("").reduce((o,n)=>(o[n]===void 0&&(o[n]={}),o[n]),e)}function H(e={}){const t={};return h(e)==="object"&&Object.entries(e).forEach(([o,n])=>{let r=t;o.split("").forEach(a=>{r[a]===void 0&&(r[a]={}),r=r[a]}),r[""]=n}),function(n){const r=JSON.parse(JSON.stringify(n));function a(i,s){return i===void 0||h(i)==="string"?s:Object.entries(s).reduce((c,[N,u])=>(c[N]=a(i[N],u),c),i)}return a(r,t)}}function J(e,t){return t?h(t)==="function"?t(e):H(t)(e):e}const me={a:"あ",i:"い",u:"う",e:"え",o:"お",k:{a:"か",i:"き",u:"く",e:"け",o:"こ"},s:{a:"さ",i:"し",u:"す",e:"せ",o:"そ"},t:{a:"た",i:"ち",u:"つ",e:"て",o:"と"},n:{a:"な",i:"に",u:"ぬ",e:"ね",o:"の"},h:{a:"は",i:"ひ",u:"ふ",e:"へ",o:"ほ"},m:{a:"ま",i:"み",u:"む",e:"め",o:"も"},y:{a:"や",u:"ゆ",o:"よ"},r:{a:"ら",i:"り",u:"る",e:"れ",o:"ろ"},w:{a:"わ",i:"ゐ",e:"ゑ",o:"を"},g:{a:"が",i:"ぎ",u:"ぐ",e:"げ",o:"ご"},z:{a:"ざ",i:"じ",u:"ず",e:"ぜ",o:"ぞ"},d:{a:"だ",i:"ぢ",u:"づ",e:"で",o:"ど"},b:{a:"ば",i:"び",u:"ぶ",e:"べ",o:"ぼ"},p:{a:"ぱ",i:"ぴ",u:"ぷ",e:"ぺ",o:"ぽ"},v:{a:"ゔぁ",i:"ゔぃ",u:"ゔ",e:"ゔぇ",o:"ゔぉ"}},pe={".":"。",",":"、",":":"：","/":"・","!":"！","?":"？","~":"〜","-":"ー","‘":"「","’":"」","“":"『","”":"』","[":"［","]":"］","(":"（",")":"）","{":"｛","}":"｝"},L={k:"き",s:"し",t:"ち",n:"に",h:"ひ",m:"み",r:"り",g:"ぎ",z:"じ",d:"ぢ",b:"び",p:"ぴ",v:"ゔ",q:"く",f:"ふ"},$={ya:"ゃ",yi:"ぃ",yu:"ゅ",ye:"ぇ",yo:"ょ"},B={a:"ぁ",i:"ぃ",u:"ぅ",e:"ぇ",o:"ぉ"},R={sh:"sy",ch:"ty",cy:"ty",chy:"ty",shy:"sy",j:"zy",jy:"zy",shi:"si",chi:"ti",tsu:"tu",ji:"zi",fu:"hu"},ye=Object.assign({tu:"っ",wa:"ゎ",ka:"ヵ",ke:"ヶ"},B,$),Ae={yi:"い",wu:"う",ye:"いぇ",wi:"うぃ",we:"うぇ",kwa:"くぁ",whu:"う",tha:"てゃ",thu:"てゅ",tho:"てょ",dha:"でゃ",dhu:"でゅ",dho:"でょ"},be={wh:"う",kw:"く",qw:"く",q:"く",gw:"ぐ",sw:"す",ts:"つ",th:"て",tw:"と",dh:"で",dw:"ど",fw:"ふ",f:"ふ"};function ke(){const e=S(me),t=r=>D(e,r);Object.entries(L).forEach(([r,a])=>{Object.entries($).forEach(([i,s])=>{t(r+i)[""]=a+s})}),Object.entries(pe).forEach(([r,a])=>{t(r)[""]=a}),Object.entries(be).forEach(([r,a])=>{Object.entries(B).forEach(([i,s])=>{const c=t(r+i);c[""]=a+s})}),["n","n'","xn"].forEach(r=>{t(r)[""]="ん"}),e.c=JSON.parse(JSON.stringify(e.k)),Object.entries(R).forEach(([r,a])=>{const i=r.slice(0,r.length-1),s=r.charAt(r.length-1),c=t(i);c[s]=JSON.parse(JSON.stringify(t(a)))});function o(r){return[...Object.entries(R),["c","k"]].reduce((a,[i,s])=>r.startsWith(s)?a.concat(r.replace(s,i)):a,[])}Object.entries(ye).forEach(([r,a])=>{const i=l=>l.charAt(l.length-1),s=l=>l.slice(0,l.length-1),c=`x${r}`,N=t(c);N[""]=a;const u=t(`l${s(r)}`);u[i(r)]=N,o(r).forEach(l=>{["l","x"].forEach(v=>{const Z=t(v+s(l));Z[i(l)]=t(v+r)})})}),Object.entries(Ae).forEach(([r,a])=>{t(r)[""]=a});function n(r){return Object.entries(r).reduce((a,[i,s])=>(i?a[i]=n(s):a[i]=`っ${s}`,a),{})}return[...Object.keys(L),"c","y","w","j"].forEach(r=>{const a=e[r];a[r]=n(a)}),delete e.n.n,Object.freeze(JSON.parse(JSON.stringify(e)))}let A=null;function we(){return A==null&&(A=ke()),A}const Oe=H({wi:"ゐ",we:"ゑ"});function je(e){const t=JSON.parse(JSON.stringify(e));return t.n.n={"":"ん"},t.n[" "]={"":"ん"},t}function Ee(e=""){return d(e)?!1:g(e,ee,te)}function m(e=""){return d(e)?!1:e.charCodeAt(0)===se}function G(e=""){return d(e)?!1:e.charCodeAt(0)===ce}function W(e=""){return d(e)?!1:m(e)?!0:g(e,O,ne)}function p(e=""){const t=[];return e.split("").forEach(o=>{if(m(o)||G(o))t.push(o);else if(W(o)){const n=o.charCodeAt(0)+(j-O),r=String.fromCharCode(n);t.push(r)}else t.push(o)}),t.join("")}const V=P((e,t,o)=>{let n=we();return n=e?je(n):n,n=t?Oe(n):n,o&&(n=J(n,o)),n},f);function Se(e="",t={},o){let n;return o?n=t:(n=E(t),o=V(n.IMEMode,n.useObsoleteKana,n.customKanaMapping)),ve(e,n,o).map(r=>{const[a,i,s]=r;if(s===null)return e.slice(a);const c=n.IMEMode===T.HIRAGANA,N=n.IMEMode===T.KATAKANA||[...e.slice(a,i)].every(Ee);return c||!N?s:p(s)}).join("")}function ve(e="",t={},o){const{IMEMode:n,useObsoleteKana:r,customKanaMapping:a}=t;return o||(o=V(n,r,a)),z(e.toLowerCase(),o,!n)}function Te(e=""){return d(e)?!1:de.some(([t,o])=>g(e,t,o))}function q(e="",t){const o=h(t)==="regexp";return d(e)?!1:[...e].every(n=>{const r=Te(n);return o?r||t.test(n):r})}function w(e=""){return g(e,j,oe)}function Ie(e=""){return d(e)?!1:[...e].every(W)}function F(e=""){return d(e)?!1:[...e].every(w)}function Ke(e=""){return d(e)?!1:e.charCodeAt(0)===ie}function xe(e=""){return g(e,re,ae)||Ke(e)}function Le(e=""){return d(e)?!1:[...e].every(xe)}function Re(e="",t={passKanji:!0}){const o=[...e];let n=!1;return t.passKanji||(n=o.some(Le)),(o.some(Ie)||o.some(F))&&o.some(q)&&!n}const Me=(e,t)=>m(e)&&t<1,Ce=(e,t)=>m(e)&&t>0,_e=e=>["ヶ","ヵ"].includes(e),Ue={a:"あ",i:"い",u:"う",e:"え",o:"う"};function Pe(e="",t,{isDestinationRomaji:o,convertLongVowelMark:n}={}){let r="";return e.split("").reduce((a,i,s)=>{if(G(i)||Me(i,s)||_e(i))return a.concat(i);if(n&&r&&Ce(i,s)){const c=t(r).slice(-1);return w(e[s-1])&&c==="o"&&o?a.concat("お"):a.concat(Ue[c])}if(!m(i)&&w(i)){const c=i.charCodeAt(0)+(O-j),N=String.fromCharCode(c);return r=N,a.concat(N)}return r="",a.concat(i)},[]).join("")}let b=null;const ze={あ:"a",い:"i",う:"u",え:"e",お:"o",か:"ka",き:"ki",く:"ku",け:"ke",こ:"ko",さ:"sa",し:"shi",す:"su",せ:"se",そ:"so",た:"ta",ち:"chi",つ:"tsu",て:"te",と:"to",な:"na",に:"ni",ぬ:"nu",ね:"ne",の:"no",は:"ha",ひ:"hi",ふ:"fu",へ:"he",ほ:"ho",ま:"ma",み:"mi",む:"mu",め:"me",も:"mo",ら:"ra",り:"ri",る:"ru",れ:"re",ろ:"ro",や:"ya",ゆ:"yu",よ:"yo",わ:"wa",ゐ:"wi",ゑ:"we",を:"wo",ん:"n",が:"ga",ぎ:"gi",ぐ:"gu",げ:"ge",ご:"go",ざ:"za",じ:"ji",ず:"zu",ぜ:"ze",ぞ:"zo",だ:"da",ぢ:"ji",づ:"zu",で:"de",ど:"do",ば:"ba",び:"bi",ぶ:"bu",べ:"be",ぼ:"bo",ぱ:"pa",ぴ:"pi",ぷ:"pu",ぺ:"pe",ぽ:"po",ゔぁ:"va",ゔぃ:"vi",ゔ:"vu",ゔぇ:"ve",ゔぉ:"vo"},De={"。":".","、":",","：":":","・":"/","！":"!","？":"?","〜":"~",ー:"-","「":"‘","」":"’","『":"“","』":"”","［":"[","］":"]","（":"(","）":")","｛":"{","｝":"}","　":" "},He=["あ","い","う","え","お","や","ゆ","よ"],k={ゃ:"ya",ゅ:"yu",ょ:"yo"},Je={ぃ:"yi",ぇ:"ye"},$e={ぁ:"a",ぃ:"i",ぅ:"u",ぇ:"e",ぉ:"o"},Be=["き","に","ひ","み","り","ぎ","び","ぴ","ゔ","く","ふ"],Ge={し:"sh",ち:"ch",じ:"j",ぢ:"j"},We={っ:"",ゃ:"ya",ゅ:"yu",ょ:"yo",ぁ:"a",ぃ:"i",ぅ:"u",ぇ:"e",ぉ:"o"},M={b:"b",c:"t",d:"d",f:"f",g:"g",h:"h",j:"j",k:"k",m:"m",p:"p",q:"q",r:"r",s:"s",t:"t",v:"v",w:"w",x:"x",z:"z"};function Ve(){return b==null&&(b=Fe()),b}function qe(e){switch(e){case U.HEPBURN:return Ve();default:return{}}}function Fe(){const e=S(ze),t=n=>D(e,n),o=(n,r)=>{t(n)[""]=r};return Object.entries(De).forEach(([n,r])=>{t(n)[""]=r}),[...Object.entries(k),...Object.entries($e)].forEach(([n,r])=>{o(n,r)}),Be.forEach(n=>{const r=t(n)[""][0];Object.entries(k).forEach(([a,i])=>{o(n+a,r+i)}),Object.entries(Je).forEach(([a,i])=>{o(n+a,r+i)})}),Object.entries(Ge).forEach(([n,r])=>{Object.entries(k).forEach(([a,i])=>{o(n+a,r+i[1])}),o(`${n}ぃ`,`${r}yi`),o(`${n}ぇ`,`${r}e`)}),e.っ=Y(e),Object.entries(We).forEach(([n,r])=>{o(n,r)}),He.forEach(n=>{o(`ん${n}`,`n'${t(n)[""]}`)}),Object.freeze(JSON.parse(JSON.stringify(e)))}function Y(e){return Object.entries(e).reduce((t,[o,n])=>{if(o)t[o]=Y(n);else{const r=n.charAt(0);t[o]=Object.keys(M).includes(r)?M[r]+n:n}return t},{})}const X=P((e,t)=>{let o=qe(e);return t&&(o=J(o,t)),o},f);function y(e="",t={},o){const n=E(t);return o||(o=X(n.romanization,n.customRomajiMapping)),Ye(e,n,o).map(r=>{const[a,i,s]=r;return n.upcaseKatakana&&F(e.slice(a,i))?s.toUpperCase():s}).join("")}function Ye(e,t,o){o||(o=X(t.romanization,t.customRomajiMapping));const n=Object.assign({},{isDestinationRomaji:!0},t);return z(Pe(e,y,n),o,!t.IMEMode)}function Xe(e=""){return d(e)?!1:fe.some(([t,o])=>g(e,t,o))}function it(e="",t={}){const o=E(t);if(o.passRomaji)return p(e);if(Re(e)||q(e)||Xe(e)){const n=Se(e.toLowerCase(),o);return p(n)}return p(e)}const Ze=["N5","N4","N3","N2","N1"],st={N5:{name:"Beginner",description:"Kana, greetings and everyday basics"},N4:{name:"Elementary",description:"Daily life vocabulary and simple conversation"},N3:{name:"Intermediate",description:"Work, travel and more natural expressions"},N2:{name:"Upper Intermediate",description:"Business and abstract vocabulary"},N1:{name:"Advanced",description:"Formal, literary and nuanced vocabulary"}},Qe=[{id:"hiragana",name:"Hiragana",jp:"ひらがな",description:"The core Japanese syllabary",icon:"Type",kind:"kana"},{id:"katakana",name:"Katakana",jp:"カタカナ",description:"Syllabary for loanwords",icon:"PenLine",kind:"kana"},{id:"kanji",name:"Basic Kanji",jp:"漢字",description:"Essential first characters",icon:"Landmark",kind:"word"},{id:"greetings",name:"Greetings",jp:"あいさつ",description:"Hello, thanks and goodbye",icon:"Hand",kind:"word"},{id:"numbers",name:"Numbers",jp:"すうじ",description:"Counting and quantities",icon:"Hash",kind:"word"},{id:"colors",name:"Colors",jp:"いろ",description:"Colors around you",icon:"Palette",kind:"word"},{id:"animals",name:"Animals",jp:"どうぶつ",description:"Pets and wildlife",icon:"PawPrint",kind:"word"},{id:"food",name:"Food and Drinks",jp:"たべもの",description:"Meals, drinks and ingredients",icon:"Soup",kind:"word"},{id:"family",name:"Family",jp:"かぞく",description:"Family members",icon:"Users",kind:"word"},{id:"conversation",name:"Daily Conversations",jp:"かいわ",description:"Phrases you use every day",icon:"MessageCircle",kind:"word"},{id:"verbs",name:"Common Verbs",jp:"どうし",description:"Action words",icon:"Zap",kind:"word"},{id:"adjectives",name:"Common Adjectives",jp:"けいようし",description:"Describing words",icon:"Sparkles",kind:"word"},{id:"travel",name:"Travel Japanese",jp:"りょこう",description:"Getting around Japan",icon:"TrainFront",kind:"word"},{id:"shopping",name:"Shopping Japanese",jp:"かいもの",description:"Stores, prices and payment",icon:"ShoppingBag",kind:"word"},{id:"business",name:"Business Japanese",jp:"ビジネス",description:"Office and formal language",icon:"Briefcase",kind:"word"}],et="あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん",tt="がぎぐげござじずぜぞだでどばびぶべぼぱぴぷぺぽ",nt="アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン",ot="ガギグゲゴザジズゼゾダデドバビブベボパピプペポ",C={kanji:`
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
`,greetings:`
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
`,numbers:`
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
`,colors:`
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
`,animals:`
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
`,food:`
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
`,family:`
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
`,conversation:`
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
`,verbs:`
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
`,adjectives:`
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
`,travel:`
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
`,shopping:`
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
`,business:`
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
`};function _(e,t,o){const n=(r,a)=>{const i=r==="を"||r==="ヲ"?"wo":y(r);return{id:`${e}:${r}`,cat:e,kind:"kana",kana:r,altKana:[],romaji:i,meanings:[i],level:a}};return[...[...t].map(r=>n(r,"N5")),...[...o].map(r=>n(r,"N5"))]}function rt(e,t){const o=new Set;return t.trim().split(`
`).map(n=>{const[r,a,i,s]=n.split("|").map(l=>l.trim()),[c,...N]=r.split(";");let u=`${e}:${c}`;return o.has(u)&&(u=`${e}:${c}:${a}`),o.add(u),{id:u,cat:e,kind:"word",kana:c,altKana:N,kanji:a||void 0,romaji:c.length>3&&c.endsWith("は")?y(c).replace(/ha$/,"wa"):y(c),meanings:i.split(";").map(l=>l.trim()),level:s}})}const at=[..._("hiragana",et,tt),..._("katakana",nt,ot),...Object.keys(C).flatMap(e=>rt(e,C[e]))];new Map(at.map(e=>[e.id,e]));function ct(e){return Ze.indexOf(e)}function Nt(e){return Qe.find(t=>t.id===e)}export{Qe as C,st as L,at as W,Ze as a,Se as b,Nt as c,ct as l,it as t};
