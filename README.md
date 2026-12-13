<p align="center">
    <img src="./static/assets/icon/icon.png" alt="RepoNova 图标" width="96" />
</p>

# RepoNova

RepoNova 将 GitHub 热榜和网页搜索放在 Chrome 的新标签页里，方便快速发现热门开源项目和开发者。

![RepoNova 夜间模式下的新标签页，使用示例数据](./assets/reponova-preview.png)

## 主要功能

- 浏览 GitHub 热门仓库和开发者，按今日、本周、本月及编程语言筛选。
- 对比同一筛选条件的上次榜单，查看新上榜项目和名次变化。点击「随机发现」，可从当前榜单中打开一个项目或开发者主页。
- 从热榜筛选项旁边直接搜索网页。支持 Google、必应、DogeDoge、DuckDuckGo 和 Startpage，点击搜索框左侧的图标即可切换。
- 输入关键词后可选「搜索自 GitHub」或「搜索自 Linux Do」。GitHub 仓库结果默认按 Star 数从高到低排列。
- 输入 `gh 关键词` 或 `ld 关键词`，可以直接搜索 GitHub 或 Linux Do。
- 开发者卡片提供「更多高星项目」入口。
- 底部的小黑猫会慢跑、跳跃、坐着眨眼、伸懒腰和打盹，也会爬到右侧大树的枝杈上。左键点小猫附近的空白处，它会追逐飞出来的蜻蜓。可在设置中关闭小猫和大树。
- 首次打开默认使用简体中文和夜间模式。可在右上角的设置里切换语言和主题，也可导出和恢复设置。

## 安装到 Chrome

需要 Chrome 88 或更高版本。

1. 解压已有的 `reponova-<版本号>.zip` 安装包，或按下方步骤从源码生成 `dist`。
2. 在 Chrome 地址栏打开 `chrome://extensions/`，开启右上角的「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的目录。源码构建的产物位于 `dist`。
4. 打开一个新标签页查看 RepoNova。更新同一个目录后，在扩展管理页点击「重新加载」。

## 从源码构建

使用 Node.js 22 和 npm。生产构建已在 Node.js 22.20.0 上验证。

```bash
git clone --branch develop https://github.com/lemonAlpha23/githuber.git
cd githuber
npm install
npm run build
```

`npm run build` 会重新生成 `dist`。修改扩展源码时，可用 `npm run watch` 持续编译。编译完成后，在 Chrome 扩展管理页重新加载扩展。

如果 Linux 上的文件监听报 `ENOSPC`，可用 `CHOKIDAR_USEPOLLING=true npm run watch` 改用轮询。

## 服务端开发

安装和使用浏览器扩展无需启动本地服务端。如需开发仓库附带的 Koa 服务，先准备 MySQL，再复制环境配置模板并填写本地连接信息。

```bash
cp .env.example .env
npm run db:migrate
npm run nodemon
```

## 项目与许可

- [RepoNova 源码（develop）](https://github.com/lemonAlpha23/githuber/tree/develop)
- [维护者 lemonAlpha23](https://github.com/lemonAlpha23)

RepoNova 基于卓文理创建的 [GITHUBER](https://github.com/zhuowenli/githuber) 项目，沿用 [Mozilla Public License 2.0](./LICENSE)。
