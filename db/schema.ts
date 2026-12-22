import { sql } from "drizzle-orm";
import { sqliteTable, text, integer, check } from "drizzle-orm/sqlite-core";
export const users = sqliteTable("users", {
 id:text("id").primaryKey(), email:text("email").notNull(), name:text("name").notNull(), role:text("role").notNull().default("customer"), createdAt:text("created_at").notNull()
});
export const products = sqliteTable("products",{
 id:text("id").primaryKey(), name:text("name").notNull(), category:text("category").notNull(), description:text("description").notNull(), price:integer("price").notNull(), stock:integer("stock").notNull(), image:integer("image").notNull().default(0), imageUrl:text("image_url").notNull().default(""), active:integer("active").notNull().default(1), createdAt:text("created_at").notNull()
},t=>[check("nonnegative_stock",sql`${t.stock} >= 0`),check("positive_price",sql`${t.price} >= 0`)]);
export const orders = sqliteTable("orders",{
 id:text("id").primaryKey(), userId:text("user_id").notNull().references(()=>users.id), name:text("name").notNull(), email:text("email").notNull(), address:text("address").notNull(), city:text("city").notNull(), postal:text("postal").notNull(), country:text("country").notNull(), phone:text("phone").notNull().default(""), subtotal:integer("subtotal").notNull(), shipping:integer("shipping").notNull(), total:integer("total").notNull(), status:text("status").notNull().default("Pending"), createdAt:text("created_at").notNull()
});
export const orderItems = sqliteTable("order_items",{
 id:text("id").primaryKey(), orderId:text("order_id").notNull().references(()=>orders.id), productId:text("product_id").notNull().references(()=>products.id), name:text("name").notNull(), price:integer("price").notNull(), quantity:integer("quantity").notNull()
},t=>[check("positive_quantity",sql`${t.quantity}>0`)]);
