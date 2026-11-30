# NullaDev 官网

使用 Jekyll 构建，由 GitHub Pages 托管。无前端依赖、远程字体或 CDN 资源，游戏导出文件保持独立。

## 本地预览

需要 Ruby 与 Jekyll。本机已准备好 Windows 本地工具（目录 `.local-preview/` 已加入 `.gitignore`，不会提交或发布）：

- 双击 `.local-preview/preview.cmd`，然后访问 <http://localhost:4000/>。源码修改后会自动重新构建，刷新浏览器即可查看。按 Ctrl+C 停止。
- 端口被占用时，运行 `.local-preview\preview.cmd -Port 4100`，访问 <http://localhost:4100/>。
- 运行 `.local-preview/check.cmd`，构建官网并检查站内链接与锚点；链接检查另需 Node.js。

这些工具仅保存在当前工作区。其他机器克隆仓库后，可以直接使用标准命令：

```sh
jekyll serve --host 127.0.0.1
```

构建检查：`jekyll build`，然后运行 `node scripts/check-site.mjs` 检查站内链接与锚点。访问预览命令打印出的本地地址。发布沿用仓库原有的 GitHub Pages 流程。

## 更新内容

- 首页：`index.md`
- 作品目录及首页精选：`_data/projects.yml`（前三项为首页精选）
- 项目详情：`products/*.md`
- 团队与联系方式：`about/`
- 杂项入口和历史记录：`archive/`
- 共用布局、样式和筛选：`_layouts/`、`_includes/`、`assets/`

添加作品时同时创建详情页并在数据文件中填写链接和状态。未完成项目应明确标注阶段，不填写未经确认的发布日期。

`res/cg.png`、`res/mascot.png` 是本地原始素材，网页使用 `res/web/` 中的缩小版本；原图与检查截图已加入 Git 忽略规则，也不进入 Jekyll 发布输出。CG 原图超过 GitHub 单文件大小限制，请保存在独立的素材备份中。修改原图后需重新生成网页资源。不要把素材原图作为首页请求资源。
