'use strict';
require('./helpers').intentSuite('zh', [
  ['吃了，但是头晕', 'unwell'], ['我不舒服', 'unwell'], ['胸口有點痛', 'unwell'],
  ['我吃了两片', 'doubleDose'], ['不小心又吃了', 'doubleDose'], ['我吃了2片', 'doubleDose'],
  ['不要再打电话了', 'optOut'], ['別再打了', 'optOut'],
  ['我想跟护士说话', 'wantPerson'], ['找醫生', 'wantPerson'],
  ['打错了', 'wrongPerson'], ['没有这个人', 'wrongPerson'],
  ['她不在家', 'someoneElse'], ['我是她女儿', 'someoneElse'],
  ['我好了，已经停药了', 'stopped'], ['我不吃了', 'stopped'],
  ['我还没吃饭', 'notEaten'], ['还没吃饭，二十分钟后再打', 'notEaten', 20],
  ['半小时后再打', 'later', 30], ['等一下', 'later'], ['我在忙', 'later'], ['十分钟后', 'later', 10], ['两个小时后', 'later', 90], ['20分鐘後', 'later', 20],
  ['还没吃', 'notTaken'], ['忘了', 'notTaken'], ['沒有吃', 'notTaken'], ['没吃', 'notTaken'],
  ['吃了', 'taken'], ['我已经吃了', 'taken'], ['吃過了', 'taken'], ['半小时前吃了', 'taken'], ['我 吃 了', 'taken'],
  ['不是', 'no'], ['不对', 'no'], ['不', 'no'],
  ['对', 'yes'], ['是的', 'yes'], ['沒錯', 'yes'], ['ok', 'yes'],
  ['请说', 'goAhead'], ['我就是', 'goAhead'], ['嗯', 'goAhead'],
  ['我不记得了', 'unsure'], ['好像吃了', 'unsure'],
  ['这是什么药', 'question'], ['可以吃水果吗', 'question'],
  // "Sorry" begins with the character for "right": never a yes.
  ['对不起', 'unclear'], ['對不起，你是誰', 'unclear'], ['喂', 'unclear'],
]);
