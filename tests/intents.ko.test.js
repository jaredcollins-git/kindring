'use strict';
require('./helpers').intentSuite('ko', [
  ['먹었는데 어지러워요', 'unwell'], ['머리가 아파요', 'unwell'], ['속이 안 좋아요', 'unwell'],
  ['두 알 먹었어요', 'doubleDose'], ['실수로 두 번 먹었어요', 'doubleDose'],
  ['전화하지 마세요', 'optOut'], ['더 이상 전화하지 마', 'optOut'],
  ['간호사랑 통화하고 싶어요', 'wantPerson'], ['의사 선생님 바꿔 주세요', 'wantPerson'],
  ['전화 잘못 거셨어요', 'wrongPerson'], ['그런 사람 없어요', 'wrongPerson'],
  ['엄마 지금 주무세요', 'someoneElse'], ['저는 딸이에요', 'someoneElse'],
  ['다 나아서 약을 끊었어요', 'stopped'], ['이제 안 먹어요', 'stopped'],
  ['아직 밥을 안 먹었어요', 'notEaten'], ['밥을 안 먹었어요, 20분 후에 전화 주세요', 'notEaten', 20],
  ['30분 후에 전화해 주세요', 'later', 30], ['지금 바빠요', 'later'], ['십오 분 뒤에요', 'later', 15], ['한 시간 후에요', 'later', 60], ['반 시간 후에', 'later', 30], ['이따가 전화 주세요', 'later'],
  ['안 먹었어요', 'notTaken'], ['아직이요', 'notTaken'], ['깜빡했어요', 'notTaken'], ['못 먹었어요', 'notTaken'],
  ['네, 먹었어요', 'taken'], ['약 먹었습니다', 'taken'], ['30분 전에 먹었어요', 'taken'],
  ['아니요', 'no'], ['안 맞아요', 'no'], ['아닙니다', 'no'],
  ['네', 'yes'], ['맞아요', 'yes'], ['네 맞습니다', 'yes'],
  // "괜찮아요" is "I am fine" and also "no, thank you": never a yes to a dose.
  ['괜찮아요', 'goAhead'], ['말씀하세요', 'goAhead'], ['통화 가능해요', 'goAhead'],
  ['기억이 안 나요', 'unsure'], ['먹은 것 같아요', 'unsure'],
  ['이거 무슨 약이에요', 'question'], ['커피랑 먹어도 돼요', 'question'],
  // An apartment is not a pain.
  ['아파트예요', 'unclear'], ['누구세요', 'unclear'], ['여보세요', 'unclear'],
]);
