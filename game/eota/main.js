// Keep module loading inside the error boundary so a missing file never leaves a permanent spinner.
let step = '加载网页模块';
let runtimePath = '';
try {
    const [{ online }, { init }] = await Promise.all([import('./mode.js'), import('./app.js')]);
    // Jekyll ignores directories starting with an underscore on many GitHub Pages sites.
    runtimePath = online ? './_framework/' : './runtime/';
    step = '加载对战内核';
    const { dotnet } = await import(runtimePath + 'dotnet.js');
    step = '启动对战内核';
    const runtime = await dotnet.create();
    const bridge = (await runtime.getAssemblyExports(runtime.getConfig().mainAssemblyName)).Eota.Client.Web.Program;
    async function call(op, data = null) {
        const raw = await bridge.Call(op, JSON.stringify(data));
        const result = JSON.parse(raw);
        if (result?.error) throw Error(result.error);
        return ['save','seal'].includes(op) ? raw : result;
    }
    step = '加载卡牌和本地数据';
    document.querySelector('#loading').textContent = '正在编译卡牌规则…';
    await init(call, online);
} catch (e) {
    console.error(e);
    const hint = step.includes('内核')
        ? '请检查 ' + runtimePath + ' 目录中的 dotnet.js、blazor.boot.json 和 WebAssembly 文件是否已完整上传。'
        : '请检查站点文件是否完整，刷新页面后重试。';
    const message = document.createElement('p');
    message.textContent = step + '失败。' + hint;
    const details = document.createElement('code');
    details.textContent = e.message || String(e);
    document.querySelector('#app').replaceChildren(message, details);
}
