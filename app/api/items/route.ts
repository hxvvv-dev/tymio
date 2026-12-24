import {guard,saveItem,deleteItem} from '@/lib/tempo-server';
export async function POST(req:Request){return guard(req,async u=>{const b=await req.json() as any;return saveItem(u.userId,b.item,b.allowConflict===true);});}
export async function DELETE(req:Request){return guard(req,async u=>{const b=await req.json() as any;return deleteItem(u.userId,String(b.id),Number(b.version));});}
