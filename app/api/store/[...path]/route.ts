import {env} from "cloudflare:workers";
import {getChatGPTUser} from "../../../chatgpt-auth";
import {catalog} from "../../../../lib/catalog";
export const dynamic="force-dynamic";
type User={id:string;email:string;name:string;role:string};
const j=(body:unknown,status=200,headers?:HeadersInit)=>Response.json(body,{status,headers:{"Cache-Control":"no-store",...headers}});
const fail=(message:string,status=400)=>j({error:message},status);
const db=()=>{if(!env.DB)throw Error("Database unavailable");return env.DB};
const secret=()=>{if(!env.JWT_SECRET)throw Error("JWT signing secret not configured");return env.JWT_SECRET};
const enc=new TextEncoder();
const b64=(bytes:Uint8Array)=>btoa(String.fromCharCode(...bytes)).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const decode=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
async function key(){return crypto.subtle.importKey("raw",enc.encode(secret()),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"])}
async function token(u:User){const data=b64(enc.encode(JSON.stringify({alg:"HS256",typ:"JWT"})))+"."+b64(enc.encode(JSON.stringify({sub:u.id,role:u.role,iss:"nook-co",aud:"nook-store",iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600})));return data+"."+b64(new Uint8Array(await crypto.subtle.sign("HMAC",await key(),enc.encode(data))))}
async function verify(t:string){try{let [h,p,s,...rest]=t.split(".");if(!h||!p||!s||rest.length)return null;const header=JSON.parse(new TextDecoder().decode(decode(h)));if(header.alg!=="HS256")return null;if(!await crypto.subtle.verify("HMAC",await key(),decode(s),enc.encode(h+"."+p)))return null;const claims=JSON.parse(new TextDecoder().decode(decode(p)));if(claims.iss!=="nook-co"||claims.aud!=="nook-store"||typeof claims.exp!=="number"||claims.exp<=Date.now()/1000||typeof claims.sub!=="string")return null;return claims}catch{return null}}
async function identity(){const auth=await getChatGPTUser();if(!auth)return null;const d=db();const now=new Date().toISOString();await d.prepare("INSERT OR IGNORE INTO users (id,email,name,role,created_at) VALUES (?,?,?,CASE WHEN NOT EXISTS (SELECT 1 FROM users) THEN 'admin' ELSE 'customer' END,?)").bind(auth.userId,auth.email,auth.displayName,now).run();return await d.prepare("SELECT id,email,name,role FROM users WHERE id=?").bind(auth.userId).first<User>()}
async function authorized(req:Request){const u=await getChatGPTUser();if(!u)return null;const t=req.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];if(!t)return null;const c=await verify(t);if(!c||c.sub!==u.userId)return null;const stored=await db().prepare("SELECT id,email,name,role FROM users WHERE id=?").bind(c.sub).first<User>();return stored&&c.role===stored.role?stored:null}
async function seeds(){const d=db();if(await d.prepare("SELECT id FROM products LIMIT 1").first())return;await d.batch(catalog.map(p=>d.prepare("INSERT OR IGNORE INTO products (id,name,category,description,price,stock,image,image_url,active,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)").bind(p.id,p.name,p.category,p.description,p.price,p.stock,p.image,p.image_url,1,p.created_at)))}
function clean(x:unknown,max=200){return typeof x==="string"?x.trim().slice(0,max):""}
const validStatus=["Pending","Processing","Shipped","Delivered","Cancelled"];
async function handle(req:Request){
 const parts=new URL(req.url).pathname.split("/").filter(Boolean).slice(2), path=parts[0], id=parts[1], method=req.method;
 if(method==="POST"||method==="PUT"||method==="PATCH"||method==="DELETE"){const origin=req.headers.get("origin");if(origin&&origin!==new URL(req.url).origin)return fail("Invalid request origin",403)}
 if(path==="session"&&method==="GET"){const u=await identity();return u?j({user:u,token:await token(u)}):j({user:null,token:null})}
 if(path==="products"&&method==="GET"){await seeds();return j({products:(await db().prepare("SELECT * FROM products WHERE active=1 ORDER BY created_at,id").all()).results})}
 // All other endpoints require an unexpired, signed JWT bound to the platform identity.
 const u=await authorized(req);if(!u)return fail("Sign in to continue",401);
 const d=db();
 if(path==="orders"&&method==="GET"){const rows=(await d.prepare("SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC").bind(u.id).all()).results;return j({orders:await withItems(rows)})}
 if(path==="orders"&&method==="POST"){
 const body=await req.json() as any;const items=body.items;const name=clean(body.name),address=clean(body.address,400),city=clean(body.city),postal=clean(body.postal,40),country=clean(body.country),phone=clean(body.phone,40);
 if(!name||!address||!city||!postal||!country)return fail("Please complete the shipping address.");
 if(!Array.isArray(items)||!items.length||items.length>50)return fail("Your bag is empty or invalid.");
 const merged=new Map<string,number>();for(const item of items){if(typeof item.id!=="string"||!Number.isInteger(item.quantity)||item.quantity<1||item.quantity>99)return fail("Invalid item quantity");merged.set(item.id,(merged.get(item.id)||0)+item.quantity)}
 const lines:any[]=[];let subtotal=0;for(const [pid,qty] of merged){const p=await d.prepare("SELECT * FROM products WHERE id=? AND active=1").bind(pid).first<any>();if(!p||qty>99||p.stock<qty)return fail("An item is unavailable or exceeds stock. Please update your bag.",409);lines.push({id:p.id,name:p.name,price:p.price,quantity:qty});subtotal+=p.price*qty}
 const shipping=subtotal>=7500?0:699,total=subtotal+shipping,orderId=crypto.randomUUID(),created=new Date().toISOString();
 const statements=[d.prepare("INSERT INTO orders (id,user_id,name,email,address,city,postal,country,phone,subtotal,shipping,total,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(orderId,u.id,name,u.email,address,city,postal,country,phone,subtotal,shipping,total,"Pending",created)];
 for(const line of lines){statements.push(d.prepare("UPDATE products SET stock=CASE WHEN active=1 THEN stock-? ELSE -1 END WHERE id=?").bind(line.quantity,line.id));statements.push(d.prepare("INSERT INTO order_items (id,order_id,product_id,name,price,quantity) VALUES (?,?,?,?,?,?)").bind(crypto.randomUUID(),orderId,line.id,line.name,line.price,line.quantity))}
 try{await d.batch(statements)}catch{return fail("Inventory changed or order could not be saved. Refresh your bag and try again.",409)}
 return j({order:{id:orderId,total,status:"Pending",created_at:created,items:lines}},201);
 }
 if(path!=="admin")return fail("Not found",404);
 if(u.role!=="admin")return fail("Administrator access required",403);
 const section=id, itemId=parts[2];
 if(method==="GET"&&section==="products"){await seeds();return j({products:(await d.prepare("SELECT * FROM products ORDER BY created_at,id").all()).results})}
 if(method==="GET"&&section==="orders"){return j({orders:await withItems((await d.prepare("SELECT * FROM orders ORDER BY created_at DESC").all()).results)})}
 if(section==="products"&&(method==="POST"||method==="PUT")){
 const body=await req.json() as any;const name=clean(body.name),category=clean(body.category,80),description=clean(body.description,1500),price=Number(body.price),stock=Number(body.stock),image=Number(body.image),imageUrl=clean(body.image_url,1000);
 if(!name||!category||!description||!Number.isInteger(price)||price<0||price>100000000||!Number.isInteger(stock)||stock<0||stock>100000||!Number.isInteger(image)||image<0||image>5||(imageUrl&&!/^https:\/\//i.test(imageUrl)))return fail("Please enter valid product details.");
 if(method==="POST"){const pid=crypto.randomUUID();await d.prepare("INSERT INTO products (id,name,category,description,price,stock,image,image_url,active,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)").bind(pid,name,category,description,price,stock,image,imageUrl,1,new Date().toISOString()).run();return j({id:pid},201)}
 if(!itemId)return fail("Product required");const result=await d.prepare("UPDATE products SET name=?,category=?,description=?,price=?,stock=?,image=?,image_url=?,active=? WHERE id=?").bind(name,category,description,price,stock,image,imageUrl,body.active===0?0:1,itemId).run();return result.meta.changes?j({ok:true}):fail("Product not found",404)
 }
 if(section==="products"&&method==="DELETE"&&itemId){await d.prepare("UPDATE products SET active=0 WHERE id=?").bind(itemId).run();return j({ok:true})}
 if(section==="orders"&&method==="PATCH"&&itemId){
 const body=await req.json() as any;const status=body.status;if(!validStatus.includes(status))return fail("Invalid status");
 const order=await d.prepare("SELECT status FROM orders WHERE id=?").bind(itemId).first<any>();if(!order)return fail("Order not found",404);
 if(order.status==="Cancelled"&&status!=="Cancelled")return fail("Cancelled orders cannot be reopened");
 if(order.status==="Delivered"&&status==="Cancelled")return fail("Delivered orders cannot be cancelled");
 if(status==="Cancelled"&&order.status!=="Cancelled"){const lines=(await d.prepare("SELECT product_id,quantity FROM order_items WHERE order_id=?").bind(itemId).all<any>()).results;await d.batch([...lines.map(l=>d.prepare("UPDATE products SET stock=stock+? WHERE id=? AND EXISTS (SELECT 1 FROM orders WHERE id=? AND status!='Cancelled')").bind(l.quantity,l.product_id,itemId,itemId)),d.prepare("UPDATE orders SET status=? WHERE id=?").bind(status,itemId)])}
 else await d.prepare("UPDATE orders SET status=? WHERE id=? AND status!='Cancelled'").bind(status,itemId).run();return j({ok:true})
 }
 return fail("Not found",404);
}
async function withItems(rows:any[]){return Promise.all(rows.map(async row=>({...row,items:(await db().prepare("SELECT * FROM order_items WHERE order_id=?").bind(row.id).all()).results})))}
async function run(req:Request){try{return await handle(req)}catch(e){console.error("Store endpoint failed",e);return fail("Something went wrong. Please try again.",500)}}
export const GET=run;export const POST=run;export const PUT=run;export const PATCH=run;export const DELETE=run;
