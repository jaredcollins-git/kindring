'use strict';
// Accuracy set for the intent engine. Written as people actually reply on a call,
// NOT copied from server/lang/*.json, so the score is not circular.
// [lang, phrase, expected intent]. "unclear" means the engine should NOT guess.
// Safety rule checked separately: nothing that isn't a real "took it" may come back as "taken".
// Written by the team, not by native speakers: a native speaker review is still pending.
module.exports = [
  // ---------- Spanish (es) ----------
  ['es', 'sí señorita, hace ratito me la tomé', 'taken'], ['es', 'ya, con el desayuno me la tomé', 'taken'], ['es', 'ya me tomé la medicina gracias', 'taken'], ['es', 'acabo de tomármela', 'taken'],
  ['es', 'fíjese que no me la he tomado', 'notTaken'], ['es', 'ay se me pasó', 'notTaken'], ['es', 'todavía no, ahorita me la tomo', 'notTaken'], ['es', 'no he desayunado', 'notEaten'],
  ['es', 'me puede llamar al rato', 'later'], ['es', 'llámeme en unos veinte minutos', 'later'], ['es', 'estoy en el trabajo', 'later'],
  ['es', 'me la tomé pero traigo mucho mareo', 'unwell'], ['es', 'me siento muy mal del estómago', 'unwell'], ['es', 'tengo vómito desde anoche', 'unwell'],
  ['es', 'ya me sentí mejor y la dejé', 'stopped'], ['es', 'sí, así es', 'yes'], ['es', 'pues sí', 'yes'], ['es', 'no, eso no', 'no'],
  ['es', 'ya no quiero que me estén llamando', 'optOut'], ['es', 'páseme con la enfermera', 'wantPerson'], ['es', 'me tomé dos sin querer', 'doubleDose'], ['es', 'la verdad no me acuerdo', 'unsure'],
  ['es', 'aquí no vive esa persona', 'wrongPerson'], ['es', 'soy el hijo, mi mamá salió', 'someoneElse'], ['es', '¿y esta para qué es?', 'question'], ['es', '¿quién habla?', 'unclear'], ['es', '¿mande?', 'unclear'],
  // ---------- Mandarin (zh) ----------
  ['zh', '刚刚吃完药了', 'taken'], ['zh', '早上已经吃过了', 'taken'], ['zh', '吃啦', 'taken'], ['zh', '还没呢', 'notTaken'], ['zh', '哎呀我忘记吃了', 'notTaken'], ['zh', '我还没吃早饭', 'notEaten'],
  ['zh', '现在不方便，晚点再打', 'later'], ['zh', '过二十分钟再打给我', 'later'], ['zh', '吃了以后有点恶心', 'unwell'], ['zh', '肚子不太舒服', 'unwell'], ['zh', '我觉得好了就没再吃了', 'stopped'],
  ['zh', '对的对的', 'yes'], ['zh', '不是这样', 'no'], ['zh', '以后别给我打电话', 'optOut'], ['zh', '能不能找护士听电话', 'wantPerson'], ['zh', '我多吃了一片', 'doubleDose'], ['zh', '记不清楚了', 'unsure'],
  ['zh', '你打错电话了', 'wrongPerson'], ['zh', '我是他太太，他在睡觉', 'someoneElse'], ['zh', '这个药饭前还是饭后吃', 'question'], ['zh', '你是哪位', 'unclear'], ['zh', '什么', 'unclear'],
  // ---------- Vietnamese (vi) ----------
  ['vi', 'dạ tôi mới uống xong', 'taken'], ['vi', 'uống hồi sáng rồi', 'taken'], ['vi', 'tôi uống thuốc rồi cô', 'taken'], ['vi', 'dạ chưa cô ơi', 'notTaken'], ['vi', 'chết, tôi quên mất', 'notTaken'],
  ['vi', 'tôi chưa ăn sáng nữa', 'notEaten'], ['vi', 'chút nữa gọi lại giùm', 'later'], ['vi', 'tôi đang lái xe', 'later'], ['vi', 'uống xong thấy nhức đầu quá', 'unwell'], ['vi', 'tôi thấy mệt lắm', 'unwell'],
  ['vi', 'thấy đỡ rồi nên tôi nghỉ uống', 'stopped'], ['vi', 'dạ đúng', 'yes'], ['vi', 'không phải vậy', 'no'], ['vi', 'làm ơn đừng gọi cho tôi nữa', 'optOut'], ['vi', 'tôi cần nói chuyện với y tá', 'wantPerson'],
  ['vi', 'tôi lỡ uống tới hai viên', 'doubleDose'], ['vi', 'tôi không nhớ rõ nữa', 'unsure'], ['vi', 'lộn số rồi', 'wrongPerson'], ['vi', 'tôi là con gái của bà', 'someoneElse'], ['vi', 'thuốc này trị bệnh gì', 'question'], ['vi', 'ai gọi đó', 'unclear'],
  // ---------- Korean (ko) ----------
  ['ko', '네 방금 먹었어요', 'taken'], ['ko', '아침 먹고 약도 먹었어요', 'taken'], ['ko', '약 다 먹었습니다', 'taken'], ['ko', '아직 안 먹었는데요', 'notTaken'], ['ko', '아 깜빡했네요', 'notTaken'],
  ['ko', '아직 식사 전이에요', 'notEaten'], ['ko', '조금 있다가 다시 전화 주세요', 'later'], ['ko', '지금 운전 중이에요', 'later'], ['ko', '약 먹고 토했어요', 'unwell'], ['ko', '배가 너무 아파요', 'unwell'],
  ['ko', '괜찮아져서 이제 약 안 먹어요', 'stopped'], ['ko', '네 그렇습니다', 'yes'], ['ko', '그거 아니에요', 'no'], ['ko', '앞으로 전화하지 말아 주세요', 'optOut'], ['ko', '간호사님하고 얘기하고 싶어요', 'wantPerson'],
  ['ko', '실수로 두 알을 먹었어요', 'doubleDose'], ['ko', '먹었는지 잘 모르겠어요', 'unsure'], ['ko', '잘못 거셨습니다', 'wrongPerson'], ['ko', '저는 아들인데 어머니 안 계세요', 'someoneElse'], ['ko', '이 약은 왜 먹는 거예요', 'question'], ['ko', '누구시죠', 'unclear'],
  // ---------- Tagalog (tl) ----------
  ['tl', 'opo kakainom ko lang po', 'taken'], ['tl', 'nakainom na po ako kaninang umaga', 'taken'], ['tl', 'tapos na po, nainom ko na', 'taken'], ['tl', 'ay hindi pa po pala', 'notTaken'], ['tl', 'naku nakalimutan ko', 'notTaken'],
  ['tl', 'hindi pa po ako nag-aalmusal', 'notEaten'], ['tl', 'pwede po mamaya na lang', 'later'], ['tl', 'nagmamaneho po ako', 'later'], ['tl', 'nainom ko na pero masakit ang tiyan ko', 'unwell'], ['tl', 'nasusuka po ako', 'unwell'],
  ['tl', 'magaling na po ako kaya itinigil ko na', 'stopped'], ['tl', 'opo tama po iyon', 'yes'], ['tl', 'hindi po ganun', 'no'], ['tl', 'huwag na po ninyo akong tawagan', 'optOut'], ['tl', 'pwede po bang makausap ang nurse', 'wantPerson'],
  ['tl', 'dalawa po yung nainom ko', 'doubleDose'], ['tl', 'hindi ko na po maalala', 'unsure'], ['tl', 'maling numero po ang natawagan ninyo', 'wrongPerson'], ['tl', 'anak po niya ito, tulog pa si nanay', 'someoneElse'], ['tl', 'para saan po itong gamot', 'question'], ['tl', 'sino po sila', 'unclear'],
  // ---------- English (en) ----------
  ['en', 'yes I took it', 'taken'], ['en', 'already took them after breakfast', 'taken'], ['en', 'yep just had my pill', 'taken'], ['en', 'I took it 10 minutes ago', 'taken'], ['en', 'not yet', 'notTaken'], ['en', 'shoot, I forgot', 'notTaken'],
  ['en', 'I havent eaten yet', 'notEaten'], ['en', 'call me in 20 minutes', 'later'], ['en', 'can you call back later', 'later'], ['en', 'I am driving right now', 'later'], ['en', 'call me after lunch', 'later'],
  ['en', 'I took it but I feel dizzy', 'unwell'], ['en', 'I threw up after taking it', 'unwell'], ['en', 'I feel fine so I stopped', 'stopped'], ['en', 'yeah that is right', 'yes'], ['en', 'nope', 'no'],
  ['en', 'stop calling me', 'optOut'], ['en', 'I want to talk to a nurse', 'wantPerson'], ['en', 'I took two by mistake', 'doubleDose'], ['en', 'I am not sure', 'unsure'], ['en', 'what is this medicine for', 'question'],
  ['en', 'you have the wrong number', 'wrongPerson'], ['en', 'who is this', 'unclear'], ['en', 'hello hello', 'unclear'],
  // ---------- Mixed with English, as people really talk ----------
  ['es', 'ya tomé mi pill', 'taken'], ['es', 'estoy driving, llámeme later', 'later'], ['es', 'me la tomé but I feel dizzy', 'unwell'], ['zh', '我 already 吃了', 'taken'], ['zh', 'sorry 我忘了', 'notTaken'],
  ['vi', 'tôi uống medicine rồi', 'taken'], ['vi', 'tôi bị headache', 'unwell'], ['ko', 'medicine 먹었어요', 'taken'], ['ko', '지금 driving 중이에요', 'later'],
  ['tl', 'nag-take na po ako ng medicine', 'taken'], ['tl', 'busy pa po ako, call back later', 'later'], ['tl', 'medyo dizzy po ako', 'unwell'],
];
