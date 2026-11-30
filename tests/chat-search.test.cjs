const {test}=require('node:test');
const assert=require('node:assert/strict');
const {matches}=require('../docs/chat-search.js');
test('literal case-insensitive matches and positions',()=>{
 assert.deepEqual(matches('Echo echo ECHO','echo'),[{start:0,end:4},{start:5,end:9},{start:10,end:14}]);
 assert.deepEqual(matches('a+b a.b a+b','a+b'),[{start:0,end:3},{start:8,end:11}]);
 assert.deepEqual(matches('A [word] and [word]','[word]'),[{start:2,end:8},{start:13,end:19}]);
});
test('empty and unmatched query',()=>{assert.deepEqual(matches('hello',' '),[]);assert.deepEqual(matches('hello','xyz'),[]);});
test('literal phrases and Unicode',()=>{
 assert.deepEqual(matches('First Echo match','echo match'),[{start:6,end:16}]);
 assert.deepEqual(matches('Écho ÉCHO','écho'),[{start:0,end:4},{start:5,end:9}]);
});
