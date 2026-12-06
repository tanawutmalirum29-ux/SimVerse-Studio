import {useEffect,useRef,useState} from "react";
import {api,type Asset,type Session} from "./api.ts";
function formatSize(bytes:number) {return (bytes/1024/1024).toFixed(2)+" MiB";}
export default function Library({session}:{session:Session}) {
  const [items,setItems]=useState<Asset[]>([]);
  const [cursor,setCursor]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [file,setFile]=useState<File|null>(null);
  const [busy,setBusy]=useState(false);
  const input=useRef<HTMLInputElement>(null);
  async function load(before?:string) {
    setLoading(true);setError("");
    try {
      const page=await api<{items:Asset[];nextCursor:string|null}>("/api/v1/assets"+(before?"?before="+encodeURIComponent(before):""));
      setItems(prev=>before?[...prev,...page.items]:page.items);setCursor(page.nextCursor);
    } catch(e) {setError(e instanceof Error?e.message:"โหลดคลังไม่สำเร็จ");}
    finally {setLoading(false);}
  }
  useEffect(()=>{void load();},[]);
  async function upload() {
    if (!file || busy || !session.media.canImport) return;
    if (!/\.mp4$/i.test(file.name) || file.size<=0 || file.size>session.media.maxBytes) {setError("เลือกไฟล์ MP4 ขนาดไม่เกิน "+formatSize(session.media.maxBytes));return;}
    setBusy(true);setError("");setNotice("");
    try {
      const result=await api<{asset:Asset;duplicate:boolean}>("/api/v1/assets/import?filename="+encodeURIComponent(file.name),{method:"POST",headers:{"Content-Type":"video/mp4"},body:file});
      setNotice(result.duplicate?"พบไฟล์เดียวกันในคลังแล้ว ไม่สร้างรายการซ้ำ":"เก็บต้นฉบับสำเร็จ (ยังไม่ผ่านการตรวจพร้อมเผยแพร่)");
      setFile(null);if(input.current)input.current.value="";
      await load();
    } catch(e) {setError(e instanceof Error?e.message:"นำเข้าไม่สำเร็จ");}
    finally {setBusy(false);}
  }
  return <section className="empty">
    <h2>คลังต้นฉบับส่วนตัว</h2>
    <p>ระยะทดลอง: MP4 ไม่เกิน {formatSize(session.media.maxBytes)} ต่อไฟล์ ตรวจ checksum และโครงสร้างเบื้องต้น ยังไม่รองรับ multipart, ตัดต่อ หรือเผยแพร่</p>
    {session.media.canImport?<div className="import-form"><label htmlFor="clip-file">เลือกคลิป MP4</label><input id="clip-file" ref={input} type="file" accept="video/mp4,.mp4" disabled={busy} onChange={e=>setFile(e.target.files?.[0]??null)}/><button className="action" disabled={!file||busy} onClick={()=>void upload()}>{busy?"กำลังนำเข้า…":"นำเข้าคลัง"}</button></div>:<p>บัญชีนี้ยังไม่สามารถนำเข้าไฟล์ได้</p>}
    {notice&&<p className="feedback" role="status">{notice}</p>}{error&&<p className="feedback" role="alert">{error} <button className="action" disabled={loading||busy} onClick={()=>void load()}>โหลดรายการใหม่</button></p>}
    <h2>วิดีโอของเรา</h2>
    {loading&&items.length===0?<p role="status">กำลังโหลด…</p>:!error&&items.length===0?<p>ยังไม่มีวิดีโอในคลัง</p>:<div className="asset-list">{items.map(a=><article key={a.id} className="asset-row"><div><strong>{a.original_filename}</strong><small>{formatSize(a.size_bytes)} · {new Intl.DateTimeFormat("th-TH",{dateStyle:"medium",timeStyle:"short",timeZone:session.workspace.timezone}).format(new Date(a.created_at))}</small><small>ยังไม่ตรวจความพร้อมเผยแพร่</small></div><a className="action" href={"/api/v1/assets/"+encodeURIComponent(a.id)+"/download"}>ดาวน์โหลด</a></article>)}</div>}
    {cursor&&<button className="action" disabled={loading||busy} onClick={()=>void load(cursor)}>{loading?"กำลังโหลด…":"ดูเพิ่มเติม"}</button>}
  </section>;
}
