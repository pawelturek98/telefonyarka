import {test} from 'node:test';import assert from 'node:assert/strict';import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';import {hashPassword} from '../security.mjs';
const url=process.env.TEST_DATABASE_URL;
test('PostgreSQL: logowanie, wspólne rozmowy, autor, raport, restart, wylogowanie', {skip:!url},async()=>{
 if(!new URL(url).pathname.endsWith('_test'))throw new Error('Test wymaga osobnej bazy z końcówką _test');
 process.env.DATABASE_URL=url;const {pool,migrate}=await import('../db.mjs');await migrate();await migrate();
 const suffix=Date.now();const password='Integration-test-123!';
 await pool.query('TRUNCATE calls,sessions,login_attempts,users RESTART IDENTITY CASCADE');
 for(const [username,name,role] of [['anna','Anna','employee'],['beata','Beata','employee'],['owner','Właściciel','owner']]) await pool.query('INSERT INTO users(username,name,role,password_hash) VALUES($1,$2,$3,$4)',[username,name,role,await hashPassword(password)]);
 const origin='http://127.0.0.1:33219';let child;
 async function start(){child=spawn(process.execPath,['server.mjs'],{env:{...process.env,DATABASE_URL:url,HOST:'127.0.0.1',PORT:'33219',APP_ORIGIN:origin,COOKIE_SECURE:'false'},stdio:'pipe'});let errors='';child.stderr.on('data',x=>errors+=x);for(let n=0;n<50;n++){try{if((await fetch(origin+'/health')).ok)return;}catch{}await delay(100);}throw new Error(errors||'Serwer nie wystartował');}
 async function stop(){if(child&&child.exitCode===null){const done=new Promise(r=>child.once('exit',r));child.kill();await done;}}
 async function req(path,method='GET',body,cookie,source=origin){const r=await fetch(origin+path,{method,headers:{'Content-Type':'application/json',Origin:source,...(cookie?{Cookie:cookie}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};}
 try{await start();assert.equal((await req('/api/calls')).status,401);
 assert.equal((await req('/api/login','POST',{username:'anna',password:'incorrect'})).status,401);
 const a=await req('/api/login','POST',{username:'anna',password});const b=await req('/api/login','POST',{username:'beata',password});const o=await req('/api/login','POST',{username:'owner',password});assert.equal(a.status,200);
 const sample={date:'2026-12-20T10:00',employee:'Beata',direction:'Wychodzące',phone:'500 123 456',category:'Konserwacja',device:'Kocioł gazowy',purpose:'Obsługa zgłoszenia',contact:'Odebrano',result:'Umówiono wizytę',note:String(suffix)};
 const saved=await req('/api/calls','POST',sample,a.cookie);assert.equal(saved.status,201);assert.equal(saved.data.employee,'Anna');
 const seenByBeata=await req('/api/calls','GET',null,b.cookie);
 assert.equal(seenByBeata.status,200);assert.equal(seenByBeata.data[0].id,saved.data.id);assert.equal(seenByBeata.data[0].employee,'Anna');
 const savedByBeata=await req('/api/calls','POST',{...sample,employee:'Anna',phone:'600 987 654'},b.cookie);
 assert.equal(savedByBeata.status,201);assert.equal(savedByBeata.data.employee,'Beata');
 for(const session of [a,b,o]){
 const list=await req('/api/calls','GET',null,session.cookie);assert.equal(list.status,200);
 assert.deepEqual(new Set(list.data.map(c=>c.id)),new Set([saved.data.id,savedByBeata.data.id]));
 assert.equal(list.data.find(c=>c.phone==='600 987 654').employee,'Beata');
 }
 assert.equal((await req('/api/report')).status,401);
 assert.equal((await req('/api/report','GET',null,b.cookie)).status,403);
 assert.equal((await req('/api/report','GET',null,a.cookie)).status,403);
 assert.equal((await req('/api/report','GET',null,o.cookie)).data.length,2);
 assert.equal((await req('/api/calls','POST',sample,a.cookie,'https://other.invalid')).status,403);
 assert.equal((await req('/api/calls','POST',{...sample,result:'Odmowa klienta'},a.cookie)).status,400);
 await stop();await start();for(const session of [a,b]) assert.deepEqual(new Set((await req('/api/calls','GET',null,session.cookie)).data.map(c=>c.id)),new Set([saved.data.id,savedByBeata.data.id]));
 await req('/api/logout','POST',{},a.cookie);assert.equal((await req('/api/calls','GET',null,a.cookie)).status,401);
 }finally{await stop();await pool.end();}
});
