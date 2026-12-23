import {pool,migrate} from '../db.mjs';
try{await migrate();console.log('Schemat bazy gotowy. Utwórz konta poleceniem npm run account.');}finally{await pool.end();}
