import {supabaseDataEnabled,supabaseCommand} from '@/lib/supabase/data';
import {db,guard,ApiError} from '@/lib/tempo-server';
import {z} from 'zod';
import {defaultSettings} from '@/lib/tempo-types';
const color=z.string().regex(/^#[0-9a-f]{6}$/i);
const schema=z.object({name:z.string().trim().min(1).max(80),timezone:z.string().max(80).refine(v=>{try{new Intl.DateTimeFormat('fr',{timeZone:v});return true;}catch{return false;}}),autonomy:z.enum(['assisted','personal']),workStart:z.number().int().min(0).max(23),workEnd:z.number().int().min(1).max(24),voice:z.boolean(),categories:z.array(z.object({id:z.string().min(1).max(60),name:z.string().trim().min(1).max(40),color,bg:color})).min(1).max(30)}).refine(s=>s.workStart<s.workEnd&&new Set(s.categories.map(c=>c.id)).size===s.categories.length);
export async function POST(req:Request){return guard(req,async u=>{const parsed=schema.safeParse({...defaultSettings,...await req.json() as object});if(!parsed.success)throw new ApiError(400,'Vérifiez les horaires, le nom et les catégories de vos préférences.');const s=parsed.data;if(supabaseDataEnabled())return supabaseCommand('settings',s);await db().prepare('UPDATE profiles SET name=?,settings=? WHERE id=?').bind(s.name,JSON.stringify(s),u.userId).run();return {settings:s};});}
