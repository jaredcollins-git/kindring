'use strict';
// THE DOSE CALL SCRIPT. Every line Kindring says on a dose call, in every language, lives here.
// Change wording here only: no code change is needed. Rules for every line:
//   short sentences, one question per turn, under 15 words a sentence, no medical advice;
//   keep every {placeholder} the English line has (values come from the prescription);
//   a line with no {placeholder} is fixed, so a recorded clip (public/audio/{lang}/{id}.mp3) may say it.
//   If you change a fixed line, delete its old .mp3 clips, or the old words are played.
// Every language, English included, waits for a native speaker review.

const REVIEW = 'native speaker review pending';
const ORDER = ['en', 'es', 'zh', 'vi', 'ko', 'tl'];
const review = Object.fromEntries(ORDER.map((c) => [c, REVIEW]));

// Voice style for the phone: a slightly slow pace, and no dead air between lines.
// pauseSeconds 0: lines follow each other with no added gap (a long gap can sound like a dropped call).
// modelSpeechTimeout: seconds of quiet that end a reply when a language uses its own speech model.
// modelSpeechTimeoutShort: the same, for a yes or no question, so the next question comes sooner.
const style = { pauseSeconds: 0, pace: 0.9, slowPace: 0.75, maxCallSeconds: 120, silenceSeconds: 6, modelSpeechTimeout: 2, modelSpeechTimeoutShort: 1 };

