import test from "node:test";
import assert from "node:assert/strict";
import {suggestDraft,reusePlan,manualPostText} from "../src/core/draft-assistant.ts";
import {normalizePlan} from "../src/core/schedule.ts";
import {finalCaption,validateMetadata} from "../src/core/short-video.ts";
const brief={topic:"ศึกสองอาณาจักร",moment:"ทหารข้ามสะพาน",series:"SimVerse",question:"คุณเลือกฝ่ายไหน?",tags:"#SimVerse #เกมจำลอง #กลยุทธ์ #สงคราม #เกม",language:"th"};
test("draft helper uses supplied facts and platform field mapping only",()=>{
 const out=suggestDraft(brief);
 assert.equal(out.youtube.title,"ศึกสองอาณาจักร | SimVerse");
 assert.match(out.youtube.caption,/ทหารข้ามสะพาน/);
 assert.equal(out.facebook.caption.split("\n")[0],"ทหารข้ามสะพาน");
 assert.equal(out.instagram.title,"");assert.equal(out.tiktok.title,"");
 assert.deepEqual(out.youtube.keywords,["ศึกสองอาณาจักร","SimVerse"]);
 assert.deepEqual(out.instagram.keywords,[]);
 assert.equal(out.youtube.hashtags.length,3);assert.equal(out.instagram.hashtags.length,5);
 for(const p of Object.keys(out)){const v=out[p];assert.doesNotThrow(()=>validateMetadata(p,v.title,v.caption,v.hashtags,v.keywords));}
 assert.doesNotMatch(JSON.stringify(out),/ชนะ|ยอดวิว|ไวรัล|#fyp|#shorts/i);
});
test("draft helper does not add claims, deduplicates tags and leaves supplied content intact",()=>{
 const out=suggestDraft({...brief,topic:"Clip #SimVerse",moment:"",series:"",question:"",tags:"#simverse #เกมจำลอง",language:"en"});
 assert.equal(out.instagram.caption,"Clip #SimVerse");assert.deepEqual(out.instagram.hashtags,["#เกมจำลอง"]);
 assert.equal(finalCaption(out.instagram.caption,out.instagram.hashtags),"Clip #SimVerse\n\n#เกมจำลอง");
 const plain=suggestDraft({...brief,topic:"A".repeat(100),series:"Series",tags:"",moment:"",question:""});
 assert.equal(plain.youtube.title.length,100);assert.match(plain.youtube.caption,/Series/);
 assert.throws(()=>suggestDraft({...brief,topic:""}));
 assert.throws(()=>suggestDraft({...brief,tags:"#a #b #c #d #e #f"}));
 assert.throws(()=>suggestDraft({...brief,topic:"<tag>"}));
});
test("reuse copies metadata only, not identity, old source or schedule",()=>{
 const content=normalizePlan({label:"old",sourceName:"old.mp4",sourceInfo:{durationSeconds:30,width:1080,height:1920},targets:[{platform:"youtube",kind:"short",title:"Title",caption:"Caption",hashtags:["#SimVerse"],keywords:["game"],localTime:"2026-12-08T18:00"}]});
 const plan={...content,id:"old-id",revision:3,state:"draft_only",publishingEnabled:false,mediaAttached:false,createdAt:"2026-12-06",updatedAt:"2026-12-06"};
 const seed=reusePlan(plan);
 assert.equal(seed.label,"");assert.equal(seed.targets[0].localTime,null);assert.equal(seed.targets[0].scheduledAt,null);
 for(const field of ["id","revision","sourceName","sourceInfo","createdAt","state"])assert.equal(Object.hasOwn(seed,field),false);
 seed.targets[0].hashtags.push("#new");assert.deepEqual(plan.targets[0].hashtags,["#SimVerse"]);
 assert.deepEqual(manualPostText(plan.targets[0]),{title:"Title",caption:"Caption\n\n#SimVerse",keywords:["game"]});
 assert.deepEqual(manualPostText({...plan.targets[0],platform:"instagram",kind:"reel",title:"reference",keywords:[]}),{title:"",caption:"Caption\n\n#SimVerse",keywords:[]});
});
