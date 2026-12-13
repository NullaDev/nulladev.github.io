import { dotnet } from './_framework/dotnet.js';
import { online } from './mode.js';
import { init } from './app.js';

try {
    const runtime = await dotnet.create();
    const bridge = (await runtime.getAssemblyExports(runtime.getConfig().mainAssemblyName)).Eota.Client.Web.Program;
    async function call(op, data = null) {
        const raw = await bridge.Call(op, JSON.stringify(data));
        const result = JSON.parse(raw);
        if (result?.error) throw Error(result.error);
        return ['save','seal'].includes(op) ? raw : result;
    }
    document.querySelector('#loading').textContent = '正在编译卡牌规则…';
    await init(call, online);
} catch (e) {
    console.error(e);
    document.querySelector('#app').textContent = '载入失败，请使用 HTTP 服务打开完整的发行目录。' + e.message;
}
