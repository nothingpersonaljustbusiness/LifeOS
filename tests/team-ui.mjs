// Build first: VITE_SUPABASE_URL=https://lifeos-test.supabase.co VITE_SUPABASE_ANON_KEY=test-public-key npm run build -- --outDir /tmp/lifeos-team-dist
import {chromium} from '@playwright/test';
import {createServer} from 'node:http';
import {readFileSync,existsSync} from 'node:fs';
import {join,extname} from 'node:path';
import assert from 'node:assert/strict';
const root='/tmp/lifeos-team-dist';
const server=createServer((req,res)=>{let path=join(root,new URL(req.url,'http://localhost').pathname);if(!existsSync(path)||!extname(path))path=join(root,'index.html');res.setHeader('Content-Type',extname(path)==='.js'?'text/javascript':extname(path)==='.css'?'text/css':'text/html');res.end(readFileSync(path))}).listen(3002,'127.0.0.1');
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const page=await browser.newPage({viewport:{width:1280,height:900}});page.setDefaultTimeout(8000);
try{const errors=[];page.on('pageerror',e=>errors.push(e.message));
let task={id:'t',project_id:'p',title:'Проверить командный режим',description:'Бриф',owner_id:'u',collaborators:[],due:'2026-12-20',start_date:null,status:'todo',version:1};let comments=[];
await page.route('https://lifeos-test.supabase.co/**',async route=>{const req=route.request(),url=new URL(req.url());let body=[];
if(url.pathname.includes('/auth/v1/token'))body={access_token:'test-token',refresh_token:'refresh',expires_in:3600,token_type:'bearer',user:{id:'u',email:'owner@example.com',aud:'authenticated'}};
else if(url.pathname.endsWith('team_profiles'))body=[{id:'u',name:'Владелец',role:'owner'}];
else if(url.pathname.endsWith('team_projects'))body=[{id:'p',title:'Рабочий проект',description:''}];
else if(url.pathname.endsWith('team_members'))body=[{project_id:'p',user_id:'u'}];
else if(url.pathname.endsWith('team_tasks')){if(req.method()==='PATCH'){task={...task,...req.postDataJSON(),version:task.version+1};body=task}else body=[task]}
else if(url.pathname.endsWith('team_comments')){if(req.method()==='POST')comments.push({id:'c',kind:'comment',author_id:'u',...req.postDataJSON(),created_at:new Date().toISOString()});body=comments.filter(c=>(!url.searchParams.get('kind')||url.searchParams.get('kind')==='eq.'+c.kind)&&(!url.searchParams.get('task_id')||url.searchParams.get('task_id')==='eq.'+c.task_id))}
await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(body)});
});
await page.clock.setFixedTime(new Date('2026-12-14T12:00:00+03:00'));await page.goto('http://127.0.0.1:3002/');await page.getByLabel('Почта').fill('owner@example.com');await page.getByLabel('Пароль',{exact:true}).fill('test-password');await page.getByRole('button',{name:'Войти',exact:true}).click();
await page.getByRole('heading',{name:'Сегодня',exact:true}).waitFor();await page.getByRole('region',{name:'Три главных дела'}).getByRole('button',{name:/Проверить командный режим/}).waitFor();await page.getByRole('button',{name:'Рабочий проект',exact:true}).first().click();await page.getByRole('heading',{name:'Рабочий проект'}).waitFor();await page.locator('.team-card').filter({hasText:'Проверить командный режим'}).click();await page.getByLabel('Описание',{exact:true}).fill('Обновлённый бриф');await page.getByRole('button',{name:'Сохранить',exact:true}).click();await page.waitForFunction(()=>!document.querySelector('fieldset')?.disabled);assert.equal(task.description,'Обновлённый бриф');
await page.getByRole('region',{name:'Чат задачи',exact:true}).getByRole('textbox',{name:'Сообщение',exact:true}).fill('https://docs.google.com/document/test');await page.getByRole('region',{name:'Чат задачи',exact:true}).getByRole('button',{name:'Отправить сообщение',exact:true}).click();await page.getByRole('region',{name:'Чат задачи',exact:true}).getByRole('link',{name:'https://docs.google.com/document/test'}).waitFor();
await page.screenshot({path:'/workspace/LifeOS/test-results/team-card.png'});await page.getByRole('button',{name:'Закрыть',exact:true}).click();await page.getByLabel('Поиск задач проекта').fill('Несуществующая');assert.equal(await page.locator('.team-card').count(),0);await page.getByLabel('Поиск задач проекта').fill('');await page.locator('.team-card').waitFor();await page.getByRole('button',{name:'2026-12-21, задач: 0',exact:true}).click();assert.equal(await page.locator('.team-card').count(),0);await page.getByRole('button',{name:'2026-12-20, задач: 1',exact:true}).click();assert.equal(await page.locator('.team-card').count(),1);await page.getByRole('button',{name:'Сбросить дату ×',exact:true}).click();await page.screenshot({path:'/workspace/LifeOS/test-results/team-dashboard.png'});await page.setViewportSize({width:390,height:844});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.screenshot({path:'/workspace/LifeOS/test-results/team-mobile.png'});assert.deepEqual(errors,[]);console.log('PASS: team login, load, edit with version, comment links, mobile, no runtime errors');
}catch(e){console.log(await page.locator('body').innerText());await page.screenshot({path:'/workspace/LifeOS/test-results/team-failure.png'});throw e}finally{await browser.close();server.close()}
