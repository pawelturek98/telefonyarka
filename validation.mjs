import {readFileSync} from 'node:fs';
const choices=JSON.parse(readFileSync(new URL('./choices.json',import.meta.url)));
export function validDate(value){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return false;const d=new Date(value+'Z');return !isNaN(d)&&d.toISOString().slice(0,16)===value;}
export function validateCall(input){
 if(!input||typeof input!=='object')throw new Error('Nieprawidłowy wpis');const out={};
 for(const field of ['date','direction','employee','phone','category','device','purpose','contact','result','reason','callback','callbackStatus','note']){if(input[field]!=null&&typeof input[field]!=='string')throw new Error('Nieprawidłowe pole: '+field);out[field]=(input[field]||'').trim();}
 if(!validDate(out.date))throw new Error('Nieprawidłowa data');
 if(!/\d/.test(out.phone)||out.phone.length>40)throw new Error('Nieprawidłowy numer telefonu');
 if(out.note.length>2000)throw new Error('Uwagi są za długie');
 for(const field of ['direction','employee','category','device','purpose','contact','result'])if(!choices[field].includes(out[field]))throw new Error('Wybierz: '+field);
 if(out.contact!=='Odebrano'&&!['Brak kontaktu','Do ponownego kontaktu'].includes(out.result))throw new Error('Bez odebrania wybierz brak kontaktu lub ponowny kontakt');
 if(out.contact==='Odebrano'&&out.result==='Brak kontaktu')throw new Error('Po odebraniu wybierz wynik rozmowy');
 if(['Odmowa klienta','Odmowa biura'].includes(out.result)){if(!choices.reason.includes(out.reason))throw new Error('Wybierz powód odmowy');}else out.reason='';
 if(out.result==='Do ponownego kontaktu'){if(!validDate(out.callback)||!choices.callbackStatus.includes(out.callbackStatus))throw new Error('Uzupełnij termin i status oddzwonienia');}else{out.callback='';out.callbackStatus='';}
 return out;
}
