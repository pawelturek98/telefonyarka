import {pool} from '../db.mjs';
import {hashPassword} from '../security.mjs';
const accounts={owner:['Właściciel','owner'],anna:['Anna','employee'],beata:['Beata','employee']};
const username=process.argv[2];
try{
 if(!accounts[username]) throw new Error('Użycie: npm run account -- owner|anna|beata. Hasło podaj na standardowym wejściu.');
 let password='';for await(const chunk of process.stdin){password+=chunk;if(password.length>1024)throw new Error('Za długie hasło');}password=password.replace(/\r?\n$/,'');
 if(password.length<12||password.length>128)throw new Error('Hasło musi mieć 12–128 znaków.');
 const [name,role]=accounts[username];const hash=await hashPassword(password);
 const c=await pool.connect();try{await c.query('BEGIN');const r=await c.query('INSERT INTO users(username,name,role,password_hash) VALUES($1,$2,$3,$4) ON CONFLICT(username) DO UPDATE SET password_hash=$4 RETURNING id',[username,name,role,hash]);await c.query('DELETE FROM sessions WHERE user_id=$1',[r.rows[0].id]);await c.query('DELETE FROM login_attempts WHERE username=$1',[username]);await c.query('COMMIT');}catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 console.log('Konto zapisane. Poprzednie sesje wylogowano.');
}finally{await pool.end();}
