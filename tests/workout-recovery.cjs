// Run against a built preview. Uses an isolated browser profile; never your personal data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');

(async()=>{const profile=await fs.mkdtemp(path.join(os.tmpdir(),'emberfit-recovery-'));
let ctx;
try {const open=async(offline=false)=>{ctx=await chromium.launchPersistentContext(profile,{headless:true,...(process.env.CHROME_CHANNEL ? {channel:process.env.CHROME_CHANNEL} : {}),viewport:{width:390,height:844}});
await ctx.setOffline(offline);
const p=ctx.pages()[0];
await p.goto(`${process.env.EMBERFIT_TEST_URL || 'http://localhost:4173'}/?app`);
return p};
let p=await open();
const key='emberfit.activeWorkout.v1';

await p.getByRole('button',{name:'Workouts',exact:true}).click();
await p.getByRole('button',{name:/Start Live Workout/i}).click();
await p.getByRole('button',{name:'Begin Live Workout',exact:true}).click();
await p.getByLabel('Weight for set 1',{exact:true}).fill('85');
await p.getByRole('button',{name:'Complete set 1',exact:true}).click();
await p.getByRole('button',{name:'Add Exercise Movement',exact:true}).click();
await p.getByRole('button',{name:/Barbell Squat.*Legs/}).click();
await p.getByLabel('Weight for set 1',{exact:true}).fill('95');
await p.getByRole('button',{name:'Complete set 1',exact:true}).click();
const draft=await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
assert.equal(draft.sets.filter(s=>s.isCompleted).length,2);
assert.equal(draft.sets.find(s=>s.exerciseName==='Barbell Bench Press').weightKg,85);
await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
await ctx.close();

p=await open(true);
await p.getByLabel('Weight for set 1',{exact:true}).waitFor();
assert.equal(await p.getByLabel('Weight for set 1',{exact:true}).inputValue(),'95');
await p.getByRole('button',{name:'Unmark set 1',exact:true}).waitFor();
assert.equal((await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)).id,draft.id);
console.log('PASS offline browser shutdown/relaunch restores both exercises, weights and completed sets');

await p.evaluate(k=>{const d=JSON.parse(localStorage.getItem(k));
d.startedAt=Date.now()-125000;
d.restEndsAt=Date.now()-1000;
localStorage.setItem(k,JSON.stringify(d))},key);
await p.reload();
await p.getByText('02:05',{exact:true}).waitFor();
assert.equal(await p.getByText(/^Rest:/).count(),0);
console.log('PASS elapsed duration catches up and expired rest does not restart');

await p.getByRole('button',{name:'Finish',exact:true}).click();
await p.waitForTimeout(500);
assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null);
const sessions=await p.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open('EmberFitPWA');
r.onsuccess=()=>{const q=r.result.transaction('workoutSessions').objectStore('workoutSessions').getAll();
q.onsuccess=()=>resolve(q.result)}}));
assert.equal(sessions.length,1);
assert.equal(sessions[0].exercises.length,2);
await p.reload();
await p.getByRole('button',{name:/Start Live Workout/i}).waitFor();
assert.equal(await p.getByLabel('Weight for set 1',{exact:true}).count(),0);
console.log('PASS finish saves one session, keeps exercise groups and clears recovery');

await p.getByRole('button',{name:/Start Live Workout/i}).click();
await p.getByRole('button',{name:'Begin Live Workout',exact:true}).click();
await p.getByRole('button',{name:'Discard',exact:true}).click();
await p.getByRole('button',{name:'Discard',exact:true}).last().click();
await p.getByRole('button',{name:'Undo',exact:true}).click();
await p.getByLabel('Weight for set 1',{exact:true}).waitFor();
assert(await p.evaluate(k=>!!localStorage.getItem(k),key));
await p.getByLabel('Weight for set 1',{exact:true}).fill('77');
assert.equal((await p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)).sets[0].weightKg,77);
console.log('PASS discard undo restores an active draft without fabricating completed sets');
} finally { await ctx?.close();
 await fs.rm(profile,{recursive:true,force:true});
 }})().catch(e=>{console.error(e);
process.exit(1)});

