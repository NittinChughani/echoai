const {test}=require('node:test');
const assert=require('node:assert/strict');
const titles=require('../docs/chat-titles.js');
test('local naming removes question boilerplate and keeps short topic',()=>{
 assert.equal(titles.local('Can you explain recursion?'),'Recursion');
 assert.equal(titles.local('Hello!'),'Greetings');
 assert.equal(titles.local('Explain the selected material.',['notes.pdf']),'File analysis');
 assert.equal(titles.local('Original question'),'Original question');
 assert.ok(titles.local('Please explain '+('very long topic '.repeat(20))).length<=60);
});
test('title output is bounded plain text, not markup or commentary',()=>{
 assert.equal(titles.validate('"Python Loop Basics"'),'Python Loop Basics');
 assert.equal(titles.validate('Title: Database Design.'),'Database Design');
 for(const value of ['<img src=x>','line 1\nline 2','I cannot do that','a '.repeat(40),'https://example.com','**Title**',''])assert.equal(titles.validate(value),null);
});
test('title request is separate, Quick and bounded',()=>{
 const data=titles.request('x'.repeat(5000),'y'.repeat(5000));
 assert.equal(data.mode,'quick');assert.ok(data.instructions.startsWith(titles.prefix));assert.equal(data.messages.length,1);
 assert.ok(data.messages[0].content.length<2000);
});
