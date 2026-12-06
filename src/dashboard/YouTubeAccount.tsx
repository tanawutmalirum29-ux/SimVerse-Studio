import {useEffect,useState} from "react";
import {api,type Session} from "./api.ts";
type Status={configured:boolean;status:"disabled"|"connected"|"expired"|"pending"|"revoking"|"failed"|"disconnected";canConnect:boolean;canDisconnect:boolean;channel:{id:string;title:string;checkedAt:string;expiresAt:string}|null;publishingEnabled:false};
const labels:Record<Status["status"],string>={disabled:"ยังไม่ได้ตั้งค่า API",connected:"เชื่อมแล้ว · อ่านข้อมูลเท่านั้น",expired:"สิทธิ์หรือคำขอหมดอายุ",pending:"รอยืนยันผ่าน Google",revoking:"กำลังถอนสิทธิ์",failed:"เชื่อมไม่สำเร็จ",disconnected:"ยังไม่เชื่อม"};
export default function YouTubeAccount({session}:{session:Session}){
 const [status,setStatus]=useState<Status|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 async function load(){
  setError("");
  try{setStatus(await api<Status>("/api/v1/accounts/youtube"));}
  catch(e){setStatus(null);setError(e instanceof Error?e.message:"โหลดสถานะไม่สำเร็จ");}
 }
 useEffect(()=>{
  const url=new URL(location.href),result=url.searchParams.get("youtube");
  if(result){setNotice(result==="connected"?"ตรวจสอบช่องที่เชื่อมด้านล่าง":result==="denied"?"คุณยกเลิกการอนุญาต":result==="expired"?"คำขอหมดอายุหรือถูกใช้แล้ว":"เชื่อมช่องไม่สำเร็จ กรุณาตรวจการตั้งค่าและสิทธิ์");url.searchParams.delete("youtube");history.replaceState(null,"",url.pathname+url.search+url.hash);}
  void load();
 },[]);
 async function connect(){
  if(busy||!status?.canConnect)return;
  setBusy(true);setError("");setNotice("");
  try{
   const data=await api<{authorizationUrl:string}>("/api/v1/accounts/youtube/connect",{method:"POST"});
   const url=new URL(data.authorizationUrl);
   if(url.origin!=="https://accounts.google.com"||url.pathname!=="/o/oauth2/v2/auth")throw Error("URL อนุญาตไม่ถูกต้อง");
   location.assign(url.href);
  }catch(e){setBusy(false);await load();setError(e instanceof Error?e.message:"เชื่อมบัญชีไม่สำเร็จ");}
 }
 async function disconnect(){
  if(busy||!status?.canDisconnect||!window.confirm("ยกเลิกการเชื่อม YouTube? ระบบจะลบสิทธิ์ที่เก็บไว้ใน Studio โดยไม่ลบคลิปในช่อง"))return;
  setBusy(true);setError("");setNotice("");
  try{
   const result=await api<{providerRevoked:boolean}>("/api/v1/accounts/youtube",{method:"DELETE"});
   await load();setNotice(result.providerRevoked?"ยกเลิกการเชื่อมและส่งคำขอถอนสิทธิ์ Google แล้ว":"ยกเลิกใน Studio แล้ว โปรดตรวจสิทธิ์ที่หน้า Google Account เพิ่มเติม");
  }catch(e){setError(e instanceof Error?e.message:"ยกเลิกไม่สำเร็จ");}
  finally{setBusy(false);}
 }
 return <article className="card youtube-account">
  <div className="card-header"><h3>YouTube</h3><span className="status">{status?labels[status.status]:error?"ตรวจสถานะไม่ได้":"กำลังตรวจสอบ"}</span></div>
  <p>เชื่อมผ่าน Google เพื่ออ่านชื่อและรหัสช่องจริง ระยะนี้ยังไม่มีสิทธิ์อัปโหลดหรือแก้ไขคลิป</p>
  {status?.channel&&<div className="channel-info"><strong>{status.channel.title}</strong><small>{status.channel.id}</small><small>ตรวจล่าสุด {new Date(status.channel.checkedAt).toLocaleString("th-TH",{timeZone:session.workspace.timezone})}</small><small>สิทธิ์ระยะสั้นหมดอายุ {new Date(status.channel.expiresAt).toLocaleString("th-TH",{timeZone:session.workspace.timezone})}</small></div>}
  {status?.status==="disabled"&&<small>ผู้ดูแลต้องตั้งค่า Google OAuth และเปิด ENABLE_YOUTUBE_READ ก่อน</small>}
  {status?.status==="pending"&&<small>หากปิดหน้า Google ไปแล้ว ให้ยกเลิกคำขอใน Studio ก่อนเริ่มใหม่</small>}
  {notice&&<p className="feedback" role="status">{notice}</p>}
  {error&&<p className="feedback" role="alert">{error}</p>}
  <div className="account-actions">
   {status?.canConnect&&status.status!=="pending"&&<button className="action" disabled={busy} onClick={()=>void connect()}>เชื่อมผ่าน Google</button>}
   {status?.canDisconnect&&<button className="action" disabled={busy} onClick={()=>void disconnect()}>ยกเลิกการเชื่อม / คำขอ</button>}
   <button className="action" disabled={busy} onClick={()=>void load()}>ตรวจสถานะใหม่</button>
  </div>
  {session.workspace.role==="owner"&&<a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer noopener">จัดการสิทธิ์ที่ Google Account</a>}
 </article>;
}
