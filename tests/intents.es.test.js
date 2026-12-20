'use strict';
require('./helpers').intentSuite('es', [
  ['ya me la tomé pero me siento mareada', 'unwell'], ['me duele la cabeza', 'unwell'], ['tengo fiebre', 'unwell'],
  ['me tomé dos', 'doubleDose'], ['me la tomé otra vez por error', 'doubleDose'], ['la tomé dos veces', 'doubleDose'],
  ['ya no me llamen', 'optOut'], ['no quiero más llamadas', 'optOut'],
  ['quiero hablar con una enfermera', 'wantPerson'], ['¿puedo hablar con alguien?', 'wantPerson'],
  ['número equivocado', 'wrongPerson'], ['no soy yo', 'wrongPerson'],
  ['soy su hija, ella está dormida', 'someoneElse'], ['no está en casa', 'someoneElse'],
  ['ya me siento bien, la dejé de tomar', 'stopped'], ['ya no la tomo', 'stopped'],
  ['no he comido', 'notEaten'], ['todavía no he comido, llámeme en 20 minutos', 'notEaten', 20],
  ['en media hora', 'later', 30], ['llámeme más tarde', 'later'], ['en quince minutos', 'later', 15], ['estoy manejando', 'later'],
  ['en una hora', 'later', 60], ['estoy busy ahorita', 'later'],
  ['no la he tomado', 'notTaken'], ['se me olvidó', 'notTaken'], ['todavía no', 'notTaken'], ['no me la tome', 'notTaken'], ['no, not yet', 'notTaken'],
  ['sí, ya me la tomé', 'taken'], ['ya la tome', 'taken'], ['me la tomé hace una hora', 'taken'], ['ya tomé la pastilla', 'taken'], ['me la tomé después del desayuno', 'taken'],
  ['no', 'no'], ['no es correcto', 'no'],
  ['sí', 'yes'], ['si', 'yes'], ['así es', 'yes'],
  ['dígame', 'goAhead'], ['ella habla', 'goAhead'],
  ['no me acuerdo', 'unsure'], ['creo que sí', 'unsure'],
  ['¿para qué sirve esta pastilla?', 'question'], ['¿puedo tomar café?', 'question'],
  // "¿Bueno?" is how many people answer the phone: never a yes.
  ['¿bueno?', 'unclear'], ['¿quién habla?', 'unclear'],
]);
