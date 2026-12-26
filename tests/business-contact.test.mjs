import test from 'node:test';
import assert from 'node:assert/strict';
import { makeApp } from './helpers.mjs';
import { buildTrackView } from '../public/assets/track-view.mjs';
import { cleanSnapshot } from '../public/assets/saved.mjs';
import { storeFromEnv } from '../netlify/lib/store-from-env.mjs';

test('담당자의 공개 업무번호는 저장본에 남지 않고 배정 해제도 즉시 반영한다',async()=>{
  const app=makeApp();
  const {token,row}=await app.addTrack({shop:"mokgam",note:"다음 연락 예정 · 2026년 12월 26일 15:30"});
  await app.store.update(row.id,{business_line:"031-000-0000"});
  const read=async since=>(await app.call({op:"track_get",token,since})).body.track;
  const track=await read();
  assert.equal(track.contactPhone,"031-000-0000");
  assert.equal(buildTrackView(track,app.clock.now).contactTel,"tel:0310000000");
  assert.equal(cleanSnapshot(track).contactPhone,undefined);
  for(const value of [null,"tel:invalid","010--1111",42]){
    await app.store.update(row.id,{business_line:value});
    assert.equal((await read(track.updatedAt)).contactPhone,undefined);
  }
});

test('다른 지점과 견본에는 담당자의 직통 번호를 노출하지 않는다',async()=>{
  const app=makeApp();
  const {token,row}=await app.addTrack({shop:"geumi",kind:"wash"});
  await app.store.update(row.id,{business_line:"031-000-0000"});
  for(const key of [token,"sample"])assert.equal((await app.call({op:"track_get",token:key})).body.track.contactPhone,undefined);
});

test('공개 업무번호 조회는 명시적으로 켠 환경만 이용한다',async()=>{
  for(const opt of ["0","1"]){
    let target;
    const store=storeFromEnv({SUPABASE_URL:"https://example.test",SUPABASE_PUBLISHABLE_KEY:"test",TRACK_PUBLIC_CONTACTS:opt},
      {fetchImpl:async url=>{target=url;return new Response("[]");}}).store;
    await store.findByTokenHash("a".repeat(64));
    assert.equal(target.split("/").at(-1),opt==="1"?"app_track_with_contact":"app_track_by_hash");
  }
});

test("선택 함수가 설치되지 않았어도 기존 진행 상황은 조회한다",async()=>{
  const calls=[];
  const store=storeFromEnv({SUPABASE_URL:"https://example.test",SUPABASE_PUBLISHABLE_KEY:"test",TRACK_PUBLIC_CONTACTS:"1"},
    {fetchImpl:async url=>{calls.push(url.split("/").at(-1));return calls.length===1?new Response("",{status:404}):new Response('[{"kind":"repair"}]');}}).store;
  assert.deepEqual(await store.findByTokenHash("a".repeat(64)),{kind:"repair"});
  assert.deepEqual(calls,["app_track_with_contact","app_track_by_hash"]);
});
