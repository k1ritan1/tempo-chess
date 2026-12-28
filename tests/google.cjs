const assert=require('node:assert/strict');
module.exports=async function google(browser,baseURL){
 const p=await browser.newPage({baseURL,viewport:{width:360,height:710}});
 p.setDefaultTimeout(8000);
 let auth,exchange=false;
 await p.route('**/supabase.local.json',r=>r.fulfill({json:{url:baseURL,publishable:'fixture'}}));
 await p.route('**/auth/v1/settings',r=>r.fulfill({json:{external:{google:true}}}));
 await p.route('**/auth/v1/authorize?*',r=>{
   auth=new URL(r.request().url()).searchParams;
   return r.fulfill({status:302,headers:{location:baseURL+'/train.html?code=fixture'}});
 });
 await p.route('**/auth/v1/token?*',r=>{
   const body=r.request().postDataJSON();
   exchange=!!body.code_verifier&&body.auth_code==='fixture';
   return r.fulfill({json:{access_token:'fixture',refresh_token:'fixture',expires_in:3600,token_type:'bearer',user:{id:'test-google'}}});
 });
 await p.route('**/rest/v1/tempo_progress**',r=>r.fulfill({json:[]}));
 await p.goto('/train.html?course=ponziani&line=2');
 await p.waitForFunction(()=>!!document.querySelector('#cloud')?.onclick);
 await p.goto('/?page=me');await p.click('a[href*="tool=cloud"]');
 await p.click('#google-login');
 await p.waitForFunction(()=>localStorage.getItem('tempo.active')==='test-google');
 assert.equal(auth.get('provider'),'google');
 assert.equal(auth.get('redirect_to'),baseURL+'/train.html');
 assert.equal(auth.get('code_challenge_method').toLowerCase(),'s256');
 assert.ok(exchange);
 await p.waitForURL(baseURL+'/train.html');
 await p.close();
};
