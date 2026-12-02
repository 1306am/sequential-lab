import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const address='http://127.0.0.1:8765/tests/reader-loop.html';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
  for(const [label,viewport] of [
    ['desktop',{width:1360,height:850}],
    ['tablet',{width:768,height:1024}]
  ]){
    const page=await browser.newPage({viewport});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(address,{waitUntil:'load'});
    const play=page.locator('.seq-autoplay-toggle');
    await play.waitFor({state:'visible'});
    await page.locator('.seq-autoplay-duration input').fill('2');
    await play.click();
    await page.waitForFunction(()=>{
      const text=document.querySelector('.seq-autoplay-status')?.textContent||'';
      return /3\.ª vuelta/.test(text);
    },null,{timeout:95000});
    assert.equal(await page.locator('.seq-autoplay-warning').count(),0,'No autoplay warning');
    assert.equal(errors.length,0,'No unexpected JavaScript errors: '+errors.join('; '));
    assert.equal(await play.textContent(),'⏸ Pausar','Loop must remain playing after two rewinds');
    await page.locator('.seq-autoplay-stop').click();
    assert.equal(await play.textContent(),'▶ Reproducir en loop','Stop returns controls to initial state');
    console.log('PASS',label,'— two completed full loops and no stalled page turns');
    await page.close();
  }
} finally {
  await browser.close();
}