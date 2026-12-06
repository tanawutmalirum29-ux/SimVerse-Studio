import {useState} from "react";
import {platforms,platformInfo,type Platform} from "../core/platforms.ts";
import {suggestDraft,type DraftBrief,type DraftSuggestions} from "../core/draft-assistant.ts";
import {finalCaption} from "../core/short-video.ts";
const emptyBrief:DraftBrief={topic:"",moment:"",series:"",question:"",tags:"",language:"th"};
export default function DraftAssistant({initialTopic="",chosen=[...platforms],onApply,busy=false,standalone=false}:{initialTopic?:string;chosen?:readonly Platform[];onApply:(suggestions:DraftSuggestions,overwrite:boolean)=>void;busy?:boolean;standalone?:boolean}){
 const [brief,setBrief]=useState<DraftBrief>({...emptyBrief,topic:initialTopic});
 const [result,setResult]=useState<DraftSuggestions|null>(null),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [overwrite,setOverwrite]=useState(false);
 function patch<K extends keyof DraftBrief>(key:K,value:DraftBrief[K]){setBrief(prev=>({...prev,[key]:value}));setResult(null);setError("");setNotice("");}
 function generate(){setError("");setNotice("");try{setResult(suggestDraft(brief));}catch(e){setResult(null);setError(e instanceof Error?e.message:"สร้างร่างไม่ได้");}}
 return <section className="draft-assistant" aria-label="ตัวช่วยร่างข้อความ">
 <h3>ตัวช่วยร่างข้อความสำหรับคลิปสั้น</h3>
 <p>กรอกข้อมูลจากคลิปหนึ่งครั้ง แล้วจัดข้อความให้ตรงช่องโดยอัตโนมัติ เป็นแม่แบบในเครื่อง ไม่ใช่ AI วิเคราะห์วิดีโอ และไม่ค้นหาแฮชแท็กยอดนิยมเอง</p>
 <div className="brief-grid">
 <label>หัวข้อคลิป (จำเป็น)<input id="brief-topic" type="text" maxLength={200} value={brief.topic} onChange={e=>patch("topic",e.target.value)} placeholder="ชื่อเหตุการณ์หรือเกม"/></label>
 <label>ชื่อซีรีส์ (ไม่บังคับ)<input id="brief-series" type="text" maxLength={96} value={brief.series} onChange={e=>patch("series",e.target.value)}/></label>
 <label>เหตุการณ์ที่เกิดขึ้นจริงในคลิป<textarea id="brief-moment" rows={2} maxLength={480} value={brief.moment} onChange={e=>patch("moment",e.target.value)} placeholder="บอกสิ่งที่เกิดขึ้น จุดที่น่าสนใจ โดยไม่ต้องแต่งเพิ่ม"/></label>
 <label>คำถามชวนผู้ชมคุย (ไม่บังคับ)<input id="brief-question" type="text" maxLength={200} value={brief.question} onChange={e=>patch("question",e.target.value)}/></label>
 <label>แฮชแท็กที่ตรงกับคลิป ไม่เกิน 5<input id="brief-tags" type="text" maxLength={1200} value={brief.tags} onChange={e=>patch("tags",e.target.value)} placeholder="#SimVerse #เกมจำลอง"/></label>
 <label>ภาษาป้ายซีรีส์<select id="brief-language" value={brief.language} onChange={e=>patch("language",e.target.value as DraftBrief["language"])}><option value="th">ไทย</option><option value="en">English (ไม่แปลข้อความที่กรอก)</option></select></label>
 </div>
 <div className="account-actions"><button className="action primary-action" type="button" disabled={busy||!brief.topic.trim()} onClick={generate}>จัดร่างให้แต่ละช่อง</button>{initialTopic&&<button className="action" type="button" disabled={busy} onClick={()=>patch("topic",initialTopic)}>ใช้ชื่อแผนเป็นหัวข้อ</button>}</div>
 {error&&<p className="validation-error" role="alert">{error}</p>}
 {result&&<><div className="target-grid assistant-results">{chosen.map(p=><article key={p} className="post-preview" aria-label={"ร่าง "+platformInfo[p].label}><strong>{platformInfo[p].label}</strong>{result[p].title&&<p className="preview-title">{result[p].title}</p>}<p className="preview-caption">{finalCaption(result[p].caption,result[p].hashtags,result[p].title)}</p>{result[p].keywords.length>0&&<small>คำค้น: {result[p].keywords.join(", ")}</small>}</article>)}</div>
 {!standalone&&<label className="destination"><input type="checkbox" checked={overwrite} onChange={e=>setOverwrite(e.target.checked)}/><span>แทนที่ข้อความเดิมของช่องที่เลือก (ถ้าไม่เลือก จะเติมเฉพาะช่องที่ยังว่าง)</span></label>}
 {standalone&&<small>สร้างร่างใหม่สำหรับทั้ง 4 ช่อง โดยไม่คัดลอกไฟล์หรือวันเวลา แผนเดิมที่บันทึกแล้วจะไม่เปลี่ยน</small>}
 <button className="action primary-action" type="button" disabled={busy||!chosen.length} onClick={()=>{onApply(result,overwrite);setNotice("นำร่างไปใส่ในหน้าสร้างโพสต์แล้ว ตรวจและแก้ข้อความได้ก่อนบันทึก");}}>{standalone?"นำร่างไปสร้างแผนใหม่":"นำร่างไปใช้กับช่องที่เลือก"}</button></>}
 {notice&&<p role="status">{notice}</p>}
 </section>;
}
