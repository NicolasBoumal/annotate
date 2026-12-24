import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'tests', workers:2, reporter:'line',
  use:{baseURL:'http://127.0.0.1:4173', viewport:{width:1024,height:820}, hasTouch:true},
  projects:[
    {name:'Chrome',use:{browserName:'chromium',channel:'chrome'}},
    {name:'WebKit',testIgnore:'**/pen.spec.js',use:{browserName:'webkit'}}
  ],
  webServer:{command:'python -m http.server 4173 --bind 127.0.0.1 --directory _site', port:4173, stderr:'ignore'}
});