// `many` holds the wording for a dose of two or more pills, where a language needs one.
const lines = {
  // D1. Greeting: who is calling, and that it is an automated assistant. Never names the medicine.
  hello: {
    en: 'Hello. This is Kindring, an automated assistant from {hospital} after-care.',
    es: 'Hola. Soy Kindring, un asistente automático de seguimiento de {hospital}.',
    zh: '您好。我是 {hospital} 出院后护理的自动助手 Kindring。',
    vi: 'Xin chào. Đây là Kindring, trợ lý tự động của {hospital}.',
    ko: '안녕하세요. {hospital} 퇴원 후 관리 자동 안내 Kindring입니다.',
    tl: 'Hello po. Ito po ang Kindring, automated assistant ng {hospital}.',
  },
  // D1. Said on every call in this prototype.
  testCall: {
    en: 'This is a test call.',
    es: 'Esta es una llamada de prueba.',
    zh: '这是一个测试电话。',
    vi: 'Đây là cuộc gọi thử.',
    ko: '이것은 시험 전화입니다.',
    tl: 'Test call lang po ito.',
  },
  // D1. Identity check, in the polite form of each language.
  askIdentity: {
    en: 'Am I speaking with {name}?',
    es: '¿Hablo con {name}?',
    zh: '请问您是 {name} 吗？',
    vi: 'Có phải tôi đang nói chuyện với {name} không ạ?',
    ko: '{name} 님이신가요?',
    tl: 'Si {name} po ba ito?',
  },
  // D1. Wrong person: end the call, log "wrong person".
  wrongPerson: {
    en: 'Sorry to trouble you. Goodbye.',
    es: 'Disculpe la molestia. Adiós.',
    zh: '抱歉打扰您。再见。',
    vi: 'Xin lỗi đã làm phiền. Xin chào.',
    ko: '실례했습니다. 안녕히 계세요.',
    tl: 'Pasensya na po sa abala. Paalam po.',
  },
  // D2. Consent. A no or busy asks for a callback time.
  askConsent: {
    en: 'Is this a good time to talk for a minute?',
    es: '¿Es buen momento para hablar un minuto?',
    zh: '您现在方便讲一分钟电话吗？',
    vi: 'Quý vị có tiện nói chuyện một phút không ạ?',
    ko: '지금 잠깐 통화 괜찮으신가요?',
    tl: 'Puwede po ba kayong makausap sandali?',
  },
  // D2. Busy, later, or someone else answered: offer to reschedule, and ask for a time.
  askCallbackWhen: {
    en: 'Okay, can I reschedule this call? Let me know when you are free.',
    es: 'Está bien, ¿puedo cambiar la hora de esta llamada? Dígame cuándo está libre.',
    zh: '好的，我可以改个时间再打吗？请告诉我您什么时候有空。',
    vi: 'Vâng, tôi gọi lại lúc khác được không ạ? Xin cho biết khi nào quý vị rảnh.',
    ko: '네, 나중에 다시 전화드려도 될까요? 언제 괜찮으신지 말씀해 주세요.',
    tl: 'Sige po, puwede po bang tumawag na lang ulit? Sabihin po ninyo kung kailan.',
  },
  // D2. After an "okay" with no time: ask for the time once, with an example.
  askWhenFree: {
    en: 'When are you free? For example, say in 30 minutes.',
    es: '¿Cuándo está libre? Por ejemplo, diga en 30 minutos.',
    zh: '您什么时候有空？比如，请说 30 分钟后。',
    vi: 'Khi nào quý vị rảnh? Ví dụ, xin nói 30 phút nữa.',
    ko: '언제 괜찮으신가요? 예를 들어, 30분 후라고 말씀해 주세요.',
    tl: 'Kailan po kayo libre? Halimbawa, sabihin po ninyo, pagkatapos ng 30 minuto.',
  },
  // D2 and D3. Reschedule logged.
  postponeOk: {
    en: 'Okay. I will call you again in {minutes} minutes.',
    es: 'De acuerdo. Le volveré a llamar en {minutes} minutos.',
    zh: '好的。我会在 {minutes} 分钟后再打给您。',
    vi: 'Vâng. Tôi sẽ gọi lại sau {minutes} phút.',
    ko: '알겠습니다. {minutes}분 후에 다시 전화드리겠습니다.',
    tl: 'Sige po. Tatawag po ako ulit pagkatapos ng {minutes} minuto.',
  },
  // D3. Said from the halfway day of the course.
  progress: {
    en: 'You are on day {n} of {total}. Your doctor asked you to complete the course.',
    es: 'Va en el día {n} de {total}. Su médico le pidió completar el tratamiento.',
    zh: '今天是疗程第 {n} 天，共 {total} 天。您的医生请您完成整个疗程。',
    vi: 'Hôm nay là ngày {n} trong {total} ngày. Bác sĩ đã dặn quý vị uống hết liệu trình.',
    ko: '오늘은 전체 {total}일 중 {n}일째입니다. 의사 선생님이 끝까지 복용하라고 하셨습니다.',
    tl: 'Ika-{n} araw na po ninyo sa {total}. Bilin po ng doktor na tapusin ang gamutan.',
  },
  // D3. The medicine, named only after the identity check.
  aboutDose: {
    en: 'I am calling about your {slot} {medicine} pill.',
    es: 'Le llamo por su pastilla de {medicine} {slot}.',
    zh: '我打电话是想问您{slot}的 {medicine} 药片。',
    vi: 'Tôi gọi về viên thuốc {medicine} {slot} của quý vị.',
    ko: '{slot} {medicine} 약 때문에 전화드렸습니다.',
    tl: 'Tumatawag po ako tungkol sa gamot ninyong {medicine} {slot}.',
    many: {
      en: 'I am calling about your {slot} {medicine} pills.',
      es: 'Le llamo por sus pastillas de {medicine} {slot}.',
    },
  },
  // D3. One question: the dose.
  askTaken: {
    en: 'Have you taken it?',
    es: '¿Ya se la tomó?',
    zh: '您吃了吗？',
    vi: 'Quý vị đã uống chưa ạ?',
    ko: '드셨나요?',
    tl: 'Nainom na po ba ninyo?',
    many: {
      en: 'Have you taken them?',
      es: '¿Ya se las tomó?',
    },
  },
  // D3. Not yet: offer a callback.
  offerLater: {
    en: 'That is okay. Shall I call again in {minutes} minutes?',
    es: 'Está bien. ¿Le vuelvo a llamar en {minutes} minutos?',
    zh: '没关系。我 {minutes} 分钟后再打给您，好吗？',
    vi: 'Không sao ạ. Tôi gọi lại sau {minutes} phút nhé?',
    ko: '괜찮습니다. {minutes}분 후에 다시 전화드릴까요?',
    tl: 'Ayos lang po. Tatawag po ba ako ulit pagkatapos ng {minutes} minuto?',
  },
  // D3. A call back more than 90 minutes away, said as a time of day: "tonight at 9 pm".
  postponeAt: {
    en: 'Okay. I will call you again {day} at {time}.',
    es: 'De acuerdo. Le volveré a llamar {day} {time}.',
    zh: '好的。我会在{day}{time}再打给您。',
    vi: 'Vâng. Tôi sẽ gọi lại {day} lúc {time}.',
    ko: '알겠습니다. {day} {time}에 다시 전화드리겠습니다.',
    tl: 'Sige po. Tatawag po ako ulit {day}, {time}.',
  },
  // D3. Third move of the same dose.
  postponeLimit: {
    en: 'We have moved this dose three times. I am telling your care team.',
    es: 'Hemos cambiado esta dosis tres veces. Voy a avisar a su equipo médico.',
    zh: '这次用药已经推迟三次了。我会通知您的护理团队。',
    vi: 'Liều này đã dời ba lần. Tôi sẽ báo cho đội chăm sóc của quý vị.',
    ko: '이 약은 세 번 미뤄졌습니다. 담당 의료진에게 알리겠습니다.',
    tl: 'Tatlong beses na po itong naurong. Sasabihin ko po sa inyong care team.',
  },
  // D3. Unsure: look at the pill box or bottle, then the dose question again.
  checkBottle: {
    en: 'That is okay. Please look at your pill box or bottle.',
    es: 'Está bien. Por favor, mire su pastillero o su frasco.',
    zh: '没关系。请看一下您的药盒或药瓶。',
    vi: 'Không sao ạ. Xin quý vị xem lại hộp thuốc hoặc lọ thuốc.',
    ko: '괜찮습니다. 약통이나 약병을 확인해 주세요.',
    tl: 'Ayos lang po. Pakitingnan po ang inyong lalagyan ng gamot.',
  },
  // D3. After a no at the pill check or read-back.
  askAgain: {
    en: 'Sorry. Please tell me again. Have you taken your {slot} pill?',
    es: 'Disculpe. Dígame otra vez. ¿Ya se tomó su pastilla {slot}?',
    zh: '抱歉。请您再说一遍。您{slot}的药吃了吗？',
    vi: 'Xin lỗi. Xin nói lại giúp tôi. Quý vị đã uống thuốc {slot} chưa ạ?',
    ko: '죄송합니다. 다시 말씀해 주세요. {slot} 약을 드셨나요?',
    tl: 'Pasensya na po. Pakiulit po. Nainom na po ba ninyo ang gamot {slot}?',
    many: {
      en: 'Sorry. Please tell me again. Have you taken your {slot} pills?',
      es: 'Disculpe. Dígame otra vez. ¿Ya se tomó sus pastillas {slot}?',
    },
  },
  // E. Unclear speech: ask again.
  unclear: {
    en: 'Sorry, I did not catch that. Did you take it, yes or no?',
    es: 'Disculpe, no le entendí. ¿Se la tomó, sí o no?',
    zh: '抱歉，我没听清楚。您吃药了吗，吃了还是没吃？',
    vi: 'Xin lỗi, tôi nghe không rõ. Quý vị đã uống rồi hay chưa uống ạ?',
    ko: '죄송합니다, 잘 못 들었습니다. 약을 드셨나요, 안 드셨나요?',
    tl: 'Pasensya na po, hindi ko narinig. Nainom na po ba, oo o hindi?',
  },
  // D4. Before the pill check.
  justToBeSure: {
    en: 'Just to be sure.',
    es: 'Solo para confirmar.',
    zh: '跟您确认一下。',
    vi: 'Để cho chắc ạ.',
    ko: '한 번 더 확인하겠습니다.',
    tl: 'Para sigurado lang po.',
  },
  // D4. Colour, shape and the name on the bottle, from the prescription.
  tabletCheck: {
    en: 'Is it the {colour} {shape} pill from the bottle marked {box}?',
    es: '¿Es la pastilla {colour} {shape} del frasco que dice {box}?',
    zh: '是标着 {box} 的药瓶里的{colour}{shape}药片吗？',
    vi: 'Có phải viên {colour} {shape} trong lọ ghi {box} không ạ?',
    ko: '{box}라고 적힌 약병의 {colour} {shape} 알약이 맞나요?',
    tl: 'Iyon po bang {colour} na {shape} na tableta sa boteng may nakasulat na {box}?',
    many: {
      en: 'Are they the {colour} {shape} pills from the bottle marked {box}?',
      es: '¿Son las pastillas {colour} {shape} del frasco que dice {box}?',
    },
  },
  // D4 when the prescription has no pill details.
  readback: {
    en: 'You took your {slot} pill at {time}. Is that right? Say yes or press 1.',
    es: 'Tomó su pastilla {slot} {time}. ¿Es correcto? Diga sí u oprima 1.',
    zh: '您在{time}吃了{slot}的药。对吗？请说对，或者按 1。',
    vi: 'Quý vị đã uống thuốc {slot} lúc {time}. Đúng không ạ? Xin nói đúng hoặc bấm 1.',
    ko: '{time}에 {slot} 약을 드셨습니다. 맞나요? 네라고 말씀하시거나 1번을 눌러 주세요.',
    tl: 'Nainom ninyo ang gamot {slot}, {time}. Tama po ba? Sabihin ang oo o pindutin ang 1.',
    many: {
      en: 'You took your {slot} pills at {time}. Is that right? Say yes or press 1.',
      es: 'Tomó sus pastillas {slot} {time}. ¿Es correcto? Diga sí u oprima 1.',
    },
  },
  // D4 when the patient says they took this dose at another time (heard by the language model).
  readbackOtherTime: {
    en: 'You took your {slot} pill at another time today. Is that right? Say yes or press 1.',
    es: 'Tomó su pastilla {slot} a otra hora hoy. ¿Es correcto? Diga sí u oprima 1.',
    zh: '您今天在别的时间吃了{slot}的药。对吗？请说对，或者按 1。',
    vi: 'Hôm nay quý vị đã uống thuốc {slot} vào giờ khác. Đúng không ạ? Xin nói đúng hoặc bấm 1.',
    ko: '오늘 다른 시간에 {slot} 약을 드셨습니다. 맞나요? 네라고 말씀하시거나 1번을 눌러 주세요.',
    tl: 'Nainom ninyo ang gamot {slot} sa ibang oras ngayon. Tama po ba? Sabihin ang oo o pindutin ang 1.',
  },
  // D5. Logged as Taken (self reported).
  confirmed: {
    en: 'Thank you, {name}. I have noted you took your {medicine}.',
    es: 'Gracias, {name}. Anoté que tomó su {medicine}.',
    zh: '谢谢您，{name}。我已经记下您吃了 {medicine}。',
    vi: 'Cảm ơn {name}. Tôi đã ghi lại là quý vị đã uống {medicine}.',
    ko: '감사합니다, {name} 님. {medicine} 복용을 기록했습니다.',
    tl: 'Salamat po, {name}. Naitala ko na pong nainom ninyo ang {medicine}.',
  },
  // D5. The next dose, from the schedule.
  nextDose: {
    en: 'Your next dose is {day} at {time}. I will call you then.',
    es: 'Su próxima dosis es {day} {time}. Le llamaré entonces.',
    zh: '您下次用药是{day}{time}。到时我会打给您。',
    vi: 'Liều tiếp theo là {day} lúc {time}. Tôi sẽ gọi lúc đó.',
    ko: '다음 약은 {day} {time}입니다. 그때 전화드리겠습니다.',
    tl: 'Ang susunod po ninyong gamot ay {day}, {time}. Tatawag po ako noon.',
  },
  // D5. Close.
  goodbye: {
    en: 'Take care. Goodbye.',
    es: 'Cuídese. Adiós.',
    zh: '请保重。再见。',
    vi: 'Quý vị giữ gìn sức khỏe. Xin chào.',
    ko: '건강하세요. 안녕히 계세요.',
    tl: 'Ingat po. Paalam po.',
  },
  // D5. The last dose of the course.
  goodbyeDone: {
    en: 'That was the last dose of your course. Take care. Goodbye.',
    es: 'Esa fue la última dosis de su tratamiento. Cuídese. Adiós.',
    zh: '这是您疗程的最后一次用药。请保重。再见。',
    vi: 'Đó là liều cuối của liệu trình. Quý vị giữ gìn sức khỏe. Xin chào.',
    ko: '이번이 마지막 약이었습니다. 건강하세요. 안녕히 계세요.',
    tl: 'Iyon na po ang huling gamot ninyo. Ingat po. Paalam po.',
  },
  // D3 and D4. Extra or wrong dose, or a different pill: no advice, the nurse is told.
  nurseNow: {
    en: 'Thank you for telling me. I am letting your nurse know now.',
    es: 'Gracias por decirme. Voy a avisar a su enfermera ahora.',
    zh: '谢谢您告诉我。我现在就通知您的护士。',
    vi: 'Cảm ơn quý vị đã cho biết. Tôi báo cho y tá ngay bây giờ.',
    ko: '말씀해 주셔서 감사합니다. 지금 간호사에게 알리겠습니다.',
    tl: 'Salamat po sa pagsabi. Sasabihan ko na po ngayon ang inyong nurse.',
  },
  // D3. Side effects or feeling unwell.
  sorryUnwell: {
    en: 'I am sorry you are unwell. I am letting your nurse know now.',
    es: 'Lamento que se sienta mal. Voy a avisar a su enfermera ahora.',
    zh: '很抱歉听到您不舒服。我现在就通知您的护士。',
    vi: 'Tôi rất tiếc quý vị không khỏe. Tôi báo cho y tá ngay bây giờ.',
    ko: '몸이 안 좋으시다니 걱정됩니다. 지금 간호사에게 알리겠습니다.',
    tl: 'Ikinalulungkot ko pong masama ang pakiramdam ninyo. Sasabihan ko na po ang nurse.',
  },
  // D3. After an urgent reply: the emergency number.
  call911: {
    en: 'If it feels serious, please call 911 or go to the emergency room.',
    es: 'Si siente que es grave, llame al 911 o vaya a emergencias.',
    zh: '如果感觉严重，请拨打 911 或去急诊室。',
    vi: 'Nếu thấy nghiêm trọng, xin gọi 911 hoặc đến phòng cấp cứu.',
    ko: '심각하다고 느끼시면 911에 전화하시거나 응급실로 가세요.',
    tl: 'Kung malala po, tumawag sa 911 o pumunta sa emergency room.',
  },
  // D3. Asked to talk to a person.
  nurseComing: {
    en: 'A nurse will call you in a few minutes.',
    es: 'Una enfermera le llamará en unos minutos.',
    zh: '护士会在几分钟内打给您。',
    vi: 'Y tá sẽ gọi cho quý vị trong vài phút nữa.',
    ko: '몇 분 안에 간호사가 전화드리겠습니다.',
    tl: 'May nurse pong tatawag sa inyo sa loob ng ilang minuto.',
  },
  // D3. Health question: never answered, flagged for the nurse, then the call goes on.
  askNurse: {
    en: 'I cannot advise on that, but I will ask your nurse to call you.',
    es: 'No puedo aconsejarle sobre eso, pero pediré que su enfermera le llame.',
    zh: '这个我不能给建议，但我会请护士打给您。',
    vi: 'Tôi không thể tư vấn về điều đó. Tôi sẽ nhờ y tá gọi lại.',
    ko: '그 부분은 제가 안내해 드릴 수 없지만, 간호사에게 전화를 부탁하겠습니다.',
    tl: 'Hindi po ako makapagpapayo diyan, pero patatawagin ko po ang inyong nurse.',
  },
  // D3. Stopped the medicine.
  askWhyStopped: {
    en: 'Can you tell me why you stopped?',
    es: '¿Me puede decir por qué dejó de tomarla?',
    zh: '您能告诉我为什么停药吗？',
    vi: 'Quý vị cho tôi biết vì sao ngưng thuốc được không ạ?',
    ko: '왜 약을 중단하셨는지 말씀해 주시겠어요?',
    tl: 'Puwede po ba ninyong sabihin kung bakit kayo tumigil?',
  },
  // D3. After the reason for stopping, or not taking the dose.
  tellingTeam: {
    en: 'Thank you. I am telling your care team.',
    es: 'Gracias. Voy a avisar a su equipo médico.',
    zh: '谢谢您。我会通知您的护理团队。',
    vi: 'Cảm ơn quý vị. Tôi sẽ báo cho đội chăm sóc.',
    ko: '감사합니다. 담당 의료진에게 알리겠습니다.',
    tl: 'Salamat po. Sasabihin ko po sa inyong care team.',
  },
  // F. The weekly pill count, after a dose is confirmed (see tabletCountDue in flow.js).
  askTabletsLeft: {
    en: 'One quick question. How many {medicine} pills do you have left?',
    es: 'Una pregunta rápida. ¿Cuántas pastillas de {medicine} le quedan?',
    zh: '再问一个小问题。您的 {medicine} 还剩几片？',
    vi: 'Một câu hỏi nhanh ạ. Quý vị còn bao nhiêu viên {medicine}?',
    ko: '한 가지만 더 여쭤볼게요. {medicine} 약이 몇 알 남았나요?',
    tl: 'Isang tanong lang po. Ilang {medicine} na tableta pa po ang natitira?',
  },
  // F. The count fits the doses logged.
  countMatches: {
    en: 'Thank you. That matches our record.',
    es: 'Gracias. Coincide con nuestro registro.',
    zh: '谢谢您。和我们的记录一致。',
    vi: 'Cảm ơn quý vị. Số này khớp với hồ sơ của chúng tôi.',
    ko: '감사합니다. 저희 기록과 일치합니다.',
    tl: 'Salamat po. Tugma po iyan sa aming talaan.',
  },
  // F. More pills left than the logs allow. "May have", never "you missed": the count can be wrong.
  countMissed: {
    en: 'Thank you. By our count, {count} dose may have been missed. Do you remember when?',
    es: 'Gracias. Según nuestra cuenta, quizás faltó {count} dosis. ¿Recuerda cuándo?',
    zh: '谢谢您。按我们的记录，可能漏了 {count} 次。您记得是什么时候吗？',
    vi: 'Cảm ơn quý vị. Theo chúng tôi đếm, có thể đã sót {count} liều. Quý vị nhớ khi nào không ạ?',
    ko: '감사합니다. 저희 계산으로는 {count}번 빠졌을 수도 있습니다. 언제인지 기억나시나요?',
    tl: 'Salamat po. Sa bilang namin, baka may {count} gamot na nakaligtaan. Naaalala po ba ninyo kung kailan?',
    many: {
      en: 'Thank you. By our count, {count} doses may have been missed. Do you remember when?',
      es: 'Gracias. Según nuestra cuenta, quizás faltaron {count} dosis. ¿Recuerda cuándo?',
    },
  },
  // F. No count heard, or "I don't know": left there, with no flag.
  countOkay: {
    en: 'Okay, no problem. Thank you.',
    es: 'Está bien, no hay problema. Gracias.',
    zh: '好的，没关系。谢谢您。',
    vi: 'Vâng, không sao ạ. Cảm ơn quý vị.',
    ko: '네, 괜찮습니다. 감사합니다.',
    tl: 'Sige po, walang problema. Salamat po.',
  },
  // E. Second silence or second unclear reply, or first for languages led by the keypad.
  keypad: {
    en: 'You can also press 1 for yes, or 2 for no.',
    es: 'También puede oprimir 1 para sí, o 2 para no.',
    zh: '您也可以按键：是请按 1，不是请按 2。',
    vi: 'Quý vị cũng có thể bấm 1 là có, hoặc 2 là không.',
    ko: '버튼을 누르셔도 됩니다. 네는 1번, 아니요는 2번입니다.',
    tl: 'Puwede rin pong pindutin ang 1 para sa oo, o 2 para sa hindi.',
  },
  // E. Key 1 confirmed aloud.
  key1: {
    en: 'You pressed 1. Thank you.',
    es: 'Oprimió 1. Gracias.',
    zh: '您按了 1。谢谢您。',
    vi: 'Quý vị đã bấm 1. Cảm ơn.',
    ko: '1번을 누르셨습니다. 감사합니다.',
    tl: 'Pinindot po ninyo ang 1. Salamat po.',
  },
  // E. Key 1 at the read-back: the dose line that follows already says thank you.
  key1Only: {
    en: 'You pressed 1.',
    es: 'Oprimió 1.',
    zh: '您按了 1。',
    vi: 'Quý vị đã bấm 1.',
    ko: '1번을 누르셨습니다.',
    tl: 'Pinindot po ninyo ang 1.',
  },
  // E. Key 2 confirmed aloud.
  key2: {
    en: 'You pressed 2. Call later.',
    es: 'Oprimió 2. Llamar más tarde.',
    zh: '您按了 2。稍后再打。',
    vi: 'Quý vị đã bấm 2. Gọi lại sau.',
    ko: '2번을 누르셨습니다. 나중에 전화드립니다.',
    tl: 'Pinindot po ninyo ang 2. Tatawag na lang mamaya.',
  },
  // E. Key 3 confirmed aloud.
  key3: {
    en: 'You pressed 3. Nurse.',
    es: 'Oprimió 3. Enfermera.',
    zh: '您按了 3。护士。',
    vi: 'Quý vị đã bấm 3. Y tá.',
    ko: '3번을 누르셨습니다. 간호사입니다.',
    tl: 'Pinindot po ninyo ang 3. Nurse.',
  },
  // E. Key 9 must be pressed twice.
  keyStopAsk: {
    en: 'You pressed 9. Press 9 again to stop all calls.',
    es: 'Oprimió 9. Oprima 9 otra vez para detener todas las llamadas.',
    zh: '您按了 9。再按一次 9，停止所有电话。',
    vi: 'Quý vị đã bấm 9. Bấm 9 lần nữa để ngưng mọi cuộc gọi.',
    ko: '9번을 누르셨습니다. 모든 전화를 중단하려면 9번을 다시 눌러 주세요.',
    tl: 'Pinindot po ninyo ang 9. Pindutin ulit ang 9 para itigil ang lahat ng tawag.',
  },
  // E. Second 9, or asked to stop calls.
  optOut: {
    en: 'All right. I will stop the calls. Your care team will be told.',
    es: 'Está bien. No le llamaré más. Se avisará a su equipo médico.',
    zh: '好的。我会停止打电话。我们会告诉您的护理团队。',
    vi: 'Vâng. Tôi sẽ ngưng gọi. Đội chăm sóc của quý vị sẽ được báo.',
    ko: '알겠습니다. 전화를 중단하겠습니다. 담당 의료진에게 알리겠습니다.',
    tl: 'Sige po. Ititigil ko na po ang mga tawag. Sasabihan po ang inyong care team.',
  },
  // E. No answer on the keypad: logged unreachable.
  noKey: {
    en: 'I did not get an answer. I am telling your care team.',
    es: 'No recibí respuesta. Voy a avisar a su equipo médico.',
    zh: '我没有收到回答。我会通知您的护理团队。',
    vi: 'Tôi không nhận được câu trả lời. Tôi sẽ báo cho đội chăm sóc.',
    ko: '답을 받지 못했습니다. 담당 의료진에게 알리겠습니다.',
    tl: 'Wala po akong natanggap na sagot. Sasabihin ko po sa inyong care team.',
  },
  // C. The call reached 2 minutes.
  timeUp: {
    en: 'We are out of time. I am telling your care team.',
    es: 'Se acabó el tiempo. Voy a avisar a su equipo médico.',
    zh: '时间到了。我会通知您的护理团队。',
    vi: 'Đã hết giờ. Tôi sẽ báo cho đội chăm sóc của quý vị.',
    ko: '시간이 다 되었습니다. 담당 의료진에게 알리겠습니다.',
    tl: 'Ubos na po ang oras. Sasabihin ko po sa inyong care team.',
  },
};

