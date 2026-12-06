const encoder=new TextEncoder();
const decoder=new TextDecoder();
export const hex=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
function unhex(value:string):Uint8Array<ArrayBuffer>{
  if(!/^(?:[0-9a-f]{2})+$/i.test(value))throw new Error("INVALID_ENVELOPE");
  const bytes=new Uint8Array(value.length/2);
  for(let i=0;i<bytes.length;i++)bytes[i]=parseInt(value.slice(i*2,i*2+2),16);
  return bytes;
}
function url64(bytes:Uint8Array):string{
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
}
export const randomSecret=()=>url64(crypto.getRandomValues(new Uint8Array(32)));
export async function hashSecret(value:string):Promise<string>{
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(value))));
}
export async function pkceChallenge(verifier:string):Promise<string>{
  return url64(new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(verifier))));
}
async function key(raw:string){
  if(!/^[0-9a-f]{64}$/i.test(raw))throw new Error("KEY_REQUIRED");
  return crypto.subtle.importKey("raw",unhex(raw),{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
function context(workspace:string,flow:string,purpose:string){
  return encoder.encode(JSON.stringify(["simverse-youtube-v1",workspace,flow,purpose]));
}
export async function sealSecret(raw:string,workspace:string,flow:string,purpose:string,value:string){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const bytes=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:context(workspace,flow,purpose)},await key(raw),encoder.encode(value));
  return "v1."+hex(iv)+"."+hex(new Uint8Array(bytes));
}
export async function openSecret(raw:string,workspace:string,flow:string,purpose:string,box:string){
  const [version,iv,data,...rest]=box.split(".");
  if(version!=="v1"||!iv||iv.length!==24||!data||rest.length)throw new Error("INVALID_ENVELOPE");
  const bytes=await crypto.subtle.decrypt({name:"AES-GCM",iv:unhex(iv),additionalData:context(workspace,flow,purpose)},await key(raw),unhex(data));
  return decoder.decode(bytes);
}
