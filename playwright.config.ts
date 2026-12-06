import {defineConfig} from "@playwright/test";
export default defineConfig({
 testDir:"tests/browser",
 timeout:45000,
 fullyParallel:false,
 use:{baseURL:"http://127.0.0.1:4173",browserName:"chromium",channel:"chrome",headless:true,trace:"retain-on-failure",screenshot:"only-on-failure"},
 webServer:{command:"npx --no-install wrangler dev --local --ip 127.0.0.1 --port 4173",url:"http://127.0.0.1:4173/api/health",timeout:120000,reuseExistingServer:false,env:{WRANGLER_SEND_METRICS:"false"}},
 projects:[{name:"desktop",use:{viewport:{width:1280,height:800}}},{name:"tablet",use:{viewport:{width:1180,height:820},isMobile:false,hasTouch:true}},{name:"phone",use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}]
});
