'use strict';
require('./helpers').intentSuite('vi', [
  ['uống rồi nhưng bị chóng mặt', 'unwell'], ['tôi buồn nôn', 'unwell'], ['tôi bị đau bụng', 'unwell'],
  ['tôi lỡ uống hai viên', 'doubleDose'], ['uống nhầm rồi', 'doubleDose'],
  ['đừng gọi nữa', 'optOut'], ['tôi không muốn nhận cuộc gọi', 'optOut'],
  ['cho tôi gặp y tá', 'wantPerson'], ['tôi muốn hỏi bác sĩ', 'wantPerson'],
  ['nhầm số rồi', 'wrongPerson'], ['gọi lộn rồi', 'wrongPerson'],
  ['ba tôi đang ngủ', 'someoneElse'], ['không có ở nhà', 'someoneElse'],
  ['tôi khỏe rồi nên ngưng uống', 'stopped'], ['tôi không uống nữa', 'stopped'],
  ['tôi chưa ăn cơm', 'notEaten'], ['chưa ăn, 20 phút nữa gọi lại', 'notEaten', 20],
  ['nửa tiếng nữa', 'later', 30], ['tôi đang bận', 'later'], ['mười lăm phút nữa', 'later', 15], ['lát nữa gọi lại', 'later'], ['một tiếng nữa', 'later', 60],
  ['chưa uống', 'notTaken'], ['tôi quên rồi', 'notTaken'], ['chưa', 'notTaken'], ['tôi không có uống', 'notTaken'],
  ['tôi uống rồi', 'taken'], ['dạ uống rồi ạ', 'taken'], ['tôi đã uống thuốc', 'taken'], ['tôi đã uống 10 phút trước', 'taken'],
  ['không', 'no'], ['không phải', 'no'], ['sai rồi', 'no'],
  ['đúng rồi', 'yes'], ['vâng', 'yes'], ['dạ phải', 'yes'], ['có', 'yes'],
  // "Dạ" opens a polite sentence and can mean "pardon?": never a yes to a dose.
  ['dạ', 'goAhead'], ['tôi nghe đây', 'goAhead'],
  ['tôi không nhớ', 'unsure'], ['hình như uống rồi', 'unsure'],
  ['thuốc này là gì', 'question'], ['uống với cà phê có sao không', 'question'],
  ['ai vậy', 'unclear'], ['a lô', 'unclear'],
]);
