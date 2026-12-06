import type {Platform} from "./platforms.ts";

// Product scope, not the maximum duration allowed by every provider.
export const MAX_SHORT_SECONDS=90;
export const shortDefaults={youtube:"short",facebook:"reel",instagram:"reel",tiktok:"video"} as const;
export type SourceInfo={durationSeconds:number;width:number;height:number};
export function checkSourceInfo(raw:unknown):SourceInfo {
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("ข้อมูลวิดีโอไม่ถูกต้อง");
 const {durationSeconds,width,height}=raw as Partial<SourceInfo>;
 if(typeof durationSeconds!=="number"||!Number.isFinite(durationSeconds)||durationSeconds<=0)throw Error("อ่านความยาววิดีโอไม่ได้");
 if(durationSeconds>MAX_SHORT_SECONDS)throw Error("คลิปยาวเกิน 90 วินาที กรุณาเลือกคลิปสั้นจาก SimVerse");
 if(typeof width!=="number"||typeof height!=="number"||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>8192||height>8192)throw Error("อ่านขนาดภาพวิดีโอไม่ได้");
 return {durationSeconds,width,height};
}
export function sourceWarnings(info:SourceInfo,platforms:readonly Platform[]):string[]{
 const warnings:string[]=[];
 if(Math.abs(info.width/info.height-9/16)>0.025)warnings.push("แนะนำคลิปแนวตั้ง 9:16 (1080 × 1920) เพื่อใช้ร่วมกันทุกช่อง; ยังไม่ยืนยันว่าไฟล์นี้รองรับทุกปลายทาง");
 if(info.width>info.height&&platforms.includes("youtube"))warnings.push("วิดีโอแนวนอนอาจไม่ถูกจัดเป็น YouTube Shorts");
 if(info.durationSeconds>60&&platforms.includes("youtube"))warnings.push("Shorts เกิน 60 วินาทีที่มีการอ้างสิทธิ์ลิขสิทธิ์อยู่จะถูกบล็อกทั่วโลก ตรวจเพลงและเสียงก่อนส่ง");
 return warnings;
}
export const metadataPolicy={
 youtube:{titleLabel:"ชื่อ Shorts",captionLabel:"คำอธิบาย",captionMax:5000,captionUnit:"bytes",tagRecommended:3,tagMax:60,detail:"ชื่อและคำอธิบายแยกกัน · แฮชแท็กต่างจาก keyword tags"},
 facebook:{titleLabel:"ชื่อ Reels (ไม่บังคับ)",captionLabel:"คำบรรยาย Reels",captionMax:2200,captionUnit:"units",tagRecommended:5,tagMax:30,detail:"Page Reels รองรับ title และ description · ขีดจำกัดข้อความในหน้านี้เป็นเกณฑ์ Studio"},
 instagram:{titleLabel:null,captionLabel:"แคปชั่น Reels",captionMax:2200,captionUnit:"units",tagRecommended:5,tagMax:5,detail:"ใช้แคปชั่นรวมแฮชแท็ก ไม่มีชื่อโพสต์แยก · Studio ใช้เกณฑ์ไม่เกิน 5 แฮชแท็กเพื่อความเข้ากันได้"},
 tiktok:{titleLabel:null,captionLabel:"แคปชั่น TikTok",captionMax:2200,captionUnit:"units",tagRecommended:5,tagMax:30,detail:"ฟิลด์ title ของ Direct Post คือแคปชั่นรวม # และ @; เกณฑ์ทดลองเท่านั้น ต้องตรวจ Business API ที่ได้รับอนุมัติ; ตอนนี้ลงเอง"}
} as const;
const hashtagPattern=/#[\p{L}\p{M}\p{N}_]+/gu;
export const hashtagsIn=(text:string)=>text.match(hashtagPattern)??[];
const key=(tag:string)=>tag.normalize("NFC").toLowerCase();
export function parseHashtags(text:string):string[]{
 const tags:string[]=[];const seen=new Set<string>();
 for(const raw of text.split(/[\s,，]+/u).filter(Boolean)){
  const tag=(raw.startsWith("#")?raw:"#"+raw).normalize("NFC");
  if(!/^#[\p{L}\p{M}\p{N}_]+$/u.test(tag)||Array.from(tag).length>101)throw Error("แฮชแท็กต้องเป็นคำเดียว ไม่มีช่องว่างหรือเครื่องหมายพิเศษ");
  if(!seen.has(key(tag))){seen.add(key(tag));tags.push(tag);}
 }
 return tags;
}
export function parseKeywords(text:string):string[]{
 const result:string[]=[];const seen=new Set<string>();
 for(const raw of text.split(/[,，\n]+/u)){
  const tag=raw.trim().normalize("NFC");
  if(!tag)continue;
  if(/[<>#\u0000]/u.test(tag)||Array.from(tag).length>100)throw Error("keyword tags ของ YouTube ใช้คำค้นไม่ใส่ # และไม่เกิน 100 ตัวอักษรต่อคำ");
  if(!seen.has(key(tag))){seen.add(key(tag));result.push(tag);}
 }
 return result;
}
export function keywordCost(tags:readonly string[]):number{
 return tags.reduce((n,t)=>n+Array.from(t).length+(/\s/u.test(t)?2:0),Math.max(0,tags.length-1));
}
export function finalCaption(caption:string,hashtags:readonly string[],title=""):string{
 const existing=new Set(hashtagsIn(title+"\n"+caption).map(key));
 const add=hashtags.filter(tag=>!existing.has(key(tag)));
 return [caption.trim(),add.join(" ")].filter(Boolean).join("\n\n");
}
export function captionCost(platform:Platform,text:string):number{
 return metadataPolicy[platform].captionUnit==="bytes"?new TextEncoder().encode(text).byteLength:text.length;
}
export type MetadataExtras={hashtags?:string[];keywords?:string[]};
function list(raw:unknown,label:string):string[]|undefined{
 if(raw===undefined)return undefined;
 if(!Array.isArray(raw)||raw.length>100||raw.some(t=>typeof t!=="string"||t.length>220))throw Error(label+" ไม่ถูกต้อง");
 return raw as string[];
}
// Single validator used by browser/demo/real plan API. Return optional fields
// only when supplied, keeping legacy plan JSON and idempotency compatible.
export function validateMetadata(platform:Platform,title:string,caption:string,rawHashtags?:unknown,rawKeywords?:unknown):MetadataExtras{
 const rawTags=list(rawHashtags,"แฮชแท็ก"),rawKeys=list(rawKeywords,"keyword tags");
 if(rawTags?.some(t=>!/^#?[\p{L}\p{M}\p{N}_]+$/u.test(t)))throw Error("แฮชแท็กต้องเป็นคำเดียว");
 const hashtags=rawTags===undefined?undefined:parseHashtags(rawTags.join(" "));
 if(rawKeys?.some(t=>/[,，\n]/u.test(t)))throw Error("keyword tags ต้องแยกเป็นรายการ");
 const keywords=rawKeys===undefined?undefined:parseKeywords(rawKeys.join(","));
 if(platform!=="youtube"&&keywords?.length)throw Error("keyword tags แยกใช้สำหรับ YouTube เท่านั้น");
 if(platform==="youtube"&&(/[<>]/u.test(title)||/[<>]/u.test(caption)))throw Error("ชื่อและคำอธิบาย YouTube ห้ามมีเครื่องหมายมุม");
 if(platform==="facebook"&&title.length>150)throw Error("ชื่อ Facebook เกินเกณฑ์ Studio 150 ตัวอักษร");
 if(platform==="youtube"&&(!title.trim()||Array.from(title).length>100))throw Error("ชื่อ YouTube ต้องมี 1–100 ตัวอักษร");
 if(keywords&&keywordCost(keywords)>500)throw Error("keyword tags ของ YouTube รวมตัวคั่นและอัญประกาศแล้วไม่เกิน 500 ตัวอักษร");
 const publicTitle=metadataPolicy[platform].titleLabel?title:"";
 const combined=finalCaption(caption,hashtags??[],publicTitle);
 const policy=metadataPolicy[platform];
 if(captionCost(platform,combined)>policy.captionMax)throw Error(policy.captionLabel+" รวมแฮชแท็กเกิน "+policy.captionMax+(policy.captionUnit==="bytes"?" ไบต์ UTF-8":" ตัวอักษร (UTF-16)"));
 if(hashtagsIn(publicTitle+"\n"+combined).length>policy.tagMax)throw Error("แฮชแท็กรวมเกิน "+policy.tagMax+" รายการสำหรับ "+platform+" ในเกณฑ์ Studio");
 return {...(hashtags===undefined?{}:{hashtags}),...(keywords===undefined?{}:{keywords})};
}

// Text-only, provider-specific payload fragments for the future adapter.
// NOT an upload request; privacy/category/disclosures and account capability
// must be independently supplied and validated in the approved snapshot.
export function prepareProviderText(platform:Platform,title:string,caption:string,extras:MetadataExtras={}){
 const checked=validateMetadata(platform,title,caption,extras.hashtags,extras.keywords);
 const text=finalCaption(caption,checked.hashtags??[],metadataPolicy[platform].titleLabel?title:"");
 if(platform==="youtube")return {platform,snippet:{title:title.trim(),description:text,tags:checked.keywords??[]}};
 if(platform==="facebook")return {platform,title:title.trim(),description:text};
 if(platform==="instagram")return {platform,caption:text};
 return {platform,caption:text,manualOnly:true as const};
}