// Words that fill the pill check, in every language: a prescription says "white" and "oval", and the
// call says it in the patient's language. An English word with no entry here is said as it is.
// Spanish adjectives agree with "pastilla".
const words = {
  white: { en: 'white', es: 'blanca', zh: '白色', vi: 'màu trắng', ko: '흰색', tl: 'puti' },
  yellow: { en: 'yellow', es: 'amarilla', zh: '黄色', vi: 'màu vàng', ko: '노란색', tl: 'dilaw' },
  pink: { en: 'pink', es: 'rosada', zh: '粉色', vi: 'màu hồng', ko: '분홍색', tl: 'pink' },
  blue: { en: 'blue', es: 'azul', zh: '蓝色', vi: 'màu xanh dương', ko: '파란색', tl: 'asul' },
  brown: { en: 'brown', es: 'marrón', zh: '棕色', vi: 'màu nâu', ko: '갈색', tl: 'kayumanggi' },
  round: { en: 'round', es: 'redonda', zh: '圆形', vi: 'hình tròn', ko: '둥근', tl: 'bilog' },
  oval: { en: 'oval', es: 'ovalada', zh: '椭圆形', vi: 'hình bầu dục', ko: '타원형', tl: 'hugis-itlog' },
  oblong: { en: 'oblong', es: 'alargada', zh: '长形', vi: 'hình dài', ko: '길쭉한', tl: 'pahaba' },
};

