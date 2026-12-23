import {randomBytes,scrypt as scryptCallback,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(scryptCallback);
export async function hashPassword(password){const salt=randomBytes(16).toString('hex');const key=await scrypt(password,salt,64);return salt+':'+key.toString('hex');}
export async function verifyPassword(password,encoded){const [salt,hex]=encoded.split(':');const key=await scrypt(password,salt,64);const saved=Buffer.from(hex,'hex');return saved.length===key.length&&timingSafeEqual(saved,key);}
export const tokenHash=token=>createHash('sha256').update(token).digest('hex');
export const canRead=(user,ownerId)=>user.role==='owner'||user.id===ownerId;
