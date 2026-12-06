import test from "node:test";
import assert from "node:assert/strict";
import {checkSourceInfo,sourceWarnings,parseHashtags,parseKeywords,keywordCost,finalCaption,validateMetadata,captionCost,shortDefaults,prepareProviderText} from "../src/core/short-video.ts";
import {normalizePlan,formatKinds,PlanValidationError} from "../src/core/schedule.ts";
test("short product cap, recommended vertical ratio, and YouTube claim warning",()=>{
 assert.deepEqual(checkSourceInfo({durationSeconds:90,width:1080,height:1920}),{durationSeconds:90,width:1080,height:1920});
 for(const bad of [0,90.001,Infinity,NaN,-1])assert.throws(()=>checkSourceInfo({durationSeconds:bad,width:1080,height:1920}));
 assert.throws(()=>checkSourceInfo({durationSeconds:10,width:0,height:1920}));
 assert.equal(sourceWarnings({durationSeconds:60,width:1080,height:1920},["youtube"]).length,0);
 assert.match(sourceWarnings({durationSeconds:61,width:1080,height:1920},["youtube"])[0],/ลิขสิทธิ์/);
 assert.equal(sourceWarnings({durationSeconds:61,width:1920,height:1080},["youtube"]).length,3);
 assert.equal(shortDefaults.youtube,"short");assert.equal(formatKinds.youtube[0],"short");
});
test("Thai hashtags, case-insensitive dedup and caption joining without duplicate inline tags",()=>{
 assert.deepEqual(parseHashtags("SimVerse #simverse, #เกมจำลอง"),["#SimVerse","#เกมจำลอง"]);
 assert.equal(finalCaption("ดูคลิป #SimVerse",["#simverse","#เกมจำลอง"]),"ดูคลิป #SimVerse\n\n#เกมจำลอง");
 assert.equal(finalCaption("คลิป",["#SimVerse"],"Title #simverse"),"คลิป");
 assert.throws(()=>parseHashtags("#bad-tag"));
 assert.equal(captionCost("youtube","ก"),3);
 assert.equal(captionCost("tiktok","😀"),2);
});
test("YouTube title, UTF-8 description and independent keyword budgets include separators",()=>{
 assert.doesNotThrow(()=>validateMetadata("youtube","a".repeat(100),"ก".repeat(1666)));
 assert.throws(()=>validateMetadata("youtube","a".repeat(101),""));
 assert.throws(()=>validateMetadata("youtube","ชื่อ","ก".repeat(1667)));
 assert.throws(()=>validateMetadata("youtube","ชื่อ","<description>"));
 assert.throws(()=>validateMetadata("youtube","ชื่อ","a".repeat(4999),["#x"]));
 assert.equal(keywordCost(["two words","tag"]),15);
 assert.deepEqual(parseKeywords("SimVerse, เกม จำลอง, simverse"),["SimVerse","เกม จำลอง"]);
 assert.throws(()=>validateMetadata("youtube","ชื่อ","",[],Array.from({length:6},(_,i)=>String(i)+"a".repeat(99))));
});
test("platform-specific hashtag totals, caption limits and forbidden keyword mapping",()=>{
 assert.doesNotThrow(()=>validateMetadata("instagram","","#a #b #c #d",["#e"]));
 assert.throws(()=>validateMetadata("instagram","","#a #b #c #d",["#e","#f"]));
 assert.throws(()=>validateMetadata("tiktok","","😀".repeat(1101)));
 assert.throws(()=>validateMetadata("facebook","","",[],["keyword"]));
 assert.throws(()=>validateMetadata("youtube","title #a","#a ".repeat(60)));
 assert.throws(()=>validateMetadata("instagram","","",["#two words"]));
});
test("plan JSON retains legacy fields, validates optional source metadata, ignores fake publication state",()=>{
 const input={label:"test",sourceName:"clip.mp4",targets:[{platform:"youtube",kind:"short",title:"Title",caption:"Caption",localTime:null}]};
 const legacy=normalizePlan(input);
 assert.equal(Object.hasOwn(legacy,"sourceInfo"),false);assert.equal(Object.hasOwn(legacy.targets[0],"hashtags"),false);
 const next=normalizePlan({...input,sourceInfo:{durationSeconds:89,width:1080,height:1920},targets:[{...input.targets[0],hashtags:["#SimVerse","#simverse"],keywords:["เกม จำลอง"],approved:true}]});
 assert.equal(next.sourceInfo.durationSeconds,89);assert.deepEqual(next.targets[0].hashtags,["#SimVerse"]);assert.deepEqual(next.targets[0].keywords,["เกม จำลอง"]);assert.equal(Object.hasOwn(next.targets[0],"approved"),false);
 assert.throws(()=>normalizePlan({...input,sourceInfo:{durationSeconds:91,width:1080,height:1920}}),PlanValidationError);
});

test("future provider text fragments never send a fake title or mix keywords and hashtags",()=>{
 assert.deepEqual(prepareProviderText("youtube","Title","Caption",{hashtags:["#SimVerse"],keywords:["game simulation"]}),{platform:"youtube",snippet:{title:"Title",description:"Caption\n\n#SimVerse",tags:["game simulation"]}});
 assert.deepEqual(prepareProviderText("facebook","Title","Caption",{hashtags:["#SimVerse"]}),{platform:"facebook",title:"Title",description:"Caption\n\n#SimVerse"});
 assert.deepEqual(prepareProviderText("instagram","old reference title","Caption",{hashtags:["#SimVerse"]}),{platform:"instagram",caption:"Caption\n\n#SimVerse"});
 assert.deepEqual(prepareProviderText("tiktok","old reference title","Caption",{hashtags:["#SimVerse"]}),{platform:"tiktok",caption:"Caption\n\n#SimVerse",manualOnly:true});
});
