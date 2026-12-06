import {platforms,type Platform} from "./platforms.ts";
import {parseHashtags,parseKeywords,hashtagsIn,metadataPolicy,validateMetadata,prepareProviderText} from "./short-video.ts";
import type {PlanContent,SavedPlan,PlanTarget} from "./schedule.ts";

export type DraftBrief={topic:string;moment:string;series:string;question:string;tags:string;language:"th"|"en"};
export type SuggestedText={title:string;caption:string;hashtags:string[];keywords:string[]};
export type DraftSuggestions=Record<Platform,SuggestedText>;
const normalized=(value:string)=>value.normalize("NFC").trim().replace(/\s+/gu," ");
function fact(value:string,max:number,name:string,required=false){
 const text=normalized(value);
 if((required&&!text)||Array.from(text).length>max||/[<>\u0000]/u.test(text))throw Error(name+" ไม่ถูกต้องหรือยาวเกิน "+max+" ตัวอักษร");
 return text;
}
function titleFit(topic:string,series:string,max:number,utf16=false){
 const value=series?topic+" | "+series:topic;
 const count=(text:string)=>utf16?text.length:Array.from(text).length;
 // Never truncate a Thai cluster or cut supplied facts mid-word. If the optional
 // series doesn't fit, omit it only from title; full text stays in caption.
 if(count(value)<=max)return value;
 if(count(topic)<=max)return topic;
 throw Error("หัวข้อยาวเกินขีดจำกัดชื่อคลิป");
}
function uniqueLines(lines:string[]){
 const seen=new Set<string>();return lines.filter(line=>{const key=line.toLowerCase();if(!line||seen.has(key))return false;seen.add(key);return true;});
}
// Deterministic template writer. No AI call, no invented event, winner, view
// count, trending claim, brand, or automatic unsupported tags. All facts come
// from the creator. The output remains a suggestion, never an approved post.
export function suggestDraft(brief:DraftBrief):DraftSuggestions{
 if(brief.language!=="th"&&brief.language!=="en")throw Error("ภาษาไม่ถูกต้อง");
 const topic=fact(brief.topic,100,"หัวข้อคลิป",true),moment=fact(brief.moment,240,"เหตุการณ์ในคลิป"),series=fact(brief.series,48,"ชื่อซีรีส์"),question=fact(brief.question,100,"คำถามชวนคุย");
 const supplied=parseHashtags(brief.tags);
 if(supplied.length>5)throw Error("เลือกแฮชแท็กที่ตรงเนื้อหาไม่เกิน 5 รายการ");
 const title=titleFit(topic,series,100);
 // The keyword tags are literal supplied context, not invented popular searches.
 const keywords=parseKeywords([topic,series].map(t=>t.replace(/#/gu,"").trim()).filter(Boolean).join(","));
 const seriesLine=series?(brief.language==="th"?"ซีรีส์: ":"Series: ")+series:"";
 const lines:Record<Platform,string[]>={
  youtube:[topic,moment,seriesLine,question],
  facebook:[moment||topic, ...(moment&&moment!==topic?[topic]:[]),seriesLine,question],
  instagram:[topic,moment,seriesLine,question],
  tiktok:[moment||topic,question,seriesLine]
 };
 const result={} as DraftSuggestions;
 for(const p of platforms){
  const publicTitle=p==="youtube"?title:p==="facebook"?titleFit(topic,series,150,true):"";
  const caption=uniqueLines(lines[p]).join(p==="youtube"?"\n\n":"\n");
  // Include inline hashtags in the recommended count. Do not silently remove
  // creator-written inline words; show a validation error if they exceed a cap.
  const inlineTags=hashtagsIn(publicTitle+"\n"+caption);
  const existing=new Set(inlineTags.map(t=>t.normalize("NFC").toLowerCase()));
  const hashtags=supplied.filter(t=>!existing.has(t.normalize("NFC").toLowerCase())).slice(0,Math.max(0,metadataPolicy[p].tagRecommended-inlineTags.length));
  const keys=p==="youtube"?keywords:[];
  validateMetadata(p,publicTitle,caption,hashtags,keys);
  result[p]={title:publicTitle,caption,hashtags,keywords:keys};
 }
 return result;
}
// A new draft template may carry text + target preferences only. Clear all
// prior identity/revision, source evidence and dates, including per-target UTC.
export type DraftSeed=Pick<PlanContent,"label"|"targets">;
export function reusePlan(plan:SavedPlan):DraftSeed{
 return {label:"",targets:plan.targets.map(t=>({platform:t.platform,kind:t.kind,title:t.title,caption:t.caption,...(t.hashtags?{hashtags:[...t.hashtags]}:{}),...(t.keywords?{keywords:[...t.keywords]}:{}),localTime:null,scheduledAt:null}))};
}
// Manual handoff returns exact provider text fragments. Never marks a post
// as scheduled/confirmed and never contains credentials or upload URLs.
export function manualPostText(target:PlanTarget){
 const p=prepareProviderText(target.platform,target.title,target.caption,{hashtags:target.hashtags,keywords:target.keywords});
 if(p.platform==="youtube")return {title:p.snippet.title,caption:p.snippet.description,keywords:p.snippet.tags};
 if(p.platform==="facebook")return {title:p.title,caption:p.description,keywords:[] as string[]};
 return {title:"",caption:p.caption,keywords:[] as string[]};
}
