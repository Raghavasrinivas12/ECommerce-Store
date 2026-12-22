export type Product={id:string;name:string;category:string;description:string;price:number;stock:number;image:number;image_url:string;active:number;created_at:string};
export const catalog:Product[]=[
{id:"studio-headphones",name:"Studio Wireless Headphones",category:"Tech",description:"Sound, simplified. Comfortable wireless headphones with a refined finish and rich, immersive audio for everyday listening.",price:12900,stock:24,image:0,image_url:"",active:1,created_at:"2026-12-01"},
{id:"canvas-carryall",name:"Everyday Canvas Tote",category:"Accessories",description:"A thoughtfully crafted heavyweight canvas tote with sturdy handles and room for everything you need.",price:3900,stock:36,image:1,image_url:"",active:1,created_at:"2026-12-02"},
{id:"ceramic-mug",name:"Everyday Ceramic Mug",category:"Home",description:"A beautifully balanced ceramic mug in a soft ivory glaze. Make your morning ritual a little more special.",price:2400,stock:48,image:2,image_url:"",active:1,created_at:"2026-12-03"},
{id:"weekend-sneakers",name:"Weekend Sneakers",category:"Fashion",description:"Clean lines and a timeless silhouette. An easy low-top sneaker that goes with practically everything.",price:8900,stock:18,image:3,image_url:"",active:1,created_at:"2026-12-04"},
{id:"amber-candle",name:"Amber & Cedar Candle",category:"Home",description:"A warmly scented candle with woodsy cedar and amber notes, poured into a reusable amber glass vessel.",price:3200,stock:27,image:4,image_url:"",active:1,created_at:"2026-12-05"},
{id:"daypack",name:"The Daily Backpack",category:"Accessories",description:"A compact, modern canvas backpack in muted sage with a comfortable fit and practical pockets.",price:7400,stock:21,image:5,image_url:"",active:1,created_at:"2026-12-06"}
];
export const categories=["All","Home","Fashion","Accessories","Tech"];
export const dollars=(cents:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD",maximumFractionDigits:2}).format(cents/100);
