const {app,BrowserWindow,Menu}=require('electron');
const path=require('path');
if(!app.requestSingleInstanceLock())app.quit();
function create(){
 const w=new BrowserWindow({width:1600,height:900,minWidth:1100,minHeight:650,backgroundColor:'#0b0f14',
  title:'FRONTLINE: EAST',icon:path.join(__dirname,'../build/icon.png'),autoHideMenuBar:true,show:false,
  webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false}});
 Menu.setApplicationMenu(null);
 w.loadFile(path.join(__dirname,'../dist/index.html'));
 w.once('ready-to-show',()=>w.show());
 w.webContents.on('before-input-event',(e,i)=>{if(i.type==='keyDown'&&i.key==='F11')w.setFullScreen(!w.isFullScreen())});
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
}
app.whenReady().then(create);
app.on('second-instance',()=>{const w=BrowserWindow.getAllWindows()[0];if(w){if(w.isMinimized())w.restore();w.focus()}});
app.on('window-all-closed',()=>app.quit());
