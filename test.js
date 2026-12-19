const {test} = require('node:test')
const assert = require('node:assert/strict')
const {classify,palette} = require('./models')
const examples = {Access:'password login',Billing:'refund invoice'}
test('case and punctuation',()=>{
  const result = classify(examples,'REFUND!')
  assert.equal(result[0].label,'Billing')
  assert.equal(result[0].share+result[1].share,1)
})
test('unknown words',()=>assert.deepEqual(classify(examples,'xyz'),[]))
test('new vocabulary',()=>assert.equal(classify({...examples,Access:'xyz'},'xyz')[0].label,'Access'))
const red = [255,0,0]
test('solid color',()=>assert.deepEqual(palette([red,red],8),[{hex:'#ff0000',share:1}]))
test('frequency',()=>assert.equal(palette([red,red,[0,0,0]],2)[0].share,2/3))
test('mean',()=>assert.equal(palette([red,[0,0,0]],1)[0].hex,'#800000'))
test('transparent image',()=>assert.deepEqual(palette([],3),[]))
