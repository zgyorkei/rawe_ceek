const { chromium } = require('C:/git_accenture/ai-project-hub/node_modules/playwright-core');
(async()=>{
 const b=await chromium.launch({channel:'msedge'});
 const p=await b.newPage({viewport:{width:1500,height:+process.argv[4]||900}});
 const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text())}); p.on('pageerror',e=>errs.push(String(e)));
 await p.goto('file:///'+process.argv[2]);
 await p.screenshot({path:process.argv[3],fullPage:true});
 console.log('errors',errs);
 await b.close();
})();
