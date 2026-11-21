import assert from 'node:assert/strict'
import {test} from 'node:test'
import {lineupImages,concertImage,croppedShare} from '../src/artistImages.ts'
import {decodeWorkspace} from '../src/domain.ts'
const A='0198a000-0000-7000-8000-000000000001'
const B='0198a000-0000-7000-8000-000000000002'
const concert={artists:['One','Two'],catalog:{artistIds:[A,B]}}
test('lineup images follow the concert artist order and tolerate missing artists',()=>{
 assert.deepEqual(lineupImages(concert,[{id:B,imageUrl:'https://x.test/b.jpg'}]),[null,'https://x.test/b.jpg'])
 assert.equal(concertImage(concert,[{id:A,imageUrl:'https://x.test/a.jpg'},{id:B,imageUrl:'https://x.test/b.jpg'}]),'https://x.test/a.jpg')
 assert.equal(concertImage({artists:['One']},undefined),null)
})
test('workspace decoding rejects artist images that are not https urls',()=>{
 const decode=artists=>decodeWorkspace(JSON.stringify({version:1,concerts:[],venues:[],artists}))
 assert.deepEqual(decode([{id:A,imageUrl:'https://x.test/a.jpg'},{id:B,imageUrl:null}]).artists,[{id:A,imageUrl:'https://x.test/a.jpg'},{id:B,imageUrl:null}])
 assert.equal(decode([{id:A,imageUrl:'javascript:alert(1)'}]),null)
})
test('cropped share is how much of the image a cover fit would cut away',()=>{
 assert.equal(croppedShare(2,2),0)
 assert.equal(croppedShare(1,2),0.5)
 assert.equal(croppedShare(4,2),0.5)
 assert.ok(croppedShare(0.65,3.4)>0.3)
 assert.ok(croppedShare(1.33,1.1)<0.3)
})
