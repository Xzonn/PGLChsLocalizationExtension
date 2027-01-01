# 宝可梦全球连接 中文插件

这是一个适用于 Chrome、Microsoft Edge 和 Firefox 的浏览器扩展。安装后，在 [Poké Classic Network 的宝可梦全球连接](https://pkmnclassic-gl.net/) 网站选择日语或英语，即可使用中文界面。浏览器界面语言为繁体中文时，插件显示繁体中文，其他语言下显示简体中文。

- 汉化：[Xzonn](https://space.bilibili.com/16114399)
- 中文字体：[MiSans、MiSans TC](https://hyperos.mi.com/font/zh/)

所有处理均在浏览器本地完成。有关插件如何使用网页内容和游戏数据，请参阅[隐私政策](./PRIVACY.md)（[Privacy Policy in English](./PRIVACY.md#privacy-policy)）。

## 安装

### 从应用商店安装

<a href="https://chromewebstore.google.com/detail/mnoegddgpeenjckiklkfcojoiiejfenm"><img src="./assets/chrome-web-store.png" alt="从 Chrome 应用商店获取" height="58"></a>
<a href="https://microsoftedge.microsoft.com/addons/detail/jaiognkffgbfibmhneaakjkbnmnnmeha"><img src="./assets/microsoft-edge-addons.png" alt="从 Microsoft Edge 获取" height="58"></a>

### 手动安装

#### Chrome 和 Microsoft Edge

1. 将 `pkmnclassic-gl-zh.zip` 解压到固定文件夹。
2. 在 Chrome 中打开 `chrome://extensions/`，在 Microsoft Edge 中打开 `edge://extensions/`。
3. 开启“开发者模式”，点击“加载已解压的扩展程序”，选择包含 `manifest.json` 的文件夹。
4. 刷新已经打开的宝可梦全球连接页面。

更新时，将新版解压到同一文件夹，在扩展管理页面重新加载扩展，然后刷新网站。停用扩展并刷新网站即可恢复原文。

#### Firefox 128 及以上版本

1. 在 Firefox 中打开 `about:debugging#/runtime/this-firefox`。
2. 点击“临时加载附加组件…”，直接选择 `pkmnclassic-gl-zh.xpi`。
3. 刷新已经打开的宝可梦全球连接页面。

重启 Firefox 后，临时加载的扩展会自动移除，需要重新加载。

## 从源码构建

构建需要 Python、Node.js、JDK 8 的 `jjs` 和 JPEXS Free Flash Decompiler 26.4.0。将 FFDec 发行包中的 `ffdec.jar` 和 `lib` 文件夹放入 `ffdec/`。

从 [MiSans 官网](https://hyperos.mi.com/font/zh/) 下载 MiSans 和 MiSans TC，将 `MiSans-Medium.otf`、`MiSans-Bold.otf`、`MisansTC-Medium.otf` 和 `MisansTC-Bold.otf` 放入 `assets/fonts/`。

```powershell
python -m pip install fonttools lxml OpenCC==1.4.2
npm install --no-save --no-package-lock acorn@8.15.0 esbuild@0.25.12 htmlparser2@10.0.0 dom-serializer@2.0.0 swf-parser@0.14.1 swf-emitter@0.14.0 @open-flash/stream@0.5.0 swf-types@0.14.0
python src/build.py assets/fonts "$env:JAVA_HOME/bin/jjs.exe"
```

构建完成后，`dist` 文件夹中会生成供 Chrome 和 Microsoft Edge 使用的 `pkmnclassic-gl-zh.zip` 和供 Firefox 使用的 `pkmnclassic-gl-zh.xpi`。

## 许可

插件和构建脚本采用 [AGPLv3](./LICENSE) 授权。

宝可梦相关的文本、图像等素材的权利归各自的权利人所有，本项目仅作为合理使用的用途。

内嵌字体适用 [MiSans 字体知识产权许可协议](./assets/fonts/MiSans-License.pdf)。第三方程序库的版权声明和许可条款见 [THIRD_PARTY_NOTICES.txt](./THIRD_PARTY_NOTICES.txt)。
