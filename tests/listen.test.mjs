import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {playlist,makeRecording} from '../public/playlist.js';
import {speak} from '../public/voice.js';

const bank=[
 {word:'abound',starred:true,synonyms:['overflow','Proliferate'],en:'to be plentiful'},
 {word:'proliferate',synonyms:[],en:'to increase rapidly; to multiply'}
];
test('playlists use saved synonyms outside a selected group, otherwise a short definition',()=>{
 assert.deepEqual(playlist(bank,'1'),[{word:'abound',meaning:'proliferate'}]);
 assert.deepEqual(playlist(bank,'stars'),playlist(bank,'1'));
 assert.deepEqual(playlist(bank,'',['proliferate','removed']).map(t=>t.meaning),['to increase rapidly','proliferate']);
 assert.deepEqual(playlist(bank,'34'),[]);
});
test('English voice produces playable PCM with accurate seek offsets and inter-word silence',async()=>{
 const module=new WebAssembly.Module(gunzipSync(readFileSync('public/flite.bin')));
 const wav=speak(module,'Abound. Proliferate.');
 assert.equal(new DataView(wav.buffer).getUint32(24,true),16000);
 const clip=new Blob([wav.slice(44)]);
 const {blob,offsets}=makeRecording([clip,clip]);
 const bytes=Buffer.from(await blob.arrayBuffer());
 assert.equal(bytes.readUInt32LE(40),bytes.length-44);
 assert.equal(offsets[1],clip.size/32000+1.25);
 assert.ok(bytes.subarray(44,44+clip.size).some(v=>v));
 assert.ok(bytes.subarray(44+clip.size,44+clip.size+40000).every(v=>!v));
});
