import type {Metadata} from "next";
import "./globals.css";
export const metadata:Metadata={title:"Nook & Co. — Made for everyday living",description:"Discover considered essentials for everyday life."};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
