import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomBytes,randomUUID} from 'node:crypto';
import {pool} from './db.mjs';
import {verifyPassword,hashPassword,tokenHash} from './security.mjs';
import {validateCall} from './validation.mjs';
const origin=process.env.APP_ORIGIN;if(!origin||new URL(origin).origin!==origin)throw new Error('APP_ORIGIN musi być dokładnym adresem bez końcowego ukośnika');
const secure=process.env.COOKIE_SECURE!=='false';
if(!secure && !['localhost','127.0.0.1'].includes(new URL(origin).hostname))throw new Error('HTTP dozwolone tylko lokalnie. Wdrożenie wymaga HTTPS.');
const cookieName='imont_calls_session';
const dummy=await hashPassword(randomBytes(32).toString('hex'));
const files={'/':['index.html','text/html; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8']};
function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body));}
async function body(req){let data='';for await(const chunk of req){data+=chunk;if(Buffer.byteLength(data)>16000){const e=new Error('Za duże żądanie');e.status=413;throw e;}}try{return JSON.parse(data);}catch{const e=new Error('Nieprawidłowy JSON');e.status=400;throw e;}}
const cookie=(token,age)=>`${cookieName}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${secure?'; Secure':''}`;
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
 try{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(req.method==='GET'&&files[pathname]){const [file,type]=files[pathname];res.setHeader('Content-Type',type);res.end(await readFile(new URL('./public/'+file,import.meta.url)));return;}
 if(req.method==='GET'&&pathname==='/health'){await pool.query('SELECT 1');json(res,200,{status:'ok'});return;}
 if(!['GET','HEAD'].includes(req.method) && (req.headers.origin!==origin||!req.headers['content-type']?.startsWith('application/json'))){json(res,403,{error:'Niedozwolone źródło żądania'});return;}
 if(req.method==='POST'&&pathname==='/api/login'){
 const input=await body(req);const username=typeof input.username==='string'?input.username.toLowerCase().trim():'';const password=input.password;
 if(!['owner','anna','beata'].includes(username)||typeof password!=='string'||password.length>128){json(res,401,{error:'Nieprawidłowy login lub hasło'});return;}
 const attempt=await pool.query(`INSERT INTO login_attempts(username,attempts,window_start) VALUES($1,1,now()) ON CONFLICT(username) DO UPDATE SET attempts=CASE WHEN login_attempts.window_start<now()-interval '15 minutes' THEN 1 ELSE login_attempts.attempts+1 END,window_start=CASE WHEN login_attempts.window_start<now()-interval '15 minutes' THEN now() ELSE login_attempts.window_start END RETURNING attempts`,[username]);
 if(attempt.rows[0].attempts>10){json(res,429,{error:'Zbyt wiele prób. Spróbuj za 15 minut.'});return;}
 const result=await pool.query('SELECT * FROM users WHERE username=$1',[username]);const user=result.rows[0];
 const ok=await verifyPassword(password,user?.password_hash||dummy);
 if(!user||!ok){json(res,401,{error:'Nieprawidłowy login lub hasło'});return;}
 await pool.query('DELETE FROM login_attempts WHERE username=$1',[username]);await pool.query('DELETE FROM sessions WHERE expires_at<now()');
 const token=randomBytes(32).toString('hex');await pool.query("INSERT INTO sessions(token,user_id,expires_at) VALUES($1,$2,now()+interval '8 hours')",[tokenHash(token),user.id]);
 res.setHeader('Set-Cookie',cookie(token,28800));json(res,200,{ok:true});return;
 }
 const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1)||'';
 const result=await pool.query('SELECT u.id,u.username,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=$1 AND s.expires_at>now()',[tokenHash(token)]);const user=result.rows[0];
 if(!user){json(res,401,{error:'Zaloguj się ponownie'});return;}
 if(req.method==='GET'&&pathname==='/api/me'){json(res,200,user);return;}
 if(req.method==='POST'&&pathname==='/api/logout'){await pool.query('DELETE FROM sessions WHERE token=$1',[tokenHash(token)]);res.setHeader('Set-Cookie',cookie('',0));json(res,200,{ok:true});return;}
 if(req.method==='GET'&&(pathname==='/api/calls'||pathname==='/api/report')){
 if(pathname==='/api/report'&&user.role!=='owner'){json(res,403,{error:'Raport tylko dla właściciela'});return;}
 const rows=await pool.query('SELECT id,data FROM calls ORDER BY created_at DESC');json(res,200,rows.rows.map(r=>({...r.data,id:r.id})));return;
 }
 if(req.method==='POST'&&pathname==='/api/calls'){
 const input=await body(req);if(user.role!=='owner')input.employee=user.name;
 let call;try{call=validateCall(input);}catch(e){json(res,400,{error:e.message});return;}
 const target=await pool.query("SELECT id FROM users WHERE name=$1 AND role='employee'",[call.employee]);if(!target.rowCount){json(res,400,{error:'Brak konta pracownika'});return;}
 const id=randomUUID();await pool.query('INSERT INTO calls(id,user_id,data) VALUES($1,$2,$3)',[id,target.rows[0].id,call]);json(res,201,{...call,id});return;
 }
 json(res,404,{error:'Nie znaleziono'});
 }catch(e){console.error('Błąd żądania:',e.code||e.name);json(res,e.status||500,{error:e.status?e.message:'Błąd serwera. Spróbuj ponownie.'});}
});
await pool.query('SELECT version FROM schema_versions WHERE version=1');
server.listen(Number(process.env.PORT||3201),process.env.HOST||'127.0.0.1',()=>console.log('Rejestr rozmów uruchomiony'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(async()=>{await pool.end();process.exit(0);}));
