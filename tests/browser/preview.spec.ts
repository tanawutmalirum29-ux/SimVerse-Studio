import {expect,test} from "@playwright/test";
// Fail with an actionable environment error instead of a generic media timeout.
test.beforeEach(async({page})=>{
 const supported=await page.evaluate(()=>document.createElement("video").canPlayType('video/mp4; codecs="avc1.42E01E"'));
 expect(supported,"Installed Chrome must support H.264 MP4 for real-file tests").not.toBe("");
});
test("public preview can prepare four-channel plans, reload, edit and delete without a real API",async({page,request},info)=>{
 const unsafe:string[]=[];
 page.on("request",r=>{if(/^https?:/.test(r.url())&&(["POST","PATCH","DELETE","PUT"].includes(r.method())||!r.url().startsWith("http://127.0.0.1:4173/")))unsafe.push(r.method()+" "+r.url());});
 await page.goto("/");
 await expect(page.getByText("เว็บทดลอง — ไม่ได้เชื่อมบัญชีจริง")).toBeVisible();
 await page.getByRole("button",{name:"ทดลองสร้างโพสต์"}).click();
 await page.locator("#plan-label").fill("คลิปทดสอบ");
 await page.locator("#source-video").setInputFiles(".wrangler/test-fixtures/demo.mp4");
 await expect(page.getByText(/คลิปสั้นผ่านการตรวจเบื้องต้น/)).toBeVisible();
 await expect(page.getByText(/demo\.mp4.*อยู่ในเครื่องเท่านั้น/)).toBeVisible();
 await page.getByRole("button",{name:"เลือกทั้ง 4 ช่อง"}).click();
 await page.locator("#shared-title").fill("Test clip");
 await page.locator("#shared-caption").fill("Test caption #SimVerse");
 await page.locator("#shared-tags").fill("#SimVerse #เกมจำลอง");
 await page.getByRole("button",{name:"ใช้ข้อความร่วมกับทุกช่องที่เลือก"}).click();
 await expect(page.locator("#youtube-kind")).toHaveValue("short");
 await expect(page.locator("#facebook-kind")).toHaveValue("reel");
 await expect(page.locator("#instagram-title")).toHaveCount(0);
 await expect(page.locator("#tiktok-title")).toHaveCount(0);
 await page.locator("#youtube-keywords").fill("SimVerse, game simulation");
 await expect(page.getByRole("region",{name:"ตัวอย่างข้อความ YouTube"})).toContainText("#เกมจำลอง");
 const local=new Date(Date.now()+2*86400000+7*3600000).toISOString().slice(0,16);
 await page.locator("#common-time").fill(local);
 await page.getByRole("button",{name:"บันทึกแผนลงปฏิทิน"}).click();
 await expect(page.locator(".calendar-entry")).toHaveCount(4);
 await expect(page.getByText("คลิปทดสอบ",{exact:true})).toHaveCount(4);
 await expect(page.getByText(/แผนเท่านั้น — ยังไม่มีไฟล์พร้อมส่ง/)).toHaveCount(4);
 await page.reload();
 await page.getByRole("button",{name:"ปฏิทิน",exact:true}).click();
 await expect(page.locator(".calendar-entry")).toHaveCount(4);
 await page.getByRole("button",{name:"แก้แผน"}).first().click();
 await page.locator("#plan-label").fill("แก้ไขแล้ว");
 await expect(page.locator("#youtube-keywords")).toHaveValue("SimVerse, game simulation");
 await expect(page.locator("#instagram-hashtags")).toHaveValue("#SimVerse #เกมจำลอง");
 await page.getByRole("button",{name:"บันทึกแผนลงปฏิทิน"}).click();
 await expect(page.getByText("แก้ไขแล้ว",{exact:true})).toHaveCount(4);
 await page.screenshot({path:info.outputPath("calendar.png"),fullPage:true});
 page.once("dialog",dialog=>dialog.accept());
 await page.getByRole("button",{name:"ลบแผน"}).first().click();
 await expect(page.getByText("ยังไม่มีแผน ไปที่สร้างโพสต์เพื่อเริ่มวางแผน")).toBeVisible();
 expect(unsafe).toEqual([]);
 for(const path of ["/api/v1/plans","/api/v1/accounts/youtube/connect","/api/v1/batches","/api/v1/uploads","/api/publish"]){
  expect((await request.post(path)).status()).toBe(503);
 }
});
test("dashboard fits viewport and explicitly has no connected accounts",async({page},info)=>{
 await page.goto("/");
 await expect(page.getByText("เว็บทดลอง — ไม่ได้เชื่อมบัญชีจริง")).toBeVisible();
 await expect(page.getByText("ไม่เชื่อมในโหมดทดลอง",{exact:true})).toHaveCount(4);
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await page.screenshot({path:info.outputPath("dashboard.png"),fullPage:true});
});

test("invalid video and Instagram hashtag overflow are actionable without sending bytes",async({page})=>{
 await page.goto("/");
 await page.getByRole("button",{name:"ทดลองสร้างโพสต์"}).click();
 await page.locator("#plan-label").fill("invalid test");
 await page.locator("#source-video").setInputFiles(".wrangler/test-fixtures/long.mp4");
 await expect(page.getByRole("alert")).toContainText("คลิปยาวเกิน 90 วินาที");
 await page.getByRole("button",{name:"เลือกทั้ง 4 ช่อง"}).click();
 await expect(page.getByRole("button",{name:"บันทึกแผนลงปฏิทิน"})).toBeDisabled();
 await page.getByRole("button",{name:"เอาไฟล์ออก"}).click();
 await page.locator("#source-video").setInputFiles({name:"corrupt.mp4",mimeType:"video/mp4",buffer:Buffer.from([0,0,0,8,102,116,121,112])});
 await expect(page.getByRole("alert")).toContainText("เปิด MP4 ไม่ได้");
 await expect(page.getByRole("button",{name:"บันทึกแผนลงปฏิทิน"})).toBeDisabled();
 await page.getByRole("button",{name:"เอาไฟล์ออก"}).click();
 await page.locator("#youtube-title").fill("Title");
 await page.locator("#instagram-hashtags").fill("#a #b #c #d #e #f");
 await page.getByRole("button",{name:"บันทึกแผนลงปฏิทิน"}).click();
 await expect(page.getByRole("alert")).toContainText("แฮชแท็กรวมเกิน 5");
 await page.locator("#instagram-hashtags").fill("#a #b #c #d #e");
 await page.getByRole("button",{name:"บันทึกแผนลงปฏิทิน"}).click();
 await expect(page.locator(".calendar-entry")).toHaveCount(4);
});