// The next dose: today or tomorrow, in every language.
const days = {
  today: { en: 'today', es: 'hoy', zh: '今天', vi: 'hôm nay', ko: '오늘', tl: 'ngayong araw' },
  tomorrow: { en: 'tomorrow', es: 'mañana', zh: '明天', vi: 'ngày mai', ko: '내일', tl: 'bukas' },
};

// Times are said as people say them: a 12-hour clock with the part of the day, never "19:00".
// Hours: morning 4 to 11, afternoon 12 to 16, evening 17 to 19, night 20 to 3.
// English puts the part of the day with the day ("tonight at 9 pm").
const partOfDay = {
  morning: { en: 'morning', es: 'de la mañana', zh: '上午', vi: 'sáng', ko: '오전', tl: 'ng umaga' },
  afternoon: { en: 'afternoon', es: 'de la tarde', zh: '下午', vi: 'chiều', ko: '오후', tl: 'ng hapon' },
  evening: { en: 'evening', es: 'de la noche', zh: '晚上', vi: 'tối', ko: '오후', tl: 'ng gabi' },
  night: { en: 'night', es: 'de la noche', zh: '晚上', vi: 'tối', ko: '오후', tl: 'ng gabi' },
};
// How each language puts the hour, the minutes and the part of the day together.
// `h` is 1 to 12, `m` is 0 to 59, `hour` is 0 to 23.
const two = (m) => String(m).padStart(2, '0');
const clock = {
  es: ({ h, m, part }) => `${h === 1 ? 'a la' : 'a las'} ${h}${m ? `:${two(m)}` : ''} ${part}`,
  zh: ({ h, m, part }) => `${part} ${h} 点${m ? ` ${two(m)} 分` : ''}`,
  vi: ({ h, m, part }) => `${h} giờ${m ? ` ${two(m)}` : ''} ${part}`,
  ko: ({ h, m, hour }) => `${hour < 12 ? '오전' : '오후'} ${h}시${m ? ` ${m}분` : ''}`,
  tl: ({ h, m, part }) => `${h === 1 ? 'ala-' : 'alas-'}${h}${m ? `:${two(m)}` : ''} ${part}`,
};
// English only: the day and the part of the day said together.
const enDayPart = {
  today: { morning: 'this morning', afternoon: 'this afternoon', evening: 'this evening', night: 'tonight' },
  tomorrow: { morning: 'tomorrow morning', afternoon: 'tomorrow afternoon', evening: 'tomorrow evening', night: 'tomorrow night' },
};

// Sample data: what each sample medicine looks like, for a prescription saved without pill details.
// A real hospital takes these from its pharmacy list.
const sampleTablets = {
  'amoxicillin-clavulanate': { colour: 'white', shape: 'oval', box: 'Amoxicillin-Clavulanate 500' },
  cefuroxime: { colour: 'blue', shape: 'oblong', box: 'Cefuroxime 500' },
  atorvastatin: { colour: 'white', shape: 'oval', box: 'Atorvastatin 20' },
};

// Sample data: the hospital named in the greeting when a patient record has none.
const DEFAULT_HOSPITAL = 'City Hospital';

module.exports = { lines, words, days, partOfDay, clock, enDayPart, sampleTablets, hospital: DEFAULT_HOSPITAL, ORDER, review, style, REVIEW };
