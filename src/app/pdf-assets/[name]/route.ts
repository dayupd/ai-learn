import {readFile} from "node:fs/promises";
import {join} from "node:path";
export async function GET(_:Request,{params}:{params:Promise<{name:string}>}){
  const {name}=await params;
  const file=name==="worker.mjs"?"build/pdf.worker.min.mjs":/^[A-Za-z0-9_-]+\.bcmap$/.test(name)?"cmaps/"+name:null;
  if(!file) return new Response(null,{status:404});
  try{
    const bytes=await readFile(join(process.cwd(),"node_modules/pdfjs-dist",file));
    return new Response(new Uint8Array(bytes),{headers:{"Content-Type":name.endsWith(".mjs")?"application/javascript":"application/octet-stream","Cache-Control":"public, max-age=3600"}});
  }catch{return new Response(null,{status:404});}
}
